import { useEffect, useState, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Mail, MessageSquare, Heart, Camera, Film, Settings, LogOut, Home, Image } from 'lucide-react'
import './AdminDashboard.css'

function LazyImg({ src, alt, className, style }) {
  const ref = useRef(null)
  const [loaded, setLoaded] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setVisible(true); obs.disconnect() }
    }, { rootMargin: '200px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <div ref={ref} style={{ width: '100%', height: '100%', background: '#e8e0d0', position: 'relative' }}>
      {visible && (
        <img
          src={src} alt={alt}
          onLoad={() => setLoaded(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: loaded ? 1 : 0, transition: 'opacity 0.2s' }}
        />
      )}
    </div>
  )
}

function CoverImg({ src }) {
  const clean = src?.replace(/&amp;/g, '&')
  const id = clean?.match(/[?&]id=([^&]+)/)?.[1] || clean?.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1]
  const fastSrc = id ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : clean
  return (
    <div style={{ width: '100%', height: '300px', background: '#e8e0d0', overflow: 'hidden' }}>
      <img src={fastSrc} alt="cover" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </div>
  )
}

const EMPTY_COUPLE = { slug: '', names: '', location: '', event_date: '', cover: '', photos: [], drive_folder_link: '' }
const EMPTY_FILM = { slug: '', names: '', location: '', event_date: '', cover: '', duration: '', films: '', photos: [], drive_folder_link: '' }

function DrivePhotoPicker({ photos, folderLink, onChange, onFolderChange, token }) {
  const [folderId, setFolderId] = useState(folderLink || '')
  const [drivePhotos, setDrivePhotos] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [drivePage, setDrivePage] = useState(1)
  const debounceRef = useRef(null)
  const DRIVE_PAGE_SIZE = 50
  const driveTotal = Math.ceil(drivePhotos.length / DRIVE_PAGE_SIZE)
  const drivePagePhotos = drivePhotos.slice((drivePage - 1) * DRIVE_PAGE_SIZE, drivePage * DRIVE_PAGE_SIZE)

  const extractId = (input) => {
    const match = input.match(/folders\/([a-zA-Z0-9_-]+)/)
    return match ? match[1] : input.trim()
  }

  const fetchFolder = async (input) => {
    const id = extractId(input)
    if (!id) return
    setLoading(true); setError('')
    try {
      const res = await fetch(`/api/drive-photos?folderId=${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      if (data.status !== 'success') { setError(data.message); setDrivePhotos([]) }
      else { setDrivePhotos(data.photos); setDrivePage(1) }
    } catch { setError('Failed to fetch folder') }
    finally { setLoading(false) }
  }

  const toggle = (photo) => {
    if (photos.includes(photo.full)) onChange(photos.filter(u => u !== photo.full))
    else onChange([...photos, photo.full])
  }
  const setCover = (url) => onChange([url, ...photos.filter(u => u !== url)])
  const remove = (url) => onChange(photos.filter(u => u !== url))

  return (
    <div className="image-uploader">
      <div className="url-input-row">
        <input
          type="text" placeholder="Paste Google Drive folder link or ID"
          value={folderId} onChange={e => {
            setFolderId(e.target.value)
            onFolderChange(e.target.value)
            clearTimeout(debounceRef.current)
            debounceRef.current = setTimeout(() => fetchFolder(e.target.value), 600)
          }}
        />
        {loading && <span style={{fontSize:'0.82rem',color:'#b8892a'}}>Loading...</span>}
      </div>
      {error && <p style={{ color: '#c03c3c', fontSize: '0.8rem', margin: '4px 0' }}>{error}</p>}

      {drivePhotos.length > 0 && (
        <>
          <p className="upload-hint">{drivePhotos.length} photos found — click to select (page {drivePage}/{driveTotal})</p>
          <div className="photo-preview-grid">
            {drivePagePhotos.map((photo, i) => {
              const selected = photos.includes(photo.full)
              return (
                <div key={i} className={`photo-thumb ${selected ? 'is-cover' : ''}`}
                  style={{ cursor: 'pointer', opacity: selected ? 1 : 0.5 }}
                  onClick={() => toggle(photo)}>
                  <img src={photo.thumb} alt="" loading="lazy" />
                  {selected && <span className="cover-badge">✓</span>}
                </div>
              )
            })}
          </div>
          {driveTotal > 1 && (
            <div className="pagination">
              <button type="button" className="btn-ghost" onClick={() => setDrivePage(p => Math.max(1, p - 1))} disabled={drivePage === 1}>← Prev</button>
              <span>{drivePage} / {driveTotal}</span>
              <button type="button" className="btn-ghost" onClick={() => setDrivePage(p => Math.min(driveTotal, p + 1))} disabled={drivePage === driveTotal}>Next →</button>
            </div>
          )}
        </>
      )}

      {photos.length > 0 && (
        <>
          <p className="upload-hint" style={{ marginTop: 12 }}>Selected ({photos.length}) — first is cover. Click ★ to change.</p>
          <div className="photo-preview-grid">
            {photos.map((url, i) => (
              <div key={i} className={`photo-thumb ${i === 0 ? 'is-cover' : ''}`}>
                <img src={`https://drive.google.com/thumbnail?id=${url.match(/id=([^&]+)/)?.[1]}&sz=w400`} alt="" loading="lazy" />
                {i === 0 && <span className="cover-badge">Cover</span>}
                <div className="thumb-actions">
                  {i !== 0 && <button type="button" onClick={() => setCover(url)}>★ Cover</button>}
                  <button type="button" className="remove" onClick={() => remove(url)}>✕</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function CoupleForm({ initial = EMPTY_COUPLE, onSave, onCancel, isEdit, token }) {
  const [form, setForm] = useState({ ...initial, cover: initial.cover || '', photos: Array.isArray(initial.photos) ? initial.photos : [], drive_folder_link: initial.drive_folder_link || '' })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  return (
    <form className="admin-form" onSubmit={e => { e.preventDefault(); onSave({ ...form }) }}>
      <div className="form-row">
        <label>Slug *<input value={form.slug} onChange={e => set('slug', e.target.value)} placeholder="priya-arjun" required /></label>
        <label>Names *<input value={form.names} onChange={e => set('names', e.target.value)} placeholder="Priya & Arjun" required /></label>
      </div>
      <div className="form-row">
        <label>Location<input value={form.location} onChange={e => set('location', e.target.value)} placeholder="Udaipur, Rajasthan" /></label>
        <label>Event Date<input value={form.event_date} onChange={e => set('event_date', e.target.value)} placeholder="February 2024" /></label>
      </div>
      <label>Photos (from Google Drive folder)
        <DrivePhotoPicker photos={form.photos} folderLink={form.drive_folder_link} onChange={v => set('photos', v)} onFolderChange={v => set('drive_folder_link', v)} token={token} />
      </label>
      <div className="form-actions">
        <button type="submit" className="btn-gold">{isEdit ? 'Update' : 'Save'}</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function FilmForm({ initial = EMPTY_FILM, onSave, onCancel, isEdit, token }) {
  const [form, setForm] = useState({ ...initial, cover: initial.cover || '', photos: Array.isArray(initial.photos) ? initial.photos : [], drive_folder_link: initial.drive_folder_link || '' })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const handleSubmit = (e) => {
    e.preventDefault()
    let films = []
    try { films = JSON.parse(form.films || '[]') } catch { films = [] }
    onSave({ ...form, films })
  }
  return (
    <form className="admin-form" onSubmit={handleSubmit}>
      <div className="form-row">
        <label>Slug *<input value={form.slug} onChange={e => set('slug', e.target.value)} placeholder="priya-arjun-film" required /></label>
        <label>Names *<input value={form.names} onChange={e => set('names', e.target.value)} placeholder="Priya & Arjun" required /></label>
      </div>
      <div className="form-row">
        <label>Location<input value={form.location} onChange={e => set('location', e.target.value)} placeholder="Udaipur, Rajasthan" /></label>
        <label>Event Date<input value={form.event_date} onChange={e => set('event_date', e.target.value)} placeholder="February 2024" /></label>
      </div>
      <label>Duration<input value={form.duration} onChange={e => set('duration', e.target.value)} placeholder="4:32" /></label>
      <label>Films JSON (array of {'{title, duration, thumb, youtubeId}'})
        <textarea rows={5} value={form.films} onChange={e => set('films', e.target.value)}
          placeholder={'[{"title":"Highlight","duration":"4:32","thumb":"https://...","youtubeId":"abc123"}]'} />
      </label>
      <label>Photos (from Google Drive folder)
        <DrivePhotoPicker photos={form.photos} folderLink={form.drive_folder_link} onChange={v => set('photos', v)} onFolderChange={v => set('drive_folder_link', v)} token={token} />
      </label>
      <div className="form-actions">
        <button type="submit" className="btn-gold">{isEdit ? 'Update' : 'Save'}</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function AdminDetail({ item, type, isFilm, onBack, onCoverUpdate, token }) {
  const [activeFilm, setActiveFilm] = useState(null)
  const [lightbox, setLightbox] = useState(null)
  const [page, setPage] = useState(1)
  const [coverSaving, setCoverSaving] = useState(false)
  const [currentCover, setCurrentCover] = useState(item.cover || '')
  const [drivePhotos, setDrivePhotos] = useState([])
  const [driveLoading, setDriveLoading] = useState(false)
  const [drivePage, setDrivePage] = useState(1)

  useEffect(() => {
    fetch(`/api/${type}/${item.slug}`)
      .then(r => r.json())
      .then(data => { if (data.status === 'success' && data.data?.cover) setCurrentCover(data.data.cover) })
      .catch(() => {})
  }, [item.slug])
  const DRIVE_PAGE_SIZE = 50
  const driveTotal = Math.ceil(drivePhotos.length / DRIVE_PAGE_SIZE)
  const drivePagePhotos = drivePhotos.slice((drivePage - 1) * DRIVE_PAGE_SIZE, drivePage * DRIVE_PAGE_SIZE)
  const PAGE_SIZE = 50
  const films = isFilm ? (Array.isArray(item.films) ? item.films : (item.films ? JSON.parse(item.films) : [])) : []
  const photos = Array.isArray(item.photos) ? item.photos : (item.photos ? JSON.parse(item.photos) : [])
  const totalPages = Math.ceil(photos.length / PAGE_SIZE)
  const pagePhotos = photos.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  useEffect(() => {
    if (!item.drive_folder_link) return
    const match = item.drive_folder_link.match(/folders\/([a-zA-Z0-9_-]+)/)
    const id = match ? match[1] : item.drive_folder_link.trim()
    if (!id) return
    setDriveLoading(true)
    fetch(`/api/drive-photos?folderId=${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { if (data.status === 'success') setDrivePhotos(data.photos) })
      .catch(() => {})
      .finally(() => setDriveLoading(false))
  }, [item.drive_folder_link])

  const setCover = async (url, photoFull) => {
    setCoverSaving(photoFull)
    setCurrentCover(url)
    await onCoverUpdate(item.id, url)
    setCoverSaving(false)
  }

  return (
    <div className="admin-detail">
      <div className="admin-detail-header">
        <button className="btn-ghost" onClick={onBack}>← Back to list</button>
        <div className="admin-detail-meta">
          <h2>{item.names}</h2>
          <span>{item.location}</span>
          <span>{item.event_date}</span>
          {item.duration && <span>🎬 {item.duration}</span>}
          {item.drive_folder_link && (
            <a href={item.drive_folder_link.startsWith('http') ? item.drive_folder_link : `https://drive.google.com/drive/folders/${item.drive_folder_link}`}
              target="_blank" rel="noreferrer"
              style={{fontSize:'0.78rem',color:'#b8892a',textDecoration:'none'}}>
              📁 Open Drive Folder
            </a>
          )}
        </div>
      </div>

      {currentCover ? (
        <div className="admin-detail-cover">
          <CoverImg src={currentCover} />
        </div>
      ) : (
        <div style={{width:'100%',height:'120px',background:'#e8e0d0',display:'flex',alignItems:'center',justifyContent:'center',color:'#a89880',fontSize:'0.85rem'}}>
          No cover photo set
        </div>
      )}

      {isFilm && films.length > 0 && (
        <div className="admin-detail-section">
          <h3>Films ({films.length})</h3>
          <div className="admin-films-list">
            {films.map((f, i) => (
              <div key={i} className="admin-film-row" onClick={() => setActiveFilm(f)}>
                <img src={f.thumb} alt={f.title} />
                <div>
                  <strong>{f.title}</strong>
                  <span>{f.duration}</span>
                </div>
                <span className="play-icon">▶</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {item.drive_folder_link && (
        <div className="admin-detail-section">
      <h3>Drive Folder Photos ({drivePhotos.length}) {driveLoading && <span style={{fontSize:'0.75rem',color:'#b8892a',fontWeight:400}}>Loading...</span>}</h3>
          {drivePagePhotos.length > 0 && (
            <>
            <div className="admin-photo-grid">
              {drivePagePhotos.map((photo, i) => {
                const photoId = photo.full.match(/[?&]id=([^&]+)/)?.[1]
                const coverId = currentCover?.match(/[?&]id=([^&]+)/)?.[1]
                const isSelected = photoId && coverId && photoId === coverId
                return (
                  <div key={i} className={`admin-photo-thumb${isSelected ? ' is-cover' : ''}`} style={{ position: 'relative' }} onClick={() => setLightbox(photo.full)}>
                    <LazyImg src={photo.thumb} alt="" />
                    {isSelected && <span className="cover-badge">✓ Cover</span>}
                    <button
                      onClick={e => { e.stopPropagation(); const id = photo.full.match(/[?&]id=([^&]+)/)?.[1]; setCover(id ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : photo.full, photo.full) }}
                      className="set-cover-btn"
                    >{coverSaving === photo.full ? 'Saving...' : '★ Set Cover'}</button>
                  </div>
                )
              })}
            </div>
            {driveTotal > 1 && (
              <div className="pagination">
                <button className="btn-ghost" onClick={() => setDrivePage(p => Math.max(1, p - 1))} disabled={drivePage === 1}>← Prev</button>
                <span>{drivePage} / {driveTotal}</span>
                <button className="btn-ghost" onClick={() => setDrivePage(p => Math.min(driveTotal, p + 1))} disabled={drivePage === driveTotal}>Next →</button>
              </div>
            )}
            </>
          )}
        </div>
      )}

      {photos.length > 0 && (
        <div className="admin-detail-section">
          <h3>Saved Photos ({photos.length})</h3>
          <div className="admin-photo-grid">
            {pagePhotos.map((url, i) => {
              return (
                <div key={i} className="admin-photo-thumb" onClick={() => setLightbox(url)}>
                  <LazyImg src={url} alt="" />
                </div>
              )
            })}
          </div>
          {totalPages > 1 && (
            <div className="pagination">
              <button className="btn-ghost" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Prev</button>
              <span>{page} / {totalPages}</span>
              <button className="btn-ghost" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next →</button>
            </div>
          )}
        </div>
      )}

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <button className="lb-close" onClick={() => setLightbox(null)}>✕</button>
          <img src={lightbox} alt="" />
        </div>
      )}

      {activeFilm && (
        <div className="video-modal" onClick={() => setActiveFilm(null)}>
          <div className="video-modal-box" onClick={e => e.stopPropagation()}>
            <div className="video-modal-header">
              <div><h3>{activeFilm.title}</h3><p>{activeFilm.duration}</p></div>
              <button className="vm-close" onClick={() => setActiveFilm(null)}>✕</button>
            </div>
            <div className="video-embed">
              <iframe
                src={`https://www.youtube.com/embed/${activeFilm.youtubeId}?autoplay=1&rel=0`}
                title={activeFilm.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function GalleryTab({ data, onAdd, onEdit, onDelete, isFilm, onDetail }) {
  return (
    <div className="admin-table-wrap">
      <div className="tab-toolbar">
        <button className="btn-gold" onClick={onAdd}>+ Add New</button>
      </div>
      {data.length === 0 ? <div className="empty-state">No entries yet.</div> : (
        <table className="admin-table">
          <thead><tr>
            <th>#</th><th>Names</th><th>Slug</th><th>Location</th><th>Date</th>
            {isFilm && <th>Duration</th>}
            <th>Actions</th>
          </tr></thead>
          <tbody>
            {data.map((r, i) => (
              <tr key={r.id} onDoubleClick={() => onDetail(r)} className="clickable-row">
                <td>{i + 1}</td>
                <td><strong>{r.names}</strong></td>
                <td><code>{r.slug}</code></td>
                <td>{r.location || '—'}</td>
                <td>{r.event_date || '—'}</td>
                {isFilm && <td>{r.duration || '—'}</td>}
                <td>
                  <button className="btn-sm-gold" onClick={e => { e.stopPropagation(); onEdit(r) }}>Edit</button>
                  <button className="btn-sm-red" onClick={e => { e.stopPropagation(); onDelete(r.id) }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="upload-hint" style={{marginTop: 12}}>Double-click a row to view details</p>
    </div>
  )
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { tab: tabParam, slug: slugParam } = useParams()
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

  const [enquiries, setEnquiries] = useState([])
  const [testimonials, setTestimonials] = useState([])
  const [weddings, setWeddings] = useState([])
  const [coupleShots, setCoupleShots] = useState([])
  const [weddingFilms, setWeddingFilms] = useState([])
  const [apiKey, setApiKey] = useState('')
  const [apiKeySaved, setApiKeySaved] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState(null)

  const activeTab = tabParam || 'homepage'
  const token = localStorage.getItem('admin_token')
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const setTab = (t) => navigate(`/admin/dashboard/${t}`)
  const tabData = { weddings, 'couple-shoots': coupleShots, 'wedding-films': weddingFilms }
  const detailItem = slugParam ? (tabData[activeTab] || []).find(r => r.slug === slugParam) || null : null

  useEffect(() => {
    if (!token) { navigate('/admin/login'); return }
    setAdmin(JSON.parse(localStorage.getItem('admin_user') || '{}'))
    fetchAll()
  }, [])

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [e, t, w, cs, wf, s] = await Promise.all([
        fetch('/api/enquiries', { headers }).then(r => r.json()),
        fetch('/api/testimonials', { headers }).then(r => r.json()),
        fetch('/api/weddings', { headers }).then(r => r.json()),
        fetch('/api/couple-shoots', { headers }).then(r => r.json()),
        fetch('/api/wedding-films', { headers }).then(r => r.json()),
        fetch('/api/settings', { headers }).then(r => r.json()),
      ])
      if (e.status === 'success') setEnquiries(e.data)
      if (t.status === 'success') setTestimonials(t.data)
      if (w.status === 'success') setWeddings(w.data)
      if (cs.status === 'success') setCoupleShots(cs.data)
      if (wf.status === 'success') setWeddingFilms(wf.data)
      if (s.status === 'success') setApiKey(s.data.google_drive_api_key || '')
    } catch (err) { console.error(err) }
    finally { setLoading(false) }
  }

  const logout = () => {
    localStorage.removeItem('admin_token')
    localStorage.removeItem('admin_user')
    navigate('/admin/login')
  }

  const openDetail = (item) => {
    setShowForm(false); setEditItem(null)
    navigate(`/admin/dashboard/${activeTab}/${item.slug}`)
  }

  const apiFor = tab => ({ weddings: 'weddings', 'couple-shoots': 'couple-shoots', 'wedding-films': 'wedding-films' }[tab])

  const handleSave = async (form) => {
    const endpoint = `/api/${apiFor(activeTab)}`
    try {
      if (editItem) {
        const res = await fetch(`${endpoint}/${editItem.id}`, { method: 'PUT', headers, body: JSON.stringify(form) })
        const data = await res.json()
        if (data.status !== 'success') { alert(data.message); return }
        setShowForm(false); setEditItem(null)
        await fetchAll()
        navigate(`/admin/dashboard/${activeTab}`)
      } else {
        const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(form) })
        const data = await res.json()
        if (data.status !== 'success') { alert(data.message); return }
        setShowForm(false); setEditItem(null); fetchAll()
      }
    } catch (err) { console.error(err) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this entry?')) return
    await fetch(`/api/${apiFor(activeTab)}/${id}`, { method: 'DELETE', headers })
    fetchAll()
  }

  const openEdit = (item) => {
    const isFilm = activeTab === 'wedding-films'
    const photos = Array.isArray(item.photos) ? item.photos : (item.photos ? JSON.parse(item.photos) : [])
    const films = isFilm
      ? (typeof item.films === 'string' ? item.films : JSON.stringify(item.films || [], null, 2))
      : undefined
    setShowForm(true)
    setEditItem({ ...item, cover: item.cover || '', photos, drive_folder_link: item.drive_folder_link || '', ...(isFilm ? { films } : {}) })
  }

  const handleCoverUpdate = async (id, coverUrl) => {
    const endpoint = `/api/${apiFor(activeTab)}/${id}`
    const allItems = { weddings, 'couple-shoots': coupleShots, 'wedding-films': weddingFilms }
    const item = (allItems[activeTab] || []).find(r => r.id === id)
    if (!item) return
    const photos = Array.isArray(item.photos) ? item.photos : (item.photos ? JSON.parse(item.photos) : [])
    const films = item.films ? (Array.isArray(item.films) ? item.films : JSON.parse(item.films)) : undefined
    await fetch(endpoint, { method: 'PUT', headers, body: JSON.stringify({ ...item, photos, ...(films !== undefined ? { films } : {}), cover: coverUrl }) })
    await fetchAll()
  }

  const saveApiKey = async () => {
    await fetch('/api/settings', { method: 'PUT', headers, body: JSON.stringify({ google_drive_api_key: apiKey }) })
    setApiKeySaved(true)
    setTimeout(() => setApiKeySaved(false), 2000)
  }

  const tabs = [
    { key: 'homepage',      label: 'Homepage',      icon: Home,           count: null },
    { key: 'gallery',       label: 'Gallery',       icon: Image,          count: null },
    { key: 'weddings',      label: 'Weddings',      icon: Heart,          count: weddings.length },
    { key: 'couple-shoots', label: 'Couple Shoots', icon: Camera,         count: coupleShots.length },
    { key: 'wedding-films', label: 'Wedding Films', icon: Film,           count: weddingFilms.length },
    { key: 'enquiries',     label: 'Enquiries',     icon: Mail,           count: enquiries.length },
    { key: 'testimonials',  label: 'Testimonials',  icon: MessageSquare,  count: testimonials.length },
    { key: 'settings',      label: 'Settings',      icon: Settings,       count: null },
  ]

  const tabLabels = { homepage: 'Homepage', gallery: 'Gallery', weddings: 'Weddings', 'couple-shoots': 'Couple Shoots', 'wedding-films': 'Wedding Films', enquiries: 'Enquiries', testimonials: 'Testimonials', settings: 'Settings' }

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
              onClick={() => { setTab(t.key); setShowForm(false); setEditItem(null) }}>
              <t.icon size={16} strokeWidth={1.75} />
              <span>{t.label}</span>
              {t.count !== null && <span className="badge">{t.count}</span>}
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

        {loading ? (
          <div className="admin-loading"><div className="spinner-gold" /></div>
        ) : (
          <>
            {activeTab === 'enquiries' && (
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
            )}

            {activeTab === 'testimonials' && (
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
            )}

            {activeTab === 'weddings' && (
              detailItem
                ? <AdminDetail item={detailItem} type="weddings" isFilm={false} onBack={() => navigate(`/admin/dashboard/weddings`)} onCoverUpdate={handleCoverUpdate} token={token} />
                : showForm
                  ? <div className="admin-table-wrap">
                      <h3 className="form-title">{editItem?.id ? 'Edit Wedding' : 'Add Wedding'}</h3>
                      <CoupleForm initial={editItem || EMPTY_COUPLE} onSave={handleSave} onCancel={() => { setShowForm(false); setEditItem(null) }} isEdit={!!editItem?.id} token={token} />
                    </div>
                  : <GalleryTab data={weddings} onAdd={() => setShowForm(true)} onEdit={openEdit} onDelete={handleDelete} onDetail={openDetail} />
            )}

            {activeTab === 'couple-shoots' && (
              detailItem
                ? <AdminDetail item={detailItem} type="couple-shoots" isFilm={false} onBack={() => navigate(`/admin/dashboard/couple-shoots`)} onCoverUpdate={handleCoverUpdate} token={token} />
                : showForm
                  ? <div className="admin-table-wrap">
                      <h3 className="form-title">{editItem?.id ? 'Edit Couple Shoot' : 'Add Couple Shoot'}</h3>
                      <CoupleForm initial={editItem || EMPTY_COUPLE} onSave={handleSave} onCancel={() => { setShowForm(false); setEditItem(null) }} isEdit={!!editItem?.id} token={token} />
                    </div>
                  : <GalleryTab data={coupleShots} onAdd={() => setShowForm(true)} onEdit={openEdit} onDelete={handleDelete} onDetail={openDetail} />
            )}

            {activeTab === 'wedding-films' && (
              detailItem
                ? <AdminDetail item={detailItem} type="wedding-films" isFilm={true} onBack={() => navigate(`/admin/dashboard/wedding-films`)} onCoverUpdate={handleCoverUpdate} token={token} />
                : showForm
                  ? <div className="admin-table-wrap">
                      <h3 className="form-title">{editItem?.id ? 'Edit Wedding Film' : 'Add Wedding Film'}</h3>
                      <FilmForm initial={editItem || EMPTY_FILM} onSave={handleSave} onCancel={() => { setShowForm(false); setEditItem(null) }} isEdit={!!editItem?.id} token={token} />
                    </div>
                  : <GalleryTab data={weddingFilms} onAdd={() => setShowForm(true)} onEdit={openEdit} onDelete={handleDelete} isFilm onDetail={openDetail} />
            )}

            {activeTab === 'settings' && (
              <div className="admin-table-wrap">
                <div className="admin-form" style={{maxWidth: 500}}>
                  <label style={{fontSize:'0.75rem',fontWeight:600,letterSpacing:'1.5px',textTransform:'uppercase',color:'#7a6a52',display:'flex',flexDirection:'column',gap:6}}>
                    Google Drive API Key
                    <input type="text" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="AIza..." />
                  </label>
                  <div className="form-actions">
                    <button className="btn-gold" onClick={saveApiKey}>Save</button>
                    {apiKeySaved && <span style={{color:'#b8892a',fontSize:'0.85rem'}}>✓ Saved</span>}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
