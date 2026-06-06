import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('../views/LoginView.vue'),
      meta: { guest: true },
    },
    {
      path: '/',
      component: () => import('../layouts/MainLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'Dashboard',
          component: () => import('../views/DashboardView.vue'),
        },
        {
          path: 'forms',
          name: 'Forms',
          component: () => import('../views/FormItemsView.vue'),
        },
        {
          path: 'forms/designer/:id?',
          name: 'FormDesigner',
          component: () => import('../views/DesignerView.vue'),
          meta: { resourceType: 'forms' },
        },
        {
          path: 'pages',
          name: 'Pages',
          component: () => import('../views/PageItemsView.vue'),
        },
        {
          path: 'pages/designer/:id?',
          name: 'PageDesigner',
          component: () => import('../views/DesignerView.vue'),
          meta: { resourceType: 'pages' },
        },
        {
          path: 'submissions',
          name: 'Submissions',
          component: () => import('../views/PlaceholderView.vue'),
          meta: { title: '提交管理' },
        },
        {
          path: 'data-modeling',
          name: 'DataModeling',
          component: () => import('../views/DataModelingView.vue'),
        },
        {
          path: 'data-modeling/designer/:id?',
          name: 'DataModelDesigner',
          component: () => import('../views/ModelDesignerView.vue'),
        },
        {
          path: 'system/audit-log',
          name: 'AuditLog',
          component: () => import('../views/system/AuditLogView.vue'),
        },
        {
          path: 'system/settings',
          name: 'Settings',
          component: () => import('../views/system/SettingsView.vue'),
        },
        {
          path: 'system/permissions',
          name: 'Permissions',
          component: () => import('../views/system/PermissionsView.vue'),
        },
        {
          path: 'system/roles',
          name: 'Roles',
          component: () => import('../views/system/RolesView.vue'),
        },
        {
          path: 'system/users',
          name: 'Users',
          component: () => import('../views/system/UsersView.vue'),
        },
        {
          path: 'system/data-dict',
          name: 'DataDict',
          component: () => import('../views/system/DataDictView.vue'),
        },
      ],
    },
  ],
})

router.beforeEach((to, _from, next) => {
  const auth = useAuthStore()

  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    next({ name: 'Login', query: { redirect: to.fullPath } })
  } else if (to.meta.guest && auth.isLoggedIn) {
    next({ name: 'Dashboard' })
  } else {
    next()
  }
})

export default router
