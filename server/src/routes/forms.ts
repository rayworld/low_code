import { Router, Request, Response, NextFunction } from 'express'
import Joi from 'joi'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { AppError } from '../utils/AppError.js'

const router = Router()
router.use(requireAuth)

const createSchema = Joi.object({
  name: Joi.string().max(200).required(),
  code: Joi.string().max(100).required(),
  description: Joi.string().allow('', null),
  content: Joi.object().default(null),
})

const updateSchema = Joi.object({
  name: Joi.string().max(200),
  code: Joi.string().max(100),
  description: Joi.string().allow('', null),
  content: Joi.object(),
})

router.get('/:id', async (req, res, next) => {
    try {
      const id = parseInt(req.params.id, 10);
      const [rows] = await pool.query('SELECT * FROM sys_forms WHERE id = ?', [id]);
      const items = rows;
      if (items.length === 0) return res.status(404).json({ error: 'Not found' });
      res.json(items[0]);
    } catch (err) { next(err) }
  })

  router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1
    const pageSize = parseInt(req.query.pageSize as string) || 10
    const search = (req.query.search as string) || ''
    const offset = (page - 1) * pageSize
    let where = ''
    const params: any[] = []
    if (search) {
      where = 'WHERE name LIKE ? OR code LIKE ?'
      params.push(`%${search}%`, `%${search}%`)
    }
    const [countRows] = await pool.query(`SELECT COUNT(*) AS total FROM sys_forms ${where}`, params)
    const total = (countRows as any[])[0].total
    const [rows] = await pool.query(
      `SELECT * FROM sys_forms ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    )
    res.json({ rows, total, page, pageSize })
  } catch (err) { next(err) }
})

router.post('/', validate(createSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, code, description, content } = req.body
    const [existing] = await pool.query('SELECT id FROM sys_forms WHERE code = ?', [code])
    if ((existing as any[]).length > 0) throw new AppError('表单编码已存在', 409)
    const [result] = await pool.query(
      'INSERT INTO sys_forms (name, code, description, content) VALUES (?, ?, ?, ?)',
      [name, code, description || null, content ? JSON.stringify(content) : null]
    )
    res.status(201).json({ id: (result as any).insertId, name, code, description, content })
  } catch (err) { next(err) }
})

router.put('/:id', validate(updateSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10)
    const fields: string[] = []
    const values: any[] = []
    for (const [key, value] of Object.entries(req.body)) {
      const col = key === 'content' ? key : key
      fields.push(`${col} = ?`)
      values.push(key === 'content' && value ? JSON.stringify(value) : value)
    }
    if (fields.length === 0) throw new AppError('No fields', 400)
    values.push(id)
    await pool.query(`UPDATE sys_forms SET ${fields.join(', ')} WHERE id = ?`, values)
    res.json({ ok: true })
  } catch (err) { next(err) }
})

router.put('/:id/publish', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10)
    await pool.query('UPDATE sys_forms SET status = 1 WHERE id = ?', [id])
    res.json({ ok: true })
  } catch (err) { next(err) }
})

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10)
    await pool.query('DELETE FROM sys_forms WHERE id = ?', [id])
    res.json({ ok: true })
  } catch (err) { next(err) }
})

export default router
