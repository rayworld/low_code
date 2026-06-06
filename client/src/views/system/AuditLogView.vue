<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../../api'

interface AuditLog {
  id: number
  user_id: number
  username: string
  action: string
  resource: string
  resource_id: number | null
  detail: string | null
  created_at: string
}

const logs = ref<AuditLog[]>([])
const total = ref(0)
const loading = ref(false)
const currentPage = ref(1)
const pageSize = ref(20)
const selectedIds = ref<number[]>([])

const filters = reactive({
  username: '',
  dateFrom: '',
  dateTo: '',
  action: '',
  resource: '',
})

const actionOptions = [
  { label: '全部', value: '' },
  { label: 'CREATE', value: 'CREATE' },
  { label: 'UPDATE', value: 'UPDATE' },
  { label: 'DELETE', value: 'DELETE' },
]

const resourceOptions = [
  { label: '全部', value: '' },
  { label: '用户', value: 'users' },
  { label: '角色', value: 'roles' },
  { label: '权限', value: 'permissions' },
  { label: '角色权限', value: 'roles:permissions' },
]

let searchTimer: ReturnType<typeof setTimeout> | null = null

// Auto-search when filters change (debounced for text input)
watch(
  () => [filters.action, filters.resource, filters.dateFrom, filters.dateTo],
  () => {
    currentPage.value = 1
    fetchData()
  }
)

watch(
  () => filters.username,
  () => {
    currentPage.value = 1
    if (searchTimer) clearTimeout(searchTimer)
    searchTimer = setTimeout(() => fetchData(), 300)
  }
)

async function fetchData() {
  loading.value = true
  try {
    const params: any = {
      page: currentPage.value,
      pageSize: pageSize.value,
    }
    if (filters.username) params.username = filters.username
    if (filters.dateFrom) params.dateFrom = filters.dateFrom
    if (filters.dateTo) params.dateTo = filters.dateTo
    if (filters.action) params.action = filters.action
    if (filters.resource) params.resource = filters.resource

    const res = await api.get('/audit-logs', { params })
    logs.value = res.data.rows
    total.value = res.data.total
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  filters.username = ''
  filters.dateFrom = ''
  filters.dateTo = ''
  filters.action = ''
  filters.resource = ''
  currentPage.value = 1
  fetchData()
}

async function handleDelete() {
  if (selectedIds.value.length === 0) {
    ElMessage.warning('请选择要删除的日志')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedIds.value.length} 条日志吗？`,
      '确认',
      { type: 'warning' }
    )
    await api.delete('/audit-logs', {
      params: { ids: selectedIds.value.join(',') },
    })
    ElMessage.success('日志已删除')
    selectedIds.value = []
    await fetchData()
  } catch {
    // cancelled
  }
}

function handleExport() {
  if (logs.value.length === 0) {
    ElMessage.warning('没有可导出的数据')
    return
  }

  // Build CSV content
  const headers = ['ID', '用户', '操作', '资源', '资源ID', '详情', '时间']
  const rows = logs.value.map((log) => [
    log.id,
    log.username,
    log.action,
    log.resource,
    log.resource_id ?? '',
    formatDetailLine(log.detail),
    formatTime(log.created_at),
  ])

  const BOM = '﻿'
  const csvContent =
    BOM +
    [headers.join(','), ...rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))].join(
      '\n'
    )

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `审计日志_${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function formatDetail(detail: string | null): string {
  if (!detail) return '-'
  try {
    const obj = JSON.parse(detail)
    return JSON.stringify(obj, null, 1)
  } catch {
    return detail
  }
}

function formatDetailLine(detail: string | null): string {
  if (!detail) return '-'
  try {
    const obj = JSON.parse(detail)
    return Object.entries(obj)
      .map(([k, v]) => k + ': ' + v)
      .join(', ')
  } catch {
    return detail
  }
}

function formatTime(dt: string): string {
  if (!dt) return '-'
  const d = new Date(dt)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const actionTagType = (action: string) => {
  switch (action) {
    case 'CREATE':
      return 'success'
    case 'UPDATE':
      return 'warning'
    case 'DELETE':
      return 'danger'
    default:
      return 'info'
  }
}

onMounted(() => {
  fetchData()
})
</script>

<template>
  <el-card>
    <template #header>
      <div style="display: flex; flex-direction: column; gap: 10px">
        <div style="font-weight: bold; font-size: 16px">审计日志</div>
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
          <el-button
            type="danger"
            size="small"
            :disabled="selectedIds.length === 0"
            @click="handleDelete"
          >
            <el-icon><Delete /></el-icon>
            删除
          </el-button>
          <el-button type="success" size="small" @click="handleExport">
            <el-icon><Download /></el-icon>
            导出
          </el-button>
          <el-input
            v-model="filters.username"
            placeholder="用户名"
            clearable
            style="width: 140px"
            size="small"
          />
          <el-select v-model="filters.action" placeholder="操作类型" clearable style="width: 120px" size="small">
            <el-option v-for="opt in actionOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
          </el-select>
          <el-select v-model="filters.resource" placeholder="资源类型" clearable style="width: 120px" size="small">
            <el-option v-for="opt in resourceOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
          </el-select>
          <el-date-picker
            v-model="filters.dateFrom"
            type="date"
            placeholder="开始日期"
            value-format="YYYY-MM-DD"
            style="width: 140px"
            size="small"
          />
          <el-date-picker
            v-model="filters.dateTo"
            type="date"
            placeholder="结束日期"
            value-format="YYYY-MM-DD"
            style="width: 140px"
            size="small"
          />
          <el-button size="small" @click="resetFilters">重置</el-button>
        </div>
      </div>
    </template>

    <el-table
      :data="logs"
      border
      stripe
      v-loading="loading"
      max-height="600"
      @selection-change="(val: any[]) => selectedIds = val.map((v) => v.id)"
    >
      <el-table-column type="selection" width="45" />
      <el-table-column prop="username" label="用户" width="100" />
      <el-table-column label="操作" width="100">
        <template #default="{ row }">
          <el-tag :type="actionTagType(row.action)" size="small">{{ row.action }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="资源" width="130">
        <template #default="{ row }">
          {{ row.resource }}<span v-if="row.resource_id"> #{{ row.resource_id }}</span>
        </template>
      </el-table-column>
      <el-table-column label="详情" min-width="300">
        <template #default="{ row }">
          <el-tooltip placement="top" :hide-after="0" :show-after="300">
            <template #content>
              <span style="font-size: 12px; font-family: monospace; white-space: pre-wrap;">{{ formatDetail(row.detail) }}</span>
            </template>
            <span style="font-size: 12px; font-family: monospace; white-space: pre-wrap; cursor: help;">
              {{ formatDetailLine(row.detail).substring(0, 20) }}{{ formatDetailLine(row.detail).length > 20 ? '...' : '' }}
            </span>
          </el-tooltip>
        </template>
      </el-table-column>
      <el-table-column label="时间" width="170">
        <template #default="{ row }">
          {{ formatTime(row.created_at) }}
        </template>
      </el-table-column>
    </el-table>

    <div style="display: flex; justify-content: flex-end; margin-top: 16px">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        @current-change="fetchData"
        @size-change="fetchData"
      />
    </div>
  </el-card>
</template>
