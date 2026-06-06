import { Router, Request, Response, NextFunction } from 'express'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1
    const pageSize = parseInt(req.query.pageSize as string) || 20
    const offset = (page - 1) * pageSize
    const username = (req.query.username as string) || ''
    const dateFrom = (req.query.dateFrom as string) || ''
    const dateTo = (req.query.dateTo as string) || ''
    const action = (req.query.action as string) || ''
    const resource = (req.query.resource as string) || ''

    const conditions: string[] = ['is_deleted = 0']
    const params: any[] = []

    if (username) {
      conditions.push('username LIKE ?')
      params.push(`%${username}%`)
    }
    if (dateFrom) {
      conditions.push('created_at >= ?')
      params.push(dateFrom)
    }
    if (dateTo) {
      conditions.push('created_at <= ?')
      params.push(`${dateTo} 23:59:59`)
    }
    if (action) {
      conditions.push('action = ?')
      params.push(action)
    }
    if (resource) {
      conditions.push('resource = ?')
      params.push(resource)
    }

    const where = `WHERE ${conditions.join(' AND ')}`

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM sys_audit_logs ${where}`,
      params
    )
    const total = (countRows as any[])[0].total

    const [rows] = await pool.query(
      `SELECT * FROM sys_audit_logs ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    )

    res.json({ rows, total, page, pageSize })
  } catch (err) {
    next(err)
  }
})

// Soft delete: set is_deleted = 1
router.delete('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ids = (req.query.ids as string || '').split(',').map(Number).filter(Boolean)
    if (ids.length === 0) {
      return res.status(400).json({ error: 'No IDs provided' })
    }
    await pool.query(
      `UPDATE sys_audit_logs SET is_deleted = 1 WHERE id IN (${ids.map(() => '?').join(',')})`,
      ids
    )
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

export default router
