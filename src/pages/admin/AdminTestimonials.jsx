import { useEffect, useState } from 'react'
import '../AdminDashboard.css'

export default function AdminTestimonials() {
  const token = localStorage.getItem('admin_token')
  const headers = { Authorization: `Bearer ${token}` }
  const [testimonials, setTestimonials] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/testimonials', { headers })
      .then(r => r.json())
      .then(data => { if (data.status === 'success') setTestimonials(data.data) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="admin-loading"><div className="spinner-gold" /></div>

  return (
    <div className="admin-table-wrap">
      {testimonials.length === 0 ? <div className="empty-state">No testimonials yet.</div> : (
        <table className="admin-table">
          <thead><tr><th>#</th><th>Names</th><th>Location</th><th>Testimonial</th><th>Added</th></tr></thead>
          <tbody>
            {testimonials.map((t, i) => (
              <tr key={t.id}>
                <td>{i + 1}</td>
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
  )
}
