import { useEffect, useState, useRef } from 'react'
import { ChevronLeft, ChevronRight, Star, X } from 'lucide-react'

export function LazyImg({ src, alt }) {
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
    <div ref={ref} style={{ width: '100%', height: '100%', background: '#e8e0d0' }}>
      {visible && (
        <img src={src} alt={alt} onLoad={() => setLoaded(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: loaded ? 1 : 0, transition: 'opacity 0.2s' }} />
      )}
    </div>
  )
}

export function CoverImg({ src }) {
  const clean = src?.replace(/&amp;/g, '&')
  const id = clean?.match(/[?&]id=([^&]+)/)?.[1] || clean?.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1]
  const fastSrc = id ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : clean
  return (
    <div style={{ width: '100%', height: '300px', background: '#e8e0d0', overflow: 'hidden' }}>
      <img src={fastSrc} alt="cover" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </div>
  )
}

export const EMPTY_COUPLE = { slug: '', names: '', location: '', event_date: '', cover: '', photos: [], drive_folder_link: '' }
export const EMPTY_FILM = { slug: '', names: '', location: '', event_date: '', cover: '', duration: '', films: '', photos: [], drive_folder_link: '' }

export function DrivePhotoPicker({ photos, folderLink, onChange, onFolderChange, token }) {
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
      const res = await fetch(`/api/drive-photos?folderId=${id}`, { headers: { Authorization: `Bearer ${token}` } })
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
        <input type="text" placeholder="Paste Google Drive folder link or ID"
          value={folderId} onChange={e => {
            setFolderId(e.target.value); onFolderChange(e.target.value)
            clearTimeout(debounceRef.current)
            debounceRef.current = setTimeout(() => fetchFolder(e.target.value), 600)
          }} />
        {loading && <span style={{ fontSize: '0.82rem', color: '#b8892a' }}>Loading...</span>}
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
              <button type="button" className="btn-ghost" onClick={() => setDrivePage(p => Math.max(1, p - 1))} disabled={drivePage === 1}><ChevronLeft size={14} /> Prev</button>
              <span>{drivePage} / {driveTotal}</span>
              <button type="button" className="btn-ghost" onClick={() => setDrivePage(p => Math.min(driveTotal, p + 1))} disabled={drivePage === driveTotal}>Next <ChevronRight size={14} /></button>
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
                  {i !== 0 && <button type="button" onClick={() => setCover(url)}><Star size={11} strokeWidth={2} style={{verticalAlign:'middle',marginRight:2}} />Cover</button>}
                  <button type="button" className="remove" onClick={() => remove(url)}><X size={11} /></button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export function CoupleForm({ initial = EMPTY_COUPLE, onSave, onCancel, isEdit, token }) {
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

export function FilmForm({ initial = EMPTY_FILM, onSave, onCancel, isEdit, token }) {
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

export function GalleryTab({ data, onAdd, onEdit, onDelete, isFilm, onDetail }) {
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
      <p className="upload-hint" style={{ marginTop: 12 }}>Double-click a row to view details</p>
    </div>
  )
}
