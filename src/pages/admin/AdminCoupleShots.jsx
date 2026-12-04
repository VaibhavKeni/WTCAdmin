import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { GalleryTab, CoupleForm, EMPTY_COUPLE } from './AdminShared'
import AdminDetailPage from './AdminDetailPage'
import '../AdminDashboard.css'

export default function AdminCoupleShots() {
  const navigate = useNavigate()
  const { slug } = useParams()
  const token = localStorage.getItem('admin_token')
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)

  const fetchData = () => {
    setLoading(true)
    fetch('/api/couple-shoots', { headers })
      .then(r => r.json())
      .then(d => { if (d.status === 'success') setData(d.data) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [])

  const handleSave = async (form) => {
    if (editItem) {
      const res = await fetch(`/api/couple-shoots/${editItem.id}`, { method: 'PUT', headers, body: JSON.stringify(form) })
      const d = await res.json()
      if (d.status !== 'success') { alert(d.message); return }
      setShowForm(false); setEditItem(null); fetchData()
      navigate('/dashboard/couple-shoots')
    } else {
      const res = await fetch('/api/couple-shoots', { method: 'POST', headers, body: JSON.stringify(form) })
      const d = await res.json()
      if (d.status !== 'success') { alert(d.message); return }
      setShowForm(false); fetchData()
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this entry?')) return
    const res = await fetch(`/api/couple-shoots/${id}`, { method: 'DELETE', headers })
    const d = await res.json()
    if (d.status !== 'success') { alert(d.message || 'Delete failed'); return }
    fetchData()
  }

  const openEdit = (item) => {
    const photos = Array.isArray(item.photos) ? item.photos : (item.photos ? JSON.parse(item.photos) : [])
    setEditItem({ ...item, cover: item.cover || '', photos, drive_folder_link: item.drive_folder_link || '' })
    setShowForm(true)
  }

  if (slug) return <AdminDetailPage type="couple-shoots" isFilm={false} listPath="/dashboard/couple-shoots" />

  if (loading) return <div className="admin-loading"><div className="spinner-gold" /></div>

  if (showForm) return (
    <div className="admin-table-wrap">
      <h3 className="form-title">{editItem?.id ? 'Edit Couple Shoot' : 'Add Couple Shoot'}</h3>
      <CoupleForm initial={editItem || EMPTY_COUPLE} onSave={handleSave} onCancel={() => { setShowForm(false); setEditItem(null) }} isEdit={!!editItem?.id} token={token} />
    </div>
  )

  return <GalleryTab data={data} onAdd={() => setShowForm(true)} onEdit={openEdit} onDelete={handleDelete}
    onDetail={r => navigate(`/dashboard/couple-shoots/${r.slug}`)} />
}
