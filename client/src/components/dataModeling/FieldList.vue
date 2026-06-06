<script setup lang="ts">
import { computed } from 'vue'
import type { Field } from '../../types/dataModeling'
import { FIELD_TYPE_OPTIONS } from '../../types/dataModeling'

const props = defineProps<{
  fields: Field[]
  selectedFieldId: string | null
}>()

const emit = defineEmits<{
  select: [id: string]
  add: []
}>()

const empty = computed(() => props.fields.length === 0)

function getTypeIcon(type: string): string {
  const map: Record<string, string> = {
    TEXT: 'EditPen',
    LONG_TEXT: 'Document',
    NUMBER: 'Coin',
    DECIMAL: 'Money',
    DATE: 'Calendar',
    TIME: 'Timer',
    DATETIME: 'Clock',
    BOOLEAN: 'Select',
    FILE: 'FolderOpened',
    IMAGE: 'Picture',
    RELATIONSHIP: 'Link',
  }
  return map[type] || 'QuestionFilled'
}

function getTypeLabel(type: string): string {
  return FIELD_TYPE_OPTIONS.find((o) => o.value === type)?.label || type
}
</script>

<template>
  <div class="field-list">
    <div
      v-for="field in fields"
      :key="field.id"
      class="field-item"
      :class="{ 'is-selected': field.id === selectedFieldId }"
      @click.stop="emit('select', field.id)"
    >
      <el-icon :size="14" style="margin-right: 6px; color: #409eff">
        <component :is="getTypeIcon(field.type)" />
      </el-icon>
      <span class="field-name">{{ field.displayName || field.name }}</span>
      <span class="field-type-tag">{{ getTypeLabel(field.type) }}</span>
      <el-tag v-if="field.isRequired" size="small" type="danger" effect="plain" style="margin-left: auto">必填</el-tag>
    </div>

    <div v-if="empty" class="field-empty">
      <el-icon :size="16" color="#c0c4cc"><Plus /></el-icon>
      <span>暂无字段，点击添加</span>
    </div>

    <div class="field-add" @click.stop="emit('add')">
      <el-icon :size="14"><Plus /></el-icon>
      <span>添加字段</span>
    </div>
  </div>
</template>

<style scoped>
.field-list {
  border-top: 1px solid #ebeef5;
}
.field-item {
  display: flex;
  align-items: center;
  padding: 6px 12px;
  cursor: pointer;
  transition: background-color 0.15s;
  font-size: 13px;
  border-bottom: 1px solid #f5f7fa;
}
.field-item:hover {
  background-color: #ecf5ff;
}
.field-item.is-selected {
  background-color: #d9ecff;
}
.field-name {
  margin-right: 8px;
  font-weight: 500;
  color: #303133;
}
.field-type-tag {
  font-size: 11px;
  color: #909399;
  background: #f4f4f5;
  padding: 1px 6px;
  border-radius: 2px;
}
.field-empty {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: center;
  padding: 12px;
  color: #c0c4cc;
  font-size: 13px;
}
.field-add {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: center;
  padding: 8px;
  color: #409eff;
  font-size: 13px;
  cursor: pointer;
  transition: background-color 0.15s;
}
.field-add:hover {
  background-color: #ecf5ff;
}
</style>
