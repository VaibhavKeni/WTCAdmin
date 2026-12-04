import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import path from 'path'
import bcrypt from 'bcryptjs'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../.env') })
import jwt from 'jsonwebtoken'
import pool from './db.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3002

app.use(cors({ credentials: true }))
app.use(express.json())

// ── Auth middleware ───────────────────────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ status: 'error', message: 'No token provided' })
  try {
    req.admin = jwt.verify(token, process.env.JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ status: 'error', message: 'Invalid or expired token' })
  }
}

// ── Health check ─────────────────────────────────────────
app.get('/api/test', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 + 1 AS result')
    res.json({ status: 'success', message: '✅ Admin API & DB working!', db_result: rows[0].result })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

// ── Login ─────────────────────────────────────────────────
app.post('/api/loginAdmin', async (req, res) => {
  const { username, password } = req.body
  if (!username || !password)
    return res.status(400).json({ status: 'error', message: 'Username and password are required' })
  try {
    const [rows] = await pool.query('SELECT * FROM admins WHERE username = ?', [username])
    if (!rows.length) return res.status(401).json({ status: 'error', message: 'Invalid username or password' })
    const admin = rows[0]
    const match = await bcrypt.compare(password, admin.password)
    if (!match) return res.status(401).json({ status: 'error', message: 'Invalid username or password' })
    const token = jwt.sign(
      { id: admin.id, username: admin.username, email: admin.email },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    )
    res.json({ status: 'success', token, admin: { id: admin.id, username: admin.username, email: admin.email } })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.get('/api/admin/me', authMiddleware, (req, res) => {
  res.json({ status: 'success', admin: req.admin })
})

// ── Settings ──────────────────────────────────────────────
app.get('/api/settings', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT `key`, `value` FROM settings')
    res.json({ status: 'success', data: Object.fromEntries(rows.map(r => [r.key, r.value])) })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.put('/api/settings', authMiddleware, async (req, res) => {
  try {
    for (const [key, value] of Object.entries(req.body))
      await pool.query('INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value`=?', [key, value, value])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

// ── Drive Photos ──────────────────────────────────────────
app.get('/api/drive-photos', authMiddleware, async (req, res) => {
  const { folderId } = req.query
  if (!folderId) return res.status(400).json({ status: 'error', message: 'folderId required' })
  try {
    const [rows] = await pool.query('SELECT `value` FROM settings WHERE `key` = ?', ['google_drive_api_key'])
    const apiKey = rows[0]?.value
    if (!apiKey) return res.status(400).json({ status: 'error', message: 'Google Drive API key not set in Settings' })
    const url = `https://www.googleapis.com/drive/v3/files?q='${folderId}'+in+parents+and+mimeType+contains+'image/'+and+trashed=false&fields=files(id,name)&orderBy=name&pageSize=1000&key=${apiKey}`
    const r = await fetch(url)
    const data = await r.json()
    if (data.error) return res.status(400).json({ status: 'error', message: data.error.message })
    const photos = (data.files || []).map(f => ({
      thumb: `https://drive.google.com/thumbnail?id=${f.id}&sz=w200`,
      full: `https://drive.google.com/thumbnail?id=${f.id}&sz=w1600`,
      id: f.id
    }))
    res.json({ status: 'success', photos })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

// ── Enquiries ─────────────────────────────────────────────
app.get('/api/enquiries', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM enquiries ORDER BY created_at DESC')
    res.json({ status: 'success', data: rows })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.delete('/api/enquiries/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM enquiries WHERE id=?', [req.params.id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

// ── Testimonials ──────────────────────────────────────────
app.get('/api/testimonials', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM testimonials ORDER BY created_at DESC')
    res.json({ status: 'success', data: rows })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.post('/api/testimonials', authMiddleware, async (req, res) => {
  const { names, location, text } = req.body
  if (!names || !text) return res.status(400).json({ status: 'error', message: 'names and text are required' })
  try {
    const [result] = await pool.query('INSERT INTO testimonials (names, location, text) VALUES (?, ?, ?)', [names, location || null, text])
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.put('/api/testimonials/:id', authMiddleware, async (req, res) => {
  const { names, location, text } = req.body
  if (!names || !text) return res.status(400).json({ status: 'error', message: 'names and text are required' })
  try {
    await pool.query('UPDATE testimonials SET names=?, location=?, text=? WHERE id=?', [names, location || null, text, req.params.id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.delete('/api/testimonials/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM testimonials WHERE id=?', [req.params.id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

// ── Weddings ──────────────────────────────────────────────
app.get('/api/weddings', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM weddings ORDER BY created_at DESC')
    res.json({ status: 'success', data: rows })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.post('/api/weddings', authMiddleware, async (req, res) => {
  const { slug, names, location, event_date, cover, photos, drive_folder_link } = req.body
  if (!slug || !names) return res.status(400).json({ status: 'error', message: 'slug and names are required' })
  try {
    const [result] = await pool.query(
      'INSERT INTO weddings (slug, names, location, event_date, cover, photos, drive_folder_link) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE names=VALUES(names), location=VALUES(location), event_date=VALUES(event_date), cover=VALUES(cover), photos=VALUES(photos), drive_folder_link=VALUES(drive_folder_link)',
      [slug, names, location || null, event_date || null, cover || null, photos ? JSON.stringify(photos) : null, drive_folder_link || null]
    )
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.get('/api/weddings/by-slug/:slug', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM weddings WHERE slug=?', [req.params.slug])
    if (!rows.length) return res.status(404).json({ status: 'error', message: 'Not found' })
    res.json({ status: 'success', data: rows[0] })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.put('/api/weddings/:id', authMiddleware, async (req, res) => {
  const { slug, names, location, event_date, cover, photos, drive_folder_link } = req.body
  try {
    const photosJson = Array.isArray(photos) ? JSON.stringify(photos) : (typeof photos === 'string' && photos.startsWith('[') ? photos : null)
    const folderLink = Array.isArray(drive_folder_link) ? drive_folder_link[0] || null : (drive_folder_link || null)
    await pool.query('UPDATE weddings SET slug=?, names=?, location=?, event_date=?, cover=?, photos=?, drive_folder_link=? WHERE id=?',
      [slug, names, location || null, event_date || null, cover || null, photosJson, folderLink, req.params.id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.delete('/api/weddings/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM weddings WHERE id=?', [req.params.id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

// ── Couple Shoots ─────────────────────────────────────────
app.get('/api/couple-shoots', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM couple_shoots ORDER BY created_at DESC')
    res.json({ status: 'success', data: rows })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.post('/api/couple-shoots', authMiddleware, async (req, res) => {
  const { slug, names, location, event_date, cover, photos, drive_folder_link } = req.body
  if (!slug || !names) return res.status(400).json({ status: 'error', message: 'slug and names are required' })
  try {
    const [result] = await pool.query(
      'INSERT INTO couple_shoots (slug, names, location, event_date, cover, photos, drive_folder_link) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE names=VALUES(names), location=VALUES(location), event_date=VALUES(event_date), cover=VALUES(cover), photos=VALUES(photos), drive_folder_link=VALUES(drive_folder_link)',
      [slug, names, location || null, event_date || null, cover || null, photos ? JSON.stringify(photos) : null, drive_folder_link || null]
    )
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.get('/api/couple-shoots/by-slug/:slug', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM couple_shoots WHERE slug=?', [req.params.slug])
    if (!rows.length) return res.status(404).json({ status: 'error', message: 'Not found' })
    res.json({ status: 'success', data: rows[0] })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.put('/api/couple-shoots/:id', authMiddleware, async (req, res) => {
  const { slug, names, location, event_date, cover, photos, drive_folder_link } = req.body
  try {
    const photosJson = Array.isArray(photos) ? JSON.stringify(photos) : (typeof photos === 'string' && photos.startsWith('[') ? photos : null)
    const folderLink = Array.isArray(drive_folder_link) ? drive_folder_link[0] || null : (drive_folder_link || null)
    await pool.query('UPDATE couple_shoots SET slug=?, names=?, location=?, event_date=?, cover=?, photos=?, drive_folder_link=? WHERE id=?',
      [slug, names, location || null, event_date || null, cover || null, photosJson, folderLink, req.params.id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.delete('/api/couple-shoots/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM couple_shoots WHERE id=?', [req.params.id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

// ── Wedding Films ─────────────────────────────────────────
app.get('/api/wedding-films', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM wedding_films ORDER BY created_at DESC')
    res.json({ status: 'success', data: rows })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.post('/api/wedding-films', authMiddleware, async (req, res) => {
  const { slug, names, location, event_date, cover, duration, films, photos, drive_folder_link } = req.body
  if (!slug || !names) return res.status(400).json({ status: 'error', message: 'slug and names are required' })
  try {
    const [result] = await pool.query(
      'INSERT INTO wedding_films (slug, names, location, event_date, cover, duration, films, photos, drive_folder_link) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE names=VALUES(names), location=VALUES(location), event_date=VALUES(event_date), cover=VALUES(cover), duration=VALUES(duration), films=VALUES(films), photos=VALUES(photos), drive_folder_link=VALUES(drive_folder_link)',
      [slug, names, location || null, event_date || null, cover || null, duration || null, films ? JSON.stringify(films) : null, photos ? JSON.stringify(photos) : null, drive_folder_link || null]
    )
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.get('/api/wedding-films/by-slug/:slug', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM wedding_films WHERE slug=?', [req.params.slug])
    if (!rows.length) return res.status(404).json({ status: 'error', message: 'Not found' })
    res.json({ status: 'success', data: rows[0] })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.put('/api/wedding-films/:id', authMiddleware, async (req, res) => {
  const { slug, names, location, event_date, cover, duration, films, photos, drive_folder_link } = req.body
  try {
    const photosJson = Array.isArray(photos) ? JSON.stringify(photos) : (typeof photos === 'string' && photos.startsWith('[') ? photos : null)
    const filmsJson = Array.isArray(films) ? JSON.stringify(films) : (typeof films === 'string' ? films : null)
    const folderLink = Array.isArray(drive_folder_link) ? drive_folder_link[0] || null : (drive_folder_link || null)
    await pool.query('UPDATE wedding_films SET slug=?, names=?, location=?, event_date=?, cover=?, duration=?, films=?, photos=?, drive_folder_link=? WHERE id=?',
      [slug, names, location || null, event_date || null, cover || null, duration || null, filmsJson, photosJson, folderLink, req.params.id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

app.delete('/api/wedding-films/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM wedding_films WHERE id=?', [req.params.id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: err.message }) }
})

// ── Seed & Migrate ────────────────────────────────────────
async function seedAdmin() {
  try {
    const [rows] = await pool.query('SELECT id FROM admins WHERE username = ?', [process.env.ADMIN_USERNAME])
    if (rows.length === 0) {
      const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10)
      await pool.query('INSERT INTO admins (username, email, password) VALUES (?, ?, ?)',
        [process.env.ADMIN_USERNAME, process.env.ADMIN_EMAIL, hash])
    }
  } catch (err) { console.error('Seed error:', err.message) }
}

async function migrateDB() {
  const alters = [
    'ALTER TABLE weddings ADD COLUMN IF NOT EXISTS photos LONGTEXT',
    'ALTER TABLE weddings ADD COLUMN IF NOT EXISTS drive_folder_link TEXT',
    'ALTER TABLE couple_shoots ADD COLUMN IF NOT EXISTS photos LONGTEXT',
    'ALTER TABLE couple_shoots ADD COLUMN IF NOT EXISTS drive_folder_link TEXT',
    'ALTER TABLE wedding_films ADD COLUMN IF NOT EXISTS photos LONGTEXT',
    'ALTER TABLE wedding_films ADD COLUMN IF NOT EXISTS drive_folder_link TEXT',
  ]
  for (const sql of alters)
    try { await pool.query(sql) } catch (err) { console.error('Migration error:', err.message) }
}

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, async () => {
    await migrateDB()
    console.log(`✅ Admin API running at http://localhost:${PORT}`)
  })
} else {
  migrateDB()
}

export default app
