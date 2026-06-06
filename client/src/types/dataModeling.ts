// ── Data Modeling Type Definitions (Client) ────────────────────

export type FieldType =
  | 'TEXT'
  | 'LONG_TEXT'
  | 'NUMBER'
  | 'DECIMAL'
  | 'DATE'
  | 'TIME'
  | 'DATETIME'
  | 'BOOLEAN'
  | 'FILE'
  | 'IMAGE'
  | 'RELATIONSHIP'

export type RelationshipType = 'ONE_TO_MANY' | 'MANY_TO_ONE' | 'ONE_TO_ONE'

/** Entity definition (camelCase API shape) */
export interface Entity {
  id: string
  name: string
  displayName: string | null
  description: string | null
  options: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
  fields?: Field[]
  relationships?: Relationship[]
  fieldCount?: number
  relationshipCount?: number

  // UI-only state
  _x?: number
  _y?: number
  _selected?: boolean
}

/** Field definition */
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
  createdAt: string
  updatedAt: string

  // UI-only state
  _editing?: boolean
}

/** Relationship definition */
export interface Relationship {
  id: string
  name: string | null
  fromEntityId: string
  fromFieldId: string
  toEntityId: string
  toFieldId: string
  type: RelationshipType
  createdAt: string
  updatedAt: string
  fromEntity?: Entity
  toEntity?: Entity
  fromField?: Field
  toField?: Field
}

/** Field type option for select dropdowns */
export interface FieldTypeOption {
  label: string
  value: FieldType
  mysqlExample: string
}

export const FIELD_TYPE_OPTIONS: FieldTypeOption[] = [
  { label: '单行文本', value: 'TEXT', mysqlExample: 'VARCHAR(255)' },
  { label: '多行文本', value: 'LONG_TEXT', mysqlExample: 'TEXT' },
  { label: '整数', value: 'NUMBER', mysqlExample: 'INT' },
  { label: '小数', value: 'DECIMAL', mysqlExample: 'DECIMAL(10,2)' },
  { label: '日期', value: 'DATE', mysqlExample: 'DATE' },
  { label: '时间', value: 'TIME', mysqlExample: 'TIME' },
  { label: '日期时间', value: 'DATETIME', mysqlExample: 'DATETIME' },
  { label: '布尔值', value: 'BOOLEAN', mysqlExample: 'TINYINT(1)' },
  { label: '文件', value: 'FILE', mysqlExample: 'VARCHAR(500)' },
  { label: '图片', value: 'IMAGE', mysqlExample: 'VARCHAR(500)' },
  { label: '关联', value: 'RELATIONSHIP', mysqlExample: 'VARCHAR(32)' },
]

export const RELATIONSHIP_TYPE_OPTIONS: { label: string; value: RelationshipType }[] = [
  { label: '一对多', value: 'ONE_TO_MANY' },
  { label: '多对一', value: 'MANY_TO_ONE' },
  { label: '一对一', value: 'ONE_TO_ONE' },
]
