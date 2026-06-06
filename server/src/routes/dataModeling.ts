import { Router, Request, Response, NextFunction } from 'express'
import Joi from 'joi'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { AppError } from '../utils/AppError.js'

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

export default router
