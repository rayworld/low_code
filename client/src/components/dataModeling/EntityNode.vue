<script setup lang="ts">
import { computed } from 'vue'
import type { Entity } from '../../types/dataModeling'
import FieldList from './FieldList.vue'

const props = defineProps<{
  entity: Entity
  selectedFieldId: string | null
  isSelected: boolean
}>()

const emit = defineEmits<{
  select: []
  selectField: [id: string]
  addField: []
  delete: []
}>()

const fieldCount = computed(() => props.entity.fields?.length ?? 0)
const relCount = computed(() => props.entity.relationships?.length ?? 0)
</script>

<template>
  <div
    class="entity-node"
    :class="{ 'is-selected': isSelected }"
    @click.stop="emit('select')"
  >
    <!-- Header -->
    <div class="entity-header">
      <div class="entity-header-left">
        <el-icon :size="18" color="#409eff"><Coin /></el-icon>
        <span class="entity-title">{{ entity.displayName || entity.name }}</span>
      </div>
      <div class="entity-header-actions">
        <el-tooltip content="删除实体" placement="top">
          <el-button size="small" text type="danger" @click.stop="emit('delete')">
            <el-icon><Delete /></el-icon>
          </el-button>
        </el-tooltip>
      </div>
    </div>

    <!-- Meta info -->
    <div class="entity-meta">
      <el-tag size="small" effect="plain" type="info">表: {{ entity.name }}</el-tag>
      <el-tag v-if="fieldCount > 0" size="small" effect="plain" type="success">{{ fieldCount }} 字段</el-tag>
      <el-tag v-if="relCount > 0" size="small" effect="plain" type="warning">{{ relCount }} 关联</el-tag>
    </div>

    <!-- Description -->
    <div v-if="entity.description" class="entity-desc">
      {{ entity.description }}
    </div>

    <!-- Fields -->
    <FieldList
      :fields="entity.fields ?? []"
      :selected-field-id="selectedFieldId"
      @select="emit('selectField', $event)"
      @add="emit('addField')"
    />
  </div>
</template>

<style scoped>
.entity-node {
  background: #fff;
  border: 2px solid #e4e7ed;
  border-radius: 8px;
  width: 320px;
  overflow: hidden;
  transition: box-shadow 0.2s, border-color 0.2s;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
.entity-node:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}
.entity-node.is-selected {
  border-color: #409eff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.2);
}
.entity-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: linear-gradient(135deg, #f0f9ff, #e6f7ff);
  border-bottom: 1px solid #ebeef5;
}
.entity-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.entity-title {
  font-weight: 600;
  font-size: 14px;
  color: #303133;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.entity-header-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
.entity-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px 12px;
  background: #fafafa;
  border-bottom: 1px solid #f5f7fa;
}
.entity-desc {
  padding: 6px 12px;
  font-size: 12px;
  color: #909399;
  border-bottom: 1px solid #f5f7fa;
  line-height: 1.4;
}
</style>
