import crypto from 'node:crypto'

const CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'

/**
 * Generate a short, URL-safe unique ID.
 *
 * Uses crypto.randomBytes for cryptographic randomness, then maps bytes
 * to alphanumeric characters. Produces 21-char IDs (~125 bits of entropy),
 * compatible with VARCHAR(32) primary keys.
 *
 * Example output: "X7j2mK9pQw5vR3nA1bC8"
 */
export function generateId(length: number = 21): string {
  const bytes = crypto.randomBytes(length)
  let id = ''
  for (let i = 0; i < length; i++) {
    id += CHARS[bytes[i]! % CHARS.length]
  }
  return id
}
