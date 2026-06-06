import pool from '../db.js'
import { generateId } from '../utils/idgen.js'
import {
  Field,
  FieldType,
  toCamelCaseField,
  FIELD_TYPES,
} from '../types/dataModeling.js'

export interface CreateFieldInput {
  entityId: string
  name: string
  displayName?: string | null
  type: FieldType
  maxLength?: number | null
  precision?: number | null
  scale?: number | null
  isRequired?: boolean
  isUnique?: boolean
  defaultValue?: string | null
  description?: string | null
  sort?: number
}

export interface UpdateFieldInput {
  name?: string
  displayName?: string | null
  type?: FieldType
  maxLength?: number | null
  precision?: number | null
  scale?: number | null
  isRequired?: boolean
  isUnique?: boolean
  defaultValue?: string | null
  description?: string | null
  sort?: number
}

/**
 * Default MySQL column type for each abstract field type.
 */
const DEFAULT_MYSQL_TYPES: Record<FieldType, string> = {
  TEXT: 'VARCHAR(255)',
  LONG_TEXT: 'TEXT',
  NUMBER: 'INT',
  DECIMAL: 'DECIMAL(10,2)',
  DATE: 'DATE',
  TIME: 'TIME',
  DATETIME: 'DATETIME',
  BOOLEAN: 'TINYINT(1)',
  FILE: 'VARCHAR(500)',
  IMAGE: 'VARCHAR(500)',
  RELATIONSHIP: 'VARCHAR(32)',
}

/**
 * Compute the MySQL column type from an abstract field type + constraints.
 */
export function computeMysqlType(input: {
  type: FieldType
  maxLength?: number | null
  precision?: number | null
  scale?: number | null
}): string {
  switch (input.type) {
    case 'TEXT':
      if (input.maxLength) {
        if (input.maxLength <= 255) return `VARCHAR(${input.maxLength})`
        if (input.maxLength <= 65535) return 'TEXT'
        if (input.maxLength <= 16777215) return 'MEDIUMTEXT'
        return 'LONGTEXT'
      }
      return 'VARCHAR(255)'

    case 'NUMBER':
      if (input.maxLength) {
        if (input.maxLength <= 4) return 'TINYINT'
        if (input.maxLength <= 6) return 'SMALLINT'
        if (input.maxLength <= 9) return 'MEDIUMINT'
        if (input.maxLength <= 11) return 'INT'
        return 'BIGINT'
      }
      return 'INT'

    case 'DECIMAL': {
      const p = Math.max(1, Math.min(65, input.precision ?? 10))
      const s = Math.max(0, Math.min(30, input.scale ?? 2))
      return `DECIMAL(${p},${s})`
    }

    default:
      return DEFAULT_MYSQL_TYPES[input.type] ?? 'VARCHAR(255)'
  }
}

export class FieldModel {
  /**
   * Create a new field on an entity.
   */
  static async create(input: CreateFieldInput): Promise<Field> {
    const id = generateId()
    const mysqlType = computeMysqlType(input)

    await pool.query(
      `INSERT INTO sys_fields
         (id, entity_id, name, display_name, type, mysql_type,
          max_length, \`precision\`, scale, is_required, is_unique,
          default_value, description, sort)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.entityId,
        input.name,
        input.displayName ?? null,
        input.type,
        mysqlType,
        input.maxLength ?? null,
        input.precision ?? null,
        input.scale ?? null,
        input.isRequired ? 1 : 0,
        input.isUnique ? 1 : 0,
        input.defaultValue ?? null,
        input.description ?? null,
        input.sort ?? 0,
      ]
    )

    return this.findById(id) as Promise<Field>
  }

  /**
   * Find a field by ID. Returns null if not found.
   */
  static async findById(id: string): Promise<Field | null> {
    const [rows] = await pool.query('SELECT * FROM sys_fields WHERE id = ?', [id])
    const items = rows as any[]
    if (items.length === 0) return null
    return toCamelCaseField(items[0])
  }

  /**
   * List all fields belonging to an entity, ordered by sort.
   */
  static async findByEntityId(entityId: string): Promise<Field[]> {
    const [rows] = await pool.query(
      'SELECT * FROM sys_fields WHERE entity_id = ? ORDER BY sort ASC, created_at ASC',
      [entityId]
    )
    return (rows as any[]).map(toCamelCaseField)
  }

  /**
   * List all fields for multiple entity IDs, keyed by entity_id.
   */
  static async findByEntityIds(entityIds: string[]): Promise<Map<string, Field[]>> {
    if (entityIds.length === 0) return new Map()

    const placeholders = entityIds.map(() => '?').join(',')
    const [rows] = await pool.query(
      `SELECT * FROM sys_fields WHERE entity_id IN (${placeholders}) ORDER BY sort ASC, created_at ASC`,
      entityIds
    )

    const map = new Map<string, Field[]>()
    for (const row of rows as any[]) {
      const field = toCamelCaseField(row)
      const existing = map.get(field.entityId) ?? []
      existing.push(field)
      map.set(field.entityId, existing)
    }
    return map
  }

  /**
   * Update a field.
   */
  static async update(id: string, input: UpdateFieldInput): Promise<void> {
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
    if (input.type !== undefined) {
      fields.push('type = ?')
      fields.push('mysql_type = ?')
      values.push(input.type, computeMysqlType(input as any))
    }
    if (input.maxLength !== undefined) {
      fields.push('max_length = ?')
      values.push(input.maxLength)
    }
    if (input.precision !== undefined) {
      fields.push('\`precision\` = ?')
      values.push(input.precision)
    }
    if (input.scale !== undefined) {
      fields.push('scale = ?')
      values.push(input.scale)
    }
    if (input.isRequired !== undefined) {
      fields.push('is_required = ?')
      values.push(input.isRequired ? 1 : 0)
    }
    if (input.isUnique !== undefined) {
      fields.push('is_unique = ?')
      values.push(input.isUnique ? 1 : 0)
    }
    if (input.defaultValue !== undefined) {
      fields.push('default_value = ?')
      values.push(input.defaultValue || null)
    }
    if (input.description !== undefined) {
      fields.push('description = ?')
      values.push(input.description || null)
    }
    if (input.sort !== undefined) {
      fields.push('sort = ?')
      values.push(input.sort)
    }

    if (fields.length === 0) return

    values.push(id)
    await pool.query(
      `UPDATE sys_fields SET ${fields.join(', ')} WHERE id = ?`,
      values
    )
  }

  /**
   * Delete a field by ID.
   */
  static async delete(id: string): Promise<void> {
    await pool.query('DELETE FROM sys_fields WHERE id = ?', [id])
  }

  /**
   * Check if a field name already exists within an entity.
   */
  static async nameExistsInEntity(
    entityId: string,
    name: string,
    excludeId?: string
  ): Promise<boolean> {
    if (excludeId) {
      const [rows] = await pool.query(
        'SELECT id FROM sys_fields WHERE entity_id = ? AND name = ? AND id != ?',
        [entityId, name, excludeId]
      )
      return (rows as any[]).length > 0
    }
    const [rows] = await pool.query(
      'SELECT id FROM sys_fields WHERE entity_id = ? AND name = ?',
      [entityId, name]
    )
    return (rows as any[]).length > 0
  }
}
