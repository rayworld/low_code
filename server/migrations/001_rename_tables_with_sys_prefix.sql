-- Migration: Rename all system tables with sys_ prefix
-- Run: mysql -u root -p low_code_platform < server/migrations/001_rename_tables_with_sys_prefix.sql

RENAME TABLE
  audit_logs TO sys_audit_logs,
  data_dict_items TO sys_data_dict_items,
  data_dict_types TO sys_data_dict_types,
  forms TO sys_forms,
  pages TO sys_pages,
  permissions TO sys_permissions,
  role_permissions TO sys_role_permissions,
  roles TO sys_roles,
  user_roles TO sys_user_roles,
  users TO sys_users;
