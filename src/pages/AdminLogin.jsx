import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import './AdminLogin.css'

const BG_IMAGE = 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=1920&q=80&auto=format&fit=crop'

export default function AdminLogin() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)

  useEffect(() => {
    if (localStorage.getItem('admin_token')) navigate('/dashboard', { replace: true })
  }, [])

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetch('/api/loginAdmin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (data.status === 'success') {
        localStorage.setItem('admin_token', data.token)
        localStorage.setItem('admin_user', JSON.stringify(data.admin))
        navigate('/dashboard', { replace: true })
      } else {
        setError(data.message)
      }
    } catch {
      setError('Cannot connect to server. Make sure the server is running.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="admin-login-page">

      {/* ── Background ── */}
      <div className="login-bg">
        <img src={BG_IMAGE} alt="" className="login-bg-img" />
        <div className="login-bg-overlay" />
      </div>

      {/* ── Card ── */}
      <div className="admin-login-card">
        <div className="card-corner-bl" />

        {/* Logo */}
        <div className="login-logo">
          <img
            src="/Logo/05. Texture Studios Logo - Black PNG.png"
            alt="Texture Studios"
            className="login-logo-img"
          />
          <p className="login-logo-tag">Admin Portal</p>
        </div>

        {/* Divider */}
        <div className="login-divider">
          <div className="login-divider-line" />
          <div className="login-divider-diamond" />
          <div className="login-divider-line" />
        </div>

        {/* Heading */}
        <div className="login-heading">
          <p>Sign in to manage your studio</p>
        </div>

        {/* Form */}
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

          {error && <div className="admin-error">⚠️ {error}</div>}

          <button type="submit" className="admin-submit" disabled={loading}>
            {loading ? <span className="spinner" /> : <>Sign In &nbsp;→</>}
          </button>
        </form>

        {/* Footer */}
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
