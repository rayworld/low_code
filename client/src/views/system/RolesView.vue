<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  fetchRolesApi,
  createRoleApi,
  updateRoleApi,
  deleteRoleApi,
  fetchRolePermissionsApi,
  updateRolePermissionsApi,
} from '../../api/roles'
import { fetchPermissionsApi } from '../../api/permissions'
import type { Role, Permission } from '../../types'

const roles = ref<Role[]>([])
const permissions = ref<Permission[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const permDialogVisible = ref(false)
const dialogTitle = ref('')
const isEdit = ref(false)
const editId = ref<number | null>(null)

const search = ref('')
const statusFilter = ref<number | ''>('')
const currentPage = ref(1)
const pageSize = ref(10)
const selectedIds = ref<number[]>([])

const formRef = ref()
const form = reactive({
  name: '',
  code: '',
  description: '',
  status: 1,
})

const formRules = {
  name: [{ required: true, message: '请输入角色名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入角色编码', trigger: 'blur' }],
}

// Permission assignment
const currentRoleId = ref<number | null>(null)
const currentRoleName = ref('')
const treeRef = ref()
const checkedKeys = ref<number[]>([])
const halfCheckedKeys = ref<number[]>([])

// Collect all leaf (button) node IDs from the permission tree
function getLeafIds(nodes: Permission[]): number[] {
  const ids: number[] = []
  function walk(list: Permission[]) {
    for (const node of list) {
      if (node.children && node.children.length > 0) {
        walk(node.children)
      } else {
        ids.push(node.id)
      }
    }
  }
  walk(nodes)
  return ids
}

const filteredRoles = computed(() => {
  let list = roles.value
  if (search.value) {
    const q = search.value.toLowerCase()
    list = list.filter((r) => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q))
  }
  if (statusFilter.value !== '') {
    list = list.filter((r) => r.status === statusFilter.value)
  }
  return list
})

const paginatedRoles = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredRoles.value.slice(start, start + pageSize.value)
})

watch([search, statusFilter, pageSize], () => {
  currentPage.value = 1
})

async function fetchData() {
  loading.value = true
  try {
    const res = await fetchRolesApi()
    roles.value = res.data
  } finally {
    loading.value = false
  }
}

async function fetchPermTree() {
  try {
    const res = await fetchPermissionsApi()
    permissions.value = res.data
  } catch {
    // handled
  }
}

function resetForm() {
  form.name = ''
  form.code = ''
  form.description = ''
  form.status = 1
}

function openCreate() {
  resetForm()
  isEdit.value = false
  editId.value = null
  dialogTitle.value = '创建角色'
  dialogVisible.value = true
}

function openEdit(role: Role) {
  isEdit.value = true
  editId.value = role.id
  form.name = role.name
  form.code = role.code
  form.description = role.description || ''
  form.status = role.status
  dialogTitle.value = '编辑角色'
  dialogVisible.value = true
}

async function handleSave() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  try {
    if (isEdit.value && editId.value) {
      await updateRoleApi(editId.value, form)
      ElMessage.success('角色已更新')
    } else {
      await createRoleApi(form)
      ElMessage.success('角色已创建')
    }
    dialogVisible.value = false
    await fetchData()
  } catch {
    // handled
  }
}

function handleEditSelected() {
  if (selectedIds.value.length === 1) {
    const role = roles.value.find((r) => r.id === selectedIds.value[0])
    if (role) openEdit(role)
  }
}

async function handleBatchDelete() {
  if (selectedIds.value.length === 0) {
    ElMessage.warning('请选择要删除的角色')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedIds.value.length} 个角色吗？`,
      '确认',
      { type: 'warning' }
    )
    for (const id of selectedIds.value) {
      await deleteRoleApi(id)
    }
    ElMessage.success('角色已删除')
    selectedIds.value = []
    await fetchData()
  } catch {
    // cancelled
  }
}

function handleAssignPermission() {
  if (selectedIds.value.length === 1) {
    const role = roles.value.find((r) => r.id === selectedIds.value[0])
    if (role) openPermissionDialog(role)
  }
}

async function openPermissionDialog(role: Role) {
  currentRoleId.value = role.id
  currentRoleName.value = role.name
  checkedKeys.value = []
  halfCheckedKeys.value = []
  await fetchPermTree()
  permDialogVisible.value = true

  // Wait for dialog to open and tree to render, then set checked keys
  try {
    const res = await fetchRolePermissionsApi(role.id)
    await nextTick()
    if (treeRef.value) {
      // Only set leaf (button) permission IDs — parent menus auto-calculate
      const leafIds = getLeafIds(permissions.value)
      const keys = res.data.filter((id: number) => leafIds.includes(id))
      treeRef.value.setCheckedKeys(keys)
      checkedKeys.value = keys
      halfCheckedKeys.value = []
    }
  } catch {
    // handled
  }
}

async function savePermissions() {
  if (!currentRoleId.value) return

  // Only save leaf (button) permission IDs
  const leafIds = getLeafIds(permissions.value)
  const allKeys = checkedKeys.value.filter((id) => leafIds.includes(id))

  try {
    await updateRolePermissionsApi(currentRoleId.value, allKeys)
    ElMessage.success('权限已更新')
    permDialogVisible.value = false
  } catch {
    // handled
  }
}

onMounted(async () => {
  await Promise.all([fetchData(), fetchPermTree()])
})
</script>

<template>
  <el-card>
    <template #header>
      <div style="display: flex; flex-direction: column; gap: 10px">
        <div style="font-weight: bold; font-size: 16px">角色管理</div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px">
          <div style="display: flex; align-items: center; gap: 8px">
            <el-button type="primary" size="small" v-permission="'system:role:create'" @click="openCreate">
              <el-icon><Plus /></el-icon>
              新建
            </el-button>
            <el-button
              type="warning"
              size="small"
              :disabled="selectedIds.length !== 1"
              v-permission="'system:role:edit'"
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
            <el-button
              type="primary"
              size="small"
              :disabled="selectedIds.length !== 1"
              @click="handleAssignPermission"
            >
              <el-icon><Key /></el-icon>
              分配
            </el-button>
          </div>
          <div style="display: flex; gap: 8px">
            <el-select v-model="statusFilter" placeholder="状态" clearable style="width: 110px" size="small">
              <el-option label="启用" :value="1" />
              <el-option label="禁用" :value="0" />
            </el-select>
            <el-input
              v-model="search"
              placeholder="搜索角色..."
              clearable
              style="width: 220px"
              :prefix-icon="'Search'"
              size="small"
            />
          </div>
        </div>
      </div>
    </template>

    <el-table
      :data="paginatedRoles"
      border
      stripe
      v-loading="loading"
      @selection-change="(val: any[]) => selectedIds = val.map((v) => v.id)"
    >
      <el-table-column type="selection" width="50" />
      <el-table-column prop="name" label="名称" min-width="140" />
      <el-table-column prop="code" label="编码" width="120" />
      <el-table-column prop="description" label="描述" min-width="180" />
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="user_count" label="用户数" width="80" />
    </el-table>

    <div style="display: flex; justify-content: flex-end; margin-top: 16px">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="filteredRoles.length"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
      />
    </div>
  </el-card>

  <!-- Create/Edit Dialog -->
  <el-dialog v-model="dialogVisible" :title="dialogTitle" width="500px">
    <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <el-form-item label="名称" prop="name">
        <el-input v-model="form.name" placeholder="角色名称" />
      </el-form-item>
      <el-form-item label="编码" prop="code">
        <el-input v-model="form.code" placeholder="例如 manager" />
      </el-form-item>
      <el-form-item label="描述">
        <el-input v-model="form.description" type="textarea" :rows="3" placeholder="角色描述" />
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

  <!-- Permission Assignment Dialog -->
  <el-dialog
    v-model="permDialogVisible"
    :title="`权限分配 - ${currentRoleName}`"
    width="500px"
  >
    <el-tree
      ref="treeRef"
      :data="permissions"
      node-key="id"
      show-checkbox
      default-expand-all
      :props="{ label: 'name', children: 'children' }"
      v-model:checked-keys="checkedKeys"
      @check="(_data: any, { checkedKeys: ck, halfCheckedKeys: hck }: any) => {
        checkedKeys = ck
        halfCheckedKeys = hck
      }"
    />
    <template #footer>
      <el-button @click="permDialogVisible = false">取消</el-button>
      <el-button type="primary" @click="savePermissions">保存</el-button>
    </template>
  </el-dialog>
</template>
