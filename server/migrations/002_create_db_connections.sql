-- Migration: Create db_connections table
-- Run: mysql -u root -p low_code_platform < server/migrations/002_create_db_connections.sql

CREATE TABLE IF NOT EXISTS sys_db_connections (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL COMMENT '连接名称',
  db_type VARCHAR(20) NOT NULL COMMENT '数据库类型 (mysql, postgresql, mssql, oracle, sqlite)',
  host VARCHAR(255) DEFAULT 'localhost' COMMENT '服务器地址',
  port INT DEFAULT NULL COMMENT '端口号',
  username VARCHAR(100) DEFAULT NULL COMMENT '用户名',
  password TEXT DEFAULT NULL COMMENT '加密后的密码',
  database_name VARCHAR(100) DEFAULT NULL COMMENT '数据库名',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '状态 1=启用 0=禁用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='数据库连接配置';
