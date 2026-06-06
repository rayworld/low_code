import { Router, Request, Response, NextFunction } from 'express'
import bcrypt from 'bcrypt'
import Joi from 'joi'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { AppError } from '../utils/AppError.js'
import { logAudit } from '../utils/audit.js'

const router = Router()
router.use(requireAuth)

const createSchema = Joi.object({
  username: Joi.string().min(3).max(100).required(),
  password: Joi.string().min(6).max(100).required(),
  displayName: Joi.string().max(100).allow('', null),
  email: Joi.string().email().max(255).allow('', null),
  status: Joi.number().valid(0, 1).default(1),
  roleIds: Joi.array().items(Joi.number().integer()).default([]),
})

const updateSchema = Joi.object({
  username: Joi.string().min(3).max(100),
  password: Joi.string().min(6).max(100).allow(''),
  displayName: Joi.string().max(100).allow('', null),
  email: Joi.string().email().max(255).allow('', null),
  status: Joi.number().valid(0, 1),
  roleIds: Joi.array().items(Joi.number().integer()),
})

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1
    const pageSize = parseInt(req.query.pageSize as string) || 20
    const search = (req.query.search as string) || ''
    const offset = (page - 1) * pageSize

    let where = ''
    const params: any[] = []
    if (search) {
      where = 'WHERE u.username LIKE ? OR u.display_name LIKE ?'
      params.push(`%${search}%`, `%${search}%`)
    }

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM sys_users u ${where}`,
      params
    )
    const total = (countRows as any[])[0].total

    const [rows] = await pool.query(
      `SELECT u.id, u.username, u.display_name, u.email, u.status, u.created_at,
              COALESCE(
                JSON_ARRAYAGG(
                  JSON_OBJECT('id', r.id, 'name', r.name, 'code', r.code)
                ),
                JSON_ARRAY()
              ) AS roles
       FROM sys_users u
       LEFT JOIN sys_user_roles ur ON ur.user_id = u.id
       LEFT JOIN sys_roles r ON r.id = ur.role_id
       ${where}
       GROUP BY u.id
       ORDER BY u.id ASC
       LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    )

    const users = (rows as any[]).map((u) => ({
      ...u,
      roles: u.roles.filter((r: any) => r.id !== null),
    }))

    res.json({ rows: users, total, page, pageSize })
  } catch (err) {
    next(err)
  }
})

router.get(
  '/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseInt(req.params.id as string, 10)

      const [userRows] = await pool.query(
        'SELECT id, username, display_name, email, status, created_at FROM sys_users WHERE id = ?',
        [id]
      )
      const users = userRows as any[]
      if (users.length === 0) {
        throw new AppError('User not found', 404)
      }

      const [roleRows] = await pool.query(
        'SELECT role_id FROM sys_user_roles WHERE user_id = ?',
        [id]
      )

      res.json({
        ...users[0],
        roleIds: (roleRows as any[]).map((r) => r.role_id),
      })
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
      const { username, password, displayName, email, status, roleIds } =
        req.body

      const [existing] = await pool.query(
        'SELECT id FROM sys_users WHERE username = ?',
        [username]
      )
      if ((existing as any[]).length > 0) {
        throw new AppError('Username already exists', 409)
      }

      const passwordHash = await bcrypt.hash(password, 10)

      const conn = await pool.getConnection()
      try {
        await conn.beginTransaction()

        const [result] = await conn.query(
          'INSERT INTO sys_users (username, password_hash, display_name, email, status) VALUES (?, ?, ?, ?, ?)',
          [username, passwordHash, displayName || username, email || null, status ?? 1]
        )

        const insertResult = result as any
        const userId = insertResult.insertId

        if (roleIds && roleIds.length > 0) {
          const values = roleIds.map((rid: number) => [userId, rid])
          await conn.query(
            'INSERT INTO sys_user_roles (user_id, role_id) VALUES ?',
            [values]
          )
        }

        await conn.commit()
        logAudit({
          userId: req.user!.id,
          username: req.user!.username,
          action: 'CREATE',
          resource: 'users',
          resourceId: userId,
          detail: JSON.stringify({ username, displayName, email, roleIds }),
        })
        res.status(201).json({ id: userId, username, displayName, email, status })
      } catch (err) {
        await conn.rollback()
        throw err
      } finally {
        conn.release()
      }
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
      const { roleIds, ...fields } = req.body

      const updates: string[] = []
      const values: any[] = []

      if (fields.username !== undefined) {
        const [existing] = await pool.query(
          'SELECT id FROM sys_users WHERE username = ? AND id != ?',
          [fields.username, id]
        )
        if ((existing as any[]).length > 0) {
          throw new AppError('Username already exists', 409)
        }
        updates.push('username = ?')
        values.push(fields.username)
      }

      if (fields.password && fields.password !== '') {
        updates.push('password_hash = ?')
        values.push(await bcrypt.hash(fields.password, 10))
      }

      if (fields.displayName !== undefined) {
        updates.push('display_name = ?')
        values.push(fields.displayName)
      }

      if (fields.email !== undefined) {
        updates.push('email = ?')
        values.push(fields.email || null)
      }

      if (fields.status !== undefined) {
        updates.push('status = ?')
        values.push(fields.status)
      }

      const conn = await pool.getConnection()
      try {
        await conn.beginTransaction()

        if (updates.length > 0) {
          values.push(id)
          await conn.query(
            `UPDATE sys_users SET ${updates.join(', ')} WHERE id = ?`,
            values
          )
        }

        if (roleIds !== undefined) {
          await conn.query('DELETE FROM sys_user_roles WHERE user_id = ?', [id])
          if (roleIds.length > 0) {
            const rv = roleIds.map((rid: number) => [id, rid])
            await conn.query(
              'INSERT INTO sys_user_roles (user_id, role_id) VALUES ?',
              [rv]
            )
          }
        }

        await conn.commit()
        logAudit({
          userId: req.user!.id,
          username: req.user!.username,
          action: 'UPDATE',
          resource: 'users',
          resourceId: id,
          detail: JSON.stringify(fields),
        })
        res.json({ ok: true })
      } catch (err) {
        await conn.rollback()
        throw err
      } finally {
        conn.release()
      }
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

      if (id === req.user!.id) {
        throw new AppError('Cannot delete yourself', 409)
      }

      await pool.query('DELETE FROM sys_users WHERE id = ?', [id])
      logAudit({
        userId: req.user!.id,
        username: req.user!.username,
        action: 'DELETE',
        resource: 'users',
        resourceId: id,
      })
      res.json({ ok: true })
    } catch (err) {
      next(err)
    }
  }
)

router.put(
  '/:id/roles',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseInt(req.params.id as string, 10)
      const { roleIds } = req.body as { roleIds: number[] }

      const conn = await pool.getConnection()
      try {
        await conn.beginTransaction()
        await conn.query('DELETE FROM sys_user_roles WHERE user_id = ?', [id])
        if (roleIds && roleIds.length > 0) {
          const values = roleIds.map((rid) => [id, rid])
          await conn.query(
            'INSERT INTO sys_user_roles (user_id, role_id) VALUES ?',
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

router.get(
  '/:id/roles',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseInt(req.params.id as string, 10)
      const [rows] = await pool.query(
        'SELECT role_id FROM sys_user_roles WHERE user_id = ?',
        [id]
      )
      res.json((rows as any[]).map((r) => r.role_id))
    } catch (err) {
      next(err)
    }
  }
)

export default router
