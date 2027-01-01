import { useEffect, useState } from 'react'
import { IconServer, IconDatabase, IconCheckCircle, IconClock, IconActivity, IconShieldCheck, IconDownload } from '../components/Icons'
import { api } from '../lib/api'

function StatusPill({ ok, label }) {
  return (
    <span className={`badge ${ok ? 'badge-risk-rendah' : 'badge-risk-tinggi'}`}>
      <span className="badge-dot" />
      {label}
    </span>
  )
}

function formatUptime(sec) {
  if (sec === null || sec === undefined) return '—'
  if (sec < 60) return `${sec} dtk`
  if (sec < 3600) return `${Math.floor(sec / 60)} mnt`
  return `${Math.floor(sec / 3600)} jam ${Math.floor((sec % 3600) / 60)} mnt`
}

export default function CloudStatus({ backups, canManage = false, apiOnline = true, onRefresh, onCreateBackup, onSuccess, onError }) {
  const [health, setHealth] = useState(null)
  const [sysMetrics, setSysMetrics] = useState(null)
  const [latencyMs, setLatencyMs] = useState(null)
  const [backingUp, setBackingUp] = useState(false)
  const [confirmRestore, setConfirmRestore] = useState(null)
  const [restoring, setRestoring] = useState(false)

  const checkHealth = () => {
    const start = performance.now()
    api.systemMetrics().then(setSysMetrics).catch(() => setSysMetrics(null))
    return api.health()
      .then((h) => {
        setHealth(h)
        setLatencyMs(Math.round(performance.now() - start))
      })
      .catch(() => { setHealth(null); setLatencyMs(null) })
  }

  useEffect(() => {
    let active = true
    const start = performance.now()
    api.health()
      .then((h) => {
        if (!active) return
        setHealth(h)
        setLatencyMs(Math.round(performance.now() - start))
      })
      .catch(() => { if (active) { setHealth(null); setLatencyMs(null) } })
    api.systemMetrics()
      .then((m) => { if (active) setSysMetrics(m) })
      .catch(() => { if (active) setSysMetrics(null) })
    return () => { active = false }
  }, [])

  const handleRefresh = () => {
    checkHealth()
    onRefresh?.()
  }

  const handleBackupNow = async () => {
    if (!onCreateBackup) return
    setBackingUp(true)
    try {
      await onCreateBackup()
    } catch { /* error handled by App */ }
    finally { setBackingUp(false) }
  }

  const handleDownload = async (b) => {
    try {
      await api.downloadBackup(b.id, b.fileName)
    } catch (err) {
      onError?.(err)
    }
  }

  const handleRestore = async () => {
    if (!confirmRestore) return
    setRestoring(true)
    try {
      const res = await api.restoreBackup(confirmRestore.id)
      onSuccess?.(res?.message || 'Restore database berhasil')
      setConfirmRestore(null)
      onRefresh?.()
    } catch (err) {
      onError?.(err)
    } finally {
      setRestoring(false)
    }
  }

  const dbConnected = health?.database === 'connected'
  const dbEngine = health?.db_engine || (health ? 'Database' : 'Belum terhubung')
  const dbLatency = health?.db_latency_ms !== null && health?.db_latency_ms !== undefined ? `${health.db_latency_ms} ms` : '—'

  const services = [
    { name: 'Backend API (FastAPI)', status: health?.api === 'online' ? 'Online' : 'Offline', ok: health?.api === 'online', detail: `GET /api/status · Uptime ${formatUptime(health?.uptime_seconds)}`, latency: latencyMs !== null ? `${latencyMs} ms` : '—', note: 'Mesin inferensi & autentikasi JWT' },
    { name: `Database (${dbEngine})`, status: dbConnected ? 'Terhubung' : 'Terputus', ok: dbConnected, detail: 'SQLAlchemy + psycopg3 (SELECT 1)', latency: dbLatency, note: 'Data master, knowledge base, riwayat' },
    { name: 'Frontend Web (React)', status: 'Online', ok: true, detail: 'Vite build · Static serve', latency: '—', note: 'Antarmuka pengguna' },
    { name: 'Penyimpanan Backup', status: backups.some((b) => String(b.storage).startsWith('local')) ? 'Aktif (Lokal)' : 'Siap S3/R2', ok: true, detail: 'JSON snapshot di backend/backups', latency: '—', note: 'Dapat diarahkan ke Cloudflare R2 / MinIO saat deploy' },
  ]

  const metrics = [
    { label: 'Status API', value: health?.api === 'online' ? 'Online' : 'Offline', icon: IconActivity, tone: health?.api === 'online' ? 'teal' : 'rose', sub: `Uptime: ${formatUptime(health?.uptime_seconds)}` },
    { label: 'Latensi /health', value: latencyMs !== null ? `${latencyMs} ms` : '—', icon: IconClock, tone: 'blue', sub: `DB query: ${dbLatency}` },
    { label: `DB (${dbEngine})`, value: dbConnected ? 'Terhubung' : 'Terputus', icon: IconDatabase, tone: dbConnected ? 'green' : 'rose', sub: 'Koneksi aktual dari /health' },
    { label: 'Autentikasi', value: 'JWT + bcrypt', icon: IconShieldCheck, tone: 'teal', sub: 'CORS & rate limit aktif' },
  ]

  const lastBackup = backups[0]

  return (
    <div>
      <div className="page-header">
        <div>
          <p style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal-700)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            Cloud Computing
          </p>
          <h1 className="page-title">Status & Infrastruktur</h1>
          <p className="page-desc">
            Ringkasan status layanan, konfigurasi deployment, dan riwayat pencadangan. Halaman ini menyiapkan bukti monitoring untuk laporan Cloud Computing.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className={`badge ${apiOnline ? 'badge-risk-rendah' : 'badge-risk-tinggi'}`} style={{ padding: '8px 12px' }}>
            <span className="badge-dot" />
            {apiOnline ? 'Live · API & DB' : 'API terputus'}
          </span>
          {canManage && (
            <button className="btn btn-primary" onClick={handleBackupNow} disabled={backingUp}>
              {backingUp ? 'Membuat Backup...' : 'Jalankan Backup'}
            </button>
          )}
          <button className="btn btn-secondary" onClick={handleRefresh}>Muat Ulang</button>
        </div>
      </div>

      <div className="stats-grid">
        {metrics.map((m) => {
          const Icon = m.icon
          return (
            <div className="stat-card" key={m.label}>
              <div className="stat-top">
                <span className="stat-label">{m.label}</span>
                <div className={`stat-icon ${m.tone}`}><Icon width={18} height={18} /></div>
              </div>
              <div className="stat-value" style={{ fontSize: '1.7rem' }}>{m.value}</div>
              <div className="stat-meta">{m.sub}</div>
            </div>
          )
        })}
      </div>

      <div className="cloud-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Status Layanan</h2>
              <p className="card-subtitle">Komponen arsitektur aplikasi EduGuard.</p>
            </div>
          </div>
          <div className="service-list">
            {services.map((s) => (
              <div className="service-item" key={s.name}>
                <div className={`service-icon ${s.ok ? 'ok' : 'bad'}`}>
                  {s.name.includes('Database') ? <IconDatabase width={18} height={18} /> : <IconServer width={18} height={18} />}
                </div>
                <div className="service-main">
                  <div className="service-top">
                    <p className="service-name">{s.name}</p>
                    <StatusPill ok={s.ok} label={s.status} />
                  </div>
                  <p className="service-detail">{s.detail} <span className="service-dot">·</span> {s.note}</p>
                </div>
                <div className="service-latency">
                  <span className="service-latency-label">Respons</span>
                  <span className="service-latency-value">{s.latency}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Konfigurasi Deployment</h2>
              <p className="card-subtitle">Rencana arsitektur cloud (target implementasi).</p>
            </div>
          </div>
          <div className="config-list">
            <div className="config-row"><span className="config-k">Arsitektur</span><span className="config-v">Frontend + API + Managed DB (terpisah)</span></div>
            <div className="config-row"><span className="config-k">Container</span><span className="config-v">Docker + Docker Compose</span></div>
            <div className="config-row"><span className="config-k">Reverse Proxy</span><span className="config-v">Nginx (HTTPS)</span></div>
            <div className="config-row"><span className="config-k">Backend</span><span className="config-v">Python FastAPI (Swagger/OpenAPI)</span></div>
            <div className="config-row"><span className="config-k">Database</span><span className="config-v">PostgreSQL (Cloud Managed)</span></div>
            <div className="config-row"><span className="config-k">Object Storage</span><span className="config-v">S3-Compatible (backup & export)</span></div>
            <div className="config-row"><span className="config-k">Keamanan</span><span className="config-v">bcrypt/Argon2, JWT, env secrets, CORS, rate limit</span></div>
            <div className="config-row"><span className="config-k">Monitoring</span><span className="config-v">Health check, runtime metrics, Docker stats</span></div>
            <div className="config-row"><span className="config-k">Total Request API</span><span className="config-v mono">{sysMetrics ? sysMetrics.requests_total : '—'}</span></div>
            <div className="config-row"><span className="config-k">Request Error (4xx/5xx)</span><span className="config-v mono">{sysMetrics ? sysMetrics.requests_error : '—'}</span></div>
            <div className="config-row"><span className="config-k">Rata-rata Latensi API</span><span className="config-v mono">{sysMetrics ? `${sysMetrics.avg_latency_ms} ms` : '—'}</span></div>
          </div>
          <div className="deploy-note">
            <IconCheckCircle width={16} height={16} />
            <p>Status di atas diambil langsung dari endpoint <code>/health</code> dan tabel <code>backup_logs</code> di database. Log pencadangan nyata ke object storage diaktifkan saat deployment cloud.</p>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Riwayat Backup Database</h2>
            <p className="card-subtitle">Log pencadangan tersimpan di database (FR-07 / Cloud Backup).</p>
          </div>
          {lastBackup && (
            <span className="badge badge-risk-rendah"><span className="badge-dot" />Backup terakhir: {lastBackup.createdAt}</span>
          )}
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nama File</th>
                <th>Lokasi Penyimpanan</th>
                <th>Ukuran</th>
                <th>Waktu</th>
                <th>Status</th>
                {canManage && <th style={{ width: 140, textAlign: 'right' }}>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {backups.map((b) => (
                <tr key={b.id}>
                  <td className="mono" style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>{b.id}</td>
                  <td><span className="cell-primary" style={{ fontSize: '0.82rem' }}>{b.fileName}</span></td>
                  <td style={{ color: 'var(--ink-muted)', fontSize: '0.8rem' }}>{b.storage}</td>
                  <td className="mono" style={{ color: 'var(--ink-muted)' }}>{b.sizeKb.toLocaleString('id-ID')} KB</td>
                  <td className="mono" style={{ color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>{b.createdAt}</td>
                  <td><StatusPill ok={b.status === 'Berhasil'} label={b.status} /></td>
                  {canManage && (
                    <td style={{ textAlign: 'right' }}>
                      {String(b.storage).startsWith('local') ? (
                        <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                          <button className="icon-btn" aria-label={`Unduh ${b.fileName}`} title="Unduh JSON" onClick={() => handleDownload(b)}>
                            <IconDownload width={16} height={16} />
                          </button>
                          <button className="btn btn-secondary btn-sm" onClick={() => setConfirmRestore(b)}>
                            Restore
                          </button>
                        </div>
                      ) : <span className="faint" style={{ fontSize: '0.72rem' }}>—</span>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {confirmRestore && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmRestore(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Konfirmasi restore database" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Pulihkan Database (Restore)</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: 6, lineHeight: 1.7 }}>
                  Seluruh data tabel saat ini akan diganti dengan isi backup <strong style={{ color: 'var(--ink)' }}>{confirmRestore.fileName}</strong>. File diverifikasi dengan checksum SHA-256 sebelum dipulihkan.
                </p>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setConfirmRestore(null)}>Batal</button>
              <button className="btn btn-danger" onClick={handleRestore} disabled={restoring}>
                {restoring ? 'Memulihkan...' : 'Ya, Restore'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .cloud-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
          gap: 20px;
        }
        .service-list { padding: 8px 0; }
        .service-item {
          display: flex;
          align-items: flex-start;
          gap: 16px;
          padding: 18px 22px;
          border-bottom: 1px solid var(--line-light);
        }
        .service-item:last-child { border-bottom: none; }
        .service-icon {
          width: 40px; height: 40px;
          border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .service-icon.ok { background: #ECF9F7; color: var(--teal-700); border: 1px solid #CFEAE6; }
        .service-icon.bad { background: #FEF2F2; color: #DC2626; border: 1px solid #FECACA; }
        .service-main { flex: 1; min-width: 0; }
        .service-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 4px; flex-wrap: wrap; }
        .service-name { font-size: 0.9rem; font-weight: 700; color: var(--ink); }
        .service-detail { font-size: 0.76rem; color: var(--ink-muted); }
        .service-dot { margin: 0 6px; color: #A8BCBA; }
        .service-latency { text-align: right; flex-shrink: 0; min-width: 64px; }
        .service-latency-label { display: block; font-size: 0.67rem; color: var(--ink-faint); margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 700; }
        .service-latency-value { font-size: 0.9rem; font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
        .config-list { padding: 6px 0; }
        .config-row {
          display: flex;
          justify-content: space-between;
          gap: 20px;
          padding: 13px 22px;
          border-bottom: 1px solid var(--line-light);
          font-size: 0.82rem;
        }
        .config-row:last-child { border-bottom: none; }
        .config-k { color: var(--ink-muted); flex-shrink: 0; }
        .config-v { color: var(--ink); font-weight: 600; text-align: right; line-height: 1.6; }
        .deploy-note {
          margin: 0 22px 22px;
          padding: 14px 16px;
          background: #F5FAF9;
          border: 1px solid var(--line);
          border-radius: 10px;
          display: flex;
          gap: 12px;
          align-items: flex-start;
          font-size: 0.78rem;
          color: var(--ink-muted);
          line-height: 1.7;
        }
        .deploy-note svg { color: var(--teal-700); flex-shrink: 0; margin-top: 2px; }
        .deploy-note code { background: #EAF2F1; padding: 1px 6px; border-radius: 4px; font-size: 0.74rem; color: var(--ink); }
        @media (max-width: 1100px) { .cloud-grid { grid-template-columns: 1fr; } }
        @media (max-width: 640px) {
          .service-item { flex-wrap: wrap; }
          .service-latency { width: 100%; text-align: left; padding-left: 56px; }
          .config-row { flex-direction: column; gap: 4px; }
          .config-v { text-align: left; }
        }
      `}</style>
    </div>
  )
}
