import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import {
  fetchEntityList,
  fetchEntityDetail,
  createEntity,
  updateEntity,
  deleteEntity,
  createField,
  updateField,
  deleteField,
  fetchRelationships,
  createRelationship,
  deleteRelationship,
} from '../api/dataModeling'
import type {
  Entity,
  Field,
  Relationship,
  FieldType,
  RelationshipType,
} from '../types/dataModeling'

export const useDataModelingStore = defineStore('dataModeling', () => {
  // ── State ──────────────────────────────────────────────────────

  const entities = ref<Entity[]>([])
  const loading = ref(false)
  const saving = ref(false)
  const selectedEntityId = ref<string | null>(null)
  const selectedFieldId = ref<string | null>(null)
  const editingRelationship = ref<Relationship | null>(null)

  // ── Getters ────────────────────────────────────────────────────

  const selectedEntity = computed(() => {
    if (!selectedEntityId.value) return null
    return entities.value.find((e) => e.id === selectedEntityId.value) ?? null
  })

  const selectedField = computed(() => {
    if (!selectedFieldId.value || !selectedEntity.value?.fields) return null
    return selectedEntity.value.fields.find((f) => f.id === selectedFieldId.value) ?? null
  })

  const entityOptions = computed(() =>
    entities.value.map((e) => ({
      label: e.displayName || e.name,
      value: e.id,
    }))
  )

  // ── Actions ────────────────────────────────────────────────────

  async function loadEntities() {
    loading.value = true
    try {
      const res = await fetchEntityList()
      // Load full details for each entity
      const details = await Promise.all(
        res.data.map((e: Entity) => fetchEntityDetail(e.id).then((r) => r.data))
      )
      entities.value = details
    } catch {
      entities.value = []
    } finally {
      loading.value = false
    }
  }

  function selectEntity(id: string | null) {
    selectedEntityId.value = id
    selectedFieldId.value = null
    editingRelationship.value = null
  }

  function selectField(id: string | null) {
    selectedFieldId.value = id
    editingRelationship.value = null
  }

  function selectRelationship(rel: Relationship | null) {
    editingRelationship.value = rel
    selectedFieldId.value = null
  }

  async function addEntity(name: string, displayName?: string) {
    try {
      const res = await createEntity({
        name,
        displayName: displayName || name,
        description: null,
      })
      const detail = await fetchEntityDetail(res.data.id).then((r) => r.data)
      entities.value.push(detail)
      selectEntity(detail.id)
      ElMessage.success(`实体「${detail.displayName || detail.name}」已创建`)
      return detail
    } catch {
      return null
    }
  }

  async function saveEntity(id: string, data: Partial<Entity>) {
    try {
      await updateEntity(id, data)
      const idx = entities.value.findIndex((e) => e.id === id)
      if (idx !== -1) {
        entities.value[idx] = { ...entities.value[idx], ...data }
      }
      ElMessage.success('实体已更新')
    } catch {
      // handled by interceptor
    }
  }

  async function removeEntity(id: string) {
    try {
      await deleteEntity(id)
      entities.value = entities.value.filter((e) => e.id !== id)
      if (selectedEntityId.value === id) {
        selectedEntityId.value = null
      }
      ElMessage.success('实体已删除')
    } catch {
      // handled by interceptor
    }
  }

  async function addField(entityId: string, fieldData: {
    name: string
    type: FieldType
    displayName?: string
    isRequired?: boolean
    isUnique?: boolean
    maxLength?: number | null
    precision?: number | null
    scale?: number | null
    defaultValue?: string | null
  }) {
    try {
      const res = await createField(entityId, {
        ...fieldData,
        displayName: fieldData.displayName || fieldData.name,
        maxLength: fieldData.maxLength ?? null,
        precision: fieldData.precision ?? null,
        scale: fieldData.scale ?? null,
        defaultValue: fieldData.defaultValue ?? null,
        sort: selectedEntity.value?.fields?.length ?? 0,
      })
      const entity = entities.value.find((e) => e.id === entityId)
      if (entity) {
        if (!entity.fields) entity.fields = []
        entity.fields.push(res.data)
      }
      selectField(res.data.id)
      ElMessage.success(`字段「${res.data.name}」已添加`)
      return res.data
    } catch {
      return null
    }
  }

  async function saveField(fieldId: string, data: Partial<Field>) {
    try {
      await updateField(fieldId, data)
      for (const entity of entities.value) {
        if (!entity.fields) continue
        const idx = entity.fields.findIndex((f) => f.id === fieldId)
        if (idx !== -1) {
          entity.fields[idx] = { ...entity.fields[idx], ...data }
          break
        }
      }
      ElMessage.success('字段已更新')
    } catch {
      // handled by interceptor
    }
  }

  async function removeField(fieldId: string) {
    try {
      await deleteField(fieldId)
      for (const entity of entities.value) {
        if (!entity.fields) continue
        entity.fields = entity.fields.filter((f) => f.id !== fieldId)
      }
      if (selectedFieldId.value === fieldId) {
        selectedFieldId.value = null
      }
      ElMessage.success('字段已删除')
    } catch {
      // handled by interceptor
    }
  }

  async function addRelationship(data: {
    name?: string
    fromEntityId: string
    fromFieldId: string
    toEntityId: string
    toFieldId: string
    type: RelationshipType
  }) {
    try {
      const res = await createRelationship(data)
      ElMessage.success('关系已创建')
      // Reload entity details to refresh relationships
      await loadEntities()
      return res.data
    } catch {
      return null
    }
  }

  async function removeRelationship(id: string) {
    try {
      await deleteRelationship(id)
      if (editingRelationship.value?.id === id) {
        editingRelationship.value = null
      }
      ElMessage.success('关系已删除')
      await loadEntities()
    } catch {
      // handled by interceptor
    }
  }

  // Canvas state
  const canvasOffset = ref({ x: 0, y: 0 })

  function moveEntity(id: string, x: number, y: number) {
    const entity = entities.value.find((e) => e.id === id)
    if (entity) {
      entity._x = x
      entity._y = y
    }
  }

  return {
    // State
    entities,
    loading,
    saving,
    selectedEntityId,
    selectedFieldId,
    editingRelationship,
    canvasOffset,

    // Getters
    selectedEntity,
    selectedField,
    entityOptions,

    // Actions
    loadEntities,
    selectEntity,
    selectField,
    selectRelationship,
    addEntity,
    saveEntity,
    removeEntity,
    addField,
    saveField,
    removeField,
    addRelationship,
    removeRelationship,
    moveEntity,
  }
})
