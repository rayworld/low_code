export interface Permission {
  id: number
  name: string
  code: string
  type: 'menu' | 'button'
  parentId?: number | null
  parent_id?: number | null
  icon?: string | null
  sort: number
  children?: Permission[]
  created_at?: string
  updated_at?: string
}

export interface Role {
  id: number
  name: string
  code: string
  description?: string
  status: number
  permissions?: { id: number; code: string }[]
  user_count?: number
  created_at?: string
}

export interface User {
  id: number
  username: string
  displayName?: string
  email?: string
  status: number
  roles?: Role[]
  roleIds?: number[]
  created_at?: string
}

export interface AuthResponse {
  token: string
  user: User
}

export interface ApiError {
  error: string
}

export interface PaginatedResponse<T> {
  rows: T[]
  total: number
  page: number
  pageSize: number
}
