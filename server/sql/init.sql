CREATE DATABASE IF NOT EXISTS low_code_platform
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE low_code_platform;

-- =============================================================
-- 系统用户表
-- =============================================================
CREATE TABLE users (
  id            INT             AUTO_INCREMENT PRIMARY KEY COMMENT '用户ID',
  username      VARCHAR(100)    NOT NULL UNIQUE COMMENT '用户名，用于登录',
  password_hash VARCHAR(255)    NOT NULL COMMENT '密码的bcrypt哈希值',
  display_name  VARCHAR(100)    DEFAULT NULL COMMENT '用户显示名称/昵称',
  email         VARCHAR(255)    DEFAULT NULL COMMENT '邮箱地址',
  status        TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用',
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_users_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='系统用户表';

-- =============================================================
-- 系统权限表
-- =============================================================
CREATE TABLE permissions (
  id            INT             AUTO_INCREMENT PRIMARY KEY COMMENT '权限ID',
  name          VARCHAR(100)    NOT NULL COMMENT '权限显示名称',
  code          VARCHAR(100)    NOT NULL UNIQUE COMMENT '权限编码，冒号分隔，如 system:user:list',
  type          ENUM('menu', 'button') NOT NULL DEFAULT 'button' COMMENT '权限类型：menu=菜单目录, button=按钮级权限',
  parent_id     INT             DEFAULT NULL COMMENT '父级权限ID，NULL表示根节点',
  icon          VARCHAR(100)    DEFAULT NULL COMMENT 'Element Plus 图标名称',
  sort          INT             NOT NULL DEFAULT 0 COMMENT '排序号（同级按升序排列）',
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_permissions_parent (parent_id),
  CONSTRAINT fk_permissions_parent FOREIGN KEY (parent_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='系统权限表，定义菜单目录和按钮级操作权限';

-- =============================================================
-- 系统角色表
-- =============================================================
CREATE TABLE roles (
  id            INT             AUTO_INCREMENT PRIMARY KEY COMMENT '角色ID',
  name          VARCHAR(100)    NOT NULL COMMENT '角色显示名称',
  code          VARCHAR(100)    NOT NULL UNIQUE COMMENT '角色编码，如 admin、manager、user',
  description   VARCHAR(255)    DEFAULT NULL COMMENT '角色描述',
  status        TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用',
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_roles_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='系统角色表';

-- =============================================================
-- 角色权限关联表
-- =============================================================
CREATE TABLE role_permissions (
  role_id       INT             NOT NULL COMMENT '角色ID',
  permission_id INT             NOT NULL COMMENT '权限ID',
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_permission FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='角色权限关联表（多对多）';

-- =============================================================
-- 用户角色关联表
-- =============================================================
CREATE TABLE user_roles (
  user_id       INT             NOT NULL COMMENT '用户ID',
  role_id       INT             NOT NULL COMMENT '角色ID',
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_ur_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ur_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户角色关联表（多对多）';

-- =============================================================
-- 系统审计日志表
-- =============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY COMMENT '日志ID',
  user_id INT NOT NULL COMMENT '操作用户ID',
  username VARCHAR(100) NOT NULL COMMENT '操作用户名',
  action VARCHAR(50) NOT NULL COMMENT '操作类型：CREATE/UPDATE/DELETE',
  resource VARCHAR(100) NOT NULL COMMENT '操作资源名称（如 user、role、permission）',
  resource_id INT DEFAULT NULL COMMENT '操作资源ID',
  detail TEXT DEFAULT NULL COMMENT '操作详情（JSON格式，记录变更前后的关键字段）',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  INDEX idx_audit_created_at (created_at),
  INDEX idx_audit_user_id (user_id),
  INDEX idx_audit_action (action),
  INDEX idx_audit_resource (resource)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='系统审计日志表，记录用户操作历史';

-- =============================================================
-- 数据字典类型表
-- =============================================================
CREATE TABLE IF NOT EXISTS data_dict_types (
  id          INT             AUTO_INCREMENT PRIMARY KEY COMMENT '字典类型ID',
  code        VARCHAR(100)    NOT NULL UNIQUE COMMENT '字典类型编码，如 gender、status',
  name        VARCHAR(100)    NOT NULL COMMENT '字典类型名称，如 性别、状态',
  description VARCHAR(255)    DEFAULT NULL COMMENT '字典类型描述',
  status      TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用',
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_ddt_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='数据字典类型表，定义字典分类';

-- =============================================================
-- 数据字典项表
-- =============================================================
CREATE TABLE IF NOT EXISTS data_dict_items (
  id          INT             AUTO_INCREMENT PRIMARY KEY COMMENT '字典项ID',
  type_id     INT             NOT NULL COMMENT '所属字典类型ID',
  code        VARCHAR(100)    NOT NULL COMMENT '字典项编码',
  value       VARCHAR(255)    DEFAULT NULL COMMENT '字典项值',
  label       VARCHAR(255)    NOT NULL COMMENT '字典项显示标签',
  sort        INT             NOT NULL DEFAULT 0 COMMENT '排序号（同级按升序排列）',
  status      TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用',
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_ddi_type_id (type_id),
  INDEX idx_ddi_code (code),
  CONSTRAINT fk_ddi_type FOREIGN KEY (type_id) REFERENCES data_dict_types(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='数据字典项表，定义字典的键值对';

-- =============================================================
-- 表单定义表
-- =============================================================
CREATE TABLE IF NOT EXISTS forms (
  id          INT             AUTO_INCREMENT PRIMARY KEY COMMENT '表单ID',
  name        VARCHAR(200)    NOT NULL COMMENT '表单名称',
  code        VARCHAR(100)    NOT NULL UNIQUE COMMENT '表单编码，用于唯一标识',
  description TEXT            DEFAULT NULL COMMENT '表单描述',
  content     JSON            DEFAULT NULL COMMENT '表单设计内容（JSON格式，包含布局和组件配置）',
  status      TINYINT         NOT NULL DEFAULT 0 COMMENT '状态：0=草稿, 1=已发布',
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_forms_code (code),
  INDEX idx_forms_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='表单定义表';

-- =============================================================
-- 页面定义表
-- =============================================================
CREATE TABLE IF NOT EXISTS pages (
  id          INT             AUTO_INCREMENT PRIMARY KEY COMMENT '页面ID',
  name        VARCHAR(200)    NOT NULL COMMENT '页面名称',
  code        VARCHAR(100)    NOT NULL UNIQUE COMMENT '页面编码，用于唯一标识',
  description TEXT            DEFAULT NULL COMMENT '页面描述',
  content     JSON            DEFAULT NULL COMMENT '页面设计内容（JSON格式，包含布局和组件配置）',
  status      TINYINT         NOT NULL DEFAULT 0 COMMENT '状态：0=草稿, 1=已发布',
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_pages_code (code),
  INDEX idx_pages_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='页面定义表';
