# 低代码平台 (Low-Code Platform)

统一低代码开发平台，支持可视化表单/页面设计、数据建模、权限管理和表单提交流程管理。

## 技术栈

| 层级 | 技术 |
|------|------|
| **前端** | Vue 3 (Composition API + `<script setup>`), Vite, TypeScript, Element Plus, Pinia, Vue Router 4, Axios |
| **后端** | Node.js, Express, TypeScript, MySQL2 |
| **数据库** | MySQL 8+ (utf8mb4) |
| **鉴权** | JWT + bcrypt |

## 快速开始

### 前置要求

- Node.js >= 18
- MySQL 8+
- npm >= 9

### 1. 克隆项目

```bash
git clone https://github.com/rayworld/low_code.git
cd low_code
```

### 2. 数据库初始化

```bash
# 创建数据库
mysql -u root -p -e "CREATE DATABASE low_code_platform DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 导入初始表结构
mysql -u root -p low_code_platform < server/sql/init.sql

# 应用迁移
mysql -u root -p low_code_platform < server/migrations/001_rename_tables_with_sys_prefix.sql
mysql -u root -p low_code_platform < server/migrations/002_create_db_connections.sql
mysql -u root -p low_code_platform < server/migrations/003_add_table_comments.sql
mysql -u root -p low_code_platform < server/migrations/004_add_data_modeling_permissions.sql
```

### 3. 配置环境变量

```bash
cp server/.env.example server/.env
```

编辑 `server/.env`:

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=low_code_platform
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES=7d
```

### 4. 安装依赖 & 初始化数据

```bash
# 后端
cd server
npm install
npm run seed      # 初始化默认角色和权限

# 前端
cd ../client
npm install
```

### 5. 启动开发服务

```bash
# 终端1: 启动后端 (端口 3000)
cd server
npm run dev

# 终端2: 启动前端 (端口 5173)
cd client
npm run dev
```

打开浏览器访问 `http://localhost:5173`。

### 默认测试账号

| 用户名 | 密码 | 角色 |
|--------|------|------|
| `admin` | `admin123` | 超级管理员（所有权限） |
| `manager` | `editor123` | 经理（表单、页面、数据建模管理） |
| `user` | `viewer123` | 用户（仅查看仪表盘） |

## 功能模块

### 📊 仪表盘
系统概览面板，展示关键数据和统计信息。

### 🧩 低代码

| 子模块 | 说明 |
|--------|------|
| **表单管理** | 可视化拖拽式表单设计器，支持多种表单控件 |
| **页面管理** | 可视化页面设计器，自由布局页面组件 |
| **数据建模** | 在线 MySQL 表结构管理器，支持创建/编辑表、列管理、数据浏览 |
| **提交管理** | 表单提交流程管理和数据查看 |

### ⚙️ 系统管理

| 子模块 | 说明 |
|--------|------|
| **用户管理** | 系统用户增删改查 |
| **角色管理** | 角色定义及权限分配 |
| **权限管理** | 菜单和按钮级权限定义（树形结构） |
| **数据字典** | 字典类型和字典项管理 |
| **系统设置** | 数据库连接管理、系统配置 |
| **审计日志** | 用户操作审计记录 |

## 项目结构

```
low_code/
├── client/                        # Vue 3 前端 SPA
│   ├── src/
│   │   ├── api/                   # Axios 请求模块
│   │   ├── directives/            # 自定义指令 (权限)
│   │   ├── layouts/               # 布局组件 (侧边栏+顶栏)
│   │   ├── router/                # 路由配置 (含鉴权守卫)
│   │   ├── stores/                # Pinia 状态管理
│   │   ├── types/                 # TypeScript 类型定义
│   │   └── views/                 # 页面组件
│   │       └── system/            # 系统管理页面
│   ├── vite.config.ts             # Vite 配置 (API 代理)
│   └── package.json
├── server/                        # Express 后端 API
│   ├── migrations/                # 数据库迁移脚本
│   ├── sql/                       # 初始建表 SQL
│   └── src/
│       ├── config/                # 配置 (端口、JWT密钥)
│       ├── middleware/            # 中间件 (鉴权、校验、错误处理)
│       ├── routes/                # API 路由模块
│       ├── utils/                 # 工具类
│       ├── index.ts               # 服务入口
│       ├── db.ts                  # 数据库连接池
│       └── seed.ts                # 种子数据脚本
├── CLAUDE.md                      # Claude Code 项目指南
└── README.md
```

## API 概览

| 路径 | 模块 |
|------|------|
| `/api/auth` | 用户注册、登录、获取当前用户 |
| `/api/users` | 用户管理 CRUD |
| `/api/roles` | 角色管理 CRUD |
| `/api/permissions` | 权限定义 CRUD（树形结构） |
| `/api/data-dict` | 数据字典类型和字典项管理 |
| `/api/forms` | 表单定义 CRUD |
| `/api/pages` | 页面定义 CRUD |
| `/api/audit-logs` | 审计日志查询 |
| `/api/db-connections` | 数据库连接配置管理 |
| `/api/data-modeling` | 数据建模（表管理、列管理、数据浏览） |

## 设计规范

- **列表页面**：以角色管理页面为模板，操作按钮放表格上方工具栏，搜索框居右，底部中文分页
- **权限控制**：基于角色的按钮级权限，通过自定义指令 `v-permission` 控制
- **错误处理**：统一 `AppError` 异常类 + 全局 `errorHandler` 中间件
- **API 响应拦截**：401 自动跳转登录页，错误信息统一提示

## License

MIT
