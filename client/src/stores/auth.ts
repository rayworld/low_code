import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { loginApi, getMeApi } from '../api/auth'
import type { User } from '../types'

function readToken(): string | null {
  return localStorage.getItem('token') || sessionStorage.getItem('token')
}

function readUser(): User | null {
  const raw = localStorage.getItem('user') || sessionStorage.getItem('user')
  if (!raw) return null
  try { return JSON.parse(raw) as User } catch { return null }
}

function saveSession(key: string, value: string, remember: boolean) {
  if (remember) {
    localStorage.setItem(key, value)
    sessionStorage.removeItem(key)
  } else {
    sessionStorage.setItem(key, value)
    localStorage.removeItem(key)
  }
}

function removeSession(key: string) {
  localStorage.removeItem(key)
  sessionStorage.removeItem(key)
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(readUser())
  const token = ref<string | null>(readToken())
  const loading = ref(false)
  const rememberMe = ref<'local' | 'session'>(!!localStorage.getItem('token') ? 'local' : 'session')

  const isLoggedIn = computed(() => !!token.value)

  const permissionCodes = computed<string[]>(() => {
    if (!user.value?.roles) return []
    const codes = new Set<string>()
    for (const role of user.value.roles) {
      if (role.permissions) {
        for (const p of role.permissions) {
          if (p.code) codes.add(p.code)
        }
      }
    }
    return Array.from(codes)
  })

  function hasPermission(code: string): boolean {
    if (permissionCodes.value.includes('*')) return true
    return permissionCodes.value.includes(code)
  }

  async function login(username: string, password: string, remember = true) {
    const res = await loginApi(username, password)
    token.value = res.data.token
    user.value = res.data.user
    rememberMe.value = remember ? 'local' : 'session'
    saveSession('token', res.data.token, remember)
    saveSession('user', JSON.stringify(res.data.user), remember)
  }

  async function fetchUser() {
    if (!token.value) return
    try {
      loading.value = true
      const res = await getMeApi()
      user.value = res.data
    } catch {
      logout()
    } finally {
      loading.value = false
    }
  }

  function logout() {
    token.value = null
    user.value = null
    removeSession('token')
    removeSession('user')
  }

  return {
    user,
    token,
    loading,
    isLoggedIn,
    permissionCodes,
    hasPermission,
    login,
    fetchUser,
    logout,
  }
})
