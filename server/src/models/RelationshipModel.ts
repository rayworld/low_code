import pool from '../db.js'
import { generateId } from '../utils/idgen.js'
import {
  Relationship,
  RelationshipType,
  toCamelCaseRelationship,
} from '../types/dataModeling.js'

export interface CreateRelationshipInput {
  name?: string | null
  fromEntityId: string
  fromFieldId: string
  toEntityId: string
  toFieldId: string
  type: RelationshipType
}

export interface UpdateRelationshipInput {
  name?: string | null
  fromEntityId?: string
  fromFieldId?: string
  toEntityId?: string
  toFieldId?: string
  type?: RelationshipType
}

export class RelationshipModel {
  /**
   * Create a new relationship.
   */
  static async create(input: CreateRelationshipInput): Promise<Relationship> {
    const id = generateId()

    await pool.query(
      `INSERT INTO sys_relationships
         (id, name, from_entity_id, from_field_id, to_entity_id, to_field_id, type)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.name ?? null,
        input.fromEntityId,
        input.fromFieldId,
        input.toEntityId,
        input.toFieldId,
        input.type,
      ]
    )

    return this.findById(id) as Promise<Relationship>
  }

  /**
   * Find a relationship by ID. Returns null if not found.
   */
  static async findById(id: string): Promise<Relationship | null> {
    const [rows] = await pool.query(
      'SELECT * FROM sys_relationships WHERE id = ?',
      [id]
    )
    const items = rows as any[]
    if (items.length === 0) return null
    return toCamelCaseRelationship(items[0])
  }

  /**
   * List all outgoing relationships from an entity.
   */
  static async findByFromEntityId(entityId: string): Promise<Relationship[]> {
    const [rows] = await pool.query(
      'SELECT * FROM sys_relationships WHERE from_entity_id = ? ORDER BY created_at ASC',
      [entityId]
    )
    return (rows as any[]).map(toCamelCaseRelationship)
  }

  /**
   * List all incoming relationships to an entity.
   */
  static async findByToEntityId(entityId: string): Promise<Relationship[]> {
    const [rows] = await pool.query(
      'SELECT * FROM sys_relationships WHERE to_entity_id = ? ORDER BY created_at ASC',
      [entityId]
    )
    return (rows as any[]).map(toCamelCaseRelationship)
  }

  /**
   * List all relationships for an entity (both incoming and outgoing).
   */
  static async findByEntityId(entityId: string): Promise<Relationship[]> {
    const [rows] = await pool.query(
      `SELECT * FROM sys_relationships
       WHERE from_entity_id = ? OR to_entity_id = ?
       ORDER BY created_at ASC`,
      [entityId, entityId]
    )
    return (rows as any[]).map(toCamelCaseRelationship)
  }

  /**
   * List all relationships for multiple entity IDs.
   */
  static async findByEntityIds(entityIds: string[]): Promise<Map<string, Relationship[]>> {
    if (entityIds.length === 0) return new Map()

    const placeholders = entityIds.map(() => '?').join(',')
    const [rows] = await pool.query(
      `SELECT * FROM sys_relationships
       WHERE from_entity_id IN (${placeholders}) OR to_entity_id IN (${placeholders})
       ORDER BY created_at ASC`,
      [...entityIds, ...entityIds]
    )

    const map = new Map<string, Relationship[]>()
    for (const row of rows as any[]) {
      const rel = toCamelCaseRelationship(row)
      for (const eid of [rel.fromEntityId, rel.toEntityId]) {
        if (entityIds.includes(eid)) {
          const existing = map.get(eid) ?? []
          existing.push(rel)
          map.set(eid, existing)
        }
      }
    }
    return map
  }

  /**
   * Update a relationship.
   */
  static async update(id: string, input: UpdateRelationshipInput): Promise<void> {
    const fields: string[] = []
    const values: any[] = []

    if (input.name !== undefined) {
      fields.push('name = ?')
      values.push(input.name || null)
    }
    if (input.fromEntityId !== undefined) {
      fields.push('from_entity_id = ?')
      values.push(input.fromEntityId)
    }
    if (input.fromFieldId !== undefined) {
      fields.push('from_field_id = ?')
      values.push(input.fromFieldId)
    }
    if (input.toEntityId !== undefined) {
      fields.push('to_entity_id = ?')
      values.push(input.toEntityId)
    }
    if (input.toFieldId !== undefined) {
      fields.push('to_field_id = ?')
      values.push(input.toFieldId)
    }
    if (input.type !== undefined) {
      fields.push('type = ?')
      values.push(input.type)
    }

    if (fields.length === 0) return

    values.push(id)
    await pool.query(
      `UPDATE sys_relationships SET ${fields.join(', ')} WHERE id = ?`,
      values
    )
  }

  /**
   * Delete a relationship by ID.
   */
  static async delete(id: string): Promise<void> {
    await pool.query('DELETE FROM sys_relationships WHERE id = ?', [id])
  }

  /**
   * Get all relationships across the system.
   */
  static async findAll(): Promise<Relationship[]> {
    const [rows] = await pool.query(
      'SELECT * FROM sys_relationships ORDER BY created_at ASC'
    )
    return (rows as any[]).map(toCamelCaseRelationship)
  }
}
