<script setup lang="ts">
import { ref, reactive, watch } from 'vue'
import { ElMessageBox } from 'element-plus'

const props = defineProps<{
  entity: {
    id: string
    name: string
    displayName: string | null
    description: string | null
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
  description: '',
})

watch(
  () => props.entity,
  (e) => {
    if (e) {
      form.name = e.name
      form.displayName = e.displayName ?? ''
      form.description = e.description ?? ''
    } else {
      form.name = ''
      form.displayName = ''
      form.description = ''
    }
  },
  { immediate: true }
)

async function handleSave() {
  if (!props.entity) return
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  emit('save', props.entity.id, {
    name: form.name,
    displayName: form.displayName || null,
    description: form.description || null,
  })
}

async function handleDelete() {
  if (!props.entity) return
  try {
    await ElMessageBox.confirm(
      `确定要删除实体「${props.entity.displayName || props.entity.name}」吗？其下的所有字段和关系将被级联删除！`,
      '确认删除',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
      }
    )
    emit('delete', props.entity.id)
  } catch {
    // cancelled
  }
}
</script>

<template>
  <div class="config-panel" v-if="entity">
    <div class="config-header">
      <el-icon :size="18" color="#409eff"><Coin /></el-icon>
      <span>实体属性</span>
    </div>

    <el-form ref="formRef" :model="form" label-width="80px" size="small" style="padding: 16px">
      <el-form-item label="名称" prop="name" :rules="[
        { required: true, message: '请输入名称', trigger: 'blur' },
        { pattern: /^[a-zA-Z_][a-zA-Z0-9_]*$/, message: '只能包含字母、数字和下划线，且不能以数字开头', trigger: 'blur' },
      ]">
        <el-input v-model="form.name" placeholder="用于生成表名" />
      </el-form-item>
      <el-form-item label="显示名" prop="displayName">
        <el-input v-model="form.displayName" placeholder="前端显示名称" />
      </el-form-item>
      <el-form-item label="描述" prop="description">
        <el-input v-model="form.description" type="textarea" :rows="3" placeholder="实体描述" />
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
    <el-icon :size="32" color="#c0c4cc"><Coin /></el-icon>
    <p>选择一个实体以编辑属性</p>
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
