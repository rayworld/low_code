<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api'

const router = useRouter()

interface StatItem {
  title: string
  value: number
  icon: string
  color: string
  path?: string
}

const stats = ref<StatItem[]>([
  { title: '用户数', value: 0, icon: 'User', color: '#409eff', path: '/system/users' },
  { title: '角色数', value: 0, icon: 'Avatar', color: '#67c23a', path: '/system/roles' },
  { title: '权限数', value: 0, icon: 'Key', color: '#e6a23c' },
  { title: '表单数', value: 0, icon: 'Document', color: '#f56c6c' },
])

onMounted(async () => {
  try {
    const [usersRes, rolesRes, permsRes] = await Promise.all([
      api.get('/users?pageSize=1'),
      api.get('/roles'),
      api.get('/permissions'),
    ])
    stats.value[0].value = usersRes.data.total
    stats.value[1].value = rolesRes.data.length
    stats.value[2].value = permsRes.data.length
  } catch {
    // silently fail
  }
})

function navigate(path?: string) {
  if (path) router.push(path)
}
</script>

<template>
  <div>
    <h2 style="margin-bottom: 20px">仪表盘</h2>
    <el-row :gutter="20">
      <el-col
        v-for="stat in stats"
        :key="stat.title"
        :span="6"
        :xs="12"
        :sm="6"
      >
        <el-card
          :body-style="{ padding: '20px' }"
          shadow="hover"
          style="cursor: pointer"
          @click="navigate(stat.path)"
        >
          <div style="display: flex; align-items: center; gap: 16px">
            <el-icon
              :size="40"
              :style="{ color: stat.color }"
            >
              <component :is="stat.icon" />
            </el-icon>
            <div>
              <div style="font-size: 28px; font-weight: bold">
                {{ stat.value }}
              </div>
              <div style="font-size: 14px; color: #666">
                {{ stat.title }}
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>
