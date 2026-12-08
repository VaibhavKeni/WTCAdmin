import mysql from 'mysql2/promise'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import path from 'path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const isProduction = process.env.NODE_ENV === 'production'

// On Vercel, env vars are injected automatically — no file needed
// Locally, load from .env.local (override so server.js root .env doesn't block it)
if (!isProduction) {
  dotenv.config({ path: path.resolve(__dirname, '.env'), override: true })
}

const pool = mysql.createPool({
  host:     process.env.DB_HOST,
  port:     parseInt(process.env.DB_PORT || '4000'),
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: isProduction ? 1 : 10,
  ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
})

pool.getConnection()
  .then(conn => {
    console.log(`✅ DB connected [${isProduction ? 'PRODUCTION' : 'LOCAL'}] → ${process.env.DB_HOST}/${process.env.DB_NAME}`)
    conn.release()
  })
  .catch(err => {
    console.error(`❌ DB connection failed → ${err.message}`)
    console.error(`❌ DB config → host:${process.env.DB_HOST} port:${process.env.DB_PORT} user:${process.env.DB_USER} db:${process.env.DB_NAME}`)
    console.error(err)
  })

export default pool
