import { Router, Request, Response, NextFunction } from 'express'
import Joi from 'joi'
import pool from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { AppError } from '../utils/AppError.js'
import { logAudit } from '../utils/audit.js'

const router = Router()
router.use(requireAuth)

// --- Types ---
const typeCreateSchema = Joi.object({
  code: Joi.string().max(100).required(),
  name: Joi.string().max(100).required(),
  description: Joi.string().max(255).allow('', null),
  status: Joi.number().valid(0, 1).default(1),
})

const typeUpdateSchema = Joi.object({
  code: Joi.string().max(100),
  name: Joi.string().max(100),
  description: Joi.string().max(255).allow('', null),
  status: Joi.number().valid(0, 1),
})

// --- Items ---
const itemCreateSchema = Joi.object({
  typeId: Joi.number().integer().required(),
  code: Joi.string().max(100).required(),
  value: Joi.string().max(255).allow('', null),
  label: Joi.string().max(255).required(),
  sort: Joi.number().integer().default(0),
  status: Joi.number().valid(0, 1).default(1),
})

const itemUpdateSchema = Joi.object({
  code: Joi.string().max(100),
  value: Joi.string().max(255).allow('', null),
  label: Joi.string().max(255),
  sort: Joi.number().integer(),
  status: Joi.number().valid(0, 1),
})

// GET /api/data-dict/types — list all types with item count
router.get('/types', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query(
      `SELECT t.*, (SELECT COUNT(*) FROM sys_data_dict_items WHERE type_id = t.id) AS item_count
       FROM sys_data_dict_types t ORDER BY t.id ASC`
    )
    res.json(rows)
  } catch (err) {
    next(err)
  }
})

// POST /api/data-dict/types
router.post('/types', validate(typeCreateSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { code, name, description, status } = req.body
    const [existing] = await pool.query('SELECT id FROM sys_data_dict_types WHERE code = ?', [code])
    if ((existing as any[]).length > 0) {
      throw new AppError('字典类型编码已存在', 409)
    }
    const [result] = await pool.query(
      'INSERT INTO sys_data_dict_types (code, name, description, status) VALUES (?, ?, ?, ?)',
      [code, name, description || null, status ?? 1]
    )
    const insertId = (result as any).insertId
    logAudit({ userId: req.user!.id, username: req.user!.username, action: 'CREATE', resource: 'data_dict', resourceId: insertId, detail: JSON.stringify({ code, name }) })
    res.status(201).json({ id: insertId, code, name, description, status })
  } catch (err) {
    next(err)
  }
})

// PUT /api/data-dict/types/:id
router.put('/types/:id', validate(typeUpdateSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10)
    const fields: string[] = []
    const values: any[] = []
    for (const [key, value] of Object.entries(req.body)) {
      fields.push(`${key} = ?`)
      values.push(value !== undefined ? value : null)
    }
    if (fields.length === 0) throw new AppError('No fields to update', 400)
    values.push(id)
    await pool.query(`UPDATE sys_data_dict_types SET ${fields.join(', ')} WHERE id = ?`, values)
    logAudit({ userId: req.user!.id, username: req.user!.username, action: 'UPDATE', resource: 'data_dict', resourceId: id, detail: JSON.stringify(req.body) })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// DELETE /api/data-dict/types?id=1,2,3
router.delete('/types', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ids = (req.query.ids as string || '').split(',').map(Number).filter(Boolean)
    if (ids.length === 0) return res.status(400).json({ error: 'No IDs' })
    await pool.query(`DELETE FROM sys_data_dict_types WHERE id IN (${ids.map(() => '?').join(',')})`, ids)
    ids.forEach(id => logAudit({ userId: req.user!.id, username: req.user!.username, action: 'DELETE', resource: 'data_dict', resourceId: id }))
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// GET /api/data-dict/items?typeId=1
router.get('/items', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const typeId = parseInt(req.query.typeId as string) || 0
    if (!typeId) return res.status(400).json({ error: 'typeId required' })
    const [rows] = await pool.query(
      'SELECT * FROM sys_data_dict_items WHERE type_id = ? ORDER BY sort ASC, id ASC',
      [typeId]
    )
    res.json(rows)
  } catch (err) {
    next(err)
  }
})

// POST /api/data-dict/items
router.post('/items', validate(itemCreateSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { typeId, code, value, label, sort, status } = req.body
    const [result] = await pool.query(
      'INSERT INTO sys_data_dict_items (type_id, code, value, label, sort, status) VALUES (?, ?, ?, ?, ?, ?)',
      [typeId, code, value || null, label, sort ?? 0, status ?? 1]
    )
    const insertId = (result as any).insertId
    logAudit({ userId: req.user!.id, username: req.user!.username, action: 'CREATE', resource: 'data_dict_items', resourceId: insertId })
    res.status(201).json({ id: insertId, typeId, code, value, label, sort, status })
  } catch (err) {
    next(err)
  }
})

// PUT /api/data-dict/items/:id
router.put('/items/:id', validate(itemUpdateSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10)
    const fields: string[] = []
    const values: any[] = []
    for (const [key, value] of Object.entries(req.body)) {
      fields.push(`${key} = ?`)
      values.push(value !== undefined ? value : null)
    }
    if (fields.length === 0) throw new AppError('No fields to update', 400)
    values.push(id)
    await pool.query(`UPDATE sys_data_dict_items SET ${fields.join(', ')} WHERE id = ?`, values)
    logAudit({ userId: req.user!.id, username: req.user!.username, action: 'UPDATE', resource: 'data_dict_items', resourceId: id })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// DELETE /api/data-dict/items/:id
router.delete('/items/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10)
    await pool.query('DELETE FROM sys_data_dict_items WHERE id = ?', [id])
    logAudit({ userId: req.user!.id, username: req.user!.username, action: 'DELETE', resource: 'data_dict_items', resourceId: id })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

export default router
