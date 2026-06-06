import { Router, Request, Response, NextFunction } from 'express'
import Joi from 'joi'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { AppError } from '../utils/AppError.js'
import { EntityModel } from '../models/EntityModel.js'
import { FieldModel } from '../models/FieldModel.js'
import { RelationshipModel } from '../models/RelationshipModel.js'
import { ModelService } from '../services/ModelService.js'
import { reloadDynamicRoutes } from './DynamicCRUDRouter.js'
import {
  FIELD_TYPES,
  RELATIONSHIP_TYPES,
} from '../types/dataModeling.js'

const router = Router()
router.use(requireAuth)

// ── Constants ──────────────────────────────────────────────────────

const SUPPORTED_TYPES = [
  'VARCHAR', 'CHAR', 'INT', 'BIGINT', 'TINYINT', 'SMALLINT', 'MEDIUMINT',
  'DECIMAL', 'FLOAT', 'DOUBLE',
  'TEXT', 'MEDIUMTEXT', 'LONGTEXT',
  'DATETIME', 'DATE', 'TIMESTAMP', 'TIME', 'YEAR',
  'JSON',
  'BLOB', 'MEDIUMBLOB', 'LONGBLOB',
] as const

/** Columns types that support a length/size parameter */
const TYPES_WITH_LENGTH = new Set(['VARCHAR', 'CHAR', 'INT', 'BIGINT', 'TINYINT', 'SMALLINT', 'MEDIUMINT'])
/** Column types that support (total, decimals) */
const TYPES_WITH_DECIMALS = new Set(['DECIMAL', 'FLOAT', 'DOUBLE'])

// ── Validation schemas ─────────────────────────────────────────────

const columnSchema = Joi.object({
  name: Joi.string().max(64).required(),
  type: Joi.string().valid(...SUPPORTED_TYPES).required(),
  length: Joi.number().integer().min(1).max(65535).allow(null),
  decimals: Joi.number().integer().min(0).max(30).allow(null),
  nullable: Joi.boolean().default(true),
  primaryKey: Joi.boolean().default(false),
  autoIncrement: Joi.boolean().default(false),
  defaultValue: Joi.string().allow('', null).default(null),
  comment: Joi.string().allow('', null).default(null),
})

const createTableSchema = Joi.object({
  name: Joi.string().max(64).required(),
  comment: Joi.string().allow('', null).default(''),
  columns: Joi.array().items(columnSchema).min(1).required(),
})

const alterTableSchema = Joi.object({
  operations: Joi.array().items(Joi.object({
    action: Joi.string().valid('add', 'modify', 'drop', 'rename').required(),
    column: columnSchema,
    oldName: Joi.string().max(64).when('action', { is: 'rename', then: Joi.required(), otherwise: Joi.allow(null, '') }),
  })).min(1).required(),
})

// ── Helpers ────────────────────────────────────────────────────────

function escapeId(id: string): string {
  return '`' + id.replace(/`/g, '``') + '`'
}

function buildColumnDef(col: any): string {
  const parts: string[] = [escapeId(col.name), col.type]

  // Handle type-specific parameters
  if (TYPES_WITH_DECIMALS.has(col.type) && col.length != null && col.decimals != null) {
    parts[1] += `(${col.length},${col.decimals})`
  } else if (TYPES_WITH_LENGTH.has(col.type) && col.length != null && col.type !== 'INT' && col.type !== 'TINYINT') {
    parts[1] += `(${col.length})`
  } else if (col.type === 'VARCHAR') {
    parts[1] += `(${col.length || 255})`
  }

  if (col.autoIncrement) parts.push('AUTO_INCREMENT')
  if (!col.nullable) parts.push('NOT NULL')
  if (col.defaultValue !== null && col.defaultValue !== '') {
    if (['DATETIME', 'TIMESTAMP'].includes(col.type) && col.defaultValue.toUpperCase() === 'CURRENT_TIMESTAMP') {
      parts.push('DEFAULT CURRENT_TIMESTAMP')
    } else {
      parts.push(`DEFAULT '${col.defaultValue.replace(/'/g, "\\'")}'`)
    }
  }
  if (col.comment) parts.push(`COMMENT '${col.comment.replace(/'/g, "\\'")}'`)

  return parts.join(' ')
}

function buildPrimaryKey(columns: any[]): string | null {
  const pkCols = columns.filter((c) => c.primaryKey).map((c) => escapeId(c.name))
  if (pkCols.length === 0) return null
  return `PRIMARY KEY (${pkCols.join(', ')})`
}

// ── Routes ─────────────────────────────────────────────────────────

// GET /api/data-modeling/tables — list all user tables
router.get('/tables', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [dbRows] = await pool.query('SELECT DATABASE() AS db')
    const dbName = (dbRows as any[])[0].db
    const [rows] = await pool.query(
      `SELECT TABLE_NAME AS table_name,
              ENGINE AS engine,
              TABLE_ROWS AS table_rows,
              TABLE_COMMENT AS table_comment,
              CREATE_TIME AS create_time,
              UPDATE_TIME AS update_time
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME NOT LIKE 'sys\\_%'
       ORDER BY TABLE_NAME ASC`,
      [dbName]
    )
    res.json(rows)
  } catch (err) {
    next(err)
  }
})

// GET /api/data-modeling/tables/:name — get table schema
router.get('/tables/:name', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [dbRows] = await pool.query('SELECT DATABASE() AS db')
    const dbName = (dbRows as any[])[0].db
    const tableName = req.params.name as string

    // Get columns
    const [columns] = await pool.query(
      `SELECT COLUMN_NAME AS column_name,
              COLUMN_TYPE AS column_type,
              DATA_TYPE AS data_type,
              CHARACTER_MAXIMUM_LENGTH AS char_length,
              NUMERIC_PRECISION AS numeric_precision,
              NUMERIC_SCALE AS numeric_scale,
              IS_NULLABLE AS is_nullable,
              COLUMN_DEFAULT AS column_default,
              COLUMN_COMMENT AS column_comment,
              EXTRA AS extra,
              ORDINAL_POSITION AS ordinal_position,
              COLUMN_KEY AS column_key
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
       ORDER BY ORDINAL_POSITION ASC`,
      [dbName, tableName]
    )

    if ((columns as any[]).length === 0) {
      throw new AppError(`表 "${tableName}" 不存在`, 404)
    }

    // Get indexes
    const [indexes] = await pool.query(
      `SELECT INDEX_NAME AS index_name,
              COLUMN_NAME AS column_name,
              NON_UNIQUE AS non_unique,
              SEQ_IN_INDEX AS seq_in_index,
              INDEX_TYPE AS index_type
       FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
       ORDER BY INDEX_NAME, SEQ_IN_INDEX`,
      [dbName, tableName]
    )

    // Get table comment
    const [tableInfo] = await pool.query(
      `SELECT TABLE_COMMENT AS table_comment, ENGINE AS engine
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`,
      [dbName, tableName]
    )

    res.json({
      table_name: tableName,
      table_comment: (tableInfo as any[])[0]?.table_comment || '',
      engine: (tableInfo as any[])[0]?.engine || 'InnoDB',
      columns,
      indexes,
    })
  } catch (err) {
    next(err)
  }
})

// POST /api/data-modeling/tables — create a new table
router.post(
  '/tables',
  validate(createTableSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, comment, columns } = req.body

      // Validate table doesn't exist
      const [existing] = await pool.query(
        `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = (SELECT DATABASE()) AND TABLE_NAME = ?`,
        [name]
      )
      if ((existing as any[]).length > 0) {
        throw new AppError(`表 "${name}" 已存在`, 409)
      }

      // Validate at most one auto_increment column
      const autoIncCols = columns.filter((c: any) => c.autoIncrement)
      if (autoIncCols.length > 1) {
        throw new AppError('只能有一个自增列', 400)
      }
      // Auto-increment column must be primary key and INT/BIGINT type
      if (autoIncCols.length === 1) {
        const ac = autoIncCols[0]
        if (!ac.primaryKey) throw new AppError('自增列必须设置为主键', 400)
        if (!['INT', 'BIGINT', 'MEDIUMINT', 'SMALLINT', 'TINYINT'].includes(ac.type)) {
          throw new AppError('自增列类型必须是 INT 或 BIGINT', 400)
        }
      }

      // Build CREATE TABLE SQL
      const colDefs = columns.map((col: any) => buildColumnDef(col))
      const pkDef = buildPrimaryKey(columns)
      if (pkDef) colDefs.push(pkDef)

      const escapedComment = comment ? ` COMMENT='${comment.replace(/'/g, "\\'")}'` : ''
      const sql = `CREATE TABLE ${escapeId(name)} (\n  ${colDefs.join(',\n  ')}\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci${escapedComment}`

      await pool.query(sql)
      res.status(201).json({ success: true, table_name: name, sql })
    } catch (err) {
      next(err)
    }
  }
)

// PUT /api/data-modeling/tables/:name — alter table (add/modify/drop/rename columns)
router.put(
  '/tables/:name',
  validate(alterTableSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tableName = req.params.name as string
      const { operations } = req.body

      const alterParts: string[] = []

      for (const op of operations) {
        switch (op.action) {
          case 'add': {
            const colDef = buildColumnDef(op.column)
            alterParts.push(`ADD COLUMN ${colDef}`)
            break
          }
          case 'modify': {
            const colDef = buildColumnDef(op.column)
            alterParts.push(`MODIFY COLUMN ${colDef}`)
            break
          }
          case 'drop': {
            alterParts.push(`DROP COLUMN ${escapeId(op.column.name)}`)
            break
          }
          case 'rename': {
            const colDef = buildColumnDef(op.column)
            alterParts.push(`CHANGE COLUMN ${escapeId(op.oldName)} ${colDef}`)
            break
          }
        }
      }

      if (alterParts.length === 0) {
        throw new AppError('没有需要执行的变更操作', 400)
      }

      const sql = `ALTER TABLE ${escapeId(tableName)}\n  ${alterParts.join(',\n  ')}`
      await pool.query(sql)
      res.json({ success: true, sql })
    } catch (err) {
      next(err)
    }
  }
)

// DELETE /api/data-modeling/tables/:name — drop a table
router.delete('/tables/:name', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tableName = req.params.name as string

    // Prevent dropping system tables
    if (tableName.startsWith('sys_')) {
      throw new AppError('不能删除系统表', 403)
    }

    const sql = `DROP TABLE IF EXISTS ${escapeId(tableName)}`
    await pool.query(sql)
    res.json({ success: true, sql })
  } catch (err) {
    next(err)
  }
})

// GET /api/data-modeling/tables/:name/data — browse table data
router.get('/tables/:name/data', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tableName = req.params.name as string
    const page = parseInt(req.query.page as string) || 1
    const pageSize = Math.min(parseInt(req.query.pageSize as string) || 50, 500)
    const offset = (page - 1) * pageSize

    // Get total count
    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM ${escapeId(tableName)}`
    )
    const total = (countRows as any[])[0].total

    // Get data
    const [rows] = await pool.query(
      `SELECT * FROM ${escapeId(tableName)} ORDER BY 1 DESC LIMIT ? OFFSET ?`,
      [pageSize, offset]
    )

    res.json({ rows, total, page, pageSize })
  } catch (err) {
    next(err)
  }
})

// POST /api/data-modeling/sql-preview — preview generated SQL
router.post(
  '/sql-preview',
  validate(createTableSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, comment, columns } = req.body

      const colDefs = columns.map((col: any) => buildColumnDef(col))
      const pkDef = buildPrimaryKey(columns)
      if (pkDef) colDefs.push(pkDef)

      const escapedComment = comment ? ` COMMENT='${comment.replace(/'/g, "\\'")}'` : ''
      const sql = `CREATE TABLE ${escapeId(name)} (\n  ${colDefs.join(',\n  ')}\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci${escapedComment}`

      res.json({ sql })
    } catch (err) {
      next(err)
    }
  }
)

// ═══════════════════════════════════════════════════════════════════
// Metadata Management — Entities / Fields / Relationships
// ═══════════════════════════════════════════════════════════════════

// ── Joi Schemas ─────────────────────────────────────────────────

const entityCreateSchema = Joi.object({
  name: Joi.string().max(255).required(),
  displayName: Joi.string().max(255).allow('', null).default(null),
  description: Joi.string().allow('', null).default(null),
  options: Joi.object().default(null),
})

const entityUpdateSchema = Joi.object({
  name: Joi.string().max(255),
  displayName: Joi.string().max(255).allow('', null),
  description: Joi.string().allow('', null),
  options: Joi.object(),
})

const fieldCreateSchema = Joi.object({
  name: Joi.string().max(255).required(),
  displayName: Joi.string().max(255).allow('', null).default(null),
  type: Joi.string()
    .valid(...FIELD_TYPES)
    .required(),
  maxLength: Joi.number().integer().min(1).max(16777215).allow(null).default(null),
  precision: Joi.number().integer().min(1).max(65).allow(null).default(null),
  scale: Joi.number().integer().min(0).max(30).allow(null).default(null),
  isRequired: Joi.boolean().default(false),
  isUnique: Joi.boolean().default(false),
  defaultValue: Joi.string().allow('', null).default(null),
  description: Joi.string().allow('', null).default(null),
  sort: Joi.number().integer().default(0),
})

const fieldUpdateSchema = Joi.object({
  name: Joi.string().max(255),
  displayName: Joi.string().max(255).allow('', null),
  type: Joi.string().valid(...FIELD_TYPES),
  maxLength: Joi.number().integer().min(1).max(16777215).allow(null),
  precision: Joi.number().integer().min(1).max(65).allow(null),
  scale: Joi.number().integer().min(0).max(30).allow(null),
  isRequired: Joi.boolean(),
  isUnique: Joi.boolean(),
  defaultValue: Joi.string().allow('', null),
  description: Joi.string().allow('', null),
  sort: Joi.number().integer(),
})

const relationshipCreateSchema = Joi.object({
  name: Joi.string().max(255).allow('', null).default(null),
  fromEntityId: Joi.string().max(32).required(),
  fromFieldId: Joi.string().max(32).required(),
  toEntityId: Joi.string().max(32).required(),
  toFieldId: Joi.string().max(32).required(),
  type: Joi.string()
    .valid(...RELATIONSHIP_TYPES)
    .required(),
})

const relationshipUpdateSchema = Joi.object({
  name: Joi.string().max(255).allow('', null),
  fromEntityId: Joi.string().max(32),
  fromFieldId: Joi.string().max(32),
  toEntityId: Joi.string().max(32),
  toFieldId: Joi.string().max(32),
  type: Joi.string().valid(...RELATIONSHIP_TYPES),
})

// ── Entity Routes ───────────────────────────────────────────────

// GET /api/data-modeling/entities — list all entities with counts
router.get('/entities', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const entities = await EntityModel.findAllWithCounts()
    res.json(entities)
  } catch (err) {
    next(err)
  }
})

// GET /api/data-modeling/entities/:id — get entity with fields and relationships
router.get('/entities/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const entity = await EntityModel.findById(req.params.id as string)
    if (!entity) {
      throw new AppError('实体不存在', 404)
    }

    const [fields, relationships] = await Promise.all([
      FieldModel.findByEntityId(entity.id),
      RelationshipModel.findByEntityId(entity.id),
    ])

    res.json({ ...entity, fields, relationships })
  } catch (err) {
    next(err)
  }
})

// POST /api/data-modeling/entities — create a new entity
router.post(
  '/entities',
  validate(entityCreateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name } = req.body

      // Check name uniqueness
      const exists = await EntityModel.nameExists(name)
      if (exists) {
        throw new AppError(`实体名称 "${name}" 已存在`, 409)
      }

      const entity = await EntityModel.create(req.body)
      res.status(201).json(entity)
    } catch (err) {
      next(err)
    }
  }
)

// PUT /api/data-modeling/entities/:id — update entity
router.put(
  '/entities/:id',
  validate(entityUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string

      // Verify entity exists
      const entity = await EntityModel.findById(id)
      if (!entity) {
        throw new AppError('实体不存在', 404)
      }

      // Check name uniqueness if changing name
      if (req.body.name && req.body.name !== entity.name) {
        const nameTaken = await EntityModel.nameExists(req.body.name, id)
        if (nameTaken) {
          throw new AppError(`实体名称 "${req.body.name}" 已被占用`, 409)
        }
      }

      await EntityModel.update(id, req.body)
      const updated = await EntityModel.findById(id)
      res.json(updated)
    } catch (err) {
      next(err)
    }
  }
)

// DELETE /api/data-modeling/entities/:id — delete entity (cascades to fields & relationships)
router.delete('/entities/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string
    const entity = await EntityModel.findById(id)
    if (!entity) {
      throw new AppError('实体不存在', 404)
    }
    await EntityModel.delete(id)
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// ── Field Routes ─────────────────────────────────────────────────

// GET /api/data-modeling/entities/:entityId/fields — list fields for an entity
router.get(
  '/entities/:entityId/fields',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const entityId = req.params.entityId as string
      const entity = await EntityModel.findById(entityId)
      if (!entity) {
        throw new AppError('实体不存在', 404)
      }
      const fields = await FieldModel.findByEntityId(entityId)
      res.json(fields)
    } catch (err) {
      next(err)
    }
  }
)

// POST /api/data-modeling/entities/:entityId/fields — create a field
router.post(
  '/entities/:entityId/fields',
  validate(fieldCreateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const entityId = req.params.entityId as string

      // Verify entity exists
      const entity = await EntityModel.findById(entityId)
      if (!entity) {
        throw new AppError('实体不存在', 404)
      }

      // Check field name uniqueness within entity
      const nameTaken = await FieldModel.nameExistsInEntity(entityId, req.body.name)
      if (nameTaken) {
        throw new AppError(`实体中已存在字段 "${req.body.name}"`, 409)
      }

      const field = await FieldModel.create({ ...req.body, entityId })
      res.status(201).json(field)
    } catch (err) {
      next(err)
    }
  }
)

// PUT /api/data-modeling/fields/:id — update a field
router.put(
  '/fields/:id',
  validate(fieldUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string
      const field = await FieldModel.findById(id)
      if (!field) {
        throw new AppError('字段不存在', 404)
      }

      // Check name uniqueness if changing name
      if (req.body.name && req.body.name !== field.name) {
        const nameTaken = await FieldModel.nameExistsInEntity(
          field.entityId,
          req.body.name,
          id
        )
        if (nameTaken) {
          throw new AppError(`实体中已存在字段 "${req.body.name}"`, 409)
        }
      }

      await FieldModel.update(id, req.body)
      const updated = await FieldModel.findById(id)
      res.json(updated)
    } catch (err) {
      next(err)
    }
  }
)

// DELETE /api/data-modeling/fields/:id — delete a field
router.delete('/fields/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string
    const field = await FieldModel.findById(id)
    if (!field) {
      throw new AppError('字段不存在', 404)
    }
    await FieldModel.delete(id)
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// ── Relationship Routes ──────────────────────────────────────────

// GET /api/data-modeling/relationships — list all relationships
router.get('/relationships', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const relationships = await RelationshipModel.findAll()
    res.json(relationships)
  } catch (err) {
    next(err)
  }
})

// GET /api/data-modeling/entities/:entityId/relationships — list relationships for an entity
router.get(
  '/entities/:entityId/relationships',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const entityId = req.params.entityId as string
      const entity = await EntityModel.findById(entityId)
      if (!entity) {
        throw new AppError('实体不存在', 404)
      }
      const relationships = await RelationshipModel.findByEntityId(entityId)
      res.json(relationships)
    } catch (err) {
      next(err)
    }
  }
)

// POST /api/data-modeling/relationships — create a relationship
router.post(
  '/relationships',
  validate(relationshipCreateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { fromEntityId, fromFieldId, toEntityId, toFieldId } = req.body

      // Verify referenced entities exist
      const [fromEntity, toEntity, fromField, toField] = await Promise.all([
        EntityModel.findById(fromEntityId),
        EntityModel.findById(toEntityId),
        FieldModel.findById(fromFieldId),
        FieldModel.findById(toFieldId),
      ])

      if (!fromEntity) throw new AppError('起始实体不存在', 404)
      if (!toEntity) throw new AppError('目标实体不存在', 404)
      if (!fromField) throw new AppError('起始外键字段不存在', 404)
      if (!toField) throw new AppError('目标参考字段不存在', 404)

      // Verify fields belong to the correct entities
      if (fromField.entityId !== fromEntityId) {
        throw new AppError('起始外键字段不属于起始实体', 400)
      }
      if (toField.entityId !== toEntityId) {
        throw new AppError('目标参考字段不属于目标实体', 400)
      }

      const relationship = await RelationshipModel.create(req.body)
      res.status(201).json(relationship)
    } catch (err) {
      next(err)
    }
  }
)

// PUT /api/data-modeling/relationships/:id — update a relationship
router.put(
  '/relationships/:id',
  validate(relationshipUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string
      const relationship = await RelationshipModel.findById(id)
      if (!relationship) {
        throw new AppError('关系不存在', 404)
      }
      await RelationshipModel.update(id, req.body)
      const updated = await RelationshipModel.findById(id)
      res.json(updated)
    } catch (err) {
      next(err)
    }
  }
)

// DELETE /api/data-modeling/relationships/:id — delete a relationship
router.delete(
  '/relationships/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string
      const relationship = await RelationshipModel.findById(id)
      if (!relationship) {
        throw new AppError('关系不存在', 404)
      }
      await RelationshipModel.delete(id)
      res.json({ success: true })
    } catch (err) {
      next(err)
    }
  }
)

// ── Bulk Save ─────────────────────────────────────────────────

const saveModelSchema = Joi.object({
  entities: Joi.array()
    .items(
      Joi.object({
        id: Joi.string().allow(null).optional(),
        name: Joi.string().max(255).required(),
        displayName: Joi.string().max(255).allow('', null).default(null),
        description: Joi.string().allow('', null).default(null),
        fields: Joi.array()
          .items(
            Joi.object({
              id: Joi.string().allow(null).optional(),
              name: Joi.string().max(255).required(),
              displayName: Joi.string().max(255).allow('', null).default(null),
              type: Joi.string()
                .valid(...FIELD_TYPES)
                .required(),
              maxLength: Joi.number().integer().min(1).max(16777215).allow(null).default(null),
              precision: Joi.number().integer().min(1).max(65).allow(null).default(null),
              scale: Joi.number().integer().min(0).max(30).allow(null).default(null),
              isRequired: Joi.boolean().default(false),
              isUnique: Joi.boolean().default(false),
              defaultValue: Joi.string().allow('', null).default(null),
              description: Joi.string().allow('', null).default(null),
              sort: Joi.number().integer().default(0),
            })
          )
          .min(0)
          .default([]),
      })
    )
    .min(0)
    .default([]),
  relationships: Joi.array()
    .items(
      Joi.object({
        id: Joi.string().allow(null).optional(),
        name: Joi.string().max(255).allow('', null).default(null),
        fromEntityId: Joi.string().max(32).required(),
        fromFieldId: Joi.string().max(32).required(),
        toEntityId: Joi.string().max(32).required(),
        toFieldId: Joi.string().max(32).required(),
        type: Joi.string()
          .valid(...RELATIONSHIP_TYPES)
          .required(),
      })
    )
    .default([]),
})

// POST /api/data-modeling/models/save — bulk save the entire model
router.post(
  '/models/save',
  validate(saveModelSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await ModelService.saveModel(req.body)
      // Hot-reload dynamic CRUD routes to reflect changes
      await reloadDynamicRoutes()
      res.status(200).json(result)
    } catch (err) {
      if (err instanceof AppError) throw err
      // Wrap validation/other errors
      next(new AppError((err as Error).message, 422))
    }
  }
)

export default router
