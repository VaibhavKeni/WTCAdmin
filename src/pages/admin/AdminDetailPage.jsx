import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CoverImg, LazyImg } from './AdminShared'
import { Film, FolderOpen, Play, X, ChevronLeft, ChevronRight, Star } from 'lucide-react'
import '../AdminDashboard.css'

export default function AdminDetailPage({ type, isFilm, listPath }) {
  const { slug } = useParams()
  const navigate = useNavigate()
  const token = localStorage.getItem('admin_token')
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

  const [item, setItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [currentCover, setCurrentCover] = useState('')
  const [coverSaving, setCoverSaving] = useState(false)
  const [drivePhotos, setDrivePhotos] = useState([])
  const [driveLoading, setDriveLoading] = useState(false)
  const [drivePage, setDrivePage] = useState(1)
  const [page, setPage] = useState(1)
  const [lightbox, setLightbox] = useState(null)
  const [activeFilm, setActiveFilm] = useState(null)

  const DRIVE_PAGE_SIZE = 50
  const PAGE_SIZE = 50

  useEffect(() => {
    fetch(`/api/${type}/by-slug/${slug}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => {
        if (data.status === 'success') {
          const d = data.data
          d.photos = Array.isArray(d.photos) ? d.photos : (d.photos ? JSON.parse(d.photos) : [])
          d.films = Array.isArray(d.films) ? d.films : (d.films ? JSON.parse(d.films) : [])
          setItem(d)
          setCurrentCover(d.cover || '')
        }
      })
      .finally(() => setLoading(false))
  }, [slug, type])

  useEffect(() => {
    if (!item?.drive_folder_link) return
    const match = item.drive_folder_link.match(/folders\/([a-zA-Z0-9_-]+)/)
    const id = match ? match[1] : item.drive_folder_link.trim()
    if (!id) return
    setDriveLoading(true)
    fetch(`/api/drive-photos?folderId=${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => { if (data.status === 'success') setDrivePhotos(data.photos) })
      .catch(() => {})
      .finally(() => setDriveLoading(false))
  }, [item?.drive_folder_link])

  const setCover = async (url, photoFull) => {
    setCoverSaving(photoFull)
    setCurrentCover(url)
    const photos = item.photos
    const films = item.films
    await fetch(`/api/${type}/${item.id}`, {
      method: 'PUT', headers,
      body: JSON.stringify({ ...item, photos, films, cover: url })
    })
    setCoverSaving(false)
  }

  if (loading) return <div className="admin-loading"><div className="spinner-gold" /></div>
  if (!item) return <div className="admin-table-wrap"><div className="empty-state">Not found.</div></div>

  const photos = item.photos
  const films = item.films
  const driveTotal = Math.ceil(drivePhotos.length / DRIVE_PAGE_SIZE)
  const drivePagePhotos = drivePhotos.slice((drivePage - 1) * DRIVE_PAGE_SIZE, drivePage * DRIVE_PAGE_SIZE)
  const totalPages = Math.ceil(photos.length / PAGE_SIZE)
  const pagePhotos = photos.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  return (
    <div className="admin-detail">
      <div className="admin-detail-header">
        <button className="btn-ghost" onClick={() => navigate(listPath)}>← Back to list</button>
        <div className="admin-detail-meta">
          <h2>{item.names}</h2>
          <span>{item.location}</span>
          <span>{item.event_date}</span>
          {item.duration && <span><Film size={13} strokeWidth={1.75} style={{verticalAlign:'middle',marginRight:4}} />{item.duration}</span>}
          {item.drive_folder_link && (
            <a href={item.drive_folder_link.startsWith('http') ? item.drive_folder_link : `https://drive.google.com/drive/folders/${item.drive_folder_link}`}
              target="_blank" rel="noreferrer"
              style={{ fontSize: '0.78rem', color: '#b8892a', textDecoration: 'none', display:'flex', alignItems:'center', gap:4 }}>
              <FolderOpen size={13} strokeWidth={1.75} /> Open Drive Folder
            </a>
          )}
        </div>
      </div>

      {currentCover
        ? <div className="admin-detail-cover"><CoverImg src={currentCover} /></div>
        : <div style={{ width: '100%', height: '120px', background: '#e8e0d0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a89880', fontSize: '0.85rem' }}>No cover photo set</div>
      }

      {isFilm && films.length > 0 && (
        <div className="admin-detail-section">
          <h3>Films ({films.length})</h3>
          <div className="admin-films-list">
            {films.map((f, i) => (
              <div key={i} className="admin-film-row" onClick={() => setActiveFilm(f)}>
                <img src={f.thumb} alt={f.title} />
                <div><strong>{f.title}</strong><span>{f.duration}</span></div>
                <span className="play-icon"><Play size={16} strokeWidth={1.75} /></span>
              </div>
            ))}
          </div>
        </div>
      )}

      {item.drive_folder_link && (
        <div className="admin-detail-section">
          <h3>Drive Folder Photos ({drivePhotos.length}) {driveLoading && <span style={{ fontSize: '0.75rem', color: '#b8892a', fontWeight: 400 }}>Loading...</span>}</h3>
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
                      <button className="set-cover-btn"
                        onClick={e => { e.stopPropagation(); const id = photo.full.match(/[?&]id=([^&]+)/)?.[1]; setCover(id ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : photo.full, photo.full) }}>
                        <Star size={11} strokeWidth={2} style={{verticalAlign:'middle',marginRight:3}} />{coverSaving === photo.full ? 'Saving...' : 'Set Cover'}
                      </button>
                    </div>
                  )
                })}
              </div>
              {driveTotal > 1 && (
                <div className="pagination">
                  <button className="btn-ghost" onClick={() => setDrivePage(p => Math.max(1, p - 1))} disabled={drivePage === 1}><ChevronLeft size={14} /> Prev</button>
                  <span>{drivePage} / {driveTotal}</span>
                  <button className="btn-ghost" onClick={() => setDrivePage(p => Math.min(driveTotal, p + 1))} disabled={drivePage === driveTotal}>Next <ChevronRight size={14} /></button>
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
            {pagePhotos.map((url, i) => (
              <div key={i} className="admin-photo-thumb" onClick={() => setLightbox(url)}>
                <LazyImg src={url} alt="" />
              </div>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="pagination">
              <button className="btn-ghost" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}><ChevronLeft size={14} /> Prev</button>
              <span>{page} / {totalPages}</span>
              <button className="btn-ghost" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next <ChevronRight size={14} /></button>
            </div>
          )}
        </div>
      )}

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <button className="lb-close" onClick={() => setLightbox(null)}><X size={20} /></button>
          <img src={lightbox} alt="" />
        </div>
      )}

      {activeFilm && (
        <div className="video-modal" onClick={() => setActiveFilm(null)}>
          <div className="video-modal-box" onClick={e => e.stopPropagation()}>
            <div className="video-modal-header">
              <div><h3>{activeFilm.title}</h3><p>{activeFilm.duration}</p></div>
              <button className="vm-close" onClick={() => setActiveFilm(null)}><X size={18} /></button>
            </div>
            <div className="video-embed">
              <iframe src={`https://www.youtube.com/embed/${activeFilm.youtubeId}?autoplay=1&rel=0`}
                title={activeFilm.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
