import pool from '../db.js'

export interface AuditEntry {
  userId: number
  username: string
  action: 'CREATE' | 'UPDATE' | 'DELETE'
  resource: string
  resourceId?: number | null
  detail?: string | null
}

export async function logAudit(entry: AuditEntry) {
  try {
    await pool.query(
      'INSERT INTO sys_audit_logs (user_id, username, action, resource, resource_id, detail) VALUES (?, ?, ?, ?, ?, ?)',
      [entry.userId, entry.username, entry.action, entry.resource, entry.resourceId ?? null, entry.detail ?? null]
    )
  } catch (err) {
    console.error('Failed to write audit log:', err)
  }
}
