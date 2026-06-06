import api from './index'
import type { User, PaginatedResponse } from '../types'

export interface FetchUsersParams {
  page?: number
  pageSize?: number
  search?: string
}

export function fetchUsersApi(params: FetchUsersParams = {}) {
  return api.get<PaginatedResponse<User>>('/users', { params })
}

export function fetchUserApi(id: number) {
  return api.get<User>(`/users/${id}`)
}

export function createUserApi(data: Partial<User> & { password: string }) {
  return api.post<User>('/users', data)
}

export function updateUserApi(id: number, data: Partial<User> & { password?: string }) {
  return api.put(`/users/${id}`, data)
}

export function deleteUserApi(id: number) {
  return api.delete(`/users/${id}`)
}

export function fetchUserRolesApi(id: number) {
  return api.get<number[]>(`/users/${id}/roles`)
}

export function updateUserRolesApi(id: number, roleIds: number[]) {
  return api.put(`/users/${id}/roles`, { roleIds })
}
