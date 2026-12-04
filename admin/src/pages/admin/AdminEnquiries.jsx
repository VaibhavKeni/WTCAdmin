import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../AdminDashboard.css'

export default function AdminEnquiries() {
  const navigate = useNavigate()
  const token = localStorage.getItem('admin_token')
  const headers = { Authorization: `Bearer ${token}` }
  const [enquiries, setEnquiries] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/enquiries', { headers })
      .then(r => r.json())
      .then(data => { if (data.status === 'success') setEnquiries(data.data) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="admin-loading"><div className="spinner-gold" /></div>

  return (
    <div className="admin-table-wrap">
      {enquiries.length === 0 ? <div className="empty-state">No enquiries yet.</div> : (
        <table className="admin-table">
          <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Phone</th><th>Service</th><th>Event Date</th><th>Message</th><th>Received</th></tr></thead>
          <tbody>
            {enquiries.map((e, i) => (
              <tr key={e.id}>
                <td>{i + 1}</td>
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
  )
}
