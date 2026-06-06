<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../../api'

interface DbConnection {
  id: number
  name: string
  db_type: string
  host: string | null
  port: number | null
  username: string | null
  database_name: string | null
  status: number
  created_at: string
  updated_at: string
}

const loading = ref(false)
const list = ref<DbConnection[]>([])
const dialogVisible = ref(false)
const dialogTitle = ref('')
const isEdit = ref(false)
const editId = ref<number | null>(null)
const formRef = ref()
const testing = ref(false)

const search = ref('')
const currentPage = ref(1)
const pageSize = ref(10)
const selectedIds = ref<number[]>([])

const dbTypeOptions = [
  { label: 'MySQL', value: 'mysql' },
  { label: 'PostgreSQL', value: 'postgresql' },
  { label: 'SQL Server', value: 'mssql' },
  { label: 'Oracle', value: 'oracle' },
  { label: 'SQLite', value: 'sqlite' },
]

const form = reactive({
  name: '',
  db_type: 'mysql' as string,
  host: 'localhost',
  port: null as number | null,
  username: '',
  password: '',
  database_name: '',
  status: 1,
})

const formRules = {
  name: [{ required: true, message: '请输入连接名称', trigger: 'blur' }],
  db_type: [{ required: true, message: '请选择数据库类型', trigger: 'change' }],
}

function getDefaultPort(dbType: string): number | null {
  const portMap: Record<string, number> = {
    mysql: 3306,
    postgresql: 5432,
    mssql: 1433,
    oracle: 1521,
    sqlite: 0,
  }
  return portMap[dbType] ?? null
}

function onDbTypeChange(val: string) {
  if (!form.port || form.port === 0 || !isEdit.value) {
    form.port = getDefaultPort(val)
  }
}

function resetForm() {
  form.name = ''
  form.db_type = 'mysql'
  form.host = 'localhost'
  form.port = 3306
  form.username = ''
  form.password = ''
  form.database_name = ''
  form.status = 1
}

const filteredList = computed(() => {
  if (!search.value) return list.value
  const q = search.value.toLowerCase()
  return list.value.filter(
    (r) =>
      r.name.toLowerCase().includes(q) ||
      (r.host && r.host.toLowerCase().includes(q)) ||
      (r.database_name && r.database_name.toLowerCase().includes(q))
  )
})

const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredList.value.slice(start, start + pageSize.value)
})

watch([search, pageSize], () => {
  currentPage.value = 1
})

async function fetchData() {
  loading.value = true
  try {
    const res = await api.get('/db-connections')
    list.value = res.data
  } finally {
    loading.value = false
  }
}

function openCreate() {
  resetForm()
  isEdit.value = false
  editId.value = null
  dialogTitle.value = '新建数据库连接'
  dialogVisible.value = true
}

function handleEditSelected() {
  if (selectedIds.value.length === 1) {
    const row = list.value.find((r) => r.id === selectedIds.value[0])
    if (row) openEdit(row)
  }
}

function openEdit(row: DbConnection) {
  isEdit.value = true
  editId.value = row.id
  form.name = row.name
  form.db_type = row.db_type
  form.host = row.host || ''
  form.port = row.port || getDefaultPort(row.db_type)
  form.username = row.username || ''
  form.password = '' // Never pre-fill password
  form.database_name = row.database_name || ''
  form.status = row.status
  dialogTitle.value = '编辑数据库连接'
  dialogVisible.value = true
}

async function handleSave() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  try {
    const payload = { ...form }
    // Don't send 0 for sqlite port
    if (payload.db_type === 'sqlite') payload.port = null

    if (isEdit.value && editId.value) {
      await api.put(`/db-connections/${editId.value}`, payload)
      ElMessage.success('连接已更新')
    } else {
      await api.post('/db-connections', payload)
      ElMessage.success('连接已创建')
    }
    dialogVisible.value = false
    await fetchData()
  } catch {
    // handled by interceptor
  }
}

async function handleBatchDelete() {
  if (selectedIds.value.length === 0) {
    ElMessage.warning('请选择要删除的连接')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedIds.value.length} 个连接吗？`,
      '确认删除',
      { type: 'warning' }
    )
    for (const id of selectedIds.value) {
      await api.delete(`/db-connections/${id}`)
    }
    ElMessage.success('连接已删除')
    selectedIds.value = []
    await fetchData()
  } catch {
    // cancelled
  }
}

async function handleTestSelected() {
  if (selectedIds.value.length !== 1) return
  const row = list.value.find((r) => r.id === selectedIds.value[0])
  if (!row) return
  testing.value = true
  try {
    const res = await api.post(`/db-connections/${row.id}/test`)
    const { success, message } = res.data
    if (success) {
      ElMessage.success(message || '连接成功')
    } else {
      ElMessage.error(message || '连接失败')
    }
  } catch {
    ElMessage.error('测试连接失败')
  } finally {
    testing.value = false
  }
}

function getDbTypeLabel(val: string): string {
  const opt = dbTypeOptions.find((o) => o.value === val)
  return opt?.label ?? val
}

onMounted(() => { fetchData() })
</script>

<template>
  <el-card>
    <template #header>
      <div style="display: flex; flex-direction: column; gap: 10px">
        <div style="font-weight: bold; font-size: 16px">数据库连接</div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px">
          <div style="display: flex; align-items: center; gap: 8px">
            <el-button type="primary" size="small" @click="openCreate">
              <el-icon><Plus /></el-icon>
              新建
            </el-button>
            <el-button
              type="warning"
              size="small"
              :disabled="selectedIds.length !== 1"
              @click="handleEditSelected"
            >
              <el-icon><Edit /></el-icon>
              编辑
            </el-button>
            <el-button
              type="success"
              size="small"
              :disabled="selectedIds.length !== 1"
              :loading="testing"
              @click="handleTestSelected"
            >
              <el-icon><Connection /></el-icon>
              测试
            </el-button>
            <el-button
              type="danger"
              size="small"
              :disabled="selectedIds.length === 0"
              @click="handleBatchDelete"
            >
              <el-icon><Delete /></el-icon>
              删除
            </el-button>
          </div>
          <el-input
            v-model="search"
            placeholder="搜索连接名称/地址/数据库名..."
            clearable
            style="width: 260px"
            :prefix-icon="'Search'"
            size="small"
          />
        </div>
      </div>
    </template>

    <el-table
      :data="paginatedList"
      border
      stripe
      v-loading="loading"
      @selection-change="(val: any[]) => selectedIds = val.map((v) => v.id)"
    >
      <el-table-column type="selection" width="50" />
      <el-table-column prop="name" label="连接名称" min-width="140" />
      <el-table-column label="数据库类型" width="120">
        <template #default="{ row }">
          {{ getDbTypeLabel(row.db_type) }}
        </template>
      </el-table-column>
      <el-table-column prop="host" label="服务器地址" width="150" />
      <el-table-column prop="port" label="端口" width="80" />
      <el-table-column prop="username" label="用户名" width="120" />
      <el-table-column prop="database_name" label="数据库名" width="150" />
      <el-table-column prop="status" label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
    </el-table>

    <div style="display: flex; justify-content: flex-end; margin-top: 16px">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="filteredList.length"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
      />
    </div>
  </el-card>

  <!-- Add / Edit Dialog -->
  <el-dialog
    v-model="dialogVisible"
    :title="dialogTitle"
    width="580px"
    :close-on-click-modal="false"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="formRules"
      label-width="100px"
      style="margin-top: 10px"
    >
      <el-form-item label="连接名称" prop="name">
        <el-input v-model="form.name" placeholder="例如：生产数据库" />
      </el-form-item>

      <el-form-item label="数据库类型" prop="db_type">
        <el-select
          v-model="form.db_type"
          placeholder="选择数据库类型"
          style="width: 100%"
          @change="onDbTypeChange"
        >
          <el-option
            v-for="opt in dbTypeOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
      </el-form-item>

      <el-row :gutter="12">
        <el-col :span="16">
          <el-form-item label="服务器地址">
            <el-input v-model="form.host" placeholder="localhost" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="端口">
            <el-input-number
              v-model="form.port"
              :min="1"
              :max="65535"
              :disabled="form.db_type === 'sqlite'"
              style="width: 100%"
              controls-position="right"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="用户名">
        <el-input v-model="form.username" placeholder="数据库用户名" />
      </el-form-item>

      <el-form-item label="密码">
        <el-input
          v-model="form.password"
          type="password"
          show-password
          :placeholder="isEdit ? '不填则保持不变' : '数据库密码'"
        />
      </el-form-item>

      <el-form-item label="数据库名">
        <el-input v-model="form.database_name" placeholder="数据库名称" />
      </el-form-item>

      <el-form-item label="状态">
        <el-radio-group v-model="form.status">
          <el-radio :value="1">启用</el-radio>
          <el-radio :value="0">禁用</el-radio>
        </el-radio-group>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" @click="handleSave">保存</el-button>
    </template>
  </el-dialog>
</template>
