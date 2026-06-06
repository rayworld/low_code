<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  fetchPermissionsApi,
  createPermissionApi,
  updatePermissionApi,
  deletePermissionApi,
} from '../../api/permissions'
import type { Permission } from '../../types'

const treeData = ref<Permission[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const isEdit = ref(false)
const editId = ref<number | null>(null)
const selectedIds = ref<number[]>([])
const searchText = ref('')

const formRef = ref()
const form = reactive<Partial<Permission>>({
  name: '',
  code: '',
  type: 'button',
  parentId: null,
  icon: '',
  sort: 0,
})

const formRules = {
  name: [{ required: true, message: '请输入权限名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入权限编码', trigger: 'blur' }],
}

// Filter tree by search text
const filteredTree = computed(() => {
  if (!searchText.value) return treeData.value
  return filterTree(treeData.value, searchText.value.toLowerCase())
})

function filterTree(nodes: Permission[], query: string): Permission[] {
  return nodes
    .map((node) => {
      const matched =
        node.name.toLowerCase().includes(query) ||
        node.code.toLowerCase().includes(query)
      const children = node.children ? filterTree(node.children, query) : []
      if (matched || children.length > 0) {
        return { ...node, children }
      }
      return null
    })
    .filter(Boolean) as Permission[]
}

function resetForm() {
  form.name = ''
  form.code = ''
  form.type = 'button'
  form.parentId = null
  form.icon = ''
  form.sort = 0
}

onMounted(() => { fetchData() })

async function fetchData() {
  loading.value = true
  try {
    const res = await fetchPermissionsApi()
    treeData.value = res.data
  } catch {
    // handled by interceptor
  } finally {
    loading.value = false
  }
}

function openCreate(parentId: number | null = null) {
  resetForm()
  isEdit.value = false
  editId.value = null
  form.parentId = parentId
  dialogTitle.value = parentId ? '添加子权限' : '添加根权限'
  dialogVisible.value = true
}

function handleCreateRoot() {
  openCreate(null)
}

function handleAddChild() {
  if (selectedIds.value.length !== 1) {
    ElMessage.warning('请选择一个父级权限')
    return
  }
  openCreate(selectedIds.value[0])
}

function handleEditSelected() {
  if (selectedIds.value.length !== 1) {
    ElMessage.warning('请选择一个要编辑的权限')
    return
  }
  const perm = findPermById(treeData.value, selectedIds.value[0])
  if (perm) openEdit(perm)
}

function findPermById(nodes: Permission[], id: number): Permission | null {
  for (const node of nodes) {
    if (node.id === id) return node
    if (node.children) {
      const found = findPermById(node.children, id)
      if (found) return found
    }
  }
  return null
}

function openEdit(perm: Permission) {
  isEdit.value = true
  editId.value = perm.id
  form.name = perm.name
  form.code = perm.code
  form.type = perm.type
  form.parentId = perm.parentId ?? perm.parent_id ?? null
  form.icon = perm.icon || ''
  form.sort = perm.sort ?? 0
  dialogTitle.value = '编辑权限'
  dialogVisible.value = true
}

async function handleSave() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  try {
    if (isEdit.value && editId.value) {
      await updatePermissionApi(editId.value, form)
      ElMessage.success('权限已更新')
    } else {
      await createPermissionApi(form)
      ElMessage.success('权限已创建')
    }
    dialogVisible.value = false
    await fetchData()
  } catch {
    // handled by interceptor
  }
}

const iconPickerVisible = ref(false)

const commonIcons = [
  'Odometer', 'Setting', 'Document', 'Files', 'List',
  'User', 'Avatar', 'Key', 'Tools', 'Clock',
  'Notebook', 'MagicStick', 'Star', 'Bell', 'ChatDotSquare',
  'Message', 'Postcard', 'Ticket', 'Wallet', 'Coin',
  'ShoppingCart', 'Box', 'Goods', 'DataAnalysis', 'DataBoard',
  'DataLine', 'PieChart', 'TrendCharts', 'Histogram', 'Search',
  'ZoomIn', 'ZoomOut', 'FullScreen', 'CopyDocument', 'Delete',
  'Edit', 'Plus', 'Minus', 'CircleCheck', 'CircleClose',
  'Warning', 'InfoFilled', 'SuccessFilled', 'HomeFilled',
]

function selectIcon(icon: string) {
  form.icon = icon
  iconPickerVisible.value = false
}

async function handleDelete() {
  if (selectedIds.value.length === 0) {
    ElMessage.warning('请选择要删除的权限')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedIds.value.length} 个权限吗？此操作不可撤销。`,
      '确认',
      { type: 'warning' }
    )
  for (const id of selectedIds.value) {
    try {
      await deletePermissionApi(id)
    } catch {
      // skip if can't delete (has children)
    }
  }
    ElMessage.success('权限已删除')
    selectedIds.value = []
    await fetchData()
  } catch {
    // cancelled
  }
}
</script>

<template>
  <el-card>
    <template #header>
      <div style="display: flex; flex-direction: column; gap: 10px">
        <div style="font-weight: bold; font-size: 16px">权限管理</div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px">
          <div style="display: flex; align-items: center; gap: 8px">
            <el-button type="primary" size="small" v-permission="'system:permission:create'" @click="handleCreateRoot">
              <el-icon><Plus /></el-icon>
              新建
            </el-button>
            <el-button
              type="warning"
              size="small"
              :disabled="selectedIds.length !== 1"
              v-permission="'system:permission:edit'"
              @click="handleEditSelected"
            >
              <el-icon><Edit /></el-icon>
              编辑
            </el-button>
            <el-button
              type="danger"
              size="small"
              :disabled="selectedIds.length === 0"
              @click="handleDelete"
            >
              <el-icon><Delete /></el-icon>
              删除
            </el-button>
            <el-button
              type="primary"
              size="small"
              :disabled="selectedIds.length !== 1"
              @click="handleAddChild"
            >
              <el-icon><Plus /></el-icon>
              添加子级
            </el-button>
          </div>
          <el-input
            v-model="searchText"
            placeholder="搜索权限名称或编码..."
            clearable
            style="width: 260px"
            size="small"
            :prefix-icon="'Search'"
          />
        </div>
      </div>
    </template>

    <el-table
      :data="filteredTree"
      row-key="id"
      default-expand-all
      border
      stripe
      v-loading="loading"
      :tree-props="{ children: 'children' }"
      @selection-change="(val: any[]) => selectedIds = val.map((v: any) => v.id)"
    >
      <el-table-column type="selection" width="45" />
      <el-table-column prop="name" label="名称" min-width="180" />
      <el-table-column prop="code" label="编码" min-width="180" />
      <el-table-column prop="type" label="类型" width="100">
        <template #default="{ row }">
          <el-tag :type="row.type === 'menu' ? 'primary' : 'success'" size="small">
            {{ row.type === 'menu' ? '菜单' : '按钮' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="icon" label="图标" width="100">
        <template #default="{ row }">
          <el-icon v-if="row.icon" :size="18">
            <component :is="row.icon" />
          </el-icon>
        </template>
      </el-table-column>
      <el-table-column prop="sort" label="排序" width="80" />
    </el-table>
  </el-card>

  <el-dialog v-model="dialogVisible" :title="dialogTitle" width="500px">
    <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <el-form-item label="名称" prop="name">
        <el-input v-model="form.name" placeholder="权限名称" />
      </el-form-item>
      <el-form-item label="编码" prop="code">
        <el-input v-model="form.code" placeholder="例如 system:user:list" />
      </el-form-item>
      <el-form-item label="类型">
        <el-radio-group v-model="form.type">
          <el-radio value="menu">菜单</el-radio>
          <el-radio value="button">按钮</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="父级" v-if="!isEdit">
        <el-tree-select
          v-model="form.parentId"
          :data="treeData"
          :props="{ label: 'name', value: 'id', children: 'children' }"
          placeholder="选择父级（留空为根权限）"
          clearable
          check-strictly
          style="width: 100%"
        />
      </el-form-item>
      <el-form-item label="图标">
        <div style="display: flex; gap: 6px">
          <el-input v-model="form.icon" placeholder="图标名称" style="flex: 1" />
          <el-button @click="iconPickerVisible = true">
            <el-icon v-if="form.icon"><component :is="form.icon" /></el-icon>
            <span v-else>选择</span>
          </el-button>
        </div>
      </el-form-item>

      <!-- Icon Picker Dialog -->
      <el-dialog v-model="iconPickerVisible" title="选择图标" width="500px">
        <div style="display: flex; flex-wrap: wrap; gap: 8px; max-height: 400px; overflow-y: auto">
          <div
            v-for="icon in commonIcons"
            :key="icon"
            style="
              width: 50px; height: 50px;
              display: flex; align-items: center; justify-content: center;
              border: 1px solid #ddd; border-radius: 6px;
              cursor: pointer; font-size: 22px;
            "
            :style="{ borderColor: form.icon === icon ? '#409eff' : '#ddd', backgroundColor: form.icon === icon ? '#ecf5ff' : '#fff' }"
            @click="selectIcon(icon)"
          >
            <el-icon><component :is="icon" /></el-icon>
          </div>
        </div>
      </el-dialog>
      <el-form-item label="排序">
        <el-input-number v-model="form.sort" :min="0" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" @click="handleSave">保存</el-button>
    </template>
  </el-dialog>
</template>
