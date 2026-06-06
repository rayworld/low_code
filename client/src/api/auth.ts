import api from './index'
import type { AuthResponse, User } from '../types'

export function loginApi(username: string, password: string) {
  return api.post<AuthResponse>('/auth/login', { username, password })
}

export function registerApi(
  username: string,
  password: string,
  displayName?: string
) {
  return api.post<AuthResponse>('/auth/register', {
    username,
    password,
    displayName,
  })
}

export function getMeApi() {
  return api.get<User>('/auth/me')
}
