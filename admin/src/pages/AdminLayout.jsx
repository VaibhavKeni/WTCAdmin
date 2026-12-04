import { useEffect, useState } from 'react'
import { useNavigate, useParams, Outlet } from 'react-router-dom'
import './AdminDashboard.css'

export default function AdminLayout() {
  const navigate = useNavigate()
  const { tab } = useParams()
  const [admin, setAdmin] = useState(null)
  const activeTab = tab || 'dashboard'

  if (!localStorage.getItem('admin_token')) {
    navigate('/login', { replace: true })
    return null
  }

  const token = localStorage.getItem('admin_token')

  useEffect(() => {
    if (!localStorage.getItem('admin_token')) { navigate('/login', { replace: true }); return }
    setAdmin(JSON.parse(localStorage.getItem('admin_user') || '{}'))

    const preventBack = () => {
      window.history.pushState(null, '', window.location.href)
    }

    // Push initial state to block back
    window.history.pushState(null, '', window.location.href)
    window.history.pushState(null, '', window.location.href)

    window.addEventListener('popstate', preventBack)
    return () => window.removeEventListener('popstate', preventBack)
  }, [tab])

  const logout = () => {
    localStorage.removeItem('admin_token')
    localStorage.removeItem('admin_user')
    navigate('/login', { replace: true })
  }

  const tabs = [
    { key: 'dashboard', label: '🏠 Dashboard' },
    { key: 'enquiries', label: '📩 Enquiries' },
    { key: 'testimonials', label: '💬 Testimonials' },
    { key: 'weddings', label: '💍 Weddings' },
    { key: 'couple-shoots', label: '📸 Couple Shoots' },
    { key: 'wedding-films', label: '🎬 Wedding Films' },
    { key: 'settings', label: '⚙️ Settings' },
  ]

  const tabLabels = { dashboard: 'Dashboard', enquiries: 'Enquiries', testimonials: 'Testimonials', weddings: 'Weddings', 'couple-shoots': 'Couple Shoots', 'wedding-films': 'Wedding Films', settings: 'Settings' }

  return (
    <div className="admin-dash">
      <aside className="admin-sidebar">
        <div className="sidebar-brand"><h2>WTS</h2><span>Admin</span></div>
        <nav className="sidebar-nav">
          {tabs.map(t => (
            <button key={t.key} className={activeTab === t.key ? 'active' : ''}
              onClick={() => navigate(`/dashboard/${t.key}`)}>
              {t.label}
            </button>
          ))}
        </nav>
        <button className="sidebar-logout" onClick={logout}>🚪 Logout</button>
      </aside>
      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h1>{tabLabels[activeTab]}</h1>
            <p>Welcome back, <strong>{admin?.username}</strong></p>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  )
}
