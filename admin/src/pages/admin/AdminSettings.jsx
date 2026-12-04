import { useState } from 'react'
import '../AdminDashboard.css'

export default function AdminSettings() {
  const token = localStorage.getItem('admin_token')
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const [apiKey, setApiKey] = useState('')
  const [saved, setSaved] = useState(false)

  const saveApiKey = async () => {
    await fetch('/api/settings', { method: 'PUT', headers, body: JSON.stringify({ google_drive_api_key: apiKey }) })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="admin-table-wrap">
      <div className="admin-form" style={{ maxWidth: 500 }}>
        <label style={{ fontSize: '0.75rem', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: '#7a6a52', display: 'flex', flexDirection: 'column', gap: 6 }}>
          Google Drive API Key
          <input type="text" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="AIza..." />
        </label>
        <div className="form-actions">
          <button className="btn-gold" onClick={saveApiKey}>Save</button>
          {saved && <span style={{ color: '#b8892a', fontSize: '0.85rem' }}>✓ Saved</span>}
        </div>
      </div>
    </div>
  )
}
