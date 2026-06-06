import { Router, Request, Response, NextFunction } from 'express'
import Joi from 'joi'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { AppError } from '../utils/AppError.js'
import { logAudit } from '../utils/audit.js'

const router = Router()
router.use(requireAuth)

const createSchema = Joi.object({
  name: Joi.string().max(100).required(),
  code: Joi.string().max(100).required(),
  type: Joi.string().valid('menu', 'button').default('button'),
  parentId: Joi.number().integer().allow(null),
  icon: Joi.string().max(100).allow('', null),
  sort: Joi.number().integer().default(0),
})

const updateSchema = Joi.object({
  name: Joi.string().max(100),
  code: Joi.string().max(100),
  type: Joi.string().valid('menu', 'button'),
  parentId: Joi.number().integer().allow(null),
  icon: Joi.string().max(100).allow('', null),
  sort: Joi.number().integer(),
})

interface PermissionRow {
  id: number
  name: string
  code: string
  type: string
  parent_id: number | null
  icon: string | null
  sort: number
  created_at: string
  updated_at: string
}

function buildTree(items: PermissionRow[]): any[] {
  const map = new Map<number, any>()
  const roots: any[] = []

  items.forEach((item) => {
    map.set(item.id, { ...item, children: [] })
  })

  items.forEach((item) => {
    const node = map.get(item.id)
    if (item.parent_id && map.has(item.parent_id)) {
      map.get(item.parent_id).children.push(node)
    } else if (!item.parent_id) {
      roots.push(node)
    }
  })

  return roots
}

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM sys_permissions ORDER BY sort ASC, id ASC'
    )
    const tree = buildTree(rows as PermissionRow[])
    res.json(tree)
  } catch (err) {
    next(err)
  }
})

router.get(
  '/flat',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [rows] = await pool.query(
        'SELECT * FROM sys_permissions ORDER BY sort ASC, id ASC'
      )
      res.json(rows)
    } catch (err) {
      next(err)
    }
  }
)

router.post(
  '/',
  validate(createSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, code, type, parentId, icon, sort } = req.body

      const [existing] = await pool.query(
        'SELECT id FROM sys_permissions WHERE code = ?',
        [code]
      )
      if ((existing as any[]).length > 0) {
        throw new AppError('Permission code already exists', 409)
      }

      const [result] = await pool.query(
        'INSERT INTO sys_permissions (name, code, type, parent_id, icon, sort) VALUES (?, ?, ?, ?, ?, ?)',
        [name, code, type, parentId || null, icon || null, sort ?? 0]
      )

      const insertResult = result as any
      logAudit({
        userId: req.user!.id,
        username: req.user!.username,
        action: 'CREATE',
        resource: 'permissions',
        resourceId: insertResult.insertId,
        detail: JSON.stringify({ name, code, type })
      })
      res.status(201).json({ id: insertResult.insertId, name, code, type, parentId, icon, sort })
    } catch (err) {
      next(err)
    }
  }
)

router.put(
  '/:id',
  validate(updateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseInt(req.params.id as string, 10)
      const fields: string[] = []
      const values: any[] = []

      for (const [key, value] of Object.entries(req.body)) {
        const col = key === 'parentId' ? 'parent_id' : key
        fields.push(`${col} = ?`)
        values.push(value !== undefined ? value : null)
      }

      if (fields.length === 0) {
        throw new AppError('No fields to update', 400)
      }

      values.push(id)
      await pool.query(
        `UPDATE sys_permissions SET ${fields.join(', ')} WHERE id = ?`,
        values
      )

      logAudit({
        userId: req.user!.id,
        username: req.user!.username,
        action: 'UPDATE',
        resource: 'permissions',
        resourceId: id,
        detail: JSON.stringify(req.body)
      })
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  }
)

router.delete(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseInt(req.params.id as string, 10)

      const [children] = await pool.query(
        'SELECT id FROM sys_permissions WHERE parent_id = ?',
        [id]
      )
      if ((children as any[]).length > 0) {
        throw new AppError(
          'Cannot delete permission with children. Remove child permissions first.',
          409
        )
      }

      await pool.query('DELETE FROM sys_permissions WHERE id = ?', [id])
      logAudit({
        userId: req.user!.id,
        username: req.user!.username,
        action: 'DELETE',
        resource: 'permissions',
        resourceId: id,
      })
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  }
)

export default router
