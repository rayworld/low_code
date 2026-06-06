<script setup lang="ts">
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../api'

// ── Types ──────────────────────────────────────────────────────────

interface UserTable {
  table_name: string
  engine: string
  table_rows: number
  table_comment: string
  create_time: string
  update_time: string | null
}

interface ColumnInfo {
  column_name: string
  column_type: string
  data_type: string
  char_length: number | null
  numeric_precision: number | null
  numeric_scale: number | null
  is_nullable: string
  column_default: string | null
  column_comment: string | null
  extra: string
  ordinal_position: number
  column_key: string
}

interface TableDetail {
  table_name: string
  table_comment: string
  engine: string
  columns: ColumnInfo[]
  indexes: any[]
}

interface ColumnDef {
  name: string
  type: string
  length: number | null
  decimals: number | null
  nullable: boolean
  primaryKey: boolean
  autoIncrement: boolean
  defaultValue: string | null
  comment: string | null
}

// ── State ──────────────────────────────────────────────────────────

const loading = ref(false)
const tables = ref<UserTable[]>([])
const entities = ref<any[]>([])
const search = ref('')
const currentPage = ref(1)
const pageSize = ref(20)
const selectedTableName = ref<string | null>(null)
const viewMode = ref<'list' | 'detail'>('list')
const activeListTab = ref<'model' | 'table'>('model')
const selectedEntityIds = ref<string[]>([])

// Model entity list display
const entitiesForDisplay = computed(() => {
  let list = entities.value
  if (search.value) {
    const q = search.value.toLowerCase()
    list = list.filter((e: any) =>
      e.name.toLowerCase().includes(q) ||
      (e.displayName || '').toLowerCase().includes(q) ||
      (e.description || '').toLowerCase().includes(q)
    )
  }
  return list
})

const paginatedEntities = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return entitiesForDisplay.value.slice(start, start + pageSize.value)
})

// Table list selection
const tablesForDisplay = computed(() => {
  let list = tables.value
  if (search.value && activeListTab.value === 'table') {
    const q = search.value.toLowerCase()
    list = list.filter((t) =>
      t.table_name.toLowerCase().includes(q) ||
      t.table_comment.toLowerCase().includes(q)
    )
  }
  return list
})

const paginatedTables = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return tablesForDisplay.value.slice(start, start + pageSize.value)
})

watch([search, pageSize], () => { currentPage.value = 1 })

// Table detail state
const tableDetail = ref<TableDetail | null>(null)
const detailLoading = ref(false)
const activeTab = ref('columns')

// Data browsing
const tableData = ref<any[]>([])
const tableDataTotal = ref(0)
const dataPage = ref(1)
const dataPageSize = ref(50)
const dataLoading = ref(false)

// Column editor dialog
const columnDialogVisible = ref(false)
const columnDialogTitle = ref('')
const columnEditMode = ref<'add' | 'edit'>('add')
const columnFormRef = ref()
const columnForm = reactive<ColumnDef>({
  name: '',
  type: 'VARCHAR',
  length: 255,
  decimals: null,
  nullable: true,
  primaryKey: false,
  autoIncrement: false,
  defaultValue: null,
  comment: null,
})
const editingColumnName = ref<string | null>(null)

const columnFormRules = {
  name: [{ required: true, message: '请输入列名', trigger: 'blur' }],
  type: [{ required: true, message: '请选择类型', trigger: 'change' }],
}

// Create table dialog
const createDialogVisible = ref(false)
const createFormRef = ref()
const createForm = reactive({
  name: '',
  comment: '',
})

const createFormRules = {
  name: [
    { required: true, message: '请输入表名', trigger: 'blur' },
    { pattern: /^[a-zA-Z_][a-zA-Z0-9_]*$/, message: '表名只能包含字母、数字和下划线，且不能以数字开头', trigger: 'blur' },
  ],
}

const creatingColumns = ref<ColumnDef[]>([
  { name: 'id', type: 'INT', length: null, decimals: null, nullable: false, primaryKey: true, autoIncrement: true, defaultValue: null, comment: '主键ID' },
])

// Column type options
const typeOptions = [
  { label: 'VARCHAR', value: 'VARCHAR' },
  { label: 'CHAR', value: 'CHAR' },
  { label: 'INT', value: 'INT' },
  { label: 'BIGINT', value: 'BIGINT' },
  { label: 'TINYINT', value: 'TINYINT' },
  { label: 'SMALLINT', value: 'SMALLINT' },
  { label: 'DECIMAL', value: 'DECIMAL' },
  { label: 'FLOAT', value: 'FLOAT' },
  { label: 'DOUBLE', value: 'DOUBLE' },
  { label: 'TEXT', value: 'TEXT' },
  { label: 'MEDIUMTEXT', value: 'MEDIUMTEXT' },
  { label: 'LONGTEXT', value: 'LONGTEXT' },
  { label: 'DATETIME', value: 'DATETIME' },
  { label: 'DATE', value: 'DATE' },
  { label: 'TIMESTAMP', value: 'TIMESTAMP' },
  { label: 'TIME', value: 'TIME' },
  { label: 'YEAR', value: 'YEAR' },
  { label: 'JSON', value: 'JSON' },
  { label: 'BLOB', value: 'BLOB' },
  { label: 'MEDIUMBLOB', value: 'MEDIUMBLOB' },
  { label: 'LONGBLOB', value: 'LONGBLOB' },
]

const typesWithLength = new Set(['VARCHAR', 'CHAR', 'INT', 'BIGINT', 'TINYINT', 'SMALLINT', 'MEDIUMINT'])
const typesWithDecimals = new Set(['DECIMAL', 'FLOAT', 'DOUBLE'])

const showLength = computed(() => typesWithLength.has(columnForm.type) || columnForm.type === 'VARCHAR')
const showDecimals = computed(() => typesWithDecimals.has(columnForm.type))

// Generated SQL preview
const generatedSql = ref('')

// ── Data CRUD ─────────────────────────────────────────────────────

// Entity CRUD dialog
const entityDialogVisible = ref(false)
const entityDialogTitle = ref('')
const entityFormRef = ref()
const entityForm = reactive({
  name: '',
  displayName: '',
  description: '',
})
const editingEntityId = ref<string | null>(null)

const entityFormRules = {
  name: [
    { required: true, message: '请输入名称', trigger: 'blur' },
    { pattern: /^[a-zA-Z_][a-zA-Z0-9_]*$/, message: '只能包含字母、数字和下划线，且不能以数字开头', trigger: 'blur' },
  ],
}

function openCreateEntity() {
  window.location.href = '/data-modeling/designer'
}

function openEditEntity(entity: any) {
  window.location.href = `/data-modeling/designer/${entity.id}`
}

async function handleSaveEntity() {
  if (!entityFormRef.value) return
  const valid = await entityFormRef.value.validate().catch(() => false)
  if (!valid) return

  try {
    if (editingEntityId.value) {
      await api.put(`/data-modeling/entities/${editingEntityId.value}`, {
        name: entityForm.name,
        displayName: entityForm.displayName || null,
        description: entityForm.description || null,
      })
      ElMessage.success('模型已更新')
    } else {
      await api.post('/data-modeling/entities', {
        name: entityForm.name,
        displayName: entityForm.displayName || null,
        description: entityForm.description || null,
      })
      ElMessage.success('模型已创建')
    }
    entityDialogVisible.value = false
    await fetchEntities()
  } catch {
    // handled by interceptor
  }
}

async function handleDeleteEntity(id: string, name: string) {
  try {
    await ElMessageBox.confirm(
      `确定要删除模型「${name}」吗？其下的所有字段和关系将被级联删除！`,
      '确认删除',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
    )
    await api.delete(`/data-modeling/entities/${id}`)
    ElMessage.success('模型已删除')
    await fetchEntities()
  } catch {
    // cancelled
  }
}

function handleEditSelectedEntity() {
  if (selectedEntityIds.value.length === 1) {
    const entity = entities.value.find((e: any) => e.id === selectedEntityIds.value[0])
    if (entity) openEditEntity(entity)
  }
}

async function handleBatchDeleteEntity() {
  if (selectedEntityIds.value.length === 0) {
    ElMessage.warning('请选择要删除的模型')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedEntityIds.value.length} 个模型吗？其下的所有字段和关系将被级联删除！`,
      '确认',
      { type: 'warning' }
    )
    for (const id of selectedEntityIds.value) {
      await api.delete(`/data-modeling/entities/${id}`)
    }
    ElMessage.success('模型已删除')
    selectedEntityIds.value = []
    await fetchEntities()
  } catch {
    // cancelled
  }
}

async function fetchEntities() {
  try {
    const res = await api.get('/data-modeling/entities')
    entities.value = res.data
  } catch {
    entities.value = []
  }
}

async function fetchTables() {
  loading.value = true
  try {
    const res = await api.get('/data-modeling/tables')
    tables.value = res.data
  } catch {
    // handled by interceptor
  } finally {
    loading.value = false
  }
}

async function fetchTableDetail(name: string) {
  detailLoading.value = true
  try {
    const res = await api.get(`/data-modeling/tables/${encodeURIComponent(name)}`)
    tableDetail.value = res.data
    generatedSql.value = ''
  } catch {
    tableDetail.value = null
  } finally {
    detailLoading.value = false
  }
}

async function fetchTableData(name: string) {
  dataLoading.value = true
  try {
    const res = await api.get(`/data-modeling/tables/${encodeURIComponent(name)}/data`, {
      params: { page: dataPage.value, pageSize: dataPageSize.value },
    })
    tableData.value = res.data.rows
    tableDataTotal.value = res.data.total
  } catch {
    tableData.value = []
    tableDataTotal.value = 0
  } finally {
    dataLoading.value = false
  }
}

// ── View mode ──────────────────────────────────────────────────────

function selectTable(name: string) {
  selectedTableName.value = name
  viewMode.value = 'detail'
  activeTab.value = 'columns'
  dataPage.value = 1
  fetchTableDetail(name)
}

function backToList() {
  viewMode.value = 'list'
  selectedTableName.value = null
  tableDetail.value = null
}

// ── Create Table ───────────────────────────────────────────────────

function openCreateDialog() {
  createForm.name = ''
  createForm.comment = ''
  creatingColumns.value = [
    { name: 'id', type: 'INT', length: null, decimals: null, nullable: false, primaryKey: true, autoIncrement: true, defaultValue: null, comment: '主键ID' },
  ]
  createDialogVisible.value = true
}

function addCreateColumn() {
  creatingColumns.value.push({
    name: '',
    type: 'VARCHAR',
    length: 255,
    decimals: null,
    nullable: true,
    primaryKey: false,
    autoIncrement: false,
    defaultValue: null,
    comment: null,
  })
}

function removeCreateColumn(index: number) {
  if (creatingColumns.value.length <= 1) {
    ElMessage.warning('至少需要保留一个列')
    return
  }
  creatingColumns.value.splice(index, 1)
}

async function handleCreateTable() {
  if (!createFormRef.value) return
  const valid = await createFormRef.value.validate().catch(() => false)
  if (!valid) return

  // Validate columns
  for (let i = 0; i < creatingColumns.value.length; i++) {
    const col = creatingColumns.value[i]
    if (!col.name) {
      ElMessage.warning(`第 ${i + 1} 行列名不能为空`)
      return
    }
  }

  try {
    const payload = {
      name: createForm.name,
      comment: createForm.comment,
      columns: creatingColumns.value.map((c) => ({
        ...c,
        defaultValue: c.defaultValue || null,
        comment: c.comment || null,
        length: showLengthForType(c.type) ? (c.length || defaultLengthForType(c.type)) : null,
        decimals: typesWithDecimals.has(c.type) ? (c.decimals ?? 0) : null,
      })),
    }

    await api.post('/data-modeling/tables', payload)
    ElMessage.success(`表 "${createForm.name}" 已创建`)
    createDialogVisible.value = false
    await fetchTables()
  } catch {
    // handled by interceptor
  }
}

function showLengthForType(type: string): boolean {
  return typesWithLength.has(type) || type === 'VARCHAR'
}

function defaultLengthForType(type: string): number {
  if (type === 'VARCHAR') return 255
  if (['INT', 'MEDIUMINT'].includes(type)) return 11
  if (type === 'BIGINT') return 20
  if (type === 'SMALLINT') return 6
  if (type === 'TINYINT') return 4
  return 255
}

// ── Column CRUD ────────────────────────────────────────────────────

function openAddColumn() {
  columnEditMode.value = 'add'
  columnDialogTitle.value = '添加列'
  editingColumnName.value = null
  resetColumnForm()
  columnDialogVisible.value = true
}

function openEditColumn(col: ColumnInfo) {
  columnEditMode.value = 'edit'
  columnDialogTitle.value = '编辑列'
  editingColumnName.value = col.column_name

  // Parse column type to extract length/decimals
  let baseType = col.data_type.toUpperCase()
  let length = null
  let decimals = null

  const match = col.column_type.match(/^(\w+)(?:\((\d+)(?:,(\d+))?\))?/)
  if (match) {
    baseType = match[1].toUpperCase()
    if (match[2]) length = parseInt(match[2], 10)
    if (match[3]) decimals = parseInt(match[3], 10)
  }

  columnForm.name = col.column_name
  columnForm.type = baseType
  columnForm.length = length
  columnForm.decimals = decimals
  columnForm.nullable = col.is_nullable === 'YES'
  columnForm.primaryKey = col.column_key === 'PRI'
  columnForm.autoIncrement = col.extra.includes('auto_increment')
  columnForm.defaultValue = col.column_default
  columnForm.comment = col.column_comment

  columnDialogVisible.value = true
}

function resetColumnForm() {
  columnForm.name = ''
  columnForm.type = 'VARCHAR'
  columnForm.length = 255
  columnForm.decimals = null
  columnForm.nullable = true
  columnForm.primaryKey = false
  columnForm.autoIncrement = false
  columnForm.defaultValue = null
  columnForm.comment = null
}

async function handleSaveColumn() {
  if (!columnFormRef.value) return
  const valid = await columnFormRef.value.validate().catch(() => false)
  if (!valid) return

  if (!tableDetail.value) return

  const colPayload: ColumnDef = {
    ...columnForm,
    defaultValue: columnForm.defaultValue || null,
    comment: columnForm.comment || null,
    length: showLength.value ? (columnForm.length || defaultLengthForType(columnForm.type)) : null,
    decimals: typesWithDecimals.has(columnForm.type) ? (columnForm.decimals ?? 0) : null,
  }

  const operations: any[] = []

  if (columnEditMode.value === 'add') {
    operations.push({ action: 'add', column: colPayload })
  } else {
    operations.push({ action: 'modify', column: colPayload })
  }

  try {
    await api.put(`/data-modeling/tables/${encodeURIComponent(tableDetail.value.table_name)}`, { operations })
    ElMessage.success(columnEditMode.value === 'add' ? '列已添加' : '列已更新')
    columnDialogVisible.value = false
    await fetchTableDetail(tableDetail.value.table_name)
  } catch {
    // handled by interceptor
  }
}

async function handleDropColumn(col: ColumnInfo) {
  if (!tableDetail.value) return
  try {
    await ElMessageBox.confirm(
      `确定要删除列「${col.column_name}」吗？此操作不可撤销！`,
      '确认删除',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
    )

    const operations = [{ action: 'drop', column: { name: col.column_name } }]
    await api.put(`/data-modeling/tables/${encodeURIComponent(tableDetail.value.table_name)}`, { operations })
    ElMessage.success('列已删除')
    await fetchTableDetail(tableDetail.value.table_name)
  } catch {
    // cancelled
  }
}

async function handleDropTable() {
  if (!selectedTableName.value) return
  const name = selectedTableName.value
  try {
    await ElMessageBox.confirm(
      `确定要删除表「${name}」吗？表中的所有数据将永久丢失！`,
      '确认删除表',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
    )
    await api.delete(`/data-modeling/tables/${encodeURIComponent(name)}`)
    ElMessage.success(`表 "${name}" 已删除`)
    backToList()
    await fetchTables()
  } catch {
    // cancelled
  }
}

// ── SQL Preview ────────────────────────────────────────────────────

async function showSqlPreview() {
  if (!tableDetail.value) return
  try {
    if (generatedSql.value) {
      activeTab.value = 'sql'
      return
    }
    // Generate CREATE TABLE SQL from columns
    const columns = tableDetail.value.columns.map((c) => ({
      name: c.column_name,
      type: c.data_type.toUpperCase(),
      length: c.char_length || undefined,
      decimals: c.numeric_scale,
      nullable: c.is_nullable === 'YES',
      primaryKey: c.column_key === 'PRI',
      autoIncrement: c.extra.includes('auto_increment'),
      defaultValue: c.column_default,
      comment: c.column_comment,
    }))

    const payload = {
      name: tableDetail.value.table_name,
      comment: tableDetail.value.table_comment,
      columns,
    }

    const res = await api.post('/data-modeling/sql-preview', payload)
    generatedSql.value = res.data.sql
    activeTab.value = 'sql'
  } catch {
    // handled
  }
}

// ── Watchers ───────────────────────────────────────────────────────

watch(activeTab, (tab) => {
  if (tab === 'data' && selectedTableName.value && tableData.value.length === 0) {
    fetchTableData(selectedTableName.value)
  }
})

watch(dataPage, () => {
  if (selectedTableName.value) fetchTableData(selectedTableName.value)
})

watch(dataPageSize, () => {
  dataPage.value = 1
  if (selectedTableName.value) fetchTableData(selectedTableName.value)
})

onMounted(() => {
  fetchEntities()
  fetchTables()
})
</script>

<template>
  <!-- ──────── List View ──────── -->
  <template v-if="viewMode === 'list'">
    <el-card>
      <template #header>
        <div style="display: flex; flex-direction: column; gap: 10px">
          <div style="display: flex; justify-content: space-between; align-items: center">
            <div style="font-weight: bold; font-size: 16px">数据建模</div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px">
            <div style="display: flex; align-items: center; gap: 8px">
              <el-button-group>
                <el-button
                  :type="activeListTab === 'model' ? 'primary' : 'default'"
                  size="small"
                  @click="activeListTab = 'model'"
                >
                  <el-icon><Coin /></el-icon> 数据模型
                </el-button>
                <el-button
                  :type="activeListTab === 'table' ? 'primary' : 'default'"
                  size="small"
                  @click="activeListTab = 'table'"
                >
                  <el-icon><Grid /></el-icon> 物理表
                </el-button>
              </el-button-group>
              <el-button v-if="activeListTab === 'model'" type="primary" size="small" @click="openCreateEntity">
                <el-icon><Plus /></el-icon> 新建
              </el-button>
              <el-button
                v-if="activeListTab === 'model'"
                type="warning"
                size="small"
                :disabled="selectedEntityIds.length !== 1"
                @click="handleEditSelectedEntity"
              >
                <el-icon><Edit /></el-icon> 编辑
              </el-button>
              <el-button
                v-if="activeListTab === 'model'"
                type="danger"
                size="small"
                :disabled="selectedEntityIds.length === 0"
                @click="handleBatchDeleteEntity"
              >
                <el-icon><Delete /></el-icon> 删除
              </el-button>
              <el-button v-if="activeListTab === 'table'" type="primary" size="small" @click="openCreateDialog">
                <el-icon><Plus /></el-icon> 新建
              </el-button>
              <el-button size="small" @click="fetchEntities(); fetchTables();">
                <el-icon><Refresh /></el-icon> 刷新
              </el-button>
            </div>
            <el-input
              v-model="search"
              :placeholder="activeListTab === 'model' ? '搜索模型...' : '搜索表名...'"
              clearable
              style="width: 220px"
              :prefix-icon="'Search'"
              size="small"
            />
          </div>
        </div>
      </template>

      <!-- ── Model Entity List ── -->
      <template v-if="activeListTab === 'model'">
        <el-table
          :data="paginatedEntities"
          border
          stripe
          v-loading="loading"
          @selection-change="(val: any[]) => selectedEntityIds = val.map((v: any) => v.id)"
          @row-dblclick="(row: any) => openEditEntity(row)"
        >
          <el-table-column type="selection" width="50" />
          <el-table-column label="实体名" min-width="160">
            <template #default="{ row }">
              <div style="display: flex; align-items: center; gap: 6px">
                <el-icon color="#409eff"><Coin /></el-icon>
                <span>{{ row.displayName || row.name }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="name" label="表名" width="130" />
          <el-table-column label="字段数" width="80" align="center">
            <template #default="{ row }">
              <el-tag size="small" type="info">{{ row.fieldCount ?? 0 }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="关系数" width="80" align="center">
            <template #default="{ row }">
              <el-tag size="small" type="warning">{{ row.relationshipCount ?? 0 }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="描述" min-width="200">
            <template #default="{ row }">{{ row.description || '-' }}</template>
          </el-table-column>
          <el-table-column label="创建时间" width="170">
            <template #default="{ row }">{{ row.createdAt ? new Date(row.createdAt).toLocaleString('zh-CN') : '-' }}</template>
          </el-table-column>
        </el-table>

        <div v-if="entities.length === 0 && !loading" style="text-align: center; padding: 40px; color: #909399">
          <el-icon :size="32" color="#dcdfe6"><Coin /></el-icon>
          <p style="margin-top: 8px">暂无数据模型，点击左上角「新建」创建</p>
        </div>

        <div v-if="entitiesForDisplay.length > 0" style="display: flex; justify-content: flex-end; margin-top: 16px">
          <el-pagination
            v-model:current-page="currentPage"
            v-model:page-size="pageSize"
            :total="entitiesForDisplay.length"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
          />
        </div>
      </template>

      <!-- ── Physical Table List ── -->
      <template v-if="activeListTab === 'table'">
        <el-table
          :data="paginatedTables"
          border
          stripe
          v-loading="loading"
          @row-click="(row: UserTable) => selectTable(row.table_name)"
          style="cursor: pointer"
        >
          <el-table-column prop="table_name" label="表名" min-width="180">
            <template #default="{ row }">
              <el-link type="primary" :underline="false">{{ row.table_name }}</el-link>
            </template>
          </el-table-column>
          <el-table-column prop="table_comment" label="注释" min-width="200">
            <template #default="{ row }">{{ row.table_comment || '-' }}</template>
          </el-table-column>
          <el-table-column prop="engine" label="引擎" width="100" />
          <el-table-column prop="table_rows" label="行数" width="80" align="right" />
          <el-table-column prop="create_time" label="创建时间" width="170" />
        </el-table>

        <div style="display: flex; justify-content: flex-end; margin-top: 16px">
          <el-pagination
            v-model:current-page="currentPage"
            v-model:page-size="pageSize"
            :total="tablesForDisplay.length"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next, jumper"
          />
        </div>
      </template>
    </el-card>

    <!-- Entity Create/Edit Dialog -->
    <el-dialog v-model="entityDialogVisible" :title="entityDialogTitle" width="420px" :close-on-click-modal="false">
      <el-form ref="entityFormRef" :model="entityForm" :rules="entityFormRules" label-width="80px" size="small">
        <el-form-item label="名称" prop="name">
          <el-input v-model="entityForm.name" placeholder="如 customer" />
        </el-form-item>
        <el-form-item label="显示名">
          <el-input v-model="entityForm.displayName" placeholder="如 客户" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="entityForm.description" type="textarea" :rows="3" placeholder="模型描述" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="entityDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSaveEntity">
          {{ editingEntityId ? '保存' : '创建' }}
        </el-button>
      </template>
    </el-dialog>

    <!-- Create Table Dialog -->
    <el-dialog v-model="createDialogVisible" title="新建表" width="700px" :close-on-click-modal="false">
      <el-form ref="createFormRef" :model="createForm" :rules="createFormRules" label-width="100px">
        <el-form-item label="表名" prop="name">
          <el-input v-model="createForm.name" placeholder="例如：products" />
        </el-form-item>
        <el-form-item label="注释">
          <el-input v-model="createForm.comment" placeholder="例如：产品表" />
        </el-form-item>
        <el-form-item label="列定义">
          <div style="width: 100%">
            <div
              v-for="(col, index) in creatingColumns"
              :key="index"
              style="display: flex; gap: 6px; align-items: center; margin-bottom: 8px"
            >
              <el-input v-model="col.name" placeholder="列名" style="width: 130px" size="small" />
              <el-select v-model="col.type" style="width: 120px" size="small">
                <el-option v-for="opt in typeOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
              </el-select>
              <el-checkbox v-model="col.primaryKey" size="small" title="主键">PK</el-checkbox>
              <el-checkbox v-model="col.autoIncrement" size="small" title="自增">AI</el-checkbox>
              <el-checkbox v-model="col.nullable" size="small" title="允许为空">NULL</el-checkbox>
              <el-button size="small" type="danger" :icon="'Delete'" circle @click="removeCreateColumn(index)" />
            </div>
            <el-button size="small" @click="addCreateColumn">
              <el-icon><Plus /></el-icon> 添加列
            </el-button>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleCreateTable">创建</el-button>
      </template>
    </el-dialog>
  </template>

  <!-- ──────── Detail View ──────── -->
  <template v-else-if="viewMode === 'detail' && tableDetail">
    <el-card>
      <template #header>
        <div style="display: flex; justify-content: space-between; align-items: center">
          <div style="display: flex; align-items: center; gap: 12px">
            <el-button size="small" @click="backToList">
              <el-icon><ArrowLeft /></el-icon>
              返回
            </el-button>
            <span style="font-weight: bold; font-size: 16px">
              {{ tableDetail.table_name }}
            </span>
            <el-tag size="small" type="info">{{ tableDetail.engine }}</el-tag>
            <span v-if="tableDetail.table_comment" style="color: #909399; font-size: 13px">
              — {{ tableDetail.table_comment }}
            </span>
          </div>
          <el-button type="danger" size="small" @click="handleDropTable">
            <el-icon><Delete /></el-icon>
            删除表
          </el-button>
        </div>
      </template>

      <el-tabs v-model="activeTab">
        <!-- ── Columns Tab ── -->
        <el-tab-pane label="列定义" name="columns">
          <div style="margin-bottom: 12px; display: flex; gap: 8px">
            <el-button type="primary" size="small" @click="openAddColumn">
              <el-icon><Plus /></el-icon>添加列
            </el-button>
            <el-button size="small" @click="showSqlPreview">
              <el-icon><View /></el-icon>查看SQL
            </el-button>
          </div>

          <el-table :data="tableDetail.columns" border stripe v-loading="detailLoading" size="small">
            <el-table-column prop="column_name" label="列名" width="160" />
            <el-table-column prop="column_type" label="类型" width="140" />
            <el-table-column label="可空" width="60" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.is_nullable === 'YES'" size="small" type="info">YES</el-tag>
                <el-tag v-else size="small" type="danger">NO</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="默认值" width="120">
              <template #default="{ row }">
                <code style="font-size: 12px">{{ row.column_default || '-' }}</code>
              </template>
            </el-table-column>
            <el-table-column label="主键" width="60" align="center">
              <template #default="{ row }">
                <el-icon v-if="row.column_key === 'PRI'" color="#e6a23c"><StarFilled /></el-icon>
              </template>
            </el-table-column>
            <el-table-column label="自增" width="60" align="center">
              <template #default="{ row }">
                <el-icon v-if="row.extra.includes('auto_increment')" color="#67c23a"><Connection /></el-icon>
              </template>
            </el-table-column>
            <el-table-column prop="column_comment" label="注释" min-width="160">
              <template #default="{ row }">{{ row.column_comment || '-' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="130" fixed="right">
              <template #default="{ row }">
                <el-button size="small" text @click="openEditColumn(row)">
                  <el-icon><Edit /></el-icon>
                </el-button>
                <el-button size="small" text type="danger" @click="handleDropColumn(row)">
                  <el-icon><Delete /></el-icon>
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- ── Data Tab ── -->
        <el-tab-pane label="数据浏览" name="data">
          <div style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center">
            <span style="color: #909399">共 {{ tableDataTotal }} 条记录</span>
            <el-button size="small" @click="selectedTableName && fetchTableData(selectedTableName)">
              <el-icon><Refresh /></el-icon>刷新
            </el-button>
          </div>

          <el-table
            :data="tableData"
            border
            stripe
            v-loading="dataLoading"
            size="small"
            max-height="500"
            style="width: 100%; overflow-x: auto"
          >
            <template v-if="tableData.length > 0">
              <el-table-column
                v-for="col in tableDetail.columns"
                :key="col.column_name"
                :prop="col.column_name"
                :label="col.column_name"
                min-width="120"
              >
                <template #default="{ row }">
                  <code style="font-size: 12px">{{ row[col.column_name] ?? 'NULL' }}</code>
                </template>
              </el-table-column>
            </template>
            <template #empty>
              <el-empty description="暂无数据" />
            </template>
          </el-table>

          <div v-if="tableDataTotal > 0" style="display: flex; justify-content: flex-end; margin-top: 12px">
            <el-pagination
              v-model:current-page="dataPage"
              v-model:page-size="dataPageSize"
              :total="tableDataTotal"
              :page-sizes="[20, 50, 100, 200]"
              layout="total, sizes, prev, pager, next, jumper"
              background
              small
            />
          </div>
        </el-tab-pane>

        <!-- ── SQL Tab ── -->
        <el-tab-pane label="SQL" name="sql">
          <div style="margin-bottom: 8px; color: #909399; font-size: 13px">CREATE TABLE 语句</div>
          <el-input
            v-if="generatedSql"
            :model-value="generatedSql"
            type="textarea"
            :rows="20"
            readonly
            style="font-family: 'Courier New', monospace; font-size: 13px"
          />
          <el-empty v-else description="点击「查看SQL」按钮生成" />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- Add/Edit Column Dialog -->
    <el-dialog v-model="columnDialogVisible" :title="columnDialogTitle" width="550px" :close-on-click-modal="false">
      <el-form ref="columnFormRef" :model="columnForm" :rules="columnFormRules" label-width="110px">
        <el-form-item label="列名" prop="name">
          <el-input v-model="columnForm.name" placeholder="例如：username" :disabled="columnEditMode === 'edit'" />
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="类型" prop="type">
              <el-select v-model="columnForm.type" style="width: 100%" filterable>
                <el-option v-for="opt in typeOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="6" v-if="showLength">
            <el-form-item label="长度">
              <el-input-number v-model="columnForm.length" :min="1" :max="65535" style="width: 100%" controls-position="right" />
            </el-form-item>
          </el-col>
          <el-col :span="6" v-if="showDecimals">
            <el-form-item label="小数位">
              <el-input-number v-model="columnForm.decimals" :min="0" :max="30" style="width: 100%" controls-position="right" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="默认值">
          <el-input v-model="columnForm.defaultValue" placeholder="留空表示无默认值" />
        </el-form-item>
        <el-form-item label="注释">
          <el-input v-model="columnForm.comment" placeholder="列注释" />
        </el-form-item>
        <el-form-item>
          <div style="display: flex; gap: 16px">
            <el-checkbox v-model="columnForm.nullable">允许为空</el-checkbox>
            <el-checkbox v-model="columnForm.primaryKey">主键</el-checkbox>
            <el-checkbox
              v-model="columnForm.autoIncrement"
              :disabled="!columnForm.primaryKey || !['INT', 'BIGINT', 'SMALLINT', 'MEDIUMINT', 'TINYINT'].includes(columnForm.type)"
            >
              自增
            </el-checkbox>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="columnDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSaveColumn">保存</el-button>
      </template>
    </el-dialog>
  </template>
</template>
