<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  fetchUsersApi,
  createUserApi,
  updateUserApi,
  deleteUserApi,
} from '../../api/users'
import { fetchRolesApi } from '../../api/roles'
import type { User, Role } from '../../types'

const users = ref<User[]>([])
const roles = ref<Role[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const isEdit = ref(false)
const editId = ref<number | null>(null)

const search = ref('')
const currentPage = ref(1)
const pageSize = ref(10)
const selectedIds = ref<number[]>([])

function handleEditSelected() {
  if (selectedIds.value.length === 1) {
    const user = users.value.find((u) => u.id === selectedIds.value[0])
    if (user) openEdit(user)
  }
}

const formRef = ref()
const form = reactive({
  username: '',
  password: '',
  displayName: '',
  email: '',
  status: 1,
  roleIds: [] as number[],
})

const formRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码至少 6 个字符', trigger: 'blur' },
  ],
}

watch([search, pageSize], () => {
  currentPage.value = 1
})

async function fetchData() {
  loading.value = true
  try {
    const res = await fetchUsersApi({
      page: currentPage.value,
      pageSize: pageSize.value,
      search: search.value,
    })
    users.value = res.data.rows
    total.value = res.data.total
  } finally {
    loading.value = false
  }
}

async function fetchAllRoles() {
  try {
    const res = await fetchRolesApi()
    roles.value = res.data
  } catch {
    // handled
  }
}

function resetForm() {
  form.username = ''
  form.password = ''
  form.displayName = ''
  form.email = ''
  form.status = 1
  form.roleIds = []
}

function openCreate() {
  resetForm()
  isEdit.value = false
  editId.value = null
  dialogTitle.value = '创建用户'
  dialogVisible.value = true
}

function openEdit(user: User) {
  isEdit.value = true
  editId.value = user.id
  form.username = user.username
  form.password = ''
  form.displayName = user.displayName || ''
  form.email = user.email || ''
  form.status = user.status
  form.roleIds = user.roleIds || user.roles?.map((r) => r.id) || []
  dialogTitle.value = '编辑用户'
  dialogVisible.value = true
}

async function handleSave() {
  if (!formRef.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  try {
    if (isEdit.value && editId.value) {
      const data: any = { ...form }
      if (!data.password) delete data.password
      await updateUserApi(editId.value, data)
      ElMessage.success('用户已更新')
    } else {
      await createUserApi(form)
      ElMessage.success('用户已创建')
    }
    dialogVisible.value = false
    await fetchData()
  } catch {
    // handled
  }
}

async function handleDelete(id: number) {
  try {
    await ElMessageBox.confirm('确定要删除该用户吗？', '确认', { type: 'warning' })
    await deleteUserApi(id)
    ElMessage.success('用户已删除')
    await fetchData()
  } catch {
    // cancelled
  }
}

async function handleBatchDelete() {
  if (selectedIds.value.length === 0) {
    ElMessage.warning('请选择要删除的用户')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedIds.value.length} 个用户吗？`,
      '确认',
      { type: 'warning' }
    )
    for (const id of selectedIds.value) {
      await deleteUserApi(id)
    }
    ElMessage.success('用户已批量删除')
    selectedIds.value = []
    await fetchData()
  } catch {
    // cancelled
  }
}

function handlePageChange(page: number) {
  currentPage.value = page
  fetchData()
}

onMounted(async () => {
  await Promise.all([fetchData(), fetchAllRoles()])
})
</script>

<template>
  <el-card>
    <template #header>
      <div style="display: flex; flex-direction: column; gap: 10px">
        <div style="font-weight: bold; font-size: 16px">用户管理</div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px">
          <div style="display: flex; align-items: center; gap: 8px">
            <el-button type="primary" size="small" v-permission="'system:user:create'" @click="openCreate">
              <el-icon><Plus /></el-icon>
              新建
            </el-button>
            <el-button
              type="warning"
              size="small"
              :disabled="selectedIds.length !== 1"
              v-permission="'system:user:edit'"
              @click="handleEditSelected"
            >
              <el-icon><Edit /></el-icon>
              编辑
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
            placeholder="搜索用户名或显示名称..."
            clearable
            style="width: 260px"
            :prefix-icon="'Search'"
            @input="fetchData"
          />
        </div>
      </div>
    </template>

    <el-table
      :data="users"
      border
      stripe
      v-loading="loading"
      @selection-change="(val: any[]) => selectedIds = val.map((v) => v.id)"
    >
      <el-table-column type="selection" width="50" />
      <el-table-column label="用户名" min-width="130">
        <template #default="{ row }">
          {{ row.username }}
        </template>
      </el-table-column>
      <el-table-column prop="display_name" label="显示名称" min-width="130">
        <template #default="{ row }">
          {{ row.display_name || row.displayName || '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="email" label="邮箱" min-width="180" />
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="角色" min-width="200">
        <template #default="{ row }">
          <el-tag
            v-for="role in (row.roles || [])"
            :key="role.id"
            size="small"
            style="margin-right: 4px; margin-bottom: 2px"
          >
            {{ role.name }}
          </el-tag>
          <span v-if="!row.roles?.length">-</span>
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
        @current-change="handlePageChange"
        @size-change="fetchData"
      />
    </div>
  </el-card>

  <el-dialog v-model="dialogVisible" :title="dialogTitle" width="500px">
    <el-form ref="formRef" :model="form" :rules="formRules" label-width="110px">
      <el-form-item label="用户名" prop="username">
        <el-input v-model="form.username" placeholder="用户名" />
      </el-form-item>
      <el-form-item :label="isEdit ? '新密码' : '密码'" prop="password" :required="!isEdit">
        <el-input
          v-model="form.password"
          type="password"
          :placeholder="isEdit ? '留空则保持不变' : '密码'"
          show-password
        />
      </el-form-item>
      <el-form-item label="显示名称">
        <el-input v-model="form.displayName" placeholder="显示名称" />
      </el-form-item>
      <el-form-item label="邮箱">
        <el-input v-model="form.email" placeholder="邮箱" />
      </el-form-item>
      <el-form-item label="状态">
        <el-radio-group v-model="form.status">
          <el-radio :value="1">启用</el-radio>
          <el-radio :value="0">禁用</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="角色">
        <el-select v-model="form.roleIds" multiple placeholder="选择角色" style="width: 100%">
          <el-option
            v-for="role in roles"
            :key="role.id"
            :label="role.name"
            :value="role.id"
          />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" @click="handleSave">保存</el-button>
    </template>
  </el-dialog>
</template>
