import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mail, MessageSquare, Heart, Camera, Film } from 'lucide-react'
import '../AdminDashboard.css'
import './AdminDashboardHome.css'

export default function AdminDashboardHome() {
  const navigate = useNavigate()
  const token = localStorage.getItem('admin_token')
  const headers = { Authorization: `Bearer ${token}` }

  const [enquiries, setEnquiries] = useState([])
  const [testimonials, setTestimonials] = useState([])
  const [weddings, setWeddings] = useState([])
  const [coupleShots, setCoupleShots] = useState([])
  const [weddingFilms, setWeddingFilms] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/enquiries', { headers }).then(r => r.json()),
      fetch('/api/testimonials', { headers }).then(r => r.json()),
      fetch('/api/weddings', { headers }).then(r => r.json()),
      fetch('/api/couple-shoots', { headers }).then(r => r.json()),
      fetch('/api/wedding-films', { headers }).then(r => r.json()),
    ]).then(([e, t, w, cs, wf]) => {
      if (e.status === 'success') setEnquiries(e.data)
      if (t.status === 'success') setTestimonials(t.data)
      if (w.status === 'success') setWeddings(w.data)
      if (cs.status === 'success') setCoupleShots(cs.data)
      if (wf.status === 'success') setWeddingFilms(wf.data)
    }).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="admin-loading"><div className="spinner-gold" /></div>

  const stats = [
    { label: 'Enquiries',     count: enquiries.length,    icon: Mail,           path: '/dashboard/enquiries' },
    { label: 'Testimonials',  count: testimonials.length, icon: MessageSquare,  path: '/dashboard/testimonials' },
    { label: 'Weddings',      count: weddings.length,     icon: Heart,          path: '/dashboard/weddings' },
    { label: 'Couple Shoots', count: coupleShots.length,  icon: Camera,         path: '/dashboard/couple-shoots' },
    { label: 'Wedding Films', count: weddingFilms.length, icon: Film,           path: '/dashboard/wedding-films' },
  ]

  return (
    <div className="dash-home">
      <div className="dash-stats">
        {stats.map(s => (
          <div key={s.label} className="stat-card" onClick={() => navigate(s.path)}>
            <div className="stat-icon"><s.icon size={22} strokeWidth={1.5} /></div>
            <div className="stat-info">
              <span className="stat-count">{s.count}</span>
              <span className="stat-label">{s.label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dash-section">
        <div className="dash-section-header">
          <h3><Mail size={15} strokeWidth={1.75} /> Recent Enquiries</h3>
          <button className="btn-ghost" onClick={() => navigate('/dashboard/enquiries')}>View All</button>
        </div>
        {enquiries.length === 0 ? <p className="upload-hint">No enquiries yet.</p> : (
          <table className="admin-table">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Service</th><th>Event Date</th><th>Message</th><th>Received</th></tr></thead>
            <tbody>
              {enquiries.slice(0, 5).map(e => (
                <tr key={e.id}>
                  <td><strong>{e.name}</strong></td>
                  <td><a href={`mailto:${e.email}`}>{e.email}</a></td>
                  <td>{e.phone || '—'}</td>
                  <td>{e.service || '—'}</td>
                  <td>{e.event_date ? new Date(e.event_date).toLocaleDateString('en-IN') : '—'}</td>
                  <td className="msg-cell">{e.message}</td>
                  <td>{new Date(e.created_at).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="dash-section">
        <div className="dash-section-header">
          <h3><MessageSquare size={15} strokeWidth={1.75} /> Recent Testimonials</h3>
          <button className="btn-ghost" onClick={() => navigate('/dashboard/testimonials')}>View All</button>
        </div>
        {testimonials.length === 0 ? <p className="upload-hint">No testimonials yet.</p> : (
          <table className="admin-table">
            <thead><tr><th>Names</th><th>Location</th><th>Testimonial</th><th>Added</th></tr></thead>
            <tbody>
              {testimonials.slice(0, 5).map(t => (
                <tr key={t.id}>
                  <td><strong>{t.names}</strong></td>
                  <td>{t.location || '—'}</td>
                  <td className="msg-cell">"{t.text}"</td>
                  <td>{new Date(t.created_at).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="dash-grid-3">
        <div className="dash-section">
          <div className="dash-section-header">
            <h3><Heart size={15} strokeWidth={1.75} /> Weddings</h3>
            <button className="btn-ghost" onClick={() => navigate('/dashboard/weddings')}>View All</button>
          </div>
          {weddings.length === 0 ? <p className="upload-hint">No weddings yet.</p> : (
            <table className="admin-table">
              <thead><tr><th>Names</th><th>Location</th><th>Date</th></tr></thead>
              <tbody>
                {weddings.slice(0, 5).map(w => (
                  <tr key={w.id} className="clickable-row" onDoubleClick={() => navigate(`/dashboard/weddings/${w.slug}`)}>
                    <td><strong>{w.names}</strong></td>
                    <td>{w.location || '—'}</td>
                    <td>{w.event_date || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="dash-section">
          <div className="dash-section-header">
            <h3><Camera size={15} strokeWidth={1.75} /> Couple Shoots</h3>
            <button className="btn-ghost" onClick={() => navigate('/dashboard/couple-shoots')}>View All</button>
          </div>
          {coupleShots.length === 0 ? <p className="upload-hint">No couple shoots yet.</p> : (
            <table className="admin-table">
              <thead><tr><th>Names</th><th>Location</th><th>Date</th></tr></thead>
              <tbody>
                {coupleShots.slice(0, 5).map(c => (
                  <tr key={c.id} className="clickable-row" onDoubleClick={() => navigate(`/dashboard/couple-shoots/${c.slug}`)}>
                    <td><strong>{c.names}</strong></td>
                    <td>{c.location || '—'}</td>
                    <td>{c.event_date || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="dash-section">
          <div className="dash-section-header">
            <h3><Film size={15} strokeWidth={1.75} /> Wedding Films</h3>
            <button className="btn-ghost" onClick={() => navigate('/dashboard/wedding-films')}>View All</button>
          </div>
          {weddingFilms.length === 0 ? <p className="upload-hint">No wedding films yet.</p> : (
            <table className="admin-table">
              <thead><tr><th>Names</th><th>Location</th><th>Duration</th></tr></thead>
              <tbody>
                {weddingFilms.slice(0, 5).map(f => (
                  <tr key={f.id} className="clickable-row" onDoubleClick={() => navigate(`/dashboard/wedding-films/${f.slug}`)}>
                    <td><strong>{f.names}</strong></td>
                    <td>{f.location || '—'}</td>
                    <td>{f.duration || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
