import mysql from 'mysql2/promise'
import config from './config/index.js'

const pool = mysql.createPool({
  host: config.db.host,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: config.db.connectionLimit,
  charset: 'UTF8MB4',
})

export default pool
