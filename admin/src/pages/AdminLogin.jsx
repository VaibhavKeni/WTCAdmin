import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import './AdminLogin.css'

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
      const res = await fetch('http://localhost:3001/api/loginAdmin', {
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
      <div className="admin-login-left">
        <div className="admin-brand">
          <h1>Wedding<span>Texture</span>Studio</h1>
          <p>Admin Portal</p>
        </div>
        <div className="admin-login-quote">
          <blockquote>"Capturing love stories, one frame at a time."</blockquote>
        </div>
      </div>

      <div className="admin-login-right">
        <div className="admin-login-box">
          <div className="admin-login-icon">🔐</div>
          <h2>Admin Login</h2>
          <p className="admin-login-sub">Sign in to manage your studio</p>

          <form onSubmit={handleSubmit} className="admin-form">
            <div className="admin-field">
              <label>Username</label>
              <input
                name="username"
                value={form.username}
                onChange={handleChange}
                placeholder="Enter username"
                autoComplete="username"
                required
              />
            </div>

            <div className="admin-field">
              <label>Password</label>
              <div className="pass-wrap">
                <input
                  name="password"
                  type={showPass ? 'text' : 'password'}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                />
                <button type="button" className="pass-toggle" onClick={() => setShowPass(!showPass)}>
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            {error && <div className="admin-error">⚠️ {error}</div>}

            <button type="submit" className="admin-submit" disabled={loading}>
              {loading ? <span className="spinner" /> : 'Sign In'}
            </button>
          </form>

          <p className="admin-hint">
            Default: <code>admin</code> / <code>Admin@123</code>
          </p>
        </div>
      </div>
    </div>
  )
}
