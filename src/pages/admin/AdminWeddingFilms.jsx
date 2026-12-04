import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { GalleryTab, FilmForm, EMPTY_FILM } from './AdminShared'
import AdminDetailPage from './AdminDetailPage'
import '../AdminDashboard.css'

export default function AdminWeddingFilms() {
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
    fetch('/api/wedding-films', { headers })
      .then(r => r.json())
      .then(d => { if (d.status === 'success') setData(d.data) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [])

  const handleSave = async (form) => {
    if (editItem) {
      const res = await fetch(`/api/wedding-films/${editItem.id}`, { method: 'PUT', headers, body: JSON.stringify(form) })
      const d = await res.json()
      if (d.status !== 'success') { alert(d.message); return }
      setShowForm(false); setEditItem(null); fetchData()
      navigate('/dashboard/wedding-films')
    } else {
      const res = await fetch('/api/wedding-films', { method: 'POST', headers, body: JSON.stringify(form) })
      const d = await res.json()
      if (d.status !== 'success') { alert(d.message); return }
      setShowForm(false); fetchData()
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this entry?')) return
    const res = await fetch(`/api/wedding-films/${id}`, { method: 'DELETE', headers })
    const d = await res.json()
    if (d.status !== 'success') { alert(d.message || 'Delete failed'); return }
    fetchData()
  }

  const openEdit = (item) => {
    const photos = Array.isArray(item.photos) ? item.photos : (item.photos ? JSON.parse(item.photos) : [])
    const films = typeof item.films === 'string' ? item.films : JSON.stringify(item.films || [], null, 2)
    setEditItem({ ...item, cover: item.cover || '', photos, drive_folder_link: item.drive_folder_link || '', films })
    setShowForm(true)
  }

  if (slug) return <AdminDetailPage type="wedding-films" isFilm={true} listPath="/dashboard/wedding-films" />

  if (loading) return <div className="admin-loading"><div className="spinner-gold" /></div>

  if (showForm) return (
    <div className="admin-table-wrap">
      <h3 className="form-title">{editItem?.id ? 'Edit Wedding Film' : 'Add Wedding Film'}</h3>
      <FilmForm initial={editItem || EMPTY_FILM} onSave={handleSave} onCancel={() => { setShowForm(false); setEditItem(null) }} isEdit={!!editItem?.id} token={token} />
    </div>
  )

  return <GalleryTab data={data} onAdd={() => setShowForm(true)} onEdit={openEdit} onDelete={handleDelete} isFilm
    onDetail={r => navigate(`/dashboard/wedding-films/${r.slug}`)} />
}
