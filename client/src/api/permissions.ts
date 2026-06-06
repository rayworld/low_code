import api from './index'
import type { Permission } from '../types'

export function fetchPermissionsApi() {
  return api.get<Permission[]>('/permissions')
}

export function createPermissionApi(data: Partial<Permission>) {
  return api.post<Permission>('/permissions', data)
}

export function updatePermissionApi(id: number, data: Partial<Permission>) {
  return api.put(`/permissions/${id}`, data)
}

export function deletePermissionApi(id: number) {
  return api.delete(`/permissions/${id}`)
}
