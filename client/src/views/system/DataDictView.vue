<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../../api'

interface DictType {
  id: number
  code: string
  name: string
  description: string | null
  status: number
  item_count: number
  created_at: string
}

const types = ref<DictType[]>([])
const loading = ref(false)
const selectedIds = ref<number[]>([])
const search = ref('')
const typePage = ref(1)
const typePageSize = ref(10)
const itemPage = ref(1)
const itemPageSize = ref(5)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const isEdit = ref(false)
const editId = ref<number | null>(null)
const activeTab = ref('basic')
const formRef = ref()

const form = reactive({
  code: '',
  name: '',
  description: '',
  status: 1,
})

const formRules = {
  code: [{ required: true, message: '请输入编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
}

// Items
const items = ref<any[]>([])
const itemsLoading = ref(false)
const itemSelectedIds = ref<number[]>([])
const itemFormVisible = ref(false)
const itemFormRef = ref()
const itemIsEdit = ref(false)
const itemEditId = ref<number | null>(null)
const itemForm = reactive({
  code: '',
  value: '',
  label: '',
  sort: 0,
  status: 1,
})

const itemFormRules = {
  code: [{ required: true, message: '请输入编码', trigger: 'blur' }],
  label: [{ required: true, message: '请输入标签', trigger: 'blur' }],
}

const paginatedTypes = computed(() => {
  const start = (typePage.value - 1) * typePageSize.value
  return filteredTypes.value.slice(start, start + typePageSize.value)
})

const paginatedItems = computed(() => {
  const start = (itemPage.value - 1) * itemPageSize.value
  return items.value.slice(start, start + itemPageSize.value)
})

const filteredTypes = computed(() => {
  if (!search.value) return types.value
  const q = search.value.toLowerCase()
  typePage.value = 1
    return types.value.filter(
    (t) => t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q)
  )
})

async function fetchData() {
  loading.value = true
  try {
    const res = await api.get('/data-dict/types')
    types.value = res.data
  } finally {
    loading.value = false
  }
}

function resetForm() {
  form.code = ''
  form.name = ''
  form.description = ''
  form.status = 1
}

function openCreate() {
  resetForm()
  isEdit.value = false
  editId.value = null
  dialogTitle.value = '创建字典类型'
  activeTab.value = 'basic'
  dialogVisible.value = true
}

async function openEdit(type: DictType) {
  isEdit.value = true
  editId.value = type.id
  form.code = type.code
  form.name = type.name
  form.description = type.description || ''
  form.status = type.status
  dialogTitle.value = '编辑字典类型'
  activeTab.value = 'basic'
  dialogVisible.value = true

  // Load items for this type
  itemsLoading.value = true
  try {
    const res = await api.get('/data-dict/items', { params: { typeId: type.id } })
    items.value = res.data
  } finally {
    itemsLoading.value = false
  }
}

function handleEditSelected() {
  if (selectedIds.value.length !== 1) {
    ElMessage.warning('请选择一个字典类型')
    return
  }
  const t = types.value.find((t) => t.id === selectedIds.value[0])
  if (t) openEdit(t)
}

async function handleSave() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  try {
    if (isEdit.value && editId.value) {
      await api.put(`/data-dict/types/${editId.value}`, form)
      ElMessage.success('字典类型已更新')
    } else {
      await api.post('/data-dict/types', form)
      ElMessage.success('字典类型已创建')
    }
    dialogVisible.value = false
    await fetchData()
  } catch {
    // handled
  }
}

async function handleDelete() {
  if (selectedIds.value.length === 0) {
    ElMessage.warning('请选择要删除的字典类型')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedIds.value.length} 个字典类型吗？（包含所有字典项）`,
      '确认',
      { type: 'warning' }
    )
    await api.delete('/data-dict/types', {
      params: { ids: selectedIds.value.join(',') },
    })
    ElMessage.success('字典类型已删除')
    selectedIds.value = []
    await fetchData()
  } catch {
    // cancelled
  }
}

// Item operations
function resetItemForm() {
  itemForm.code = ''
  itemForm.value = ''
  itemForm.label = ''
  itemForm.sort = 0
  itemForm.status = 1
  itemIsEdit.value = false
  itemEditId.value = null
  itemFormVisible.value = true
}

function handleItemCreate() {
  resetItemForm()
}

function handleItemEditSelected() {
  if (itemSelectedIds.value.length !== 1) {
    ElMessage.warning('请选择一个字典项')
    return
  }
  const item = items.value.find((i) => i.id === itemSelectedIds.value[0])
  if (!item) return
  itemIsEdit.value = true
  itemEditId.value = item.id
  itemForm.code = item.code
  itemForm.value = item.value || ''
  itemForm.label = item.label
  itemForm.sort = item.sort
  itemForm.status = item.status
  itemFormVisible.value = true
}

async function handleItemSave() {
  if (!itemFormRef.value) return
  const valid = await itemFormRef.value.validate().catch(() => false)
  if (!valid) return
  try {
    if (itemIsEdit.value && itemEditId.value) {
      await api.put(`/data-dict/items/${itemEditId.value}`, itemForm)
      ElMessage.success('字典项已更新')
    } else {
      await api.post('/data-dict/items', { ...itemForm, typeId: editId.value })
      ElMessage.success('字典项已创建')
    }
    itemFormVisible.value = false
    // Refresh items
    const res = await api.get('/data-dict/items', { params: { typeId: editId.value } })
    items.value = res.data
    itemPage.value = 1
    itemSelectedIds.value = []
  } catch {
    // handled
  }
}

async function handleItemDelete() {
  if (itemSelectedIds.value.length === 0) {
    ElMessage.warning('请选择要删除的字典项')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${itemSelectedIds.value.length} 个字典项吗？`,
      '确认',
      { type: 'warning' }
    )
    for (const id of itemSelectedIds.value) {
      await api.delete(`/data-dict/items/${id}`)
    }
    ElMessage.success('字典项已删除')
    itemSelectedIds.value = []
    const res = await api.get('/data-dict/items', { params: { typeId: editId.value } })
    items.value = res.data
  } catch {
    // cancelled
  }
}

onMounted(() => { fetchData() })
</script>

<template>
  <el-card>
    <template #header>
      <div style="display: flex; flex-direction: column; gap: 10px">
        <div style="font-weight: bold; font-size: 16px">数据字典</div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px">
          <div style="display: flex; align-items: center; gap: 8px">
            <el-button type="primary" size="small" v-permission="'system:dict:create'" @click="openCreate">
              <el-icon><Plus /></el-icon>
              新建
            </el-button>
            <el-button
              type="warning"
              size="small"
              :disabled="selectedIds.length !== 1"
              v-permission="'system:dict:edit'"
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
          </div>
          <el-input
            v-model="search"
            placeholder="搜索字典名称或编码..."
            clearable
            style="width: 260px"
            size="small"
            :prefix-icon="'Search'"
          />
        </div>
      </div>
    </template>

    <el-table
      :data="paginatedTypes"
      border
      stripe
      v-loading="loading"
      @selection-change="(val: any[]) => selectedIds = val.map((v: any) => v.id)"
    >
      <el-table-column type="selection" width="45" />
      <el-table-column prop="code" label="编码" width="120" />
      <el-table-column prop="name" label="名称" min-width="150" />
      <el-table-column prop="description" label="描述" min-width="200" />
      <el-table-column prop="item_count" label="项数" width="80" />
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
            {{ row.status === 1 ? '启用' : '禁用' }}
          </el-tag>
        </template>
      </el-table-column>
    </el-table>

    <div style="display: flex; justify-content: flex-end; margin-top: 16px">
      <el-pagination
        v-model:current-page="typePage"
        v-model:page-size="typePageSize"
        :total="filteredTypes.length"
        :page-sizes="[5, 10, 20, 50]"
        layout="total, sizes, prev, pager, next, jumper"
      />
    </div>
  </el-card>

  <!-- Create/Edit Dialog with Tabs -->
  <el-dialog v-model="dialogVisible" :title="dialogTitle" width="700px" :close-on-click-modal="false">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="基本信息" name="basic">
        <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px" style="margin-top: 10px">
          <el-form-item label="编码" prop="code">
            <el-input v-model="form.code" placeholder="字典类型编码" />
          </el-form-item>
          <el-form-item label="名称" prop="name">
            <el-input v-model="form.name" placeholder="字典类型名称" />
          </el-form-item>
          <el-form-item label="描述">
            <el-input v-model="form.description" type="textarea" :rows="3" placeholder="描述" />
          </el-form-item>
          <el-form-item label="状态">
            <el-radio-group v-model="form.status">
              <el-radio :value="1">启用</el-radio>
              <el-radio :value="0">禁用</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="字典项" name="items" v-if="isEdit">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px">
          <el-button type="primary" size="small" @click="handleItemCreate">
            <el-icon><Plus /></el-icon>
            添加
          </el-button>
          <el-button
            type="warning"
            size="small"
            :disabled="itemSelectedIds.length !== 1"
            @click="handleItemEditSelected"
          >
            <el-icon><Edit /></el-icon>
            编辑
          </el-button>
          <el-button
            type="danger"
            size="small"
            :disabled="itemSelectedIds.length === 0"
            @click="handleItemDelete"
          >
            <el-icon><Delete /></el-icon>
            删除
          </el-button>
        </div>

        <!-- Inline item form -->
        <el-form
          v-if="itemFormVisible"
          ref="itemFormRef"
          :model="itemForm"
          :rules="itemFormRules"
          label-width="60px"
          style="margin-bottom: 12px; padding: 12px; background: #fafafa; border-radius: 4px;"
        >
          <el-row :gutter="8">
            <el-col :span="6">
              <el-form-item label="编码" prop="code" label-width="50px">
                <el-input v-model="itemForm.code" placeholder="编码" size="small" />
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="标签" prop="label" label-width="50px">
                <el-input v-model="itemForm.label" placeholder="标签" size="small" />
              </el-form-item>
            </el-col>
            <el-col :span="4">
              <el-form-item label="值" label-width="30px">
                <el-input v-model="itemForm.value" placeholder="值" size="small" />
              </el-form-item>
            </el-col>
            <el-col :span="4">
              <el-form-item label="排序" label-width="40px">
                <el-input-number v-model="itemForm.sort" :min="0" size="small" style="width: 70px" />
              </el-form-item>
            </el-col>
            <el-col :span="4" style="display: flex; align-items: center; gap: 4px">
              <el-button size="small" type="primary" @click="handleItemSave">保存</el-button>
              <el-button size="small" @click="itemFormVisible = false">取消</el-button>
            </el-col>
          </el-row>
        </el-form>

        <el-table
          :data="paginatedItems"
          border
          stripe
          v-loading="itemsLoading"
          max-height="350"
          @selection-change="(val: any[]) => itemSelectedIds = val.map((v: any) => v.id)"
        >
          <el-table-column type="selection" width="40" />
          <el-table-column prop="code" label="编码" width="120" />
          <el-table-column prop="label" label="标签" min-width="120" />
          <el-table-column prop="value" label="值" width="100" />
          <el-table-column prop="sort" label="排序" width="70" />
          <el-table-column prop="status" label="状态" width="80">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'danger'" size="small">
                {{ row.status === 1 ? '启用' : '禁用' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>

        <div style="display: flex; justify-content: flex-end; margin-top: 12px">
          <el-pagination
            v-model:current-page="itemPage"
            v-model:page-size="itemPageSize"
            :total="items.length"
            :page-sizes="[5, 10, 20, 50]"
            layout="total, sizes, prev, pager, next, jumper"
            small
          />
        </div>
      </el-tab-pane>
    </el-tabs>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" @click="handleSave">保存</el-button>
    </template>
  </el-dialog>
</template>
