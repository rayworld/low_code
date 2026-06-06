import pool from '../db.js'
import { generateId } from '../utils/idgen.js'
import {
  Entity,
  toCamelCaseEntity,
} from '../types/dataModeling.js'

export interface CreateEntityInput {
  name: string
  displayName?: string | null
  description?: string | null
  options?: Record<string, unknown> | null
}

export interface UpdateEntityInput {
  name?: string
  displayName?: string | null
  description?: string | null
  options?: Record<string, unknown> | null
}

export class EntityModel {
  /**
   * Create a new entity definition.
   */
  static async create(input: CreateEntityInput): Promise<Entity> {
    const id = generateId()

    await pool.query(
      `INSERT INTO sys_entities (id, name, display_name, description, options)
       VALUES (?, ?, ?, ?, ?)`,
      [id, input.name, input.displayName ?? null, input.description ?? null, input.options ? JSON.stringify(input.options) : null]
    )

    return this.findById(id) as Promise<Entity>
  }

  /**
   * Find an entity by its ID. Returns null if not found.
   */
  static async findById(id: string): Promise<Entity | null> {
    const [rows] = await pool.query(
      'SELECT * FROM sys_entities WHERE id = ?',
      [id]
    )
    const items = rows as any[]
    if (items.length === 0) return null
    return toCamelCaseEntity(items[0])
  }

  /**
   * Find an entity by its name. Returns null if not found.
   */
  static async findByName(name: string): Promise<Entity | null> {
    const [rows] = await pool.query(
      'SELECT * FROM sys_entities WHERE name = ?',
      [name]
    )
    const items = rows as any[]
    if (items.length === 0) return null
    return toCamelCaseEntity(items[0])
  }

  /**
   * List all entities.
   */
  static async findAll(): Promise<Entity[]> {
    const [rows] = await pool.query('SELECT * FROM sys_entities ORDER BY created_at DESC')
    return (rows as any[]).map(toCamelCaseEntity)
  }

  /**
   * List all entities with field and relationship counts.
   */
  static async findAllWithCounts(): Promise<
    (Entity & { fieldCount: number; relationshipCount: number })[]
  > {
    const [rows] = await pool.query(
      `SELECT e.*,
              (SELECT COUNT(*) FROM sys_fields f WHERE f.entity_id = e.id) AS field_count,
              (SELECT COUNT(*) FROM sys_relationships r WHERE r.from_entity_id = e.id OR r.to_entity_id = e.id) AS relationship_count
       FROM sys_entities e
       ORDER BY e.created_at DESC`
    )
    return (rows as any[]).map((r) => ({
      ...toCamelCaseEntity(r),
      fieldCount: r.field_count,
      relationshipCount: r.relationship_count,
    }))
  }

  /**
   * Update an entity definition.
   */
  static async update(id: string, input: UpdateEntityInput): Promise<void> {
    const fields: string[] = []
    const values: any[] = []

    if (input.name !== undefined) {
      fields.push('name = ?')
      values.push(input.name)
    }
    if (input.displayName !== undefined) {
      fields.push('display_name = ?')
      values.push(input.displayName || null)
    }
    if (input.description !== undefined) {
      fields.push('description = ?')
      values.push(input.description || null)
    }
    if (input.options !== undefined) {
      fields.push('options = ?')
      values.push(input.options ? JSON.stringify(input.options) : null)
    }

    if (fields.length === 0) return

    values.push(id)
    await pool.query(
      `UPDATE sys_entities SET ${fields.join(', ')} WHERE id = ?`,
      values
    )
  }

  /**
   * Delete an entity and all its fields and relationships (via CASCADE).
   */
  static async delete(id: string): Promise<void> {
    await pool.query('DELETE FROM sys_entities WHERE id = ?', [id])
  }

  /**
   * Check if an entity name already exists (excluding a specific ID).
   */
  static async nameExists(name: string, excludeId?: string): Promise<boolean> {
    if (excludeId) {
      const [rows] = await pool.query(
        'SELECT id FROM sys_entities WHERE name = ? AND id != ?',
        [name, excludeId]
      )
      return (rows as any[]).length > 0
    }
    const [rows] = await pool.query(
      'SELECT id FROM sys_entities WHERE name = ?',
      [name]
    )
    return (rows as any[]).length > 0
  }
}
