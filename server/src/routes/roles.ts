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
  description: Joi.string().max(255).allow('', null),
  status: Joi.number().valid(0, 1).default(1),
})

const updateSchema = Joi.object({
  name: Joi.string().max(100),
  code: Joi.string().max(100),
  description: Joi.string().max(255).allow('', null),
  status: Joi.number().valid(0, 1),
})

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query(
      'SELECT r.*, (SELECT COUNT(*) FROM sys_user_roles WHERE role_id = r.id) AS user_count FROM sys_roles r ORDER BY r.id ASC'
    )
    res.json(rows)
  } catch (err) {
    next(err)
  }
})

router.get(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseInt(req.params.id as string, 10)
      const [rows] = await pool.query(
        'SELECT * FROM sys_roles WHERE id = ?',
        [id]
      )
      const roles = rows as any[]
      if (roles.length === 0) {
        throw new AppError('Role not found', 404)
      }
      res.json(roles[0])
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
      const { name, code, description, status } = req.body

      const [existing] = await pool.query(
        'SELECT id FROM sys_roles WHERE code = ?',
        [code]
      )
      if ((existing as any[]).length > 0) {
        throw new AppError('Role code already exists', 409)
      }

      const [result] = await pool.query(
        'INSERT INTO sys_roles (name, code, description, status) VALUES (?, ?, ?, ?)',
        [name, code, description || null, status ?? 1]
      )

      const insertResult = result as any
      logAudit({
        userId: req.user!.id,
        username: req.user!.username,
        action: 'CREATE',
        resource: 'roles',
        resourceId: insertResult.insertId,
        detail: JSON.stringify({ name, code, description }),
      })
      res.status(201).json({ id: insertResult.insertId, name, code, description, status })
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
        fields.push(`${key} = ?`)
        values.push(value !== undefined ? value : null)
      }

      if (fields.length === 0) {
        throw new AppError('No fields to update', 400)
      }

      values.push(id)
      await pool.query(
        `UPDATE sys_roles SET ${fields.join(', ')} WHERE id = ?`,
        values
      )

      logAudit({
        userId: req.user!.id,
        username: req.user!.username,
        action: 'UPDATE',
        resource: 'roles',
        resourceId: id,
        detail: JSON.stringify(req.body),
      })

      logAudit({
        userId: req.user!.id,
        username: req.user!.username,
        action: 'UPDATE',
        resource: 'roles:permissions',
        resourceId: id,
        detail: JSON.stringify({ permissionIds }),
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

      const [assigned] = await pool.query(
        'SELECT COUNT(*) AS cnt FROM sys_user_roles WHERE role_id = ?',
        [id]
      )
      if ((assigned as any[])[0].cnt > 0) {
        throw new AppError(
          'Cannot delete role that is assigned to users. Remove all user assignments first.',
          409
        )
      }

      await pool.query('DELETE FROM sys_roles WHERE id = ?', [id])
      logAudit({
        userId: req.user!.id,
        username: req.user!.username,
        action: 'DELETE',
        resource: 'roles',
        resourceId: id,
      })
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  }
)

router.get(
  '/:id/permissions',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseInt(req.params.id as string, 10)
      const [rows] = await pool.query(
        'SELECT permission_id FROM sys_role_permissions WHERE role_id = ?',
        [id]
      )
      res.json((rows as any[]).map((r) => r.permission_id))
    } catch (err) {
      next(err)
    }
  }
)

router.put(
  '/:id/permissions',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseInt(req.params.id as string, 10)
      const { permissionIds } = req.body as { permissionIds: number[] }

      const conn = await pool.getConnection()
      try {
        await conn.beginTransaction()
        await conn.query('DELETE FROM sys_role_permissions WHERE role_id = ?', [id])
        if (permissionIds && permissionIds.length > 0) {
          const values = permissionIds.map((pid) => [id, pid])
          await conn.query(
            'INSERT INTO sys_role_permissions (role_id, permission_id) VALUES ?',
            [values]
          )
        }
        await conn.commit()
      } catch (err) {
        await conn.rollback()
        throw err
      } finally {
        conn.release()
      }

      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  }
)

export default router
