import pool from '../db.js'
import { EntityModel } from '../models/EntityModel.js'
import { FieldModel, computeMysqlType } from '../models/FieldModel.js'
import { RelationshipModel } from '../models/RelationshipModel.js'
import { syncEntitiesToDatabase } from './SchemaSyncService.js'

// ── Types ──────────────────────────────────────────────────────

export interface SaveModelInput {
  entities: SaveEntityInput[]
  relationships: SaveRelationshipInput[]
}

export interface SaveEntityInput {
  id?: string // existing ID for update
  name: string
  displayName?: string | null
  description?: string | null
  fields: SaveFieldInput[]
}

export interface SaveFieldInput {
  id?: string
  name: string
  displayName?: string | null
  type: string
  maxLength?: number | null
  precision?: number | null
  scale?: number | null
  isRequired?: boolean
  isUnique?: boolean
  defaultValue?: string | null
  description?: string | null
  sort?: number
}

export interface SaveRelationshipInput {
  id?: string
  name?: string | null
  fromEntityId: string
  fromFieldId: string
  toEntityId: string
  toFieldId: string
  type: string
}

export interface SaveModelResult {
  success: boolean
  message: string
  entities: number
  fields: number
  relationships: number
  dbTables: {
    created: string[]
    altered: string[]
    dropped: string[]
    errors: string[]
    operations: { type: string; table: string; sql: string; detail: string }[]
  }
}

// ── Supported field types for validation ──────────────────────

const SUPPORTED_TYPES = new Set([
  'TEXT', 'LONG_TEXT', 'NUMBER', 'DECIMAL', 'DATE', 'TIME',
  'DATETIME', 'BOOLEAN', 'FILE', 'IMAGE', 'RELATIONSHIP',
])

// ── Service ───────────────────────────────────────────────────

export class ModelService {
  /**
   * Save an entire model definition (all entities, fields, relationships)
   * and synchronize to database tables.
   */
  static async saveModel(input: SaveModelInput): Promise<SaveModelResult> {
    const { entities, relationships } = input

    // 1. Validate
    this.validateModel(entities, relationships)

    // 2. Persist metadata in a transaction
    const result = await this.persistMetadata(input)

    // 3. Sync to real database tables
    const dbTables = await syncEntitiesToDatabase(
      result.savedEntities as any,
      result.savedRelationships
    )

    const totalFields = result.savedEntities.reduce((s, e) => s + e.fields.length, 0)

    return {
      success: true,
      message: `模型保存成功 — ${result.savedEntities.length} 个实体，${totalFields} 个字段，${result.savedRelationships.length} 个关系`,
      entities: result.savedEntities.length,
      fields: totalFields,
      relationships: result.savedRelationships.length,
      dbTables,
    }
  }

  // ── Validation ──────────────────────────────────────────────

  static validateModel(
    entities: SaveEntityInput[],
    relationships: SaveRelationshipInput[]
  ): void {
    const errors: string[] = []
    const entityNames = new Set<string>()
    const entityIds = new Set<string>()

    // Check entities
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i]

      // Name required
      if (!e.name || !e.name.trim()) {
        errors.push(`第 ${i + 1} 个实体缺少名称`)
        continue
      }

      // Name format
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(e.name)) {
        errors.push(`实体「${e.name}」名称只能包含字母、数字和下划线`)
        continue
      }

      // Name uniqueness
      if (entityNames.has(e.name)) {
        errors.push(`实体名称「${e.name}」重复`)
        continue
      }
      entityNames.add(e.name)
      if (e.id) entityIds.add(e.id)

      // Validate fields
      if (!e.fields || e.fields.length === 0) {
        errors.push(`实体「${e.name}」至少需要一个字段`)
        continue
      }

      const fieldNames = new Set<string>()
      for (let j = 0; j < e.fields.length; j++) {
        const f = e.fields[j]

        if (!f.name || !f.name.trim()) {
          errors.push(`实体「${e.name}」第 ${j + 1} 个字段缺少名称`)
          continue
        }

        if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(f.name)) {
          errors.push(`实体「${e.name}」字段「${f.name}」名称格式错误`)
          continue
        }

        if (fieldNames.has(f.name)) {
          errors.push(`实体「${e.name}」字段名「${f.name}」重复`)
          continue
        }
        fieldNames.add(f.name)

        if (!SUPPORTED_TYPES.has(f.type)) {
          errors.push(`实体「${e.name}」字段「${f.name}」类型「${f.type}」不支持`)
          continue
        }

        if (f.type === 'DECIMAL') {
          const p = f.precision ?? 10
          const s = f.scale ?? 2
          if (p < 1 || p > 65) errors.push(`实体「${e.name}」字段「${f.name}」DECIMAL 精度范围 1-65`)
          if (s < 0 || s > 30) errors.push(`实体「${e.name}」字段「${f.name}」DECIMAL 小数位范围 0-30`)
          if (s > p) errors.push(`实体「${e.name}」字段「${f.name}」小数位不能大于总位数`)
        }
      }
    }

    // Validate relationships
    for (let i = 0; i < relationships.length; i++) {
      const r = relationships[i]

      if (!entityIds.has(r.fromEntityId)) {
        errors.push(`关系 ${i + 1} 的起始实体不存在`)
      }
      if (!entityIds.has(r.toEntityId)) {
        errors.push(`关系 ${i + 1} 的目标实体不存在`)
      }

      if (!['ONE_TO_MANY', 'MANY_TO_ONE', 'ONE_TO_ONE'].includes(r.type)) {
        errors.push(`关系 ${i + 1} 的类型无效`)
      }

      // Check that fromFieldId exists in fromEntity
      const fromEntity = entities.find((e) => e.id === r.fromEntityId)
      if (fromEntity && !fromEntity.fields.some((f) => f.id === r.fromFieldId || f.name === r.fromFieldId)) {
        errors.push(`关系 ${i + 1} 的起始字段在起始实体中不存在`)
      }

      const toEntity = entities.find((e) => e.id === r.toEntityId)
      if (toEntity && !toEntity.fields.some((f) => f.id === r.toFieldId || f.name === r.toFieldId)) {
        errors.push(`关系 ${i + 1} 的目标字段在目标实体中不存在`)
      }
    }

    if (errors.length > 0) {
      throw new Error(`校验失败:\n${errors.join('\n')}`)
    }
  }

  // ── Persist Metadata ────────────────────────────────────────

  static async persistMetadata(input: SaveModelInput): Promise<{
    savedEntities: { id: string; name: string; fields: any[] }[]
    savedRelationships: any[]
  }> {
    const { entities, relationships } = input
    const conn = await pool.getConnection()

    try {
      await conn.beginTransaction()

      const savedEntities: { id: string; name: string; displayName: string | null; fields: any[] }[] = []

      // Step 1: Save all entities
      for (const entity of entities) {
        let entityId: string

        if (entity.id) {
          // Update existing entity by ID
          await EntityModel.update(entity.id, {
            name: entity.name,
            displayName: entity.displayName || null,
            description: entity.description || null,
          })
          entityId = entity.id
        } else {
          // Try to find existing entity by name
          const existing = await EntityModel.findByName(entity.name)
          if (existing) {
            // Update existing entity by name
            await EntityModel.update(existing.id, {
              name: entity.name,
              displayName: entity.displayName || null,
              description: entity.description || null,
            })
            entityId = existing.id
          } else {
            // Create new entity
            const created = await EntityModel.create({
              name: entity.name,
              displayName: entity.displayName || null,
              description: entity.description || null,
            })
            entityId = created.id
          }
        }

        savedEntities.push({ id: entityId, name: entity.name, displayName: entity.displayName || null, fields: [] })
      }

      // Step 2: Save all fields (try to match by name if no ID)
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i]
        const savedEntity = savedEntities[i]!
        const existingFields = await FieldModel.findByEntityId(savedEntity.id)
        const fieldByName = new Map(existingFields.map((f) => [f.name, f]))

        const newFieldNames = new Set(entity.fields.map((f) => f.name))

        for (const field of entity.fields) {
          const existingField = field.id
            ? null
            : fieldByName.get(field.name) ?? null

          const targetId = field.id || existingField?.id || null

          if (targetId) {
            await FieldModel.update(targetId, {
              name: field.name,
              displayName: field.displayName || null,
              type: field.type as any,
              maxLength: field.maxLength ?? null,
              precision: field.precision ?? null,
              scale: field.scale ?? null,
              isRequired: field.isRequired ?? false,
              isUnique: field.isUnique ?? false,
              defaultValue: field.defaultValue ?? null,
              description: field.description ?? null,
              sort: field.sort ?? 0,
            })
            savedEntity.fields.push({ id: targetId, name: field.name })
          } else {
            const created = await FieldModel.create({
              entityId: savedEntity.id,
              name: field.name,
              displayName: field.displayName || null,
              type: field.type as any,
              maxLength: field.maxLength ?? null,
              precision: field.precision ?? null,
              scale: field.scale ?? null,
              isRequired: field.isRequired ?? false,
              isUnique: field.isUnique ?? false,
              defaultValue: field.defaultValue ?? null,
              description: field.description ?? null,
              sort: field.sort ?? 0,
            })
            savedEntity.fields.push({ id: created.id, name: created.name })
          }
        }

        // Delete orphaned fields that are no longer in the new definition
        for (const existingField of existingFields) {
          if (!newFieldNames.has(existingField.name)) {
            await FieldModel.delete(existingField.id)
          }
        }
      }

      // Step 3: Save relationships
      const savedRelationships: any[] = []
      for (const rel of relationships) {
        if (rel.id) {
          await RelationshipModel.update(rel.id, {
            name: rel.name ?? null,
            fromEntityId: rel.fromEntityId,
            fromFieldId: rel.fromFieldId,
            toEntityId: rel.toEntityId,
            toFieldId: rel.toFieldId,
            type: rel.type as any,
          })
          savedRelationships.push({
            id: rel.id,
            fromEntityId: rel.fromEntityId,
            fromFieldId: rel.fromFieldId,
            toEntityId: rel.toEntityId,
            toFieldId: rel.toFieldId,
          })
        } else {
          const created = await RelationshipModel.create({
            name: rel.name ?? null,
            fromEntityId: rel.fromEntityId,
            fromFieldId: rel.fromFieldId,
            toEntityId: rel.toEntityId,
            toFieldId: rel.toFieldId,
            type: rel.type as any,
          })
          savedRelationships.push({
            id: created.id,
            fromEntityId: created.fromEntityId,
            fromFieldId: created.fromFieldId,
            toEntityId: created.toEntityId,
            toFieldId: created.toFieldId,
          })
        }
      }

      await conn.commit()

      // Re-fetch full entities with fields for SchemaSync
      // Preserve displayName in the spread since savedEntities now contains it
      const savedEntitiesWithFields = await Promise.all(
        savedEntities.map(async (se) => {
          const fields = await FieldModel.findByEntityId(se.id)
          return { ...se, fields: fields.map((f: any) => ({ ...f, type: f.type, mysqlType: f.mysqlType || undefined })) }
        })
      )

      return {
        savedEntities: savedEntitiesWithFields,
        savedRelationships,
      }
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }
  }
}
