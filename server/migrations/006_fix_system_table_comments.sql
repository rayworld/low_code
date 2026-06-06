-- Migration 006: Fix garbled Chinese comments on system tables
-- These comments were stored correctly in init.sql but the MySQL
-- connection charset at initialization time corrupted the UTF-8 bytes.
-- Run: mysql -u root -p low_code_platform < server/migrations/006_fix_system_table_comments.sql

-- =============================================================
-- sys_users
-- =============================================================
ALTER TABLE sys_users COMMENT = '系统用户表';
ALTER TABLE sys_users MODIFY COLUMN id         INT             AUTO_INCREMENT COMMENT '用户ID';
ALTER TABLE sys_users MODIFY COLUMN username   VARCHAR(100)    NOT NULL COMMENT '用户名，用于登录';
ALTER TABLE sys_users MODIFY COLUMN password_hash VARCHAR(255) NOT NULL COMMENT '密码的bcrypt哈希值';
ALTER TABLE sys_users MODIFY COLUMN display_name VARCHAR(100)  DEFAULT NULL COMMENT '用户显示名称/昵称';
ALTER TABLE sys_users MODIFY COLUMN email      VARCHAR(255)    DEFAULT NULL COMMENT '邮箱地址';
ALTER TABLE sys_users MODIFY COLUMN status     TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用';
ALTER TABLE sys_users MODIFY COLUMN created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';
ALTER TABLE sys_users MODIFY COLUMN updated_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- sys_permissions
-- =============================================================
ALTER TABLE sys_permissions COMMENT = '系统权限表，定义菜单目录和按钮级操作权限';
ALTER TABLE sys_permissions MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '权限ID';
ALTER TABLE sys_permissions MODIFY COLUMN name        VARCHAR(100)    NOT NULL COMMENT '权限显示名称';
ALTER TABLE sys_permissions MODIFY COLUMN code        VARCHAR(100)    NOT NULL COMMENT '权限编码，冒号分隔，如 system:user:list';
ALTER TABLE sys_permissions MODIFY COLUMN type        ENUM('menu','button') NOT NULL COMMENT '权限类型：menu=菜单目录, button=按钮级权限';
ALTER TABLE sys_permissions MODIFY COLUMN parent_id   INT             DEFAULT NULL COMMENT '父级权限ID，NULL表示根节点';
ALTER TABLE sys_permissions MODIFY COLUMN icon        VARCHAR(100)    DEFAULT NULL COMMENT 'Element Plus 图标名称';
ALTER TABLE sys_permissions MODIFY COLUMN sort        INT             NOT NULL DEFAULT 0 COMMENT '排序号（同级按升序排列）';
ALTER TABLE sys_permissions MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';
ALTER TABLE sys_permissions MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- sys_roles
-- =============================================================
ALTER TABLE sys_roles COMMENT = '系统角色表';
ALTER TABLE sys_roles MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '角色ID';
ALTER TABLE sys_roles MODIFY COLUMN name        VARCHAR(100)    NOT NULL COMMENT '角色显示名称';
ALTER TABLE sys_roles MODIFY COLUMN code        VARCHAR(100)    NOT NULL COMMENT '角色编码，如 admin、manager、user';
ALTER TABLE sys_roles MODIFY COLUMN description VARCHAR(255)    DEFAULT NULL COMMENT '角色描述';
ALTER TABLE sys_roles MODIFY COLUMN status      TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用';
ALTER TABLE sys_roles MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';
ALTER TABLE sys_roles MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- sys_role_permissions
-- =============================================================
ALTER TABLE sys_role_permissions COMMENT = '角色权限关联表（多对多）';
ALTER TABLE sys_role_permissions MODIFY COLUMN role_id       INT  NOT NULL COMMENT '角色ID';
ALTER TABLE sys_role_permissions MODIFY COLUMN permission_id INT  NOT NULL COMMENT '权限ID';

-- =============================================================
-- sys_user_roles
-- =============================================================
ALTER TABLE sys_user_roles COMMENT = '用户角色关联表（多对多）';
ALTER TABLE sys_user_roles MODIFY COLUMN user_id INT  NOT NULL COMMENT '用户ID';
ALTER TABLE sys_user_roles MODIFY COLUMN role_id INT  NOT NULL COMMENT '角色ID';

-- =============================================================
-- sys_audit_logs
-- =============================================================
ALTER TABLE sys_audit_logs COMMENT = '系统审计日志表，记录用户操作历史';
ALTER TABLE sys_audit_logs MODIFY COLUMN id          INT          AUTO_INCREMENT COMMENT '日志ID';
ALTER TABLE sys_audit_logs MODIFY COLUMN user_id     INT          NOT NULL COMMENT '操作用户ID';
ALTER TABLE sys_audit_logs MODIFY COLUMN username    VARCHAR(100) NOT NULL COMMENT '操作用户名';
ALTER TABLE sys_audit_logs MODIFY COLUMN action      VARCHAR(50)  NOT NULL COMMENT '操作类型：CREATE/UPDATE/DELETE';
ALTER TABLE sys_audit_logs MODIFY COLUMN resource    VARCHAR(100) NOT NULL COMMENT '操作资源名称（如 user、role、permission）';
ALTER TABLE sys_audit_logs MODIFY COLUMN resource_id INT          DEFAULT NULL COMMENT '操作资源ID';
ALTER TABLE sys_audit_logs MODIFY COLUMN detail      TEXT         DEFAULT NULL COMMENT '操作详情（JSON格式，记录变更前后的关键字段）';
ALTER TABLE sys_audit_logs MODIFY COLUMN created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';

-- =============================================================
-- sys_data_dict_types
-- =============================================================
ALTER TABLE sys_data_dict_types COMMENT = '数据字典类型表，定义字典分类';
ALTER TABLE sys_data_dict_types MODIFY COLUMN id          INT             AUTO_INCREMENT COMMENT '字典类型ID';
ALTER TABLE sys_data_dict_types MODIFY COLUMN code        VARCHAR(100)    NOT NULL COMMENT '字典类型编码，如 gender、status';
ALTER TABLE sys_data_dict_types MODIFY COLUMN name        VARCHAR(100)    NOT NULL COMMENT '字典类型名称，如 性别、状态';
ALTER TABLE sys_data_dict_types MODIFY COLUMN description VARCHAR(255)    DEFAULT NULL COMMENT '字典类型描述';
ALTER TABLE sys_data_dict_types MODIFY COLUMN status      TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用';
ALTER TABLE sys_data_dict_types MODIFY COLUMN created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';
ALTER TABLE sys_data_dict_types MODIFY COLUMN updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- sys_data_dict_items
-- =============================================================
ALTER TABLE sys_data_dict_items COMMENT = '数据字典项表，定义字典的键值对';
ALTER TABLE sys_data_dict_items MODIFY COLUMN id         INT             AUTO_INCREMENT COMMENT '字典项ID';
ALTER TABLE sys_data_dict_items MODIFY COLUMN type_id    INT             NOT NULL COMMENT '所属字典类型ID';
ALTER TABLE sys_data_dict_items MODIFY COLUMN code       VARCHAR(100)    NOT NULL COMMENT '字典项编码';
ALTER TABLE sys_data_dict_items MODIFY COLUMN value      VARCHAR(255)    DEFAULT NULL COMMENT '字典项值';
ALTER TABLE sys_data_dict_items MODIFY COLUMN label      VARCHAR(255)    NOT NULL COMMENT '字典项显示标签';
ALTER TABLE sys_data_dict_items MODIFY COLUMN sort       INT             NOT NULL DEFAULT 0 COMMENT '排序号（同级按升序排列）';
ALTER TABLE sys_data_dict_items MODIFY COLUMN status     TINYINT         NOT NULL DEFAULT 1 COMMENT '状态：1=启用, 0=禁用';
ALTER TABLE sys_data_dict_items MODIFY COLUMN created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';
ALTER TABLE sys_data_dict_items MODIFY COLUMN updated_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- sys_forms
-- =============================================================
ALTER TABLE sys_forms COMMENT = '表单定义表';
ALTER TABLE sys_forms MODIFY COLUMN id          INT          AUTO_INCREMENT COMMENT '表单ID';
ALTER TABLE sys_forms MODIFY COLUMN name        VARCHAR(200) NOT NULL COMMENT '表单名称';
ALTER TABLE sys_forms MODIFY COLUMN code        VARCHAR(100) NOT NULL COMMENT '表单编码，用于唯一标识';
ALTER TABLE sys_forms MODIFY COLUMN description TEXT         DEFAULT NULL COMMENT '表单描述';
ALTER TABLE sys_forms MODIFY COLUMN content     JSON         DEFAULT NULL COMMENT '表单设计内容（JSON格式，包含布局和组件配置）';
ALTER TABLE sys_forms MODIFY COLUMN status      TINYINT      NOT NULL DEFAULT 0 COMMENT '状态：0=草稿, 1=已发布';
ALTER TABLE sys_forms MODIFY COLUMN created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';
ALTER TABLE sys_forms MODIFY COLUMN updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- sys_pages
-- =============================================================
ALTER TABLE sys_pages COMMENT = '页面定义表';
ALTER TABLE sys_pages MODIFY COLUMN id          INT          AUTO_INCREMENT COMMENT '页面ID';
ALTER TABLE sys_pages MODIFY COLUMN name        VARCHAR(200) NOT NULL COMMENT '页面名称';
ALTER TABLE sys_pages MODIFY COLUMN code        VARCHAR(100) NOT NULL COMMENT '页面编码，用于唯一标识';
ALTER TABLE sys_pages MODIFY COLUMN description TEXT         DEFAULT NULL COMMENT '页面描述';
ALTER TABLE sys_pages MODIFY COLUMN content     JSON         DEFAULT NULL COMMENT '页面设计内容（JSON格式，包含布局和组件配置）';
ALTER TABLE sys_pages MODIFY COLUMN status      TINYINT      NOT NULL DEFAULT 0 COMMENT '状态：0=草稿, 1=已发布';
ALTER TABLE sys_pages MODIFY COLUMN created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';
ALTER TABLE sys_pages MODIFY COLUMN updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- sys_db_connections (if exists)
-- =============================================================
ALTER TABLE sys_db_connections COMMENT = '数据库连接配置表';
ALTER TABLE sys_db_connections MODIFY COLUMN id           INT          AUTO_INCREMENT COMMENT '连接ID';
ALTER TABLE sys_db_connections MODIFY COLUMN name         VARCHAR(200) NOT NULL COMMENT '连接名称';
ALTER TABLE sys_db_connections MODIFY COLUMN host         VARCHAR(255) NOT NULL COMMENT '主机地址';
ALTER TABLE sys_db_connections MODIFY COLUMN port         INT          NOT NULL DEFAULT 3306 COMMENT '端口号';
ALTER TABLE sys_db_connections MODIFY COLUMN db_user      VARCHAR(100) NOT NULL COMMENT '数据库用户名';
ALTER TABLE sys_db_connections MODIFY COLUMN db_password  VARCHAR(255) DEFAULT NULL COMMENT '数据库密码';
ALTER TABLE sys_db_connections MODIFY COLUMN db_name      VARCHAR(100) NOT NULL COMMENT '数据库名';
ALTER TABLE sys_db_connections MODIFY COLUMN created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间';
ALTER TABLE sys_db_connections MODIFY COLUMN updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间';

-- =============================================================
-- sys_entities, sys_fields, sys_relationships (metadata tables)
-- =============================================================
ALTER TABLE sys_entities      COMMENT = '实体定义表，存储用户创建的数据模型定义（对应一张业务表）';
ALTER TABLE sys_fields        COMMENT = '字段定义表，存储实体中的字段/列定义';
ALTER TABLE sys_relationships COMMENT = '实体关系定义表，存储实体之间的关联关系（外键映射）';
