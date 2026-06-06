<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../api'

interface FormItem {
  id: number
  name: string
  code: string
  description: string | null
  status: number
  created_at: string
}

const items = ref<FormItem[]>([])
const total = ref(0)
const loading = ref(false)
const selectedIds = ref<number[]>([])
const search = ref('')
const currentPage = ref(1)
const pageSize = ref(10)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const isEdit = ref(false)
const editId = ref<number | null>(null)
const formRef = ref()
const form = reactive({ name: '', code: '', description: '' })
const formRules = {
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入编码', trigger: 'blur' }],
}

async function fetchData() {
  loading.value = true
  try {
    const res = await api.get('/forms', {
      params: { page: currentPage.value, pageSize: pageSize.value, search: search.value },
    })
    items.value = res.data.rows
    total.value = res.data.total
  } finally { loading.value = false }
}

function resetForm() { form.name = ''; form.code = ''; form.description = '' }

function openCreate() { resetForm(); isEdit.value = false; editId.value = null; dialogTitle.value = '创建表单'; dialogVisible.value = true }

function openEdit(item: FormItem) {
  isEdit.value = true; editId.value = item.id
  form.name = item.name; form.code = item.code; form.description = item.description || ''
  dialogTitle.value = '编辑表单'; dialogVisible.value = true
}

function handleEditSelected() {
  if (selectedIds.value.length !== 1) { ElMessage.warning('请选择一个表单'); return }
  const item = items.value.find(i => i.id === selectedIds.value[0])
  if (item) openEdit(item)
}

async function handleSave() {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  try {
    if (isEdit.value && editId.value) {
      await api.put(`/forms/${editId.value}`, form)
      ElMessage.success('表单已更新')
    } else {
      await api.post('/forms', form)
      ElMessage.success('表单已创建')
    }
    dialogVisible.value = false; await fetchData()
  } catch { /* handled */ }
}

async function handleDelete() {
  if (selectedIds.value.length === 0) { ElMessage.warning('请选择要删除的表单'); return }
  try {
    await ElMessageBox.confirm(`确定要删除选中的 ${selectedIds.value.length} 个表单吗？`, '确认', { type: 'warning' })
    for (const id of selectedIds.value) { await api.delete(`/forms/${id}`) }
    ElMessage.success('表单已删除'); selectedIds.value = []; await fetchData()
  } catch { /* cancelled */ }
}

async function handlePublish() {
  if (selectedIds.value.length !== 1) { ElMessage.warning('请选择一个表单'); return }
  try {
    await api.put(`/forms/${selectedIds.value[0]}/publish`)
    ElMessage.success('表单已发布'); selectedIds.value = []; await fetchData()
  } catch { /* handled */ }
}

function handleSearch() { currentPage.value = 1; fetchData() }

onMounted(() => { fetchData() })
</script>

<template>
  <el-card>
    <template #header>
      <div style="display: flex; flex-direction: column; gap: 10px">
        <div style="font-weight: bold; font-size: 16px">表单管理</div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px">
          <div style="display: flex; align-items: center; gap: 8px">
            <el-button type="primary" size="small" @click="$router.push('/forms/designer')"><el-icon><Plus /></el-icon>新建</el-button>
            <el-button type="warning" size="small" :disabled="selectedIds.length !== 1" @click="handleEditSelected"><el-icon><Edit /></el-icon>编辑</el-button>
            <el-button type="danger" size="small" :disabled="selectedIds.length === 0" @click="handleDelete"><el-icon><Delete /></el-icon>删除</el-button>
            <el-button type="success" size="small" :disabled="selectedIds.length !== 1" @click="handlePublish"><el-icon><Upload /></el-icon>发布</el-button>
            <el-button type="primary" size="small" :disabled="selectedIds.length !== 1" @click="$router.push('/forms/designer/' + selectedIds[0])"><el-icon><EditPen /></el-icon>设计</el-button>
          </div>
          <el-input
            v-model="search"
            placeholder="搜索表单名称..."
            clearable
            style="width: 260px"
            size="small"
            :prefix-icon="'Search'"
            @keyup.enter="handleSearch"
          />
        </div>
      </div>
    </template>

    <el-table
      :data="items" border stripe v-loading="loading"
      @selection-change="(val: any[]) => selectedIds = val.map((v: any) => v.id)"
    >
      <el-table-column type="selection" width="45" />
      <el-table-column prop="name" label="名称" min-width="160" />
      <el-table-column prop="code" label="编码" width="120" />
      <el-table-column prop="description" label="描述" min-width="200">
        <template #default="{ row }">{{ row.description || '-' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">
            {{ row.status === 1 ? '已发布' : '草稿' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="created_at" label="创建时间" width="170" />
    </el-table>

    <div style="display: flex; justify-content: flex-end; margin-top: 16px">
      <el-pagination
        v-model:current-page="currentPage" v-model:page-size="pageSize"
        :total="total" :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        @current-change="fetchData" @size-change="fetchData"
      />
    </div>
  </el-card>

  <el-dialog v-model="dialogVisible" :title="dialogTitle" width="500px">
    <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
      <el-form-item label="名称" prop="name"><el-input v-model="form.name" placeholder="表单名称" /></el-form-item>
      <el-form-item label="编码" prop="code"><el-input v-model="form.code" placeholder="表单编码" /></el-form-item>
      <el-form-item label="描述"><el-input v-model="form.description" type="textarea" :rows="3" placeholder="描述" /></el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" @click="handleSave">保存</el-button>
    </template>
  </el-dialog>
</template>
