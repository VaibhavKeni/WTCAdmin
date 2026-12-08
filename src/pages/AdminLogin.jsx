import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import './AdminLogin.css'

const BG_IMAGE = 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=1920&q=80&auto=format&fit=crop'

const RefreshIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
  </svg>
)

function CaptchaField({ captchaId, setCaptchaId, captchaText, setCaptchaText, captchaError, setCaptchaError, refreshRef }) {
  const [captchaImage, setCaptchaImage] = useState(null)
  const [loading, setLoading] = useState(false)
  const [shake, setShake] = useState(false)

  const fetchCaptcha = useCallback(async () => {
    setLoading(true)
    setCaptchaText('')
    setCaptchaError('')
    try {
      const res = await fetch('/api/captcha')
      const data = await res.json()
      if (data.status === 'success') {
        setCaptchaImage(data.data.captchaImage)
        setCaptchaId(data.data.captchaId)
      } else {
        setCaptchaError(data.message || 'Failed to load CAPTCHA')
      }
    } catch {
      setCaptchaError('Failed to load CAPTCHA. Check your connection.')
    } finally {
      setLoading(false)
    }
  }, [])

  // expose fetchCaptcha via ref so parent can trigger refresh
  useEffect(() => { if (refreshRef) refreshRef.current = fetchCaptcha }, [fetchCaptcha])
  useEffect(() => { fetchCaptcha() }, [])

  // trigger shake animation when error appears
  useEffect(() => {
    if (captchaError) {
      setShake(true)
      const t = setTimeout(() => setShake(false), 400)
      return () => clearTimeout(t)
    }
  }, [captchaError])

  return (
    <div className="admin-field">
      <label>Verification CAPTCHA</label>
      <div className="captcha-row">
        <div className="captcha-img-box" onClick={fetchCaptcha} title="Click to refresh" style={{ cursor: 'pointer' }}>
          {loading || !captchaImage
            ? <span className="captcha-loading">Loading...</span>
            : <img src={captchaImage} alt="CAPTCHA" />}
        </div>
        <div className={`admin-input-wrap${shake ? ' captcha-shake' : ''}`} style={{ flex: 1 }}>
          <input
            type="text"
            value={captchaText}
            onChange={e => { setCaptchaText(e.target.value); setCaptchaError('') }}
            placeholder="Enter code"
            maxLength={6}
            autoComplete="off"
            className={captchaError ? 'captcha-input-error' : ''}
            style={{ letterSpacing: '3px', fontWeight: 600, fontFamily: 'monospace' }}
          />
          <span className="admin-input-icon">🔡</span>
        </div>
        <button type="button" className="captcha-refresh" onClick={fetchCaptcha} disabled={loading} title="Refresh CAPTCHA">
          <RefreshIcon />
        </button>
      </div>
      {captchaError && (
        <div className="captcha-error">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          {captchaError}
        </div>
      )}
      <p className="captcha-hint">Enter the 6-character code exactly as shown. Case sensitive.</p>
    </div>
  )
}

export default function AdminLogin() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [captchaId, setCaptchaId] = useState('')
  const [captchaText, setCaptchaText] = useState('')
  const [captchaError, setCaptchaError] = useState('')
  const captchaRefreshRef = useRef(null)

  useEffect(() => {
    if (localStorage.getItem('admin_token')) navigate('/dashboard', { replace: true })
  }, [])

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value })

  const refreshCaptcha = () => captchaRefreshRef.current?.()

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    setCaptchaError('')

    // if (!captchaText.trim()) {
    //   setCaptchaError('Please enter the CAPTCHA code')
    //   return
    // }
    // if (captchaText.trim().length < 6) {
    //   setCaptchaError('CAPTCHA must be 6 characters')
    //   return
    // }
    // if (!captchaId) {
    //   setCaptchaError('CAPTCHA not loaded, please refresh')
    //   return
    // }

    setLoading(true)
    try {
      const res = await fetch('/api/loginAdmin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, captchaId, captchaText: captchaText.trim() }),
      })
      const data = await res.json()
      if (data.status === 'success') {
        localStorage.setItem('admin_token', data.token)
        localStorage.setItem('admin_user', JSON.stringify(data.admin))
        navigate('/dashboard', { replace: true })
      } else if (res.status === 500) {
        alert(`Server error: ${data.message}${data.code ? ' (code: ' + data.code + ')' : ''}\n\nThis is likely a database connection issue. Please try again later.`)
        refreshCaptcha()
      } else if (res.status === 400 && data.message?.toLowerCase().includes('captcha')) {
        setCaptchaError(data.message)
        refreshCaptcha()
      } else if (res.status === 401) {
        setError(data.message || 'Invalid username or password')
        refreshCaptcha()
      } else {
        setError(data.message || 'Something went wrong. Please try again.')
        refreshCaptcha()
      }
    } catch {
      alert('Cannot connect to server. Please try again later.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="admin-login-page">
      <div className="login-bg">
        <img src={BG_IMAGE} alt="" className="login-bg-img" />
        <div className="login-bg-overlay" />
      </div>

      <div className="admin-login-card">
        <div className="card-corner-bl" />

        <div className="login-logo">
          <img src="/Logo/05. Texture Studios Logo - Black PNG.png" alt="Texture Studios" className="login-logo-img" />
          <p className="login-logo-tag">Admin Portal</p>
        </div>

        <div className="login-divider">
          <div className="login-divider-line" />
          <div className="login-divider-diamond" />
          <div className="login-divider-line" />
        </div>

        <div className="login-heading">
          <p>Sign in to manage your studio</p>
        </div>

        <form onSubmit={handleSubmit} className="admin-form">
          <div className="admin-field">
            <label>Username</label>
            <div className="admin-input-wrap">
              <input
                name="username"
                value={form.username}
                onChange={handleChange}
                placeholder="Enter your username"
                autoComplete="username"
                required
              />
              <span className="admin-input-icon">👤</span>
            </div>
          </div>

          <div className="admin-field">
            <label>Password</label>
            <div className="admin-input-wrap pass-wrap">
              <input
                name="password"
                type={showPass ? 'text' : 'password'}
                value={form.password}
                onChange={handleChange}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
              <span className="admin-input-icon">🔒</span>
              <button type="button" className="pass-toggle" onClick={() => setShowPass(!showPass)}>
                {showPass ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          <CaptchaField
            captchaId={captchaId}
            setCaptchaId={setCaptchaId}
            captchaText={captchaText}
            setCaptchaText={setCaptchaText}
            captchaError={captchaError}
            setCaptchaError={setCaptchaError}
            refreshRef={captchaRefreshRef}
          />

          {error && <div className="admin-error">⚠️ {error}</div>}

          <button type="submit" className="admin-submit" disabled={loading}>
            {loading ? <span className="spinner" /> : <>Sign In &nbsp;→</>}
          </button>
        </form>

        <div className="login-card-footer">
          <span>Texture Studios</span>
          <div className="login-card-footer-sep" />
          <span>Admin v1.0</span>
          <div className="login-card-footer-sep" />
          <span>Secure</span>
        </div>
      </div>
    </div>
  )
}
