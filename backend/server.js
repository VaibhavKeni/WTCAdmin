import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import path from 'path'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import pool from './db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Fail fast if critical env vars are missing
const REQUIRED_ENV = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET']
const missingEnv = REQUIRED_ENV.filter(k => !process.env[k])
if (missingEnv.length > 0) {
  console.error(`❌ Missing required env vars: ${missingEnv.join(', ')}`)
}

const app = express()
app.set('trust proxy', 1)
const PORT = process.env.PORT || 3002

const allowedOrigins = [process.env.FRONTEND_URL, 'http://localhost:5174', 'http://localhost:5173'].filter(Boolean)
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true)
    return cb(new Error('Not allowed by CORS'))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}))
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'https://drive.google.com', 'https://lh3.googleusercontent.com'],
      connectSrc: ["'self'"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
    }
  },
  crossOriginEmbedderPolicy: false,
}))
app.use(express.json({ limit: '50kb' }))

const keyGenerator = (req) => req.ip || req.headers['x-forwarded-for']?.split(',')[0].trim() || 'unknown'
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false, keyGenerator, message: { status: 'error', message: 'Too many login attempts, try again in 15 minutes' } })
const apiLimiter = rateLimit({ windowMs: 60 * 1000, max: 100, standardHeaders: true, legacyHeaders: false, keyGenerator, message: { status: 'error', message: 'Too many requests' } })
const captchaLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, keyGenerator, message: { status: 'error', message: 'Too many captcha requests' } })
app.use('/api/', apiLimiter)

const s = v => (typeof v === 'string' ? v.trim().slice(0, 2000) : v)
const toInt = v => { const n = parseInt(v, 10); return isNaN(n) || n < 1 ? null : n }
const SLUG_RE = /^[a-z0-9-]+$/
const FOLDER_RE = /^[a-zA-Z0-9_-]+$/
const validSlug = v => typeof v === 'string' && SLUG_RE.test(v)
const ALLOWED_SETTINGS_KEYS = ['google_drive_api_key', 'site_name', 'contact_email', 'contact_phone', 'instagram_url', 'facebook_url', 'youtube_url']

// Stateless captcha using HMAC — works on serverless (no in-memory store)
const CAPTCHA_TTL = 5 * 60 * 1000

function signCaptcha(text) {
  const expires = Date.now() + CAPTCHA_TTL
  const payload = `${text}:${expires}`
  const sig = crypto.createHmac('sha256', process.env.JWT_SECRET).update(payload).digest('hex')
  return Buffer.from(JSON.stringify({ text, expires, sig })).toString('base64url')
}

function verifyCaptchaToken(token, inputText) {
  try {
    const { text, expires, sig } = JSON.parse(Buffer.from(token, 'base64url').toString())
    if (Date.now() > expires) return { ok: false, reason: 'CAPTCHA expired, please refresh' }
    const expected = crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${text}:${expires}`).digest('hex')
    if (sig !== expected) return { ok: false, reason: 'Invalid CAPTCHA token' }
    if (text !== inputText.trim()) return { ok: false, reason: 'Invalid CAPTCHA. Please refresh and try again' }
    return { ok: true }
  } catch { return { ok: false, reason: 'Invalid CAPTCHA token' } }
}

function generateCaptchaText() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghjkmnpqrstuvwxyz'
  const digits = '23456789'
  const special = '@#$!%&'
  const all = upper + lower + digits + special
  const required = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    special[Math.floor(Math.random() * special.length)],
  ]
  const rest = Array.from({ length: 2 }, () => all[Math.floor(Math.random() * all.length)])
  return [...required, ...rest].sort(() => Math.random() - 0.5).join('')
}

function rand(min, max) { return Math.random() * (max - min) + min }
function randInt(min, max) { return Math.floor(rand(min, max)) }

function generateCaptchaImage(text) {
  const W = 200, H = 60
  const noiseLines = Array.from({ length: 12 }, () => {
    const x1 = rand(0,W).toFixed(1), y1 = rand(0,H).toFixed(1)
    const x2 = rand(0,W).toFixed(1), y2 = rand(0,H).toFixed(1)
    const op = rand(0.3,0.6).toFixed(2)
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#888" stroke-width="1" opacity="${op}"/>`
  }).join('')
  const noiseDots = Array.from({ length: 80 }, () => {
    const cx = rand(0,W).toFixed(1), cy = rand(0,H).toFixed(1)
    const r = rand(0.5,2).toFixed(1), op = rand(0.2,0.6).toFixed(2)
    const g = randInt(80,160)
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgb(${g},${g},${g})" opacity="${op}"/>`
  }).join('')
  const colors = ['#1a1a2e','#16213e','#0f3460','#533483','#2b2d42','#8d1a1a','#1a4a1a']
  const chars = text.split('').map((ch, i) => {
    const x = (18 + i * 28 + rand(-3,3)).toFixed(1)
    const y = (H / 2 + rand(-6,6)).toFixed(1)
    const rotate = rand(-25,25).toFixed(1)
    const size = randInt(20,28)
    const color = colors[randInt(0, colors.length)]
    const safe = ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch
    return `<text x="${x}" y="${y}" font-size="${size}" font-weight="bold" fill="${color}" transform="rotate(${rotate},${x},${y})" dominant-baseline="middle" font-family="monospace">${safe}</text>`
  }).join('')
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`,
    `<rect width="${W}" height="${H}" fill="#ede8df"/>`,
    noiseLines, noiseDots, chars,
    `</svg>`
  ].join('')
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`
}


function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ status: 'error', message: 'No token provided' })
  const token = authHeader.split(' ')[1]
  if (!process.env.JWT_SECRET) return res.status(500).json({ status: 'error', message: 'Server misconfiguration' })
  try {
    req.admin = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
    next()
  } catch {
    res.status(401).json({ status: 'error', message: 'Invalid or expired token' })
  }
}

// -- Captcha --
app.get('/api/captcha', captchaLimiter, (req, res) => {
  try {
    if (!process.env.JWT_SECRET) return res.status(500).json({ status: 'error', message: 'JWT_SECRET env var is not set on server' })
    const text = generateCaptchaText()
    const captchaId = signCaptcha(text)
    const captchaImage = generateCaptchaImage(text)
    res.json({ status: 'success', data: { captchaId, captchaImage } })
  } catch (err) {
    console.error('Captcha generation error:', err)
    res.status(500).json({ status: 'error', message: err.message })
  }
})

app.post('/api/verify-captcha', captchaLimiter, (req, res) => {
  const { captchaId, captchaText } = req.body
  if (!captchaId || !captchaText) return res.status(400).json({ status: 'error', message: 'captchaId and captchaText are required' })
  const result = verifyCaptchaToken(captchaId, captchaText)
  if (!result.ok) return res.status(400).json({ status: 'error', message: result.reason })
  res.json({ status: 'success', data: { success: true } })
})

// -- Health --
app.get('/api/health', (req, res) => res.json({ status: 'ok' }))

// -- DB Check --
app.get('/api/db-check', async (req, res) => {
  const { db_user, db_password } = req.query
  if (!db_user || !db_password) return res.status(400).json({ status: 'error', message: 'Pass ?db_user=xxx&db_password=xxx in URL' })
  if (db_user !== process.env.DB_USER || db_password !== process.env.DB_PASSWORD)
    return res.status(401).json({ status: 'error', message: 'Invalid DB credentials' })
  try {
    const conn = await pool.getConnection()
    conn.release()
    res.json({ status: 'success', message: `DB connected → ${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}` })
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message, config: { host: process.env.DB_HOST, port: process.env.DB_PORT, user: process.env.DB_USER, db: process.env.DB_NAME } })
  }
})

// -- Login --
app.post('/api/loginAdmin', loginLimiter, async (req, res) => {
  const { username, password, captchaId, captchaText } = req.body
  if (!username || !password) return res.status(400).json({ status: 'error', message: 'Username and password are required' })
  // if (!captchaId || !captchaText) return res.status(400).json({ status: 'error', message: 'CAPTCHA is required' })
  // const captchaResult = verifyCaptchaToken(captchaId, captchaText)
  // if (!captchaResult.ok) return res.status(400).json({ status: 'error', message: captchaResult.reason })
  try {
    const [rows] = await pool.query('SELECT id, username, email, password FROM admins WHERE username = ?', [username.trim().slice(0, 100)])
    const admin = rows[0]
    const hash = admin?.password || '$2a$10$invalidhashpaddinginvalidhashpaddinginvalidhashpadding00'
    const match = await bcrypt.compare(password, hash)
    if (!admin || !match) return res.status(401).json({ status: 'error', message: 'Invalid username or password' })
    const token = jwt.sign({ id: admin.id, username: admin.username, email: admin.email }, process.env.JWT_SECRET, { expiresIn: '30m', algorithm: 'HS256' })
    res.json({ status: 'success', token, admin: { id: admin.id, username: admin.username, email: admin.email } })
  } catch (err) {
    console.error('Login error:', err.message, err.stack)
    res.status(500).json({ status: 'error', message: err.message, code: err.code || null })
  }
})

app.get('/api/admin/me', authMiddleware, (req, res) => res.json({ status: 'success', admin: req.admin }))

// -- Settings --
app.get('/api/settings', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT `key`, `value` FROM settings')
    res.json({ status: 'success', data: Object.fromEntries(rows.map(r => [r.key, r.value])) })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.put('/api/settings', authMiddleware, async (req, res) => {
  try {
    for (const [key, value] of Object.entries(req.body)) {
      if (!ALLOWED_SETTINGS_KEYS.includes(key)) continue
      await pool.query('INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value`=?', [key, s(value), s(value)])
    }
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- Drive Photos --
app.get('/api/drive-photos', authMiddleware, async (req, res) => {
  const { folderId } = req.query
  if (!folderId) return res.status(400).json({ status: 'error', message: 'folderId required' })
  if (!FOLDER_RE.test(folderId)) return res.status(400).json({ status: 'error', message: 'Invalid folderId' })
  try {
    const [rows] = await pool.query('SELECT `value` FROM settings WHERE `key` = ?', ['google_drive_api_key'])
    const apiKey = rows[0]?.value
    if (!apiKey) return res.status(400).json({ status: 'error', message: 'Google Drive API key not set in Settings' })
    const apiUrl = new URL('https://www.googleapis.com/drive/v3/files')
    apiUrl.searchParams.set('q', `'${folderId}' in parents and mimeType contains 'image/' and trashed=false`)
    apiUrl.searchParams.set('fields', 'files(id,name)')
    apiUrl.searchParams.set('orderBy', 'name')
    apiUrl.searchParams.set('pageSize', '1000')
    apiUrl.searchParams.set('key', apiKey)
    const r = await fetch(apiUrl.toString())
    const data = await r.json()
    if (data.error) return res.status(400).json({ status: 'error', message: data.error.message })
    const photos = (data.files || []).map(f => ({ thumb: `https://drive.google.com/thumbnail?id=${f.id}&sz=w200`, full: `https://drive.google.com/thumbnail?id=${f.id}&sz=w1600`, id: f.id }))
    res.json({ status: 'success', photos })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- Enquiries --
app.get('/api/enquiries', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM enquiries ORDER BY created_at DESC')
    res.json({ status: 'success', data: rows })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.delete('/api/enquiries/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  try { await pool.query('DELETE FROM enquiries WHERE id=?', [id]); res.json({ status: 'success' }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- Testimonials --
app.get('/api/testimonials', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM testimonials ORDER BY created_at DESC')
    res.json({ status: 'success', data: rows })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.post('/api/testimonials', authMiddleware, async (req, res) => {
  const { names, location, text } = req.body
  if (!names || !text) return res.status(400).json({ status: 'error', message: 'names and text are required' })
  try {
    const [result] = await pool.query('INSERT INTO testimonials (names, location, text) VALUES (?, ?, ?)', [s(names), s(location) || null, s(text)])
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.put('/api/testimonials/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  const { names, location, text } = req.body
  if (!names || !text) return res.status(400).json({ status: 'error', message: 'names and text are required' })
  try {
    await pool.query('UPDATE testimonials SET names=?, location=?, text=? WHERE id=?', [s(names), s(location) || null, s(text), id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.delete('/api/testimonials/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  try { await pool.query('DELETE FROM testimonials WHERE id=?', [id]); res.json({ status: 'success' }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- Weddings --
app.get('/api/weddings', authMiddleware, async (req, res) => {
  try { const [rows] = await pool.query('SELECT * FROM weddings ORDER BY created_at DESC'); res.json({ status: 'success', data: rows }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.post('/api/weddings', authMiddleware, async (req, res) => {
  const { slug, names, location, event_date, cover, photos, drive_folder_link } = req.body
  if (!slug || !names) return res.status(400).json({ status: 'error', message: 'slug and names are required' })
  try {
    const [result] = await pool.query(
      'INSERT INTO weddings (slug, names, location, event_date, cover, photos, drive_folder_link) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE names=VALUES(names), location=VALUES(location), event_date=VALUES(event_date), cover=VALUES(cover), photos=VALUES(photos), drive_folder_link=VALUES(drive_folder_link)',
      [s(slug), s(names), s(location) || null, event_date || null, s(cover) || null, photos ? JSON.stringify(photos) : null, s(drive_folder_link) || null])
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.get('/api/weddings/by-slug/:slug', authMiddleware, async (req, res) => {
  if (!validSlug(req.params.slug)) return res.status(400).json({ status: 'error', message: 'Invalid slug' })
  try {
    const [rows] = await pool.query('SELECT * FROM weddings WHERE slug=?', [req.params.slug])
    if (!rows.length) return res.status(404).json({ status: 'error', message: 'Not found' })
    res.json({ status: 'success', data: rows[0] })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.put('/api/weddings/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  const { slug, names, location, event_date, cover, photos, drive_folder_link } = req.body
  try {
    const photosJson = Array.isArray(photos) ? JSON.stringify(photos) : (typeof photos === 'string' && photos.startsWith('[') ? photos : null)
    const folderLink = Array.isArray(drive_folder_link) ? drive_folder_link[0] || null : (s(drive_folder_link) || null)
    await pool.query('UPDATE weddings SET slug=?, names=?, location=?, event_date=?, cover=?, photos=?, drive_folder_link=? WHERE id=?',
      [s(slug), s(names), s(location) || null, event_date || null, s(cover) || null, photosJson, folderLink, id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.delete('/api/weddings/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  try { await pool.query('DELETE FROM weddings WHERE id=?', [id]); res.json({ status: 'success' }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- Couple Shoots --
app.get('/api/couple-shoots', authMiddleware, async (req, res) => {
  try { const [rows] = await pool.query('SELECT * FROM couple_shoots ORDER BY created_at DESC'); res.json({ status: 'success', data: rows }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.post('/api/couple-shoots', authMiddleware, async (req, res) => {
  const { slug, names, location, event_date, cover, photos, drive_folder_link } = req.body
  if (!slug || !names) return res.status(400).json({ status: 'error', message: 'slug and names are required' })
  try {
    const [result] = await pool.query(
      'INSERT INTO couple_shoots (slug, names, location, event_date, cover, photos, drive_folder_link) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE names=VALUES(names), location=VALUES(location), event_date=VALUES(event_date), cover=VALUES(cover), photos=VALUES(photos), drive_folder_link=VALUES(drive_folder_link)',
      [s(slug), s(names), s(location) || null, event_date || null, s(cover) || null, photos ? JSON.stringify(photos) : null, s(drive_folder_link) || null])
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.get('/api/couple-shoots/by-slug/:slug', authMiddleware, async (req, res) => {
  if (!validSlug(req.params.slug)) return res.status(400).json({ status: 'error', message: 'Invalid slug' })
  try {
    const [rows] = await pool.query('SELECT * FROM couple_shoots WHERE slug=?', [req.params.slug])
    if (!rows.length) return res.status(404).json({ status: 'error', message: 'Not found' })
    res.json({ status: 'success', data: rows[0] })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.put('/api/couple-shoots/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  const { slug, names, location, event_date, cover, photos, drive_folder_link } = req.body
  try {
    const photosJson = Array.isArray(photos) ? JSON.stringify(photos) : (typeof photos === 'string' && photos.startsWith('[') ? photos : null)
    const folderLink = Array.isArray(drive_folder_link) ? drive_folder_link[0] || null : (s(drive_folder_link) || null)
    await pool.query('UPDATE couple_shoots SET slug=?, names=?, location=?, event_date=?, cover=?, photos=?, drive_folder_link=? WHERE id=?',
      [s(slug), s(names), s(location) || null, event_date || null, s(cover) || null, photosJson, folderLink, id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.delete('/api/couple-shoots/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  try { await pool.query('DELETE FROM couple_shoots WHERE id=?', [id]); res.json({ status: 'success' }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- Wedding Films --
app.get('/api/wedding-films', authMiddleware, async (req, res) => {
  try { const [rows] = await pool.query('SELECT * FROM wedding_films ORDER BY created_at DESC'); res.json({ status: 'success', data: rows }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.post('/api/wedding-films', authMiddleware, async (req, res) => {
  const { slug, names, location, event_date, cover, duration, films, photos, drive_folder_link } = req.body
  if (!slug || !names) return res.status(400).json({ status: 'error', message: 'slug and names are required' })
  try {
    const [result] = await pool.query(
      'INSERT INTO wedding_films (slug, names, location, event_date, cover, duration, films, photos, drive_folder_link) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE names=VALUES(names), location=VALUES(location), event_date=VALUES(event_date), cover=VALUES(cover), duration=VALUES(duration), films=VALUES(films), photos=VALUES(photos), drive_folder_link=VALUES(drive_folder_link)',
      [s(slug), s(names), s(location) || null, event_date || null, s(cover) || null, s(duration) || null, films ? JSON.stringify(films) : null, photos ? JSON.stringify(photos) : null, s(drive_folder_link) || null])
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.get('/api/wedding-films/by-slug/:slug', authMiddleware, async (req, res) => {
  if (!validSlug(req.params.slug)) return res.status(400).json({ status: 'error', message: 'Invalid slug' })
  try {
    const [rows] = await pool.query('SELECT * FROM wedding_films WHERE slug=?', [req.params.slug])
    if (!rows.length) return res.status(404).json({ status: 'error', message: 'Not found' })
    res.json({ status: 'success', data: rows[0] })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.put('/api/wedding-films/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  const { slug, names, location, event_date, cover, duration, films, photos, drive_folder_link } = req.body
  try {
    const photosJson = Array.isArray(photos) ? JSON.stringify(photos) : (typeof photos === 'string' && photos.startsWith('[') ? photos : null)
    const filmsJson = Array.isArray(films) ? JSON.stringify(films) : (typeof films === 'string' ? films : null)
    const folderLink = Array.isArray(drive_folder_link) ? drive_folder_link[0] || null : (s(drive_folder_link) || null)
    await pool.query('UPDATE wedding_films SET slug=?, names=?, location=?, event_date=?, cover=?, duration=?, films=?, photos=?, drive_folder_link=? WHERE id=?',
      [s(slug), s(names), s(location) || null, event_date || null, s(cover) || null, s(duration) || null, filmsJson, photosJson, folderLink, id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.delete('/api/wedding-films/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  try { await pool.query('DELETE FROM wedding_films WHERE id=?', [id]); res.json({ status: 'success' }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- Gallery --
app.get('/api/gallery', authMiddleware, async (req, res) => {
  try { const [rows] = await pool.query('SELECT * FROM gallery'); res.json({ status: 'success', data: rows }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.post('/api/gallery', authMiddleware, async (req, res) => {
  const { drive_folder_link } = req.body
  if (!drive_folder_link) return res.status(400).json({ status: 'error', message: 'drive_folder_link is required' })
  try {
    const [result] = await pool.query('INSERT INTO gallery (drive_folder_link) VALUES (?)', [s(drive_folder_link)])
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.delete('/api/gallery/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  try { await pool.query('DELETE FROM gallery WHERE id=?', [id]); res.json({ status: 'success' }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- Homepage --
app.get('/api/homepage', authMiddleware, async (req, res) => {
  try { const [rows] = await pool.query('SELECT * FROM homepage'); res.json({ status: 'success', data: rows }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.post('/api/homepage', authMiddleware, async (req, res) => {
  const { drive_folder_link } = req.body
  if (!drive_folder_link) return res.status(400).json({ status: 'error', message: 'drive_folder_link is required' })
  try {
    await pool.query('INSERT INTO homepage (drive_folder_link) VALUES (?)', [s(drive_folder_link)])
    res.status(201).json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.delete('/api/homepage/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  try { await pool.query('DELETE FROM homepage WHERE id=?', [id]); res.json({ status: 'success' }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- Packages --
app.get('/api/packages', authMiddleware, async (req, res) => {
  try { const [rows] = await pool.query('SELECT * FROM packages ORDER BY created_at DESC'); res.json({ status: 'success', data: rows }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.post('/api/packages', authMiddleware, async (req, res) => {
  const { package_type, shoot_type, price, package_includes } = req.body
  if (!package_type || !shoot_type || price === undefined || price === '' || !package_includes)
    return res.status(400).json({ status: 'error', message: 'All fields are required' })
  try {
    const [result] = await pool.query('INSERT INTO packages (package_type, shoot_type, price, package_includes) VALUES (?, ?, ?, ?)',
      [s(package_type), s(shoot_type), parseFloat(price), s(package_includes)])
    res.status(201).json({ status: 'success', id: result.insertId })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.put('/api/packages/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  const { package_type, shoot_type, price, package_includes } = req.body
  if (!package_type || !shoot_type || price === undefined || price === '' || !package_includes)
    return res.status(400).json({ status: 'error', message: 'All fields are required' })
  try {
    await pool.query('UPDATE packages SET package_type=?, shoot_type=?, price=?, package_includes=? WHERE id=?',
      [s(package_type), s(shoot_type), parseFloat(price), s(package_includes), id])
    res.json({ status: 'success' })
  } catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

app.delete('/api/packages/:id', authMiddleware, async (req, res) => {
  const id = toInt(req.params.id)
  if (!id) return res.status(400).json({ status: 'error', message: 'Invalid ID' })
  try { await pool.query('DELETE FROM packages WHERE id=?', [id]); res.json({ status: 'success' }) }
  catch (err) { res.status(500).json({ status: 'error', message: 'Internal server error' }) }
})

// -- 404 & Error handlers --
app.use((req, res) => res.status(404).json({ status: 'error', message: 'Not found' }))
app.use((err, req, res, next) => {
  console.error(err.message)
  res.status(500).json({ status: 'error', message: 'Internal server error' })
})

// -- Seed & Start --
async function seedAdmin() {
  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || !process.env.ADMIN_EMAIL) return
  try {
    const [rows] = await pool.query('SELECT id FROM admins WHERE username = ?', [process.env.ADMIN_USERNAME])
    if (rows.length === 0) {
      const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10)
      await pool.query('INSERT INTO admins (username, email, password) VALUES (?, ?, ?)',
        [process.env.ADMIN_USERNAME, process.env.ADMIN_EMAIL, hash])
    }
  } catch (err) { console.error('Seed error:', err.message) }
}

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, async () => {
    console.log(`Admin API running at http://localhost:${PORT}`)
    await seedAdmin()
  })
} else {
  seedAdmin()
}

export default app
