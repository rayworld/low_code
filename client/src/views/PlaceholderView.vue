<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()
const title = (route.meta.title as string) || 'Coming Soon'
</script>

<template>
  <div
    style="
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 60vh;
      color: #999;
    "
  >
    <el-icon :size="64" style="margin-bottom: 16px">
      <Tools />
    </el-icon>
    <h2>{{ title }}</h2>
    <p style="margin-top: 8px">此功能正在开发中。</p>
  </div>
</template>
