<script setup lang="ts">
import { ref } from 'vue'
import DatabaseConfigView from './DatabaseConfigView.vue'

const activeTab = ref('database')
</script>

<template>
  <el-card>
    <template #header>
      <div style="font-weight: bold; font-size: 16px">系统设置</div>
    </template>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="数据库连接" name="database">
        <DatabaseConfigView />
      </el-tab-pane>
      <!-- More settings tabs can be added here in the future -->
    </el-tabs>
  </el-card>
</template>
