-- Add data-modeling permissions for existing databases
-- Run: mysql -u root -p low_code_platform < server/migrations/004_add_data_modeling_permissions.sql

-- 1. Find the lowcode parent menu ID
SET @lowcode_id = (SELECT id FROM sys_permissions WHERE code = 'lowcode');

-- 2. Insert the data-modeling menu under 低代码 (if not exists)
INSERT IGNORE INTO sys_permissions (name, code, type, parent_id, icon, sort)
VALUES ('数据建模', 'data-modeling', 'menu', @lowcode_id, 'Coin', 3);

-- 3. Get the data-modeling permission ID
SET @dm_id = (SELECT id FROM sys_permissions WHERE code = 'data-modeling');

-- 4. Insert button-level sub-permissions (if not exists)
INSERT IGNORE INTO sys_permissions (name, code, type, parent_id, sort) VALUES
  ('表列表', 'data-modeling:list', 'button', @dm_id, 1),
  ('创建表', 'data-modeling:create', 'button', @dm_id, 2),
  ('编辑表', 'data-modeling:edit', 'button', @dm_id, 3),
  ('删除表', 'data-modeling:delete', 'button', @dm_id, 4);

-- 5. Assign all new permissions to admin role (id=1)
INSERT IGNORE INTO sys_role_permissions (role_id, permission_id)
SELECT 1, id FROM sys_permissions
WHERE code IN ('data-modeling', 'data-modeling:list', 'data-modeling:create', 'data-modeling:edit', 'data-modeling:delete')
AND NOT EXISTS (
  SELECT 1 FROM sys_role_permissions WHERE role_id = 1 AND permission_id = sys_permissions.id
);
