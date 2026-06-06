<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessageBox } from 'element-plus'
import type { Relationship, RelationshipType, Entity } from '../../types/dataModeling'
import { RELATIONSHIP_TYPE_OPTIONS } from '../../types/dataModeling'

const props = defineProps<{
  relationships: Relationship[] | null
  entities: Entity[]
  selectedRelationship: Relationship | null
}>()

const emit = defineEmits<{
  select: [rel: Relationship]
  create: [data: {
    name?: string
    fromEntityId: string
    fromFieldId: string
    toEntityId: string
    toFieldId: string
    type: RelationshipType
  }]
  delete: [id: string]
}>()

// Create relationship dialog
const dialogVisible = ref(false)
const newRel = ref({
  name: '',
  fromEntityId: '',
  fromFieldId: '',
  toEntityId: '',
  toFieldId: '',
  type: 'ONE_TO_MANY' as RelationshipType,
})

const fromFieldOptions = ref<{ label: string; value: string }[]>([])
const toFieldOptions = ref<{ label: string; value: string }[]>([])

function watchEntityFields(entityId: string, target: 'from' | 'to') {
  const entity = props.entities.find((e) => e.id === entityId)
  const fields = (entity?.fields ?? []).map((f) => ({
    label: `${f.displayName || f.name} (${f.type})`,
    value: f.id,
  }))
  if (target === 'from') {
    fromFieldOptions.value = fields
    newRel.value.fromFieldId = ''
  } else {
    toFieldOptions.value = fields
    newRel.value.toFieldId = ''
  }
}

function openCreateDialog() {
  newRel.value = {
    name: '',
    fromEntityId: '',
    fromFieldId: '',
    toEntityId: '',
    toFieldId: '',
    type: 'ONE_TO_MANY',
  }
  fromFieldOptions.value = []
  toFieldOptions.value = []
  dialogVisible.value = true
}

async function handleCreate() {
  if (!newRel.value.fromEntityId || !newRel.value.toEntityId || !newRel.value.fromFieldId || !newRel.value.toFieldId) {
    return
  }
  emit('create', { ...newRel.value, name: newRel.value.name || undefined })
  dialogVisible.value = false
}

async function handleDelete(rel: Relationship) {
  try {
    await ElMessageBox.confirm(
      `确定要删除关系「${rel.name || rel.type}」吗？`,
      '确认删除',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
      }
    )
    emit('delete', rel.id)
  } catch {
    // cancelled
  }
}

function getEntityName(id: string): string {
  return props.entities.find((e) => e.id === id)?.displayName || props.entities.find((e) => e.id === id)?.name || id
}

function getFieldName(id: string): string {
  for (const e of props.entities) {
    const f = e.fields?.find((f) => f.id === id)
    if (f) return f.displayName || f.name
  }
  return id
}

const typeLabels: Record<string, string> = {
  ONE_TO_MANY: '一对多',
  MANY_TO_ONE: '多对一',
  ONE_TO_ONE: '一对一',
}
</script>

<template>
  <div class="config-panel">
    <div class="config-header">
      <el-icon :size="18" color="#409eff"><Link /></el-icon>
      <span>关系管理</span>
    </div>

    <div style="padding: 12px 16px">
      <el-button size="small" type="primary" @click="openCreateDialog" style="width: 100%">
        <el-icon><Plus /></el-icon> 新建关系
      </el-button>
    </div>

    <!-- Relationship list -->
    <div v-if="relationships && relationships.length > 0" class="rel-list">
      <div
        v-for="rel in relationships"
        :key="rel.id"
        class="rel-item"
        :class="{ 'is-selected': selectedRelationship?.id === rel.id }"
        @click="emit('select', rel)"
      >
        <div class="rel-header">
          <el-tag size="small" :type="rel.type === 'ONE_TO_ONE' ? 'success' : rel.type === 'ONE_TO_MANY' ? 'warning' : 'info'">
            {{ typeLabels[rel.type] || rel.type }}
          </el-tag>
          <el-button size="small" text type="danger" @click.stop="handleDelete(rel)">
            <el-icon><Delete /></el-icon>
          </el-button>
        </div>
        <div class="rel-path">
          <span class="rel-entity">{{ getEntityName(rel.fromEntityId) }}</span>
          <el-icon :size="12"><Right /></el-icon>
          <span class="rel-entity">{{ getEntityName(rel.toEntityId) }}</span>
        </div>
        <div class="rel-field-path">
          {{ getFieldName(rel.fromFieldId) }} → {{ getFieldName(rel.toFieldId) }}
        </div>
        <div v-if="rel.name" class="rel-name">{{ rel.name }}</div>
      </div>
    </div>

    <div v-else style="padding: 16px; text-align: center; color: #909399; font-size: 13px">
      暂无关系定义
    </div>

    <!-- Create dialog -->
    <el-dialog v-model="dialogVisible" title="新建关系" width="480px" :close-on-click-modal="false">
      <el-form label-width="100px" size="small">
        <el-form-item label="关系名称">
          <el-input v-model="newRel.name" placeholder="可选，如「订单属于客户」" />
        </el-form-item>
        <el-form-item label="关系类型">
          <el-select v-model="newRel.type" style="width: 100%">
            <el-option
              v-for="opt in RELATIONSHIP_TYPE_OPTIONS"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="来源实体">
          <el-select
            v-model="newRel.fromEntityId"
            style="width: 100%"
            @change="(v: string) => watchEntityFields(v, 'from')"
          >
            <el-option
              v-for="e in entities"
              :key="e.id"
              :label="e.displayName || e.name"
              :value="e.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="来源字段">
          <el-select v-model="newRel.fromFieldId" style="width: 100%" :disabled="!newRel.fromEntityId">
            <el-option v-for="f in fromFieldOptions" :key="f.value" :label="f.label" :value="f.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="目标实体">
          <el-select
            v-model="newRel.toEntityId"
            style="width: 100%"
            @change="(v: string) => watchEntityFields(v, 'to')"
          >
            <el-option
              v-for="e in entities"
              :key="e.id"
              :label="e.displayName || e.name"
              :value="e.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="目标字段">
          <el-select v-model="newRel.toFieldId" style="width: 100%" :disabled="!newRel.toEntityId">
            <el-option v-for="f in toFieldOptions" :key="f.value" :label="f.label" :value="f.value" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleCreate">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.config-panel {
  height: 100%;
  overflow-y: auto;
}
.config-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  font-weight: 600;
  font-size: 14px;
  border-bottom: 1px solid #ebeef5;
  background: #fafafa;
}
.rel-list {
  padding: 0;
}
.rel-item {
  padding: 10px 16px;
  border-bottom: 1px solid #f5f7fa;
  cursor: pointer;
  transition: background-color 0.15s;
}
.rel-item:hover {
  background-color: #ecf5ff;
}
.rel-item.is-selected {
  background-color: #d9ecff;
}
.rel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}
.rel-path {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #303133;
}
.rel-entity {
  font-weight: 500;
}
.rel-field-path {
  font-size: 12px;
  color: #909399;
  margin-top: 2px;
}
.rel-name {
  font-size: 12px;
  color: #409eff;
  margin-top: 2px;
  font-style: italic;
}
</style>
