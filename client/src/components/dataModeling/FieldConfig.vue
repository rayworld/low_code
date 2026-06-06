<script setup lang="ts">
import { ref, reactive, watch, computed } from 'vue'
import { ElMessageBox } from 'element-plus'
import { FIELD_TYPE_OPTIONS } from '../../types/dataModeling'
import type { FieldType } from '../../types/dataModeling'

const props = defineProps<{
  field: {
    id: string
    entityId: string
    name: string
    displayName: string | null
    type: FieldType
    mysqlType: string | null
    maxLength: number | null
    precision: number | null
    scale: number | null
    isRequired: boolean
    isUnique: boolean
    defaultValue: string | null
    description: string | null
    sort: number
  } | null
}>()

const emit = defineEmits<{
  save: [id: string, data: Record<string, any>]
  delete: [id: string]
}>()

const formRef = ref()
const form = reactive({
  name: '',
  displayName: '',
  type: 'TEXT' as FieldType,
  maxLength: null as number | null,
  precision: null as number | null,
  scale: null as number | null,
  isRequired: false,
  isUnique: false,
  defaultValue: '',
  description: '',
})

watch(
  () => props.field,
  (f) => {
    if (f) {
      form.name = f.name
      form.displayName = f.displayName ?? ''
      form.type = f.type
      form.maxLength = f.maxLength
      form.precision = f.precision
      form.scale = f.scale
      form.isRequired = f.isRequired
      form.isUnique = f.isUnique
      form.defaultValue = f.defaultValue ?? ''
      form.description = f.description ?? ''
    } else {
      form.name = ''
      form.displayName = ''
      form.type = 'TEXT'
      form.maxLength = null
      form.precision = null
      form.scale = null
      form.isRequired = false
      form.isUnique = false
      form.defaultValue = ''
      form.description = ''
    }
  },
  { immediate: true }
)

// Show length input only for TEXT type
const showLength = computed(() => form.type === 'TEXT')
const showPrecision = computed(() => form.type === 'DECIMAL' || form.type === 'NUMBER')

// Preview MySQL type
const mysqlPreview = computed(() => {
  switch (form.type) {
    case 'TEXT':
      return form.maxLength && form.maxLength <= 255
        ? `VARCHAR(${form.maxLength})`
        : 'VARCHAR(255)'
    case 'LONG_TEXT':
      if (form.maxLength && form.maxLength > 65535) return 'MEDIUMTEXT'
      if (form.maxLength && form.maxLength > 255) return 'TEXT'
      return 'TEXT'
    case 'NUMBER':
      if (form.maxLength) {
        if (form.maxLength <= 4) return 'TINYINT'
        if (form.maxLength <= 6) return 'SMALLINT'
        if (form.maxLength <= 11) return 'INT'
        return 'BIGINT'
      }
      return 'INT'
    case 'DECIMAL':
      return `DECIMAL(${form.precision || 10},${form.scale ?? 2})`
    case 'BOOLEAN':
      return 'TINYINT(1)'
    case 'DATE':
      return 'DATE'
    case 'TIME':
      return 'TIME'
    case 'DATETIME':
      return 'DATETIME'
    case 'FILE':
    case 'IMAGE':
      return 'VARCHAR(500)'
    case 'RELATIONSHIP':
      return 'VARCHAR(32)'
    default:
      return 'VARCHAR(255)'
  }
})

async function handleSave() {
  if (!props.field) return
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  const payload: Record<string, any> = {
    name: form.name,
    displayName: form.displayName || null,
    type: form.type,
    isRequired: form.isRequired,
    isUnique: form.isUnique,
    defaultValue: form.defaultValue || null,
    description: form.description || null,
  }

  if (showLength.value) payload.maxLength = form.maxLength
  if (form.type === 'NUMBER') payload.maxLength = form.maxLength
  if (form.type === 'DECIMAL') {
    payload.precision = form.precision
    payload.scale = form.scale
  }

  emit('save', props.field.id, payload)
}

async function handleDelete() {
  if (!props.field) return
  try {
    await ElMessageBox.confirm(
      `确定要删除字段「${props.field.name}」吗？`,
      '确认删除',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
      }
    )
    emit('delete', props.field.id)
  } catch {
    // cancelled
  }
}
</script>

<template>
  <div class="config-panel" v-if="field">
    <div class="config-header">
      <el-icon :size="18" color="#409eff"><EditPen /></el-icon>
      <span>字段属性 — {{ field.displayName || field.name }}</span>
    </div>

    <el-form ref="formRef" :model="form" label-width="80px" size="small" style="padding: 16px">
      <el-form-item label="名称" prop="name" :rules="[
        { required: true, message: '请输入字段名', trigger: 'blur' },
        { pattern: /^[a-zA-Z_][a-zA-Z0-9_]*$/, message: '只能包含字母、数字和下划线', trigger: 'blur' },
      ]">
        <el-input v-model="form.name" placeholder="列名" />
      </el-form-item>

      <el-form-item label="显示名">
        <el-input v-model="form.displayName" placeholder="显示名称" />
      </el-form-item>

      <el-form-item label="类型" prop="type">
        <el-select v-model="form.type" style="width: 100%">
          <el-option
            v-for="opt in FIELD_TYPE_OPTIONS"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
      </el-form-item>

      <!-- MySQL Preview -->
      <el-form-item label="MySQL">
        <el-tag type="info" effect="dark" style="font-family: monospace">
          {{ mysqlPreview }}
        </el-tag>
      </el-form-item>

      <el-form-item v-if="showLength" label="长度">
        <el-input-number v-model="form.maxLength" :min="1" :max="16777215" style="width: 100%" controls-position="right" />
      </el-form-item>

      <template v-if="form.type === 'DECIMAL'">
        <el-form-item label="总位数">
          <el-input-number v-model="form.precision" :min="1" :max="65" style="width: 100%" controls-position="right" />
        </el-form-item>
        <el-form-item label="小数位">
          <el-input-number v-model="form.scale" :min="0" :max="30" style="width: 100%" controls-position="right" />
        </el-form-item>
      </template>

      <el-form-item label="默认值">
        <el-input v-model="form.defaultValue" placeholder="无默认值" />
      </el-form-item>

      <el-form-item label="描述">
        <el-input v-model="form.description" type="textarea" :rows="2" placeholder="字段描述" />
      </el-form-item>

      <el-form-item>
        <div style="display: flex; gap: 16px">
          <el-checkbox v-model="form.isRequired">必填</el-checkbox>
          <el-checkbox v-model="form.isUnique">唯一</el-checkbox>
        </div>
      </el-form-item>

      <el-form-item>
        <div style="display: flex; gap: 8px; width: 100%">
          <el-button type="primary" @click="handleSave" style="flex: 1">
            <el-icon><Check /></el-icon> 保存
          </el-button>
          <el-button type="danger" @click="handleDelete">
            <el-icon><Delete /></el-icon> 删除
          </el-button>
        </div>
      </el-form-item>
    </el-form>
  </div>
  <div v-else class="config-empty">
    <el-icon :size="32" color="#c0c4cc"><EditPen /></el-icon>
    <p>选择一个字段以编辑属性</p>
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
.config-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: #909399;
  gap: 12px;
}
.config-empty p {
  font-size: 13px;
  margin: 0;
}
</style>
