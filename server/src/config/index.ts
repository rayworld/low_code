import dotenv from 'dotenv'
dotenv.config()

export default {
  port: parseInt(process.env.PORT || '3000', 10),
  db: {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'low_code_platform',
    connectionLimit: 10,
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'lowcode-dev-secret',
    expiresIn: process.env.JWT_EXPIRES || '7d',
  },
}
