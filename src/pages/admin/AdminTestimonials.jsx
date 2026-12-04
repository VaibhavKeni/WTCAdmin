import { useEffect, useState } from 'react'
import '../AdminDashboard.css'

const EMPTY = { names: '', location: '', text: '' }

export default function AdminTestimonials() {
  const token = localStorage.getItem('admin_token')
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const [testimonials, setTestimonials] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const fetchData = () => {
    setLoading(true)
    fetch('/api/testimonials', { headers })
      .then(r => r.json())
      .then(data => { if (data.status === 'success') setTestimonials(data.data) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [])

  const openAdd = () => { setForm(EMPTY); setEditItem(null); setShowForm(true) }
  const openEdit = (t) => { setForm({ names: t.names, location: t.location || '', text: t.text }); setEditItem(t); setShowForm(true) }
  const cancel = () => { setShowForm(false); setEditItem(null) }

  const handleSave = async (e) => {
    e.preventDefault()
    if (editItem) {
      const res = await fetch(`/api/testimonials/${editItem.id}`, { method: 'PUT', headers, body: JSON.stringify(form) })
      const d = await res.json()
      if (d.status !== 'success') { alert(d.message || 'Update failed'); return }
    } else {
      const res = await fetch('/api/testimonials', { method: 'POST', headers, body: JSON.stringify(form) })
      const d = await res.json()
      if (d.status !== 'success') { alert(d.message || 'Save failed'); return }
    }
    cancel(); fetchData()
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this testimonial?')) return
    const res = await fetch(`/api/testimonials/${id}`, { method: 'DELETE', headers })
    const d = await res.json()
    if (d.status !== 'success') { alert(d.message || 'Delete failed'); return }
    fetchData()
  }

  if (loading) return <div className="admin-loading"><div className="spinner-gold" /></div>

  if (showForm) return (
    <div className="admin-table-wrap">
      <h3 className="form-title">{editItem ? 'Edit Testimonial' : 'Add Testimonial'}</h3>
      <form className="admin-form" onSubmit={handleSave}>
        <div className="form-row">
          <label>Names *<input value={form.names} onChange={e => setForm(f => ({ ...f, names: e.target.value }))} required /></label>
          <label>Location<input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} /></label>
        </div>
        <label>Testimonial *<textarea rows={4} value={form.text} onChange={e => setForm(f => ({ ...f, text: e.target.value }))} required /></label>
        <div className="form-actions">
          <button type="submit" className="btn-gold">{editItem ? 'Update' : 'Save'}</button>
          <button type="button" className="btn-ghost" onClick={cancel}>Cancel</button>
        </div>
      </form>
    </div>
  )

  return (
    <div className="admin-table-wrap">
      <div className="tab-toolbar">
        <button className="btn-gold" onClick={openAdd}>+ Add New</button>
      </div>
      {testimonials.length === 0 ? <div className="empty-state">No testimonials yet.</div> : (
        <table className="admin-table">
          <thead><tr><th>#</th><th>Names</th><th>Location</th><th>Testimonial</th><th>Added</th><th>Actions</th></tr></thead>
          <tbody>
            {testimonials.map((t, i) => (
              <tr key={t.id}>
                <td>{i + 1}</td>
                <td><strong>{t.names}</strong></td>
                <td>{t.location || '—'}</td>
                <td className="msg-cell">"{t.text}"</td>
                <td>{new Date(t.created_at).toLocaleDateString('en-IN')}</td>
                <td>
                  <button className="btn-sm-gold" onClick={() => openEdit(t)}>Edit</button>
                  <button className="btn-sm-red" onClick={() => handleDelete(t.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
