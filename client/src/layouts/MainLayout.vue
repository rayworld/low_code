<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const isCollapse = ref(false)

const lowcodeSubMenus = computed(() =>
  [
    {
      path: '/forms',
      icon: 'Document',
      label: '表单管理',
      show: auth.hasPermission('form:list'),
    },
    {
      path: '/pages',
      icon: 'Files',
      label: '页面管理',
      show: auth.hasPermission('page:list'),
    },
    {
      path: '/data-modeling',
      icon: 'Coin',
      label: '数据建模',
      show: auth.hasPermission('data-modeling:list'),
    },
    {
      path: '/submissions',
      icon: 'List',
      label: '提交管理',
      show: auth.hasPermission('submission:list'),
    },
  ].filter((item) => item.show)
)

const showLowcodeMenu = computed(() => lowcodeSubMenus.value.length > 0)

const systemSubMenus = computed(() =>
  [
    {
      path: '/system/users',
      icon: 'User',
      label: '用户管理',
      show: auth.hasPermission('system:user:list'),
    },
    {
      path: '/system/roles',
      icon: 'Avatar',
      label: '角色管理',
      show: auth.hasPermission('system:role:list'),
    },
    {
      path: '/system/permissions',
      icon: 'Key',
      label: '权限管理',
      show: auth.hasPermission('system:permission:list'),
    },
    {
      path: '/system/data-dict',
      icon: 'Notebook',
      label: '数据字典',
      show: auth.hasPermission('system:dict:list'),
    },
    {
      path: '/system/audit-log',
      icon: 'Clock',
      label: '审计日志',
      show: auth.hasPermission('audit:log:view'),
    },
    {
      path: '/system/settings',
      icon: 'Tools',
      label: '系统设置',
      show: true,
    },
  ].filter((item) => item.show)
)

const showSystemMenu = computed(() => systemSubMenus.value.length > 0)

async function handleLogout() {
  try {
    await ElMessageBox.confirm('确定要退出登录吗？', '确认', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    })
    auth.logout()
    router.push('/login')
  } catch {
    // cancelled
  }
}

const activeMenu = computed(() => route.path)
</script>

<template>
  <el-container style="height: 100vh">
    <el-aside
      :width="isCollapse ? '64px' : '220px'"
      style="
        background-color: #001529;
        transition: width 0.3s;
        overflow: hidden;
      "
    >
      <div
        style="
          height: 60px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #fff;
          font-size: 20px;
          font-weight: bold;
          white-space: nowrap;
          overflow: hidden;
        "
      >
        {{ isCollapse ? 'LC' : '低代码平台' }}
      </div>
      <el-menu
        :default-active="activeMenu"
        :collapse="isCollapse"
        :collapse-transition="false"
        background-color="#001529"
        text-color="#fff"
        active-text-color="#409eff"
        router
      >
        <!-- Dashboard -->
        <el-menu-item index="/">
          <el-icon><Odometer /></el-icon>
          <template #title>仪表盘</template>
        </el-menu-item>

        <!-- 低代码 (sub-menu) -->
        <el-sub-menu v-if="showLowcodeMenu" index="lowcode">
          <template #title>
            <el-icon><MagicStick /></el-icon>
            <span>低代码</span>
          </template>
          <el-menu-item
            v-for="item in lowcodeSubMenus"
            :key="item.path"
            :index="item.path"
          >
            <el-icon><component :is="item.icon" /></el-icon>
            <template #title>{{ item.label }}</template>
          </el-menu-item>
        </el-sub-menu>

        <!-- 系统管理 (sub-menu) -->
        <el-sub-menu v-if="showSystemMenu" index="system">
          <template #title>
            <el-icon><Setting /></el-icon>
            <span>系统管理</span>
          </template>
          <el-menu-item
            v-for="item in systemSubMenus"
            :key="item.path"
            :index="item.path"
          >
            <el-icon><component :is="item.icon" /></el-icon>
            <template #title>{{ item.label }}</template>
          </el-menu-item>
        </el-sub-menu>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header
        style="
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #e6e6e6;
          background: #fff;
        "
      >
        <div style="display: flex; align-items: center">
          <el-icon
            style="font-size: 20px; cursor: pointer"
            @click="isCollapse = !isCollapse"
          >
            <Fold v-if="!isCollapse" />
            <Expand v-else />
          </el-icon>
        </div>
        <div style="display: flex; align-items: center; gap: 12px">
          <el-tag v-if="auth.user" type="info" effect="plain">
            {{ auth.user.displayName || auth.user.username }}
          </el-tag>
          <el-button type="danger" size="small" @click="handleLogout">
            退出登录
          </el-button>
        </div>
      </el-header>

      <el-main style="background-color: #f0f2f5; padding: 20px">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>
