// ── Data Modeling Type Definitions ──────────────────────────────

/**
 * Supported abstract field types in the data modeling layer.
 * Each type maps to a concrete MySQL column type.
 */
export const FIELD_TYPES = [
  'TEXT',
  'LONG_TEXT',
  'NUMBER',
  'DECIMAL',
  'DATE',
  'TIME',
  'DATETIME',
  'BOOLEAN',
  'FILE',
  'IMAGE',
  'RELATIONSHIP',
] as const

export type FieldType = (typeof FIELD_TYPES)[number]

/** Relationship cardinality types */
export const RELATIONSHIP_TYPES = ['ONE_TO_MANY', 'MANY_TO_ONE', 'ONE_TO_ONE'] as const
export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number]

// ── Row shapes returned by the DB ───────────────────────────────

export interface EntityRow {
  id: string
  name: string
  display_name: string | null
  description: string | null
  options: string | null // JSON string from MySQL
  created_at: Date
  updated_at: Date
}

export interface FieldRow {
  id: string
  entity_id: string
  name: string
  display_name: string | null
  type: FieldType
  mysql_type: string | null
  max_length: number | null
  precision: number | null
  scale: number | null
  is_required: boolean | number
  is_unique: boolean | number
  default_value: string | null
  description: string | null
  sort: number
  created_at: Date
  updated_at: Date
}

export interface RelationshipRow {
  id: string
  name: string | null
  from_entity_id: string
  from_field_id: string
  to_entity_id: string
  to_field_id: string
  type: RelationshipType
  created_at: Date
  updated_at: Date
}

// ── API-facing shapes (camelCase) ───────────────────────────────

export interface Entity {
  id: string
  name: string
  displayName: string | null
  description: string | null
  options: Record<string, unknown> | null
  createdAt: Date
  updatedAt: Date
  fields?: Field[]
  fromRelationships?: Relationship[]
  toRelationships?: Relationship[]
}

export interface Field {
  id: string
  entityId: string
  name: string
  displayName: string | null
  type: FieldType
  mysqlType: string | null
  maxLength: number | null
  precision: number | null
  scale: number | null
  isRequired: boolean
  isUnique: boolean
  defaultValue: string | null
  description: string | null
  sort: number
  createdAt: Date
  updatedAt: Date
}

export interface Relationship {
  id: string
  name: string | null
  fromEntityId: string
  fromFieldId: string
  toEntityId: string
  toFieldId: string
  type: RelationshipType
  createdAt: Date
  updatedAt: Date
  fromEntity?: Entity
  toEntity?: Entity
  fromField?: Field
  toField?: Field
}

// ── Mappers (snake_case row → camelCase API) ────────────────────

export function toCamelCaseEntity(row: EntityRow): Entity {
  return {
    id: row.id,
    name: row.name,
    displayName: row.display_name,
    description: row.description,
    options: row.options ? (JSON.parse(row.options) as Record<string, unknown>) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toCamelCaseField(row: FieldRow): Field {
  return {
    id: row.id,
    entityId: row.entity_id,
    name: row.name,
    displayName: row.display_name,
    type: row.type,
    mysqlType: row.mysql_type,
    maxLength: row.max_length,
    precision: row.precision,
    scale: row.scale,
    isRequired: !!row.is_required,
    isUnique: !!row.is_unique,
    defaultValue: row.default_value,
    description: row.description,
    sort: row.sort,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toCamelCaseRelationship(row: RelationshipRow): Relationship {
  return {
    id: row.id,
    name: row.name,
    fromEntityId: row.from_entity_id,
    fromFieldId: row.from_field_id,
    toEntityId: row.to_entity_id,
    toFieldId: row.to_field_id,
    type: row.type,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
