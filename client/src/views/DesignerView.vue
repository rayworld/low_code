<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter, useRoute } from 'vue-router'
import draggable from 'vuedraggable'
import api from '../api'

const router = useRouter()
const route = useRoute()

const resourceType = (route.meta.resourceType as string) || 'forms'
const editId = route.params.id ? parseInt(route.params.id as string) : null

const meta = reactive({ name: '', code: '', description: '' })

const widgetTypes = [
  { type: 'input', label: '文本输入', icon: 'Edit' },
  { type: 'textarea', label: '多行文本', icon: 'Document' },
  { type: 'number', label: '数字输入', icon: 'Plus' },
  { type: 'select', label: '下拉选择', icon: 'ArrowDown' },
  { type: 'radio', label: '单选框', icon: 'CircleCheck' },
  { type: 'checkbox', label: '多选框', icon: 'Select' },
  { type: 'datepicker', label: '日期选择', icon: 'Calendar' },
  { type: 'switch', label: '开关', icon: 'Switch' },
  { type: 'button', label: '按钮', icon: 'MessageBox' },
]

let idCounter = 0
function genId() { return `widget_${++idCounter}_${Date.now()}` }

interface Widget {
  id: string; type: string; label: string; placeholder: string
  required: boolean; options: string; defaultValue: string; sort: number; cols: number
}

const widgets = ref<Widget[]>([])
const selectedId = ref<string | null>(null)
const selectedWidget = computed(() => widgets.value.find(w => w.id === selectedId.value))
const previewMode = ref(false)
const zoom = ref(100)
const saving = ref(false)

// Clone handler for drag from palette
function onClone(original: any) {
  const type = original.type
  const defs: Record<string, Partial<Widget>> = {
    input: { label: '文本输入', placeholder: '请输入' },
    textarea: { label: '多行文本', placeholder: '请输入' },
    number: { label: '数字', placeholder: '请输入数字' },
    select: { label: '下拉选择', options: '选项1,选项2,选项3' },
    radio: { label: '单选框', options: '选项1,选项2,选项3' },
    checkbox: { label: '多选框', options: '选项1,选项2,选项3' },
    datepicker: { label: '日期选择' },
    switch: { label: '开关' },
    button: { label: '提交按钮' },
  }
  const def = defs[type] || {}
  return {
    id: genId(), type,
    label: def.label || type,
    placeholder: def.placeholder || '',
    required: false, options: def.options || '',
    defaultValue: '', sort: widgets.value.length, cols: 24,
  }
}

function addWidget(type: string) {
  const newW = onClone({ type })
  widgets.value.push(newW)
  selectedId.value = newW.id
}

function selectWidget(id: string) {
  selectedId.value = selectedId.value === id ? null : id
}
function removeWidget(id: string) {
  widgets.value = widgets.value.filter(w => w.id !== id)
  if (selectedId.value === id) selectedId.value = null
}
function moveUp(idx: number) {
  if (idx <= 0) return; const arr = widgets.value
  ;[arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]]
  arr.forEach((w, i) => w.sort = i)
}
function moveDown(idx: number) {
  if (idx >= widgets.value.length - 1) return; const arr = widgets.value
  ;[arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]]
  arr.forEach((w, i) => w.sort = i)
}

const saveDialogVisible = ref(false)
const saveFormRef = ref()
const saveForm = reactive({ name: '', code: '', description: '' })
const saveFormRules = {
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  code: [{ required: true, message: '请输入编码', trigger: 'blur' }],
}

function openSaveDialog() {
  saveForm.name = meta.name
  saveForm.code = meta.code
  saveForm.description = meta.description
  saveDialogVisible.value = true
}

async function handleSave() {
  if (!saveFormRef.value) return
  const valid = await saveFormRef.value.validate().catch(() => false)
  if (!valid) return
  meta.name = saveForm.name
  meta.code = saveForm.code
  meta.description = saveForm.description
  saving.value = true
  try {
    const content = { widgets: widgets.value }
    const data = { ...meta, content }
    if (editId) {
      await api.put(`/${resourceType}/${editId}`, data)
      ElMessage.success('保存成功')
    } else {
      await api.post(`/${resourceType}`, data)
      ElMessage.success('创建成功')
    }
    router.push(resourceType === 'forms' ? '/forms' : '/pages')
  } catch { /* handled */ }
  finally { saving.value = false }
}

function handleCancel() {
  router.push(resourceType === 'forms' ? '/forms' : '/pages')
}

function togglePreview() { previewMode.value = !previewMode.value }

function renderPreviewWidget(w: Widget) {
  const label = w.required ? (w.label + ' *') : w.label
  switch (w.type) {
    case 'input': return h('el-input', { label: label, placeholder: w.placeholder })
    case 'textarea': return h('el-input', { label: label, placeholder: w.placeholder, type: 'textarea', rows: 3 })
    case 'select': return h('el-select', { placeholder: '请选择' }, () => (w.options || '').split(',').filter(Boolean).map(o => h('el-option', { label: o, value: o })))
    case 'radio': return h('el-radio-group', {}, () => (w.options || '').split(',').filter(Boolean).map(o => h('el-radio', { value: o }, () => o)))
    case 'checkbox': return h('el-checkbox-group', {}, () => (w.options || '').split(',').filter(Boolean).map(o => h('el-checkbox', { value: o }, () => o)))
    case 'button': return h('el-button', { type: 'primary' }, () => w.label)
    default: return null
  }
}

onMounted(async () => {
  if (editId) {
    try {
      const res = await api.get(`/${resourceType}/${editId}`)
      const data = res.data
      meta.name = data.name; meta.code = data.code
      meta.description = data.description || ''
      if (data.content?.widgets) widgets.value = data.content.widgets
    } catch { /* handled */ }
  }
})
</script>

<template>
  <div class="designer-container">
    <!-- Toolbar -->
    <div class="designer-toolbar">
      <div style="font-weight: bold; font-size: 16px; padding: 0 0 6px 0">表单设计器</div>
      <div style="display: flex; align-items: center; justify-content: space-between">
        <span style="flex:1" />
        <div style="display: flex; align-items: center; gap: 8px">
          <el-button size="small" @click="togglePreview">
            <el-icon><View /></el-icon> {{ previewMode ? '编辑' : '预览' }}
          </el-button>
          <el-button type="primary" size="small" @click="openSaveDialog">
            <el-icon><Check /></el-icon> 保存
          </el-button>
          <el-button size="small" @click="handleCancel">取消</el-button>
        </div>
      </div>
    </div>

    <!-- Preview Mode -->
    <div v-if="previewMode" class="preview-container">
      <div class="preview-toolbar">
        <span style="font-size:13px;color:#666">缩放:</span>
        <el-slider v-model="zoom" :min="50" :max="200" :step="10" show-input style="width:180px" />
        <span style="font-size:13px;color:#409eff;font-weight:bold">{{ zoom }}%</span>
        <span style="flex:1" />
        <el-button size="small" @click="togglePreview">退出预览</el-button>
      </div>
      <div class="preview-body">
        <div :style="{ width: (800 * zoom / 100) + 'px', background: '#fff', padding: '24px', borderRadius: '4px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }">
          <h3 style="margin-bottom:20px;text-align:center">{{ meta.name || '未命名表单' }}</h3>
          <component :is="renderPreviewWidget(w)" v-for="w in widgets" :key="w.id" />
        </div>
      </div>
    </div>

    <!-- Editor Mode -->
    <div v-else class="designer-body">
      <!-- Left: Widget Palette -->
      <div class="panel-left">
        <div class="panel-title">控件列表</div>
        <draggable
          :list="widgetTypes"
          :group="{ name: 'widgets', pull: 'clone', put: false }"
          :sort="false"
          item-key="type"
          :clone="onClone"
          class="widget-grid"
        >
          <template #item="{ element: wt }">
            <div class="widget-card" @click="addWidget(wt.type)">
              <el-icon :size="20"><component :is="wt.icon" /></el-icon>
              <span>{{ wt.label }}</span>
            </div>
          </template>
        </draggable>
      </div>

      <!-- Center: Canvas -->
      <div class="panel-center">
        <div class="panel-title">
          画布
          <span style="font-weight:normal;font-size:12px;color:#999;margin-left:8px">{{ widgets.length }} 个控件</span>
        </div>
        <div class="canvas-area" @click.self="selectedId = null">
          <div v-if="widgets.length === 0" class="canvas-empty">从左侧拖拽控件到此处，或点击控件添加到画布</div>
          <draggable
            v-model="widgets"
            :group="{ name: 'widgets', pull: false, put: true }"
            item-key="id"
            ghost-class="ghost"
            :animation="200"
            tag="div"
            style="display: grid; grid-template-columns: repeat(24, 1fr); gap: 4px; min-height: 100px;"
            @change="() => widgets.forEach((w, i) => w.sort = i)"
          >
            <template #item="{ element: w, index }">
              <div :class="['canvas-widget', { selected: w.id === selectedId }]" :style="{ gridColumn: 'span ' + (w.cols || 24) }" @click.stop="selectWidget(w.id)">
                <div class="canvas-widget-content">
                  <div v-if="w.type === 'input'">
                    <div style="margin-bottom:4px;font-size:13px">{{ w.required ? w.label + ' *' : w.label }}</div>
                    <div style="height:32px;background:#f5f7fa;border-radius:4px;padding:0 8px;display:flex;align-items:center;color:#999;font-size:13px">{{ w.placeholder || '请输入' }}</div>
                  </div>
                  <div v-else-if="w.type === 'textarea'">
                    <div style="margin-bottom:4px;font-size:13px">{{ w.required ? w.label + ' *' : w.label }}</div>
                    <div style="height:60px;background:#f5f7fa;border-radius:4px;padding:8px;color:#999;font-size:13px">{{ w.placeholder || '请输入' }}</div>
                  </div>
                  <div v-else-if="w.type === 'number'">
                    <div style="margin-bottom:4px;font-size:13px">{{ w.required ? w.label + ' *' : w.label }}</div>
                    <div style="height:32px;background:#f5f7fa;border-radius:4px;padding:0 8px;display:flex;align-items:center;color:#999;font-size:13px">{{ w.placeholder || '请输入数字' }}</div>
                  </div>
                  <div v-else-if="w.type === 'select'">
                    <div style="margin-bottom:4px;font-size:13px">{{ w.required ? w.label + ' *' : w.label }}</div>
                    <div style="height:32px;background:#f5f7fa;border-radius:4px;padding:0 8px;display:flex;align-items:center;color:#999;font-size:13px;justify-content:space-between"><span>请选择</span><span>▾</span></div>
                  </div>
                  <div v-else-if="w.type === 'radio'">
                    <div style="margin-bottom:4px;font-size:13px">{{ w.required ? w.label + ' *' : w.label }}</div>
                    <div style="display:flex;gap:12px;font-size:13px">
                      <label v-for="o in (w.options || '选项1,选项2').split(',')" :key="o" style="cursor:pointer"><span style="margin-right:4px">○</span>{{ o }}</label>
                    </div>
                  </div>
                  <div v-else-if="w.type === 'checkbox'">
                    <div style="margin-bottom:4px;font-size:13px">{{ w.required ? w.label + ' *' : w.label }}</div>
                    <div style="display:flex;gap:12px;font-size:13px">
                      <label v-for="o in (w.options || '选项1,选项2').split(',')" :key="o" style="cursor:pointer"><span style="margin-right:4px">☐</span>{{ o }}</label>
                    </div>
                  </div>
                  <div v-else-if="w.type === 'datepicker'">
                    <div style="margin-bottom:4px;font-size:13px">{{ w.required ? w.label + ' *' : w.label }}</div>
                    <div style="height:32px;background:#f5f7fa;border-radius:4px;padding:0 8px;display:flex;align-items:center;color:#999;font-size:13px">选择日期</div>
                  </div>
                  <div v-else-if="w.type === 'switch'">
                    <div style="display:flex;align-items:center;gap:8px;font-size:13px">
                      <span>{{ w.required ? w.label + ' *' : w.label }}</span>
                      <span style="width:36px;height:20px;background:#dcdfe6;border-radius:10px;display:inline-block" />
                    </div>
                  </div>
                  <div v-else-if="w.type === 'button'">
                    <div style="text-align:center"><span style="display:inline-block;padding:8px 24px;background:#409eff;color:#fff;border-radius:4px;font-size:13px">{{ w.label }}</span></div>
                  </div>
                </div>
                <div v-if="w.id === selectedId" class="canvas-widget-actions">
                  <el-button size="small" circle @click.stop="moveUp(index)" :disabled="index===0">↑</el-button>
                  <el-button size="small" circle @click.stop="moveDown(index)" :disabled="index===widgets.length-1">↓</el-button>
                  <el-button size="small" circle type="danger" @click.stop="removeWidget(w.id)">✕</el-button>
                </div>
              </div>
            </template>
          </draggable>
        </div>
      </div>

      <!-- Right: Properties Panel -->
      <div class="panel-right" v-if="selectedWidget">
        <div class="panel-title">属性配置</div>
        <div style="padding:12px">
          <div style="margin-bottom:12px">
            <label style="font-size:12px;color:#666;display:block;margin-bottom:4px">类型</label>
            <el-tag size="small">{{ selectedWidget.type }}</el-tag>
          </div>
          <div style="margin-bottom:12px">
            <label style="font-size:12px;color:#666;display:block;margin-bottom:4px">标签</label>
            <el-input v-model="selectedWidget.label" size="small" placeholder="标签" />
          </div>
          <div style="margin-bottom:12px" v-if="['input','textarea','number'].includes(selectedWidget.type)">
            <label style="font-size:12px;color:#666;display:block;margin-bottom:4px">占位提示</label>
            <el-input v-model="selectedWidget.placeholder" size="small" placeholder="占位提示" />
          </div>
          <div style="margin-bottom:12px" v-if="['select','radio','checkbox'].includes(selectedWidget.type)">
            <label style="font-size:12px;color:#666;display:block;margin-bottom:4px">选项（逗号分隔）</label>
            <el-input v-model="selectedWidget.options" size="small" placeholder="选项1,选项2" />
          </div>
          <div style="margin-bottom:12px">
            <label style="font-size:12px;color:#666;display:block;margin-bottom:4px">列数（共24列）</label>
            <el-select v-model="selectedWidget.cols" size="small" style="width:100%">
              <el-option label="24列 - 整行" :value="24" />
              <el-option label="16列 - 2/3行" :value="16" />
              <el-option label="12列 - 半行" :value="12" />
              <el-option label="8列 - 1/3行" :value="8" />
              <el-option label="6列 - 1/4行" :value="6" />
            </el-select>
          </div>
          <div style="margin-bottom:12px">
            <el-checkbox v-model="selectedWidget.required">必填</el-checkbox>
          </div>
        </div>
      </div>
      <div class="panel-right panel-right-empty" v-else>
        <div class="panel-title">属性配置</div>
        <div style="padding:20px;text-align:center;color:#999;font-size:13px">请选择画布中的控件</div>
      </div>
    </div>
  </div>
<!-- Save Dialog -->
  <el-dialog v-model="saveDialogVisible" title="保存表单" width="450px">
    <el-form ref="saveFormRef" :model="saveForm" :rules="saveFormRules" label-width="100px">
      <el-form-item label="名称" prop="name">
        <el-input v-model="saveForm.name" placeholder="表单名称" />
      </el-form-item>
      <el-form-item label="编码" prop="code">
        <el-input v-model="saveForm.code" placeholder="表单编码" />
      </el-form-item>
      <el-form-item label="描述">
        <el-input v-model="saveForm.description" type="textarea" :rows="3" placeholder="描述（可选）" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="saveDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.designer-container { height: calc(100vh - 40px); display: flex; flex-direction: column; background: #f0f2f5; }
.designer-toolbar { display: flex; flex-direction: column; padding: 8px 16px; background: #fff; border-bottom: 1px solid #e6e6e6; flex-shrink: 0; }
.designer-body { flex: 1; display: flex; overflow: hidden; }
.panel-left { width: 160px; background: #fff; border-right: 1px solid #e6e6e6; display: flex; flex-direction: column; flex-shrink: 0; }
.panel-center { flex: 1; display: flex; flex-direction: column; background: #f5f6fa; overflow: hidden; }
.panel-right { width: 260px; background: #fff; border-left: 1px solid #e6e6e6; overflow-y: auto; flex-shrink: 0; display: flex; flex-direction: column; }
.panel-right-empty { display: flex; flex-direction: column; }
.panel-title { font-weight: bold; font-size: 14px; padding: 12px; border-bottom: 1px solid #e6e6e6; background: #fafafa; flex-shrink: 0; }
.widget-grid { padding: 8px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.widget-card {
  height: 64px; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 2px; border: 1px solid #dcdfe6; border-radius: 6px;
  cursor: grab; font-size: 11px; color: #333; transition: all 0.2s; user-select: none;
}
.widget-card:hover { border-color: #409eff; color: #409eff; background: #ecf5ff; }
.canvas-area { flex: 1; padding: 16px; overflow-y: auto; }
.canvas-empty { display: flex; align-items: center; justify-content: center; height: 200px; border: 2px dashed #dcdfe6; border-radius: 4px; color: #999; font-size: 14px; }
.canvas-widget { position: relative; padding: 8px; margin-bottom: 8px; border: 2px solid transparent; border-radius: 4px; background: #fff; cursor: pointer; transition: border-color 0.2s; }
.canvas-widget:hover { border-color: #409eff; }
.canvas-widget.selected { border-color: #409eff; box-shadow: 0 0 0 1px #409eff; }
.canvas-widget-actions { position: absolute; top: 4px; right: 4px; display: flex; gap: 4px; }
.canvas-widget-actions .el-button { width: 24px; height: 24px; padding: 0; font-size: 12px; }
.ghost { opacity: 0.3; background: #409eff; }
.preview-container { position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 2000; display: flex; flex-direction: column; background: #e6e9ed; }
  .preview-toolbar { display: flex; align-items: center; gap: 12px; padding: 8px 16px; background: #fff; border-bottom: 1px solid #e6e6e6; flex-shrink: 0; }
  .preview-body { flex: 1; overflow: auto; display: flex; justify-content: center; padding: 20px; }
</style>
