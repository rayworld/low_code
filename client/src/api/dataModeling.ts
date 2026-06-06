import api from './index'

// ── Entity API ───────────────────────────────────────────────────

export function fetchEntityList() {
  return api.get<any[]>('/data-modeling/entities')
}

export function fetchEntityDetail(id: string) {
  return api.get<any>(`/data-modeling/entities/${id}`)
}

export function createEntity(data: {
  name: string
  displayName?: string | null
  description?: string | null
}) {
  return api.post<any>('/data-modeling/entities', data)
}

export function updateEntity(id: string, data: Record<string, any>) {
  return api.put<any>(`/data-modeling/entities/${id}`, data)
}

export function deleteEntity(id: string) {
  return api.delete(`/data-modeling/entities/${id}`)
}

// ── Field API ────────────────────────────────────────────────────

export function fetchFields(entityId: string) {
  return api.get<any[]>(`/data-modeling/entities/${entityId}/fields`)
}

export function createField(
  entityId: string,
  data: {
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
) {
  return api.post<any>(`/data-modeling/entities/${entityId}/fields`, data)
}

export function updateField(id: string, data: Record<string, any>) {
  return api.put<any>(`/data-modeling/fields/${id}`, data)
}

export function deleteField(id: string) {
  return api.delete(`/data-modeling/fields/${id}`)
}

// ── Relationship API ─────────────────────────────────────────────

export function fetchRelationships(entityId?: string) {
  if (entityId) {
    return api.get<any[]>(`/data-modeling/entities/${entityId}/relationships`)
  }
  return api.get<any[]>('/data-modeling/relationships')
}

export function createRelationship(data: {
  name?: string | null
  fromEntityId: string
  fromFieldId: string
  toEntityId: string
  toFieldId: string
  type: string
}) {
  return api.post<any>('/data-modeling/relationships', data)
}

export function deleteRelationship(id: string) {
  return api.delete(`/data-modeling/relationships/${id}`)
}
