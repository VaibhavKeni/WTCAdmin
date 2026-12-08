import { useEffect, useState } from 'react'
import '../AdminDashboard.css'

const SHOOT_TYPES = ['weddings', 'couple shoot', 'wedding films']
const PACKAGE_TYPES_BY_SHOOT = {
  'weddings':      ['Silver', 'Gold', 'Platinum'],
  'couple shoot':  ['Essential', 'Classic', 'Luxury'],
  'wedding films': ['Highlight Film', 'Feature Film', 'Cinematic Suite'],
}
const EMPTY = { shoot_type: 'weddings', package_type: 'Silver', price: '', package_includes: '' }

export default function AdminPackages() {
  const token = localStorage.getItem('admin_token')
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const fetchData = () => {
    setLoading(true)
    fetch('/api/packages', { headers })
      .then(r => r.json())
      .then(data => { if (data.status === 'success') setPackages(data.data) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [])

  const openAdd = () => { setForm(EMPTY); setEditItem(null); setShowForm(true) }
  const openEdit = (p) => {
    const shoot = p.shoot_type?.toLowerCase() || 'weddings'
    const pkg = p.package_type?.toLowerCase() || PACKAGE_TYPES_BY_SHOOT[shoot][0]
    setForm({ shoot_type: shoot, package_type: pkg, price: p.price, package_includes: p.package_includes || '' })
    setEditItem(p)
    setShowForm(true)
  }
  const cancel = () => { setShowForm(false); setEditItem(null) }

  const handleSave = async (e) => {
    e.preventDefault()
    const url = editItem ? `/api/packages/${editItem.id}` : '/api/packages'
    const method = editItem ? 'PUT' : 'POST'
    console.log('saving:', method, url, form, 'editItem:', editItem)
    const payload = { ...form, price: Number(form.price) }
    const res = await fetch(url, { method, headers, body: JSON.stringify(payload) })
    const d = await res.json()
    console.log('response:', d)
    if (d.status !== 'success') { alert(d.message || 'Save failed'); return }
    setShowForm(false)
    setEditItem(null)
    fetchData()
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this package?')) return
    const res = await fetch(`/api/packages/${id}`, { method: 'DELETE', headers })
    const d = await res.json()
    if (d.status !== 'success') { alert(d.message || 'Delete failed'); return }
    fetchData()
  }

  const set = (k, v) => setForm(f => {
    if (k === 'shoot_type') return { ...f, shoot_type: v, package_type: PACKAGE_TYPES_BY_SHOOT[v][0] }
    return { ...f, [k]: v }
  })

  if (loading) return <div className="admin-loading"><div className="spinner-gold" /></div>

  if (showForm) return (
    <div className="admin-table-wrap">
      <h3 className="form-title">{editItem ? 'Edit Package' : 'Add Package'}</h3>
      <form className="admin-form" onSubmit={handleSave}>
        <div className="form-row">
          <label>Shoot Type *
            <select value={form.shoot_type} onChange={e => set('shoot_type', e.target.value)} required>
              {SHOOT_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
            </select>
          </label>
          <label>Package Type *
            <select value={form.package_type} onChange={e => set('package_type', e.target.value)} required>
              {PACKAGE_TYPES_BY_SHOOT[form.shoot_type].map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
            </select>
          </label>
        </div>
        <label>Price (₹) *
          <input type="number" min="0" value={form.price} onChange={e => set('price', e.target.value)} required />
        </label>
        <label>Package Includes *
          <textarea rows={5} placeholder="List what's included, one per line..." value={form.package_includes} onChange={e => set('package_includes', e.target.value)} required />
        </label>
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
      {packages.length === 0 ? <div className="empty-state">No packages yet.</div> : (
        <table className="admin-table">
          <thead>
            <tr><th>#</th><th>Shoot Type</th><th>Package Type</th><th>Price</th><th>Includes</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {packages.map((p, i) => (
              <tr key={p.id}>
                <td>{i + 1}</td>
                <td style={{ textTransform: 'capitalize' }}>{p.shoot_type}</td>
                <td><strong style={{ textTransform: 'capitalize' }}>{p.package_type}</strong></td>
                <td>₹{Number(p.price).toLocaleString('en-IN')}</td>
                <td className="msg-cell">{p.package_includes}</td>
                <td>
                  <button className="btn-sm-gold" onClick={() => openEdit(p)}>Edit</button>
                  <button className="btn-sm-red" onClick={() => handleDelete(p.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
