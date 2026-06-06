-- Migration: Add Chinese comments to all sys_* tables and columns
-- Run: mysql -u root -p low_code_platform < server/migrations/003_add_table_comments.sql
--
-- NOTE: This migration adds table-level and column-level comments to existing tables
-- that were created without comments or with minimal comments.

-- =============================================================
-- 1. sys_users — 系统用户表
-- =============================================================
ALTER TABLE sys_users COMMENT = '系统用户表';

ALTER TABLE sys_users
  MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '用户ID',
  MODIFY COLUMN username    VARCHAR(100)    NOT NULL UNIQUE COMMENT '用户名，用于登录',
  MODIFY COLUMN password_hash VARCHAR(255)  NOT NULL COMMENT '密码的bcrypt哈希值',
  MODIFY COLUMN display_name VARCHAR(100)   DEFAULT NULL COMMENT '用户显示名称/昵称',
  MODIFY COLUMN email       VARCHAR(255)    DEFAULT NULL COMMENT '邮箱地址',
  MODIFY COLUMN status      TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用',
  MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- 2. sys_permissions — 系统权限表
-- =============================================================
ALTER TABLE sys_permissions COMMENT = '系统权限表，定义菜单目录和按钮级操作权限';

ALTER TABLE sys_permissions
  MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '权限ID',
  MODIFY COLUMN name        VARCHAR(100)    NOT NULL COMMENT '权限显示名称',
  MODIFY COLUMN code        VARCHAR(100)    NOT NULL UNIQUE COMMENT '权限编码，冒号分隔，如 system:user:list',
  MODIFY COLUMN type        ENUM('menu', 'button') NOT NULL DEFAULT 'button' COMMENT '权限类型：menu=菜单目录, button=按钮级权限',
  MODIFY COLUMN parent_id   INT             DEFAULT NULL COMMENT '父级权限ID，NULL表示根节点',
  MODIFY COLUMN icon        VARCHAR(100)    DEFAULT NULL COMMENT 'Element Plus 图标名称',
  MODIFY COLUMN sort        INT             NOT NULL DEFAULT 0 COMMENT '排序号（同级按升序排列）',
  MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- 3. sys_roles — 系统角色表
-- =============================================================
ALTER TABLE sys_roles COMMENT = '系统角色表';

ALTER TABLE sys_roles
  MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '角色ID',
  MODIFY COLUMN name        VARCHAR(100)    NOT NULL COMMENT '角色显示名称',
  MODIFY COLUMN code        VARCHAR(100)    NOT NULL UNIQUE COMMENT '角色编码，如 admin、manager、user',
  MODIFY COLUMN description VARCHAR(255)    DEFAULT NULL COMMENT '角色描述',
  MODIFY COLUMN status      TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用',
  MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- 4. sys_role_permissions — 角色权限关联表
-- =============================================================
ALTER TABLE sys_role_permissions COMMENT = '角色权限关联表（多对多）';

ALTER TABLE sys_role_permissions
  MODIFY COLUMN role_id       INT NOT NULL COMMENT '角色ID',
  MODIFY COLUMN permission_id INT NOT NULL COMMENT '权限ID';

-- =============================================================
-- 5. sys_user_roles — 用户角色关联表
-- =============================================================
ALTER TABLE sys_user_roles COMMENT = '用户角色关联表（多对多）';

ALTER TABLE sys_user_roles
  MODIFY COLUMN user_id INT NOT NULL COMMENT '用户ID',
  MODIFY COLUMN role_id INT NOT NULL COMMENT '角色ID';

-- =============================================================
-- 6. sys_audit_logs — 系统审计日志表
-- =============================================================
ALTER TABLE sys_audit_logs COMMENT = '系统审计日志表，记录用户操作历史';

ALTER TABLE sys_audit_logs
  MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '日志ID',
  MODIFY COLUMN user_id     INT             NOT NULL COMMENT '操作用户ID',
  MODIFY COLUMN username    VARCHAR(100)    NOT NULL COMMENT '操作用户名',
  MODIFY COLUMN action      VARCHAR(50)     NOT NULL COMMENT '操作类型：CREATE/UPDATE/DELETE',
  MODIFY COLUMN resource    VARCHAR(100)    NOT NULL COMMENT '操作资源名称（如 user、role、permission）',
  MODIFY COLUMN resource_id INT             DEFAULT NULL COMMENT '操作资源ID',
  MODIFY COLUMN detail      TEXT            DEFAULT NULL COMMENT '操作详情（JSON格式，记录变更前后的关键字段）',
  MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';

-- =============================================================
-- 7. sys_data_dict_types — 数据字典类型表
-- =============================================================
ALTER TABLE sys_data_dict_types COMMENT = '数据字典类型表，定义字典分类';

ALTER TABLE sys_data_dict_types
  MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '字典类型ID',
  MODIFY COLUMN code        VARCHAR(100)    NOT NULL UNIQUE COMMENT '字典类型编码，如 gender、status',
  MODIFY COLUMN name        VARCHAR(100)    NOT NULL COMMENT '字典类型名称，如 性别、状态',
  MODIFY COLUMN description VARCHAR(255)    DEFAULT NULL COMMENT '字典类型描述',
  MODIFY COLUMN status      TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用',
  MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- 8. sys_data_dict_items — 数据字典项表
-- =============================================================
ALTER TABLE sys_data_dict_items COMMENT = '数据字典项表，定义字典的键值对';

ALTER TABLE sys_data_dict_items
  MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '字典项ID',
  MODIFY COLUMN type_id     INT             NOT NULL COMMENT '所属字典类型ID',
  MODIFY COLUMN code        VARCHAR(100)    NOT NULL COMMENT '字典项编码',
  MODIFY COLUMN value       VARCHAR(255)    DEFAULT NULL COMMENT '字典项值',
  MODIFY COLUMN label       VARCHAR(255)    NOT NULL COMMENT '字典项显示标签',
  MODIFY COLUMN sort        INT             NOT NULL DEFAULT 0 COMMENT '排序号（同级按升序排列）',
  MODIFY COLUMN status      TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用',
  MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- 9. sys_forms — 表单定义表
-- =============================================================
ALTER TABLE sys_forms COMMENT = '表单定义表';

ALTER TABLE sys_forms
  MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '表单ID',
  MODIFY COLUMN name        VARCHAR(200)    NOT NULL COMMENT '表单名称',
  MODIFY COLUMN code        VARCHAR(100)    NOT NULL UNIQUE COMMENT '表单编码，用于唯一标识',
  MODIFY COLUMN description TEXT            DEFAULT NULL COMMENT '表单描述',
  MODIFY COLUMN content     JSON            DEFAULT NULL COMMENT '表单设计内容（JSON格式，包含布局和组件配置）',
  MODIFY COLUMN status      TINYINT         NOT NULL DEFAULT 0 COMMENT '状态：0=草稿, 1=已发布',
  MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- 10. sys_pages — 页面定义表
-- =============================================================
ALTER TABLE sys_pages COMMENT = '页面定义表';

ALTER TABLE sys_pages
  MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '页面ID',
  MODIFY COLUMN name        VARCHAR(200)    NOT NULL COMMENT '页面名称',
  MODIFY COLUMN code        VARCHAR(100)    NOT NULL UNIQUE COMMENT '页面编码，用于唯一标识',
  MODIFY COLUMN description TEXT            DEFAULT NULL COMMENT '页面描述',
  MODIFY COLUMN content     JSON            DEFAULT NULL COMMENT '页面设计内容（JSON格式，包含布局和组件配置）',
  MODIFY COLUMN status      TINYINT         NOT NULL DEFAULT 0 COMMENT '状态：0=草稿, 1=已发布',
  MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- 11. sys_db_connections — 数据库连接配置表
--     (Created in 002_create_db_connections.sql, already has inline comments)
--     Only add table-level comment if missing.
-- =============================================================
ALTER TABLE sys_db_connections COMMENT = '数据库连接配置表';
