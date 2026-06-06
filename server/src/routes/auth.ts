import { Router, Request, Response, NextFunction } from 'express'
import bcrypt from 'bcrypt'
import Joi from 'joi'
import pool from '../db.js'
import { generateToken, requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { AppError } from '../utils/AppError.js'

const router = Router()

const registerSchema = Joi.object({
  username: Joi.string().min(3).max(100).required(),
  password: Joi.string().min(6).max(100).required(),
  displayName: Joi.string().max(100).allow('', null),
  email: Joi.string().email().max(255).allow('', null),
})

const loginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required(),
})

router.post(
  '/register',
  validate(registerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { username, password, displayName, email } = req.body

      const [existing] = await pool.query(
        'SELECT id FROM sys_users WHERE username = ?',
        [username]
      )
      if ((existing as any[]).length > 0) {
        throw new AppError('Username already exists', 409)
      }

      const passwordHash = await bcrypt.hash(password, 10)
      const [result] = await pool.query(
        'INSERT INTO sys_users (username, password_hash, display_name, email) VALUES (?, ?, ?, ?)',
        [username, passwordHash, displayName || username, email || null]
      )

      const insertResult = result as any
      const userId = insertResult.insertId

      const token = generateToken({ id: userId, username })

      res.status(201).json({ token, user: { id: userId, username, displayName: displayName || username } })
    } catch (err) {
      next(err)
    }
  }
)

router.post(
  '/login',
  validate(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { username, password } = req.body

      const [rows] = await pool.query(
        'SELECT id, username, password_hash, display_name, email, status FROM sys_users WHERE username = ?',
        [username]
      )
      const users = rows as any[]

      if (users.length === 0) {
        throw new AppError('Invalid username or password', 401)
      }

      const user = users[0]

      if (user.status === 0) {
        throw new AppError('Account is disabled', 403)
      }

      const valid = await bcrypt.compare(password, user.password_hash)
      if (!valid) {
        throw new AppError('Invalid username or password', 401)
      }

      const token = generateToken({ id: user.id, username: user.username })

      res.json({
        token,
        user: {
          id: user.id,
          username: user.username,
          displayName: user.display_name,
          email: user.email,
          status: user.status,
        },
      })
    } catch (err) {
      next(err)
    }
  }
)

router.get(
  '/me',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const [rows] = await pool.query(
        `SELECT
           u.id, u.username, u.display_name, u.email, u.status,
           JSON_ARRAYAGG(
             JSON_OBJECT(
               'id', r.id,
               'name', r.name,
               'code', r.code,
               'permissions', r.permissions
             )
           ) AS roles
         FROM sys_users u
         LEFT JOIN sys_user_roles ur ON ur.user_id = u.id
         LEFT JOIN (
           SELECT
             r.id, r.name, r.code,
             JSON_ARRAYAGG(JSON_OBJECT('id', p.id, 'code', p.code)) AS permissions
           FROM sys_roles r
           LEFT JOIN sys_role_permissions rp ON rp.role_id = r.id
           LEFT JOIN sys_permissions p ON p.id = rp.permission_id
           GROUP BY r.id
         ) r ON r.id = ur.role_id
         WHERE u.id = ?
         GROUP BY u.id`,
        [req.user!.id]
      )

      const users = rows as any[]
      if (users.length === 0) {
        throw new AppError('User not found', 404)
      }

      const user = users[0]
      user.roles = user.roles.filter((r: any) => r.id !== null)

      res.json({
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        email: user.email,
        status: user.status,
        roles: user.roles,
      })
    } catch (err) {
      next(err)
    }
  }
)

export default router
