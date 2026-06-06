import api from './index'
import type { Role } from '../types'

export function fetchRolesApi() {
  return api.get<Role[]>('/roles')
}

export function createRoleApi(data: Partial<Role>) {
  return api.post<Role>('/roles', data)
}

export function updateRoleApi(id: number, data: Partial<Role>) {
  return api.put(`/roles/${id}`, data)
}

export function deleteRoleApi(id: number) {
  return api.delete(`/roles/${id}`)
}

export function fetchRolePermissionsApi(id: number) {
  return api.get<number[]>(`/roles/${id}/permissions`)
}

export function updateRolePermissionsApi(id: number, permissionIds: number[]) {
  return api.put(`/roles/${id}/permissions`, { permissionIds })
}
