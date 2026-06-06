-- Migration 005: Create metadata tables for data modeling
-- These tables store abstract data model definitions (entities, fields, relationships)
-- Run: mysql -u root -p low_code_platform < server/migrations/005_create_metadata_tables.sql

-- =============================================================
-- 实体定义表
-- =============================================================
CREATE TABLE IF NOT EXISTS sys_entities (
  id            VARCHAR(32)     NOT NULL PRIMARY KEY COMMENT '实体ID（短唯一标识）',
  name          VARCHAR(255)    NOT NULL UNIQUE COMMENT '实体名称，用于生成数据库表名',
  display_name  VARCHAR(255)    DEFAULT NULL COMMENT '显示名称',
  description   TEXT            DEFAULT NULL COMMENT '实体描述',
  options       JSON            DEFAULT NULL COMMENT '扩展选项（JSON格式）',
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_entities_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='实体定义表，存储用户创建的数据模型定义（对应一张业务表）';

-- =============================================================
-- 字段定义表
-- =============================================================
CREATE TABLE IF NOT EXISTS sys_fields (
  id              VARCHAR(32)     NOT NULL PRIMARY KEY COMMENT '字段ID（短唯一标识）',
  entity_id       VARCHAR(32)     NOT NULL COMMENT '所属实体ID',
  name            VARCHAR(255)    NOT NULL COMMENT '字段名称，用于生成数据库列名',
  display_name    VARCHAR(255)    DEFAULT NULL COMMENT '显示名称',
  type            ENUM('TEXT','LONG_TEXT','NUMBER','DECIMAL','DATE','TIME','DATETIME','BOOLEAN','FILE','IMAGE','RELATIONSHIP') NOT NULL COMMENT '字段类型（平台级抽象类型）',
  mysql_type      VARCHAR(100)    DEFAULT NULL COMMENT '对应的MySQL具体类型',
  max_length      INT UNSIGNED    DEFAULT NULL COMMENT '最大长度（VARCHAR有效）',
  `precision`      TINYINT UNSIGNED DEFAULT NULL COMMENT '精度（DECIMAL有效，总位数）',
  scale           TINYINT UNSIGNED DEFAULT NULL COMMENT '小数位数（DECIMAL有效）',
  is_required     BOOLEAN         DEFAULT FALSE COMMENT '是否必填（NOT NULL）',
  is_unique       BOOLEAN         DEFAULT FALSE COMMENT '是否唯一（UNIQUE约束）',
  default_value   TEXT            DEFAULT NULL COMMENT '默认值',
  description     TEXT            DEFAULT NULL COMMENT '字段描述',
  sort            INT             NOT NULL DEFAULT 0 COMMENT '排序号（同级按升序排列）',
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_fields_entity (entity_id),
  INDEX idx_fields_name (name),
  CONSTRAINT fk_fields_entity FOREIGN KEY (entity_id) REFERENCES sys_entities(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='字段定义表，存储实体中的字段/列定义';

-- =============================================================
-- 实体关系定义表
-- =============================================================
CREATE TABLE IF NOT EXISTS sys_relationships (
  id              VARCHAR(32)     NOT NULL PRIMARY KEY COMMENT '关系ID（短唯一标识）',
  name            VARCHAR(255)    DEFAULT NULL COMMENT '关系名称',
  from_entity_id  VARCHAR(32)     NOT NULL COMMENT '起始实体ID（多方）',
  from_field_id   VARCHAR(32)     NOT NULL COMMENT '起始实体中的外键字段ID',
  to_entity_id    VARCHAR(32)     NOT NULL COMMENT '目标实体ID（一方）',
  to_field_id     VARCHAR(32)     NOT NULL COMMENT '目标实体中的参考字段ID（通常是主键字段）',
  type            ENUM('ONE_TO_MANY','MANY_TO_ONE','ONE_TO_ONE') NOT NULL COMMENT '关系类型',
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  INDEX idx_relationships_from (from_entity_id),
  INDEX idx_relationships_to (to_entity_id),
  CONSTRAINT fk_rel_from_entity FOREIGN KEY (from_entity_id) REFERENCES sys_entities(id) ON DELETE CASCADE,
  CONSTRAINT fk_rel_from_field  FOREIGN KEY (from_field_id)   REFERENCES sys_fields(id)   ON DELETE CASCADE,
  CONSTRAINT fk_rel_to_entity   FOREIGN KEY (to_entity_id)    REFERENCES sys_entities(id)  ON DELETE CASCADE,
  CONSTRAINT fk_rel_to_field    FOREIGN KEY (to_field_id)     REFERENCES sys_fields(id)    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='实体关系定义表，存储实体之间的关联关系（外键映射）';
