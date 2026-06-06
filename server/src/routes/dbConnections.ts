import { Router, Request, Response, NextFunction } from 'express'
import crypto from 'crypto'
import Joi from 'joi'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { AppError } from '../utils/AppError.js'
import config from '../config/index.js'

const router = Router()
router.use(requireAuth)

// ── Encryption helpers ──────────────────────────────────────────
// Derive a 32-byte key from the JWT secret (deterministic, no extra config needed)
const ALGORITHM = 'aes-256-cbc'
const ENCODING: BufferEncoding = 'hex'

function getKey(): Buffer {
  return crypto.createHash('sha256').update(config.jwt.secret).digest()
}

function encrypt(plaintext: string): string {
  const key = getKey()
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  // Store iv + ciphertext as hex
  return iv.toString(ENCODING) + ':' + encrypted.toString(ENCODING)
}

function decrypt(ciphertext: string): string {
  const key = getKey()
  const [ivHex, encHex] = ciphertext.split(':')
  if (!ivHex || !encHex) throw new Error('Invalid encrypted format')
  const iv = Buffer.from(ivHex, ENCODING)
  const encrypted = Buffer.from(encHex, ENCODING)
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return decrypted.toString('utf8')
}

// ── Validation schemas ──────────────────────────────────────────

const DB_TYPES = ['mysql', 'postgresql', 'mssql', 'oracle', 'sqlite'] as const

const connectionSchema = Joi.object({
  name: Joi.string().max(100).required(),
  db_type: Joi.string()
    .valid(...DB_TYPES)
    .required(),
  host: Joi.string().max(255).allow('', null).default('localhost'),
  port: Joi.number().integer().min(1).max(65535).allow(null),
  username: Joi.string().max(100).allow('', null),
  password: Joi.string().allow('', null),
  database_name: Joi.string().max(100).allow('', null),
  status: Joi.number().valid(0, 1).default(1),
})

const connectionUpdateSchema = Joi.object({
  name: Joi.string().max(100),
  db_type: Joi.string().valid(...DB_TYPES),
  host: Joi.string().max(255).allow('', null),
  port: Joi.number().integer().min(1).max(65535).allow(null),
  username: Joi.string().max(100).allow('', null),
  password: Joi.string().allow('', null),
  database_name: Joi.string().max(100).allow('', null),
  status: Joi.number().valid(0, 1),
})

// ── Routes ──────────────────────────────────────────────────────

// GET /api/db-connections — list all (password masked)
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, name, db_type, host, port, username, database_name, status, created_at, updated_at
       FROM sys_db_connections ORDER BY id ASC`
    )
    res.json(rows)
  } catch (err) {
    next(err)
  }
})

// GET /api/db-connections/:id — single connection (password masked)
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10)
    const [rows] = await pool.query(
      `SELECT id, name, db_type, host, port, username, database_name, status, created_at, updated_at
       FROM sys_db_connections WHERE id = ?`,
      [id]
    ) as any[]
    if (rows.length === 0) throw new AppError('Connection not found', 404)
    res.json(rows[0])
  } catch (err) {
    next(err)
  }
})

// POST /api/db-connections — create
router.post(
  '/',
  validate(connectionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, db_type, host, port, username, password, database_name, status } = req.body
      const encryptedPassword = password ? encrypt(password) : null

      const [result] = await pool.query(
        `INSERT INTO sys_db_connections (name, db_type, host, port, username, password, database_name, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, db_type, host || null, port || null, username || null, encryptedPassword, database_name || null, status ?? 1]
      )
      const insertId = (result as any).insertId
      res.status(201).json({
        id: insertId,
        name,
        db_type,
        host,
        port,
        username,
        database_name,
        status,
      })
    } catch (err) {
      next(err)
    }
  }
)

// PUT /api/db-connections/:id — update
router.put(
  '/:id',
  validate(connectionUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseInt(req.params.id, 10)

      // Check existence
      const [existing] = await pool.query('SELECT id FROM sys_db_connections WHERE id = ?', [id]) as any[]
      if (existing.length === 0) throw new AppError('Connection not found', 404)

      const fields: string[] = []
      const values: any[] = []

      for (const [key, value] of Object.entries(req.body)) {
        if (key === 'password') {
          if (value !== undefined && value !== null && value !== '') {
            fields.push('password = ?')
            values.push(encrypt(value as string))
          }
          // If password is empty string or null, leave existing password unchanged
        } else {
          fields.push(`${key} = ?`)
          values.push(value !== undefined ? value : null)
        }
      }

      if (fields.length > 0) {
        values.push(id)
        await pool.query(`UPDATE sys_db_connections SET ${fields.join(', ')} WHERE id = ?`, values)
      }

      // Return updated record (without password)
      const [rows] = await pool.query(
        `SELECT id, name, db_type, host, port, username, database_name, status, created_at, updated_at
         FROM sys_db_connections WHERE id = ?`,
        [id]
      ) as any[]
      res.json(rows[0])
    } catch (err) {
      next(err)
    }
  }
)

// DELETE /api/db-connections/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10)
    const [existing] = await pool.query('SELECT id FROM sys_db_connections WHERE id = ?', [id]) as any[]
    if (existing.length === 0) throw new AppError('Connection not found', 404)
    await pool.query('DELETE FROM sys_db_connections WHERE id = ?', [id])
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// POST /api/db-connections/:id/test — test connection
router.post('/:id/test', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10)
    const [rows] = await pool.query(
      `SELECT * FROM sys_db_connections WHERE id = ?`,
      [id]
    ) as any[]
    if (rows.length === 0) throw new AppError('Connection not found', 404)

    const conn = rows[0]
    const decryptedPassword = conn.password ? decrypt(conn.password) : ''

    let testResult: { success: boolean; message: string }

    switch (conn.db_type) {
      case 'mysql': {
        const mysql = await import('mysql2/promise')
        const testConn = await mysql.createConnection({
          host: conn.host || 'localhost',
          port: conn.port || 3306,
          user: conn.username || '',
          password: decryptedPassword,
          database: conn.database_name || undefined,
          connectTimeout: 5000,
        })
        await testConn.end()
        testResult = { success: true, message: '连接成功' }
        break
      }
      default:
        testResult = { success: false, message: `暂不支持测试 ${conn.db_type} 类型` }
    }

    res.json(testResult)
  } catch (err: any) {
    res.json({ success: false, message: err.message || '连接失败' })
  }
})

export default router
