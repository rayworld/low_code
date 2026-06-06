import { Router, Request, Response, NextFunction } from 'express'
import Joi from 'joi'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { AppError } from '../utils/AppError.js'

// ── Types ──────────────────────────────────────────────────────

interface EntityMeta {
  id: string
  name: string
  fields: FieldMeta[]
}

interface FieldMeta {
  id: string
  name: string
  type: string
  mysqlType: string | null
  isRequired: boolean
  isUnique: boolean
  maxLength: number | null
  precision: number | null
  scale: number | null
  defaultValue: string | null
}

// ── Helpers ────────────────────────────────────────────────────

function escapeId(id: string): string {
  return '`' + id.replace(/`/g, '``') + '`'
}

/** Fetch entity metadata from sys_entities + sys_fields */
async function loadEntityMeta(): Promise<EntityMeta[]> {
  const [eRows] = await pool.query('SELECT id, name FROM sys_entities ORDER BY name ASC')
  const entities = (eRows as any[]).map((r: any) => ({ id: r.id, name: r.name, fields: [] as FieldMeta[] }))

  if (entities.length === 0) return []

  const [fRows] = await pool.query(
    `SELECT e.name AS entity_name, f.id, f.name, f.type, f.mysql_type,
            f.is_required, f.is_unique, f.max_length, f.precision, f.scale,
            f.default_value
     FROM sys_fields f
     JOIN sys_entities e ON e.id = f.entity_id
     ORDER BY e.name, f.sort ASC`
  )

  const fieldMap = new Map<string, FieldMeta[]>()
  for (const row of fRows as any[]) {
    const list = fieldMap.get(row.entity_name) ?? []
    list.push({
      id: row.id,
      name: row.name,
      type: row.type,
      mysqlType: row.mysql_type,
      isRequired: !!row.is_required,
      isUnique: !!row.is_unique,
      maxLength: row.max_length,
      precision: row.precision,
      scale: row.scale,
      defaultValue: row.default_value,
    })
    fieldMap.set(row.entity_name, list)
  }

  for (const entity of entities) {
    entity.fields = fieldMap.get(entity.name) ?? []
  }

  return entities
}

/** Build a Joi schema for validating POST/PUT body against field definitions */
function buildValidationSchema(fields: FieldMeta[], forUpdate = false): Joi.ObjectSchema {
  const schemaMap: Record<string, Joi.Schema> = {}

  for (const f of fields) {
    let joiType: Joi.Schema

    switch (f.type) {
      case 'NUMBER':
      case 'INT':
        joiType = Joi.number().integer().allow(null)
        if (f.maxLength) {
          const max = f.maxLength <= 4 ? 127 : f.maxLength <= 6 ? 32767 : f.maxLength <= 11 ? 2147483647 : 9223372036854775807
          joiType = (joiType as Joi.NumberSchema).max(max)
        }
        break
      case 'DECIMAL':
      case 'FLOAT':
      case 'DOUBLE':
        joiType = Joi.number().allow(null)
        break
      case 'BOOLEAN':
      case 'TINYINT':
        joiType = Joi.alternatives().try(Joi.boolean(), Joi.number().valid(0, 1)).allow(null)
        break
      case 'DATE':
      case 'DATETIME':
      case 'TIMESTAMP':
        joiType = Joi.date().allow(null).allow('')
        break
      default:
        joiType = Joi.string().allow(null, '')
        if (f.maxLength && f.maxLength < 65535) {
          joiType = (joiType as Joi.StringSchema).max(f.maxLength)
        }
    }

    if (f.isRequired && !forUpdate) {
      joiType = joiType.required()
    } else {
      joiType = joiType.optional()
    }

    schemaMap[f.name] = joiType
  }

  return Joi.object(schemaMap).min(1).unknown(false)
}

// ── Router Factory ─────────────────────────────────────────────

/**
 * Create a dynamic CRUD router for all entity-backed data tables.
 *
 * Routes mounted under `/api/data`:
 *   GET    /:entity       — list with pagination, sorting, filtering
 *   GET    /:entity/:id   — get single record
 *   POST   /:entity       — create record
 *   PUT    /:entity/:id   — update record
 *   DELETE /:entity/:id   — delete record
 */
export function createDynamicRouter(entities: EntityMeta[]): Router {
  const router = Router()

  // All dynamic CRUD routes require auth
  router.use(requireAuth)

  for (const entity of entities) {
    const tableName = `data_${entity.name}`
    const tId = escapeId(tableName)
    const fieldNames = entity.fields.map((f) => f.name)
    const createSchema = buildValidationSchema(entity.fields, false)
    const updateSchema = buildValidationSchema(entity.fields, true)

    // ── GET /:entity — list with pagination ──
    router.get(`/${entity.name}`, async (req: Request, res: Response, next: NextFunction) => {
      try {
        const page = Math.max(1, parseInt(req.query.page as string) || 1)
        const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize as string) || 20))
        const offset = (page - 1) * pageSize
        const sort = req.query.sort as string || 'id'
        const order = (req.query.order as string || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC'
        const search = req.query.search as string

        // Build WHERE clause from query params that match field names
        const whereParts: string[] = []
        const params: any[] = []

        for (const [key, value] of Object.entries(req.query)) {
          if (fieldNames.includes(key) && value !== undefined && value !== '') {
            whereParts.push(`${escapeId(key)} = ?`)
            params.push(value)
          }
        }

        // Search across text fields
        if (search && search.length > 0) {
          const textFields = entity.fields
            .filter((f) => ['TEXT', 'LONG_TEXT', 'VARCHAR'].includes(f.type))
            .map((f) => f.name)
          if (textFields.length > 0) {
            const searchClauses = textFields.map((fn) => `${escapeId(fn)} LIKE ?`)
            whereParts.push(`(${searchClauses.join(' OR ')})`)
            textFields.forEach(() => params.push(`%${search}%`))
          }
        }

        const whereSQL = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : ''
        const orderSQL = `${escapeId(sort)} ${order}`

        // Count
        const [countRows] = await pool.query(`SELECT COUNT(*) AS total FROM ${tId} ${whereSQL}`, params)
        const total = (countRows as any[])[0].total

        // Data
        const [rows] = await pool.query(
          `SELECT * FROM ${tId} ${whereSQL} ORDER BY ${orderSQL} LIMIT ? OFFSET ?`,
          [...params, pageSize, offset]
        )

        res.json({ rows, total, page, pageSize })
      } catch (err) {
        next(err)
      }
    })

    // ── GET /:entity/:id — single record ──
    router.get(`/${entity.name}/:id`, async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = req.params.id as string
        const [rows] = await pool.query(`SELECT * FROM ${tId} WHERE id = ?`, [id])
        const items = rows as any[]
        if (items.length === 0) throw new AppError('记录不存在', 404)
        res.json(items[0])
      } catch (err) {
        next(err)
      }
    })

    // ── POST /:entity — create ──
    router.post(`/${entity.name}`, async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { error, value } = createSchema.validate(req.body, { abortEarly: false, stripUnknown: true })
        if (error) {
          const messages = error.details.map((d) => d.message).join('; ')
          throw new AppError(messages, 422)
        }

        const columns = Object.keys(value).map((k) => escapeId(k)).join(', ')
        const placeholders = Object.keys(value).map(() => '?').join(', ')
        const values = Object.values(value)

        const [result] = await pool.query(
          `INSERT INTO ${tId} (${columns}) VALUES (${placeholders})`,
          values
        )
        const insertId = (result as any).insertId

        // Return the created record
        const [rows] = await pool.query(`SELECT * FROM ${tId} WHERE id = ?`, [insertId])
        res.status(201).json((rows as any[])[0])
      } catch (err) {
        next(err)
      }
    })

    // ── PUT /:entity/:id — update ──
    router.put(`/${entity.name}/:id`, async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = req.params.id as string

        // Check record exists
        const [existRows] = await pool.query(`SELECT id FROM ${tId} WHERE id = ?`, [id])
        if ((existRows as any[]).length === 0) throw new AppError('记录不存在', 404)

        const { error, value } = updateSchema.validate(req.body, { abortEarly: false, stripUnknown: true })
        if (error) {
          const messages = error.details.map((d) => d.message).join('; ')
          throw new AppError(messages, 422)
        }

        if (Object.keys(value).length === 0) throw new AppError('没有需要更新的字段', 400)

        const updates = Object.keys(value).map((k) => `${escapeId(k)} = ?`).join(', ')
        const values = [...Object.values(value), id]

        await pool.query(`UPDATE ${tId} SET ${updates} WHERE id = ?`, values)

        const [rows] = await pool.query(`SELECT * FROM ${tId} WHERE id = ?`, [id])
        res.json((rows as any[])[0])
      } catch (err) {
        next(err)
      }
    })

    // ── DELETE /:entity/:id — delete ──
    router.delete(`/${entity.name}/:id`, async (req: Request, res: Response, next: NextFunction) => {
      try {
        const id = req.params.id as string
        const [result] = await pool.query(`DELETE FROM ${tId} WHERE id = ?`, [id])
        const deleted = (result as any).affectedRows
        if (deleted === 0) throw new AppError('记录不存在', 404)
        res.json({ success: true, affected: deleted })
      } catch (err) {
        next(err)
      }
    })
  }

  return router
}

// ── Singleton holder for hot-reload ────────────────────────────

let currentRouter: Router = Router()

/**
 * Reload all dynamic CRUD routes from the current metadata.
 * Call this on startup and after every model save.
 */
export async function reloadDynamicRoutes(): Promise<Router> {
  const entities = await loadEntityMeta()
  currentRouter = createDynamicRouter(entities)
  return currentRouter
}

/**
 * Get the current dynamic router instance.
 * This is mounted via a middleware wrapper that delegates to the latest instance.
 */
export function getDynamicRouter(): Router {
  return currentRouter
}
