import bcrypt from 'bcrypt'
import pool from './db.js'

interface PermissionDef {
  name: string
  code: string
  type: 'menu' | 'button'
  icon: string | null
  sort: number
}

interface MenuWithChildren {
  menu: PermissionDef
  children: PermissionDef[]
}

const menuStructure: MenuWithChildren[] = [
  {
    menu: { name: '仪表盘', code: 'dashboard', type: 'menu', icon: 'Odometer', sort: 1 },
    children: [
      { name: '查看仪表盘', code: 'dashboard:view', type: 'button', icon: null, sort: 1 },
    ],
  },
  {
    menu: { name: '低代码', code: 'lowcode', type: 'menu', icon: 'MagicStick', sort: 50 },
    children: [
      { name: '表单管理', code: 'form', type: 'menu', icon: 'Document', sort: 1 },
      { name: '页面管理', code: 'page', type: 'menu', icon: 'Files', sort: 2 },
      { name: '数据建模', code: 'data-modeling', type: 'menu', icon: 'Coin', sort: 3 },
      { name: '提交管理', code: 'submission', type: 'menu', icon: 'List', sort: 4 },
    ],
  },
  {
    menu: { name: '系统管理', code: 'system', type: 'menu', icon: 'Setting', sort: 100 },
    children: [
      { name: '用户管理', code: 'system:user', type: 'menu', icon: 'User', sort: 4 },
      { name: '角色管理', code: 'system:role', type: 'menu', icon: 'Avatar', sort: 5 },
      { name: '权限管理', code: 'system:permission', type: 'menu', icon: 'Key', sort: 6 },
      { name: '数据字典', code: 'system:dict', type: 'menu', icon: 'Notebook', sort: 7 },
      { name: '系统设置', code: 'system:settings', type: 'menu', icon: 'Tools', sort: 8 },
      { name: '审计日志', code: 'audit:log', type: 'menu', icon: 'Clock', sort: 9 },
    ],
  },
]

const subPermissions: Record<string, PermissionDef[]> = {
  'form': [
    { name: '设计表单', code: 'form:designer', type: 'button', icon: null, sort: 1 },
    { name: '表单列表', code: 'form:list', type: 'button', icon: null, sort: 2 },
    { name: '创建表单', code: 'form:create', type: 'button', icon: null, sort: 3 },
    { name: '编辑表单', code: 'form:edit', type: 'button', icon: null, sort: 4 },
    { name: '删除表单', code: 'form:delete', type: 'button', icon: null, sort: 5 },
  ],
  'page': [
    { name: '页面列表', code: 'page:list', type: 'button', icon: null, sort: 1 },
    { name: '创建页面', code: 'page:create', type: 'button', icon: null, sort: 2 },
    { name: '编辑页面', code: 'page:edit', type: 'button', icon: null, sort: 3 },
    { name: '删除页面', code: 'page:delete', type: 'button', icon: null, sort: 4 },
    { name: '发布页面', code: 'page:publish', type: 'button', icon: null, sort: 5 },
  ],
  'submission': [
    { name: '提交列表', code: 'submission:list', type: 'button', icon: null, sort: 1 },
    { name: '查看提交', code: 'submission:view', type: 'button', icon: null, sort: 2 },
    { name: '删除提交', code: 'submission:delete', type: 'button', icon: null, sort: 3 },
  ],
  'data-modeling': [
    { name: '表列表', code: 'data-modeling:list', type: 'button', icon: null, sort: 1 },
    { name: '创建表', code: 'data-modeling:create', type: 'button', icon: null, sort: 2 },
    { name: '编辑表', code: 'data-modeling:edit', type: 'button', icon: null, sort: 3 },
    { name: '删除表', code: 'data-modeling:delete', type: 'button', icon: null, sort: 4 },
  ],
  'system:user': [
    { name: '用户列表', code: 'system:user:list', type: 'button', icon: null, sort: 1 },
    { name: '创建用户', code: 'system:user:create', type: 'button', icon: null, sort: 2 },
    { name: '编辑用户', code: 'system:user:edit', type: 'button', icon: null, sort: 3 },
    { name: '删除用户', code: 'system:user:delete', type: 'button', icon: null, sort: 4 },
  ],
  'system:role': [
    { name: '角色列表', code: 'system:role:list', type: 'button', icon: null, sort: 1 },
    { name: '创建角色', code: 'system:role:create', type: 'button', icon: null, sort: 2 },
    { name: '编辑角色', code: 'system:role:edit', type: 'button', icon: null, sort: 3 },
    { name: '删除角色', code: 'system:role:delete', type: 'button', icon: null, sort: 4 },
  ],
  'system:permission': [
    { name: '权限列表', code: 'system:permission:list', type: 'button', icon: null, sort: 1 },
    { name: '创建权限', code: 'system:permission:create', type: 'button', icon: null, sort: 2 },
    { name: '编辑权限', code: 'system:permission:edit', type: 'button', icon: null, sort: 3 },
    { name: '删除权限', code: 'system:permission:delete', type: 'button', icon: null, sort: 4 },
  ],
  'audit:log': [
    { name: '查看日志', code: 'audit:log:view', type: 'button', icon: null, sort: 1 },
  ],
  'system:dict': [
    { name: '字典列表', code: 'system:dict:list', type: 'button', icon: null, sort: 1 },
    { name: '创建字典', code: 'system:dict:create', type: 'button', icon: null, sort: 2 },
    { name: '编辑字典', code: 'system:dict:edit', type: 'button', icon: null, sort: 3 },
    { name: '删除字典', code: 'system:dict:delete', type: 'button', icon: null, sort: 4 },
  ],
}

async function seed() {
  const conn = await pool.getConnection()

  try {
    await conn.beginTransaction()

    // Truncate in correct order (child tables first)
    await conn.query('DELETE FROM sys_user_roles')
    await conn.query('DELETE FROM sys_role_permissions')
    await conn.query('DELETE FROM sys_permissions')
    await conn.query('DELETE FROM sys_roles')
    await conn.query('DELETE FROM sys_users')

    await conn.query('ALTER TABLE sys_permissions AUTO_INCREMENT = 1')
    await conn.query('ALTER TABLE sys_roles AUTO_INCREMENT = 1')
    await conn.query('ALTER TABLE sys_users AUTO_INCREMENT = 1')

    const permMap = new Map<string, number>()

    // Insert root menus and their direct children
    for (const group of menuStructure) {
      const [menuResult] = await conn.query(
        'INSERT INTO sys_permissions (name, code, type, icon, sort) VALUES (?, ?, ?, ?, ?)',
        [group.menu.name, group.menu.code, group.menu.type, group.menu.icon, group.menu.sort]
      )
      const menuId = (menuResult as any).insertId
      permMap.set(group.menu.code, menuId)

      for (const child of group.children) {
        const [childResult] = await conn.query(
          'INSERT INTO sys_permissions (name, code, type, parent_id, icon, sort) VALUES (?, ?, ?, ?, ?, ?)',
          [child.name, child.code, child.type, menuId, child.icon, child.sort]
        )
        permMap.set(child.code, (childResult as any).insertId)
      }
    }

    // Insert sub-permissions (buttons under system:user etc.)
    for (const [parentCode, children] of Object.entries(subPermissions)) {
      const parentId = permMap.get(parentCode)
      if (!parentId) continue

      for (const child of children) {
        const [result] = await conn.query(
          'INSERT INTO sys_permissions (name, code, type, parent_id, icon, sort) VALUES (?, ?, ?, ?, ?, ?)',
          [child.name, child.code, child.type, parentId, child.icon, child.sort]
        )
        permMap.set(child.code, (result as any).insertId)
      }
    }

    const allPermissionIds = Array.from(permMap.values())

    // Roles
    const [adminRole] = await conn.query(
      'INSERT INTO sys_roles (name, code, description, status) VALUES (?, ?, ?, ?)',
      ['超级管理员', 'admin', '超级管理员，拥有所有权限', 1]
    )
    const adminRoleId = (adminRole as any).insertId

    const [editorRole] = await conn.query(
      'INSERT INTO sys_roles (name, code, description, status) VALUES (?, ?, ?, ?)',
      ['经理', 'manager', '可以管理表单和页面', 1]
    )
    const editorRoleId = (editorRole as any).insertId

    const [viewerRole] = await conn.query(
      'INSERT INTO sys_roles (name, code, description, status) VALUES (?, ?, ?, ?)',
      ['用户', 'user', '仅可查看仪表盘和表单列表', 1]
    )
    const viewerRoleId = (viewerRole as any).insertId

    // Admin: all permissions
    await conn.query(
      'INSERT INTO sys_role_permissions (role_id, permission_id) VALUES ?',
      [allPermissionIds.map((pid) => [adminRoleId, pid])]
    )

    // Editor: dashboard + form + page + data-modeling
    const editorCodes = [
      'dashboard', 'dashboard:view',
      'lowcode', 'form', 'form:designer', 'form:list', 'form:create', 'form:edit', 'form:delete',
      'page', 'page:list', 'page:create', 'page:edit', 'page:delete', 'page:publish',
      'data-modeling', 'data-modeling:list', 'data-modeling:create', 'data-modeling:edit', 'data-modeling:delete',
    ]
    await conn.query(
      'INSERT INTO sys_role_permissions (role_id, permission_id) VALUES ?',
      [editorCodes.map((code) => [editorRoleId, permMap.get(code)])]
    )

    // Viewer: dashboard only
    const viewerCodes = ['dashboard', 'dashboard:view']
    await conn.query(
      'INSERT INTO sys_role_permissions (role_id, permission_id) VALUES ?',
      [viewerCodes.map((code) => [viewerRoleId, permMap.get(code)])]
    )

    // Users
    const adminHash = await bcrypt.hash('admin123', 10)
    const editorHash = await bcrypt.hash('editor123', 10)
    const viewerHash = await bcrypt.hash('viewer123', 10)

    const [adminUser] = await conn.query(
      'INSERT INTO sys_users (username, password_hash, display_name, email, status) VALUES (?, ?, ?, ?, ?)',
      ['admin', adminHash, '管理员', 'admin@example.com', 1]
    )
    const adminUserId = (adminUser as any).insertId

    const [editorUser] = await conn.query(
      'INSERT INTO sys_users (username, password_hash, display_name, email, status) VALUES (?, ?, ?, ?, ?)',
      ['manager', editorHash, '经理', 'manager@example.com', 1]
    )
    const editorUserId = (editorUser as any).insertId

    const [viewerUser] = await conn.query(
      'INSERT INTO sys_users (username, password_hash, display_name, email, status) VALUES (?, ?, ?, ?, ?)',
      ['user', viewerHash, '用户', 'user@example.com', 1]
    )
    const viewerUserId = (viewerUser as any).insertId

    await conn.query('INSERT INTO sys_user_roles (user_id, role_id) VALUES (?, ?)', [adminUserId, adminRoleId])
    await conn.query('INSERT INTO sys_user_roles (user_id, role_id) VALUES (?, ?)', [editorUserId, editorRoleId])
    await conn.query('INSERT INTO sys_user_roles (user_id, role_id) VALUES (?, ?)', [viewerUserId, viewerRoleId])

    await conn.commit()
    console.log('Seed completed successfully!')
    console.log('Users created: admin/admin123, manager/editor123, user/viewer123')
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
    await pool.end()
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
