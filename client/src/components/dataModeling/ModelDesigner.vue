<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useDataModelingStore } from '../../stores/dataModeling'
import EntityNode from './EntityNode.vue'
import EntityConfig from './EntityConfig.vue'
import FieldConfig from './FieldConfig.vue'
import RelationshipConfig from './RelationshipConfig.vue'
import { FIELD_TYPE_OPTIONS } from '../../types/dataModeling'
import type { FieldType, Entity } from '../../types/dataModeling'

const store = useDataModelingStore()

// ── View mode for right panel ──────────────────────────────────

type RightTab = 'entity' | 'field' | 'relationship'
const rightTab = ref<RightTab>('entity')

watch(
  () => store.selectedFieldId,
  (id) => {
    if (id) rightTab.value = 'field'
  }
)

watch(
  () => store.selectedEntityId,
  (id) => {
    if (id && !store.selectedFieldId) rightTab.value = 'entity'
  }
)

watch(
  () => store.editingRelationship,
  (r) => {
    if (r) rightTab.value = 'relationship'
  }
)

function selectEntity(entity: Entity) {
  store.selectEntity(entity.id)
  rightTab.value = 'entity'
}

// ── Add Entity Dialog ──────────────────────────────────────────

const addDialogVisible = ref(false)
const newEntityName = ref('')
const newEntityDisplayName = ref('')

function openAddDialog() {
  newEntityName.value = ''
  newEntityDisplayName.value = ''
  addDialogVisible.value = true
}

async function handleAddEntity() {
  if (!newEntityName.value) return
  await store.addEntity(newEntityName.value, newEntityDisplayName.value || undefined)
  addDialogVisible.value = false
}

// ── Add Field Dialog ───────────────────────────────────────────

const addFieldDialogVisible = ref(false)
const addFieldEntityId = ref('')
const newField = ref({
  name: '',
  displayName: '',
  type: 'TEXT' as FieldType,
  isRequired: false,
  isUnique: false,
  maxLength: null as number | null,
})

function openAddFieldDialog(entityId: string) {
  addFieldEntityId.value = entityId
  newField.value = {
    name: '',
    displayName: '',
    type: 'TEXT',
    isRequired: false,
    isUnique: false,
    maxLength: null,
  }
  addFieldDialogVisible.value = true
}

async function handleAddField() {
  if (!newField.value.name || !addFieldEntityId.value) return
  await store.addField(addFieldEntityId.value, {
    name: newField.value.name,
    displayName: newField.value.displayName || newField.value.name,
    type: newField.value.type,
    isRequired: newField.value.isRequired,
    isUnique: newField.value.isUnique,
    maxLength: newField.value.maxLength,
  })
  addFieldDialogVisible.value = false
}

// ── Save / Sync ────────────────────────────────────────────────

const saving = ref(false)

async function handleSave() {
  saving.value = true
  try {
    // Sync all entities, fields, relationships from backend
    // (each individual operation already saves to API immediately)
    await store.loadEntities()
    const total = store.entities.length
    const totalFields = store.entities.reduce((s, e) => s + (e.fields?.length ?? 0), 0)
    const totalRels = store.entities.reduce((s, e) => s + (e.relationships?.length ?? 0), 0)
    ElMessage.success(`数据模型保存成功 — ${total} 个实体，${totalFields} 个字段，${totalRels} 个关系`)
    // Navigate back to data model list
    window.location.href = '/data-modeling'
  } finally {
    saving.value = false
  }
}

// ── Lifecycle ──────────────────────────────────────────────────

// Entities are loaded by ModelDesignerView
</script>

<template>
  <el-container style="height: 100%; background: #f0f2f5">
    <!-- ── Left: Component Palette ── -->
    <el-aside width="200px" style="background: #fff; border-right: 1px solid #e4e7ed">
      <div class="palette-header">组件库</div>
      <div class="palette-body">
        <div
          class="palette-item"
          draggable="true"
          @dragstart="(e: DragEvent) => e.dataTransfer?.setData('action', 'add-entity')"
          @click="openAddDialog"
        >
          <el-icon :size="18" color="#409eff"><Coin /></el-icon>
          <span>实体</span>
        </div>
        <div class="palette-item" @click="rightTab = 'relationship'">
          <el-icon :size="18" color="#67c23a"><Link /></el-icon>
          <span>关系</span>
        </div>
      </div>
      <div style="padding: 8px 12px; border-top: 1px solid #ebeef5">
        <el-button size="small" @click="store.selectEntity(null)" style="width: 100%">
          <el-icon><Refresh /></el-icon> 取消选中
        </el-button>
      </div>
    </el-aside>

    <!-- ── Center: Canvas ── -->
    <el-container>
      <el-header style="height: 48px; background: #fff; border-bottom: 1px solid #e4e7ed; display: flex; align-items: center; justify-content: space-between; padding: 0 16px">
        <div style="display: flex; align-items: center; gap: 8px">
          <el-icon :size="18" color="#409eff"><Coin /></el-icon>
          <span style="font-weight: 600; font-size: 14px">数据模型设计器</span>
          <el-tag v-if="store.entities.length > 0" size="small" type="info">
            {{ store.entities.length }} 个实体
          </el-tag>
        </div>
        <div style="display: flex; gap: 8px">
          <el-button size="small" @click="store.loadEntities()" :loading="store.loading">
            <el-icon><Refresh /></el-icon> 刷新
          </el-button>
          <el-button size="small" type="primary" @click="handleSave" :loading="saving">
            <el-icon><Check /></el-icon> 保存
          </el-button>
          <el-button size="small" @click="window.location.href = '/data-modeling'">
            <el-icon><Close /></el-icon> 取消
          </el-button>
        </div>
      </el-header>

      <el-main
        class="canvas-area"
        @drop.prevent="(e: DragEvent) => {
          const action = e.dataTransfer?.getData('action')
          if (action === 'add-entity') openAddDialog()
        }"
        @dragover.prevent
      >
        <!-- Empty state -->
        <div v-if="store.entities.length === 0 && !store.loading" class="canvas-empty">
          <el-icon :size="48" color="#dcdfe6"><Coin /></el-icon>
          <h3>开始构建数据模型</h3>
          <p>从左侧拖拽「实体」到画布，或点击下方按钮</p>
          <el-button type="primary" @click="openAddDialog">
            <el-icon><Plus /></el-icon> 新建实体
          </el-button>
        </div>

        <!-- Loading state -->
        <div v-if="store.loading" class="canvas-loading">
          <el-icon :size="32" class="is-loading"><Loading /></el-icon>
          <p>加载中...</p>
        </div>

        <!-- Entity nodes -->
        <div
          v-if="!store.loading"
          class="entity-grid"
        >
          <EntityNode
            v-for="entity in store.entities"
            :key="entity.id"
            :entity="entity"
            :is-selected="entity.id === store.selectedEntityId"
            :selected-field-id="store.selectedFieldId"
            @select="selectEntity(entity)"
            @select-field="store.selectField"
            @add-field="openAddFieldDialog(entity.id)"
            @delete="store.removeEntity(entity.id)"
          />
        </div>
      </el-main>
    </el-container>

    <!-- ── Right: Property Panel ── -->
    <el-aside width="340px" style="background: #fff; border-left: 1px solid #e4e7ed; overflow-y: auto">
      <el-tabs v-model="rightTab" style="padding: 0">
        <el-tab-pane label="实体" name="entity" lazy>
          <EntityConfig
            :entity="store.selectedEntity as any"
            @save="(id, data) => store.saveEntity(id, data)"
            @delete="(id) => store.removeEntity(id)"
          />
        </el-tab-pane>
        <el-tab-pane label="字段" name="field" lazy>
          <FieldConfig
            :field="store.selectedField as any"
            @save="(id, data) => store.saveField(id, data)"
            @delete="(id) => store.removeField(id)"
          />
        </el-tab-pane>
        <el-tab-pane label="关系" name="relationship" lazy>
          <RelationshipConfig
            :relationships="store.selectedEntity?.relationships ?? []"
            :entities="store.entities"
            :selected-relationship="store.editingRelationship"
            @select="store.selectRelationship"
            @create="(data) => store.addRelationship(data)"
            @delete="(id) => store.removeRelationship(id)"
          />
        </el-tab-pane>
      </el-tabs>
    </el-aside>

    <!-- ── Add Entity Dialog ── -->
    <el-dialog v-model="addDialogVisible" title="新建实体" width="400px" :close-on-click-modal="false">
      <el-form label-width="80px" size="small">
        <el-form-item
          label="名称"
          :rules="[
            { required: true, message: '请输入名称', trigger: 'blur' },
            { pattern: /^[a-zA-Z_][a-zA-Z0-9_]*$/, message: '只能包含字母、数字和下划线' },
          ]"
        >
          <el-input v-model="newEntityName" placeholder="用于生成表名，如 customer" />
        </el-form-item>
        <el-form-item label="显示名">
          <el-input v-model="newEntityDisplayName" placeholder="前端显示名称，如 客户" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleAddEntity">创建</el-button>
      </template>
    </el-dialog>

    <!-- ── Add Field Dialog ── -->
    <el-dialog v-model="addFieldDialogVisible" title="添加字段" width="450px" :close-on-click-modal="false">
      <el-form label-width="80px" size="small">
        <el-form-item label="字段名" :rules="[{ required: true, message: '请输入字段名' }]">
          <el-input v-model="newField.name" placeholder="如 email" />
        </el-form-item>
        <el-form-item label="显示名">
          <el-input v-model="newField.displayName" placeholder="如 邮箱" />
        </el-form-item>
        <el-form-item label="类型">
          <el-select v-model="newField.type" style="width: 100%">
            <el-option
              v-for="opt in FIELD_TYPE_OPTIONS"
              :key="opt.value"
              :label="`${opt.label} (${opt.mysqlExample})`"
              :value="opt.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="newField.type === 'TEXT'" label="长度">
          <el-input-number v-model="newField.maxLength" :min="1" :max="65535" style="width: 100%" controls-position="right" />
        </el-form-item>
        <el-form-item>
          <el-checkbox v-model="newField.isRequired">必填</el-checkbox>
          <el-checkbox v-model="newField.isUnique" style="margin-left: 16px">唯一</el-checkbox>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addFieldDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleAddField">添加</el-button>
      </template>
    </el-dialog>
  </el-container>
</template>

<style scoped>
.palette-header {
  padding: 12px 16px;
  font-weight: 600;
  font-size: 14px;
  border-bottom: 1px solid #ebeef5;
  color: #303133;
}
.palette-body {
  padding: 8px;
}
.palette-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px dashed #dcdfe6;
  border-radius: 6px;
  margin-bottom: 8px;
  cursor: grab;
  font-size: 14px;
  color: #303133;
  transition: all 0.15s;
  user-select: none;
}
.palette-item:hover {
  border-color: #409eff;
  color: #409eff;
  background: #ecf5ff;
}
.palette-item:active {
  cursor: grabbing;
}
.canvas-area {
  position: relative;
  min-height: 400px;
  background: #f5f7fa;
  background-image:
    radial-gradient(circle, #dcdfe6 1px, transparent 1px);
  background-size: 20px 20px;
}
.canvas-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 400px;
  gap: 12px;
  color: #909399;
}
.canvas-empty h3 {
  margin: 0;
  font-size: 18px;
  color: #606266;
}
.canvas-empty p {
  margin: 0;
  font-size: 14px;
}
.canvas-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 400px;
  gap: 12px;
  color: #909399;
}
.entity-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  padding: 16px;
  align-content: flex-start;
}
</style>
