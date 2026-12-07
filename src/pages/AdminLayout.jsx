import { useEffect, useState } from 'react'
import { useNavigate, useLocation, Outlet } from 'react-router-dom'
import { LayoutDashboard, Mail, MessageSquare, Heart, Camera, Film, Image, Home, Settings, LogOut } from 'lucide-react'
import './AdminDashboard.css'

export default function AdminLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const [admin, setAdmin] = useState(null)
  const activeTab = location.pathname.split('/')[2] || 'dashboard'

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
  }, [location.pathname])

  const logout = () => {
    localStorage.removeItem('admin_token')
    localStorage.removeItem('admin_user')
    navigate('/login', { replace: true })
  }

  const tabs = [
    { key: 'dashboard',     label: 'Dashboard',     icon: LayoutDashboard },
    { key: 'homepage',      label: 'Homepage',      icon: Home },
    { key: 'gallery',       label: 'Gallery',       icon: Image },
    { key: 'weddings',      label: 'Weddings',      icon: Heart },
    { key: 'couple-shoots', label: 'Couple Shoots', icon: Camera },
    { key: 'wedding-films', label: 'Wedding Films', icon: Film },
    { key: 'enquiries',     label: 'Enquiries',     icon: Mail },
    { key: 'testimonials',  label: 'Testimonials',  icon: MessageSquare },
    { key: 'settings',      label: 'Settings',      icon: Settings },
  ]

  const tabLabels = { dashboard: 'Dashboard', homepage: 'Homepage', gallery: 'Gallery', weddings: 'Weddings', 'couple-shoots': 'Couple Shoots', 'wedding-films': 'Wedding Films', enquiries: 'Enquiries', testimonials: 'Testimonials', settings: 'Settings' }

  return (
    <div className="admin-dash">
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <img src="/Logo/05. Texture Studios Logo - Black PNG.png" alt="Texture Studios" className="sidebar-brand-logo" />
          <span>Admin Portal</span>
        </div>
        <nav className="sidebar-nav">
          {tabs.map(t => (
            <button key={t.key} className={activeTab === t.key ? 'active' : ''}
              onClick={() => t.key === 'dashboard' ? navigate('/dashboard') : navigate(`/dashboard/${t.key}`)}>
              <t.icon size={16} strokeWidth={1.75} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
        <button className="sidebar-logout" onClick={logout}>
          <LogOut size={16} strokeWidth={1.75} /> Logout
        </button>
      </aside>
      <main className="admin-main">
        <header className="admin-header">
          <div className="admin-header-left">
            <h1>{tabLabels[activeTab]}</h1>
          </div>
          <div className="admin-header-right">
            <div className="admin-header-user">
              <div className="admin-header-avatar">{admin?.username?.slice(0,2).toUpperCase()}</div>
              <div className="admin-header-user-info">
                <span className="admin-header-user-name">{admin?.username}</span>
                <span className="admin-header-user-role">Administrator</span>
              </div>
            </div>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  )
}
