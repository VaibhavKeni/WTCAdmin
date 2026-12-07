import { useEffect, useState } from 'react'
import { Trash2, Plus, FolderOpen, RefreshCw } from 'lucide-react'

function extractFolderId(link) {
  const m = link?.match(/folders\/([a-zA-Z0-9_-]+)/)
  return m ? m[1] : null
}

export default function AdminGallery() {
  const [entry, setEntry] = useState(null)
  const [link, setLink] = useState('')
  const [photos, setPhotos] = useState([])
  const [loadingEntry, setLoadingEntry] = useState(true)
  const [loadingPhotos, setLoadingPhotos] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const token = localStorage.getItem('admin_token')

  const load = () => {
    setLoadingEntry(true)
    fetch('/api/gallery', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => {
        const e = d.data?.[0] || null
        setEntry(e)
        if (e) loadPhotos(e.drive_folder_link)
      })
      .finally(() => setLoadingEntry(false))
  }

  const loadPhotos = (folderLink) => {
    const folderId = extractFolderId(folderLink)
    if (!folderId) return
    setLoadingPhotos(true)
    setPhotoError('')
    fetch(`/api/drive-photos?folderId=${folderId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => {
        if (d.status === 'success') setPhotos(d.photos || [])
        else setPhotoError(d.message || 'Failed to load photos')
      })
      .finally(() => setLoadingPhotos(false))
  }

  useEffect(() => { load() }, [])

  const add = async () => {
    if (!link.trim()) return
    try {
      const res = await fetch('/api/gallery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ drive_folder_link: link.trim() })
      })
      const data = await res.json()
      if (data.status !== 'success') {
        alert(data.message || 'Failed to save gallery link')
        return
      }
      setLink('')
      load()
    } catch (err) {
      alert('Network error: ' + err.message)
    }
  }

  const del = async () => {
    await fetch(`/api/gallery/${entry.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
    setPhotos([])
    load()
  }

  if (loadingEntry) return <div className="admin-loading"><div className="spinner-gold" /></div>

  return (
    <div className="admin-table-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {entry ? (
        <>
          <div className="admin-form" style={{ maxWidth: 700 }}>
            <p style={{ fontSize: '0.72rem', fontWeight: 600, letterSpacing: 2, textTransform: 'uppercase', color: '#8a7560', marginBottom: 8 }}>Gallery Drive Folder</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <FolderOpen size={18} color="#b8892a" style={{ flexShrink: 0 }} />
              <a href={entry.drive_folder_link} target="_blank" rel="noreferrer"
                style={{ flex: 1, color: '#b8892a', fontSize: '0.88rem', wordBreak: 'break-all' }}>
                {entry.drive_folder_link}
              </a>
              <button className="btn-sm-gold" onClick={() => loadPhotos(entry.drive_folder_link)}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <RefreshCw size={13} /> Refresh
              </button>
              <button className="btn-sm-red" onClick={del} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Trash2 size={13} /> Remove
              </button>
            </div>
          </div>

          <div>
            <div className="dash-section-header">
              <h3>Photos ({photos.length})</h3>
            </div>
            {loadingPhotos ? (
              <div className="admin-loading"><div className="spinner-gold" /></div>
            ) : photoError ? (
              <p style={{ color: '#c03c3c', fontSize: '0.85rem' }}>{photoError}</p>
            ) : photos.length === 0 ? (
              <p style={{ color: '#a89880', fontSize: '0.88rem' }}>No photos found in this folder.</p>
            ) : (
              <div className="admin-photo-grid">
                {photos.map(p => (
                  <div key={p.id} className="admin-photo-thumb">
                    <img src={p.thumb} alt="" loading="lazy" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="admin-form" style={{ maxWidth: 600 }}>
          <p className="form-title">Add Gallery Folder</p>
          <label>
            Google Drive Folder Link
            <input
              placeholder="https://drive.google.com/drive/folders/..."
              value={link}
              onChange={e => setLink(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && add()}
            />
          </label>
          <div className="form-actions">
            <button className="btn-gold" onClick={add} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Plus size={14} /> Add Link
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
