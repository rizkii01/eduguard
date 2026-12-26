import { useMemo, useRef, useState } from 'react'
import { IconPlus, IconSearch, IconEdit, IconTrash, IconX, IconDownload } from '../components/Icons'
import { exportCsv as downloadCsv, exportJson, parseCsvObjects } from '../lib/csv'

const emptyForm = { nim: '', name: '', prodi: 'Sistem Informasi', angkatan: 2023, semester: 4, ipk: '', ips: '', status: 'Aktif' }

function StatusBadge({ status }) {
  const map = {
    'Aktif': 'badge-risk-rendah',
    'Evaluasi': 'badge-risk-sedang',
    'Peringatan': 'badge-risk-tinggi',
    'Cuti': 'badge-neutral',
  }
  return <span className={`badge ${map[status] || 'badge-neutral'}`}><span className="badge-dot" />{status}</span>
}

export default function Students({ students, canManage = true, onAdd, onImport, onUpdate, onDelete, onError }) {
  const [query, setQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState('Semua')
  const [modal, setModal] = useState(null) // {mode:'add'} | {mode:'edit', data}
  const [form, setForm] = useState(emptyForm)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [importing, setImporting] = useState(false)
  const fileRef = useRef(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return students.filter((s) => {
      const matchQ = !q || s.name.toLowerCase().includes(q) || s.nim.toLowerCase().includes(q) || s.prodi.toLowerCase().includes(q)
      const matchS = filterStatus === 'Semua' || s.status === filterStatus
      return matchQ && matchS
    })
  }, [students, query, filterStatus])

  const openAdd = () => { setForm({ ...emptyForm }); setModal({ mode: 'add' }) }
  const openEdit = (s) => {
    setForm({ nim: s.nim, name: s.name, prodi: s.prodi, angkatan: s.angkatan, semester: s.semester, ipk: s.ipk, ips: s.ips, status: s.status })
    setModal({ mode: 'edit', data: s })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const payload = {
      nim: form.nim.trim(),
      name: form.name.trim(),
      prodi: form.prodi,
      angkatan: Number(form.angkatan),
      semester: Number(form.semester),
      ipk: Number(form.ipk),
      ips: Number(form.ips),
      status: form.status,
    }
    try {
      if (modal?.mode === 'edit') await onUpdate(modal.data.id, payload)
      else await onAdd(payload)
      setModal(null)
    } catch { /* error banner shown by App */ }
  }

  const exportCsv = () => {
    const header = ['NIM', 'Nama', 'Program Studi', 'Angkatan', 'Semester', 'IPK', 'IPS', 'Status']
    const rows = filtered.map((s) => [s.nim, s.name, s.prodi, s.angkatan, s.semester, s.ipk, s.ips, s.status])
    downloadCsv(header, rows, 'data-mahasiswa-eduguard.csv')
  }

  const handleExportJson = () => {
    exportJson(filtered, 'data-mahasiswa-eduguard.json')
  }

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !onImport) return
    setImporting(true)
    try {
      const text = await file.text()
      let rawRows = []
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text)
        rawRows = Array.isArray(parsed) ? parsed : parsed.students || []
      } else {
        rawRows = parseCsvObjects(text)
      }
      const normalized = rawRows.map((r) => ({
        nim: String(r.nim ?? r.NIM ?? '').trim(),
        name: String(r.name ?? r.nama ?? r.Nama ?? '').trim(),
        prodi: String(r.prodi ?? r['program studi'] ?? r.program_study ?? 'Sistem Informasi').trim(),
        angkatan: Number(r.angkatan ?? r.cohort_year ?? 2023),
        semester: Number(r.semester ?? 1),
        ipk: Number(r.ipk ?? 0),
        ips: Number(r.ips ?? 0),
        status: String(r.status ?? 'Aktif').trim() || 'Aktif',
      })).filter((r) => r.nim && r.name)

      if (!normalized.length) {
        onError?.(new Error('File tidak berisi baris mahasiswa valid (butuh kolom nim dan nama/name).'))
        return
      }
      await onImport(normalized)
    } catch (err) {
      onError?.(err)
    } finally {
      setImporting(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <p style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal-700)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            Manajemen Data
          </p>
          <h1 className="page-title">Data Mahasiswa</h1>
          <p className="page-desc">Kelola data mahasiswa bimbingan yang menjadi subjek evaluasi risiko akademik.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input ref={fileRef} type="file" accept=".csv,.json" style={{ display: 'none' }} onChange={handleImportFile} />
          <button className="btn btn-secondary" onClick={exportCsv}>
            <IconDownload width={16} height={16} />
            Ekspor CSV
          </button>
          <button className="btn btn-secondary" onClick={handleExportJson}>
            <IconDownload width={16} height={16} />
            Ekspor JSON
          </button>
          {canManage && (
            <>
              <button className="btn btn-secondary" onClick={() => fileRef.current?.click()} disabled={importing}>
                {importing ? 'Mengimpor...' : 'Impor CSV/JSON'}
              </button>
              <button className="btn btn-primary" onClick={openAdd}>
                <IconPlus width={16} height={16} />
                Tambah Mahasiswa
              </button>
            </>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Daftar Mahasiswa</h2>
            <p className="card-subtitle">{filtered.length} dari {students.length} mahasiswa ditampilkan</p>
          </div>
          <div className="filters">
            <div className="search-input-wrap">
              <span className="search-input-icon"><IconSearch width={16} height={16} /></span>
              <input className="input search-input" placeholder="Cari nama atau NIM..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <select className="select" style={{ width: 'auto', minWidth: 160 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option>Semua</option>
              <option>Aktif</option>
              <option>Evaluasi</option>
              <option>Peringatan</option>
              <option>Cuti</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Mahasiswa</th>
                <th>Program Studi</th>
                <th>Angkatan</th>
                <th>Semester</th>
                <th>IPK</th>
                <th>IPS</th>
                <th>Status</th>
                <th style={{ width: 100, textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="8">
                    <div className="empty-state">
                      <p style={{ fontWeight: 600, color: 'var(--ink)' }}>Tidak ada data</p>
                      <p style={{ marginTop: 4, fontSize: '0.8rem' }}>Coba ubah kata kunci atau filter status.</p>
                    </div>
                  </td>
                </tr>
              ) : filtered.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="cell-primary">{s.name}</div>
                    <div className="cell-secondary mono">{s.nim}</div>
                  </td>
                  <td>{s.prodi}</td>
                  <td className="mono">{s.angkatan}</td>
                  <td className="mono">{s.semester}</td>
                  <td className="mono" style={{ fontWeight: 600 }}>{Number(s.ipk).toFixed(2)}</td>
                  <td className="mono" style={{ fontWeight: 600, color: s.ips < 2.0 ? '#DC2626' : s.ips < 2.75 ? '#B45309' : 'var(--ink)' }}>{Number(s.ips).toFixed(2)}</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td>
                    {canManage ? (
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        <button className="icon-btn" aria-label={`Edit ${s.name}`} onClick={() => openEdit(s)}><IconEdit width={16} height={16} /></button>
                        <button className="icon-btn" aria-label={`Hapus ${s.name}`} onClick={() => setConfirmDelete(s)} style={{ color: '#B91C1C' }}><IconTrash width={16} height={16} /></button>
                      </div>
                    ) : <span className="faint" style={{ fontSize: '0.75rem' }}>Lihat saja</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={modal.mode === 'add' ? 'Tambah mahasiswa' : 'Edit mahasiswa'}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{modal.mode === 'add' ? 'Tambah Mahasiswa' : 'Edit Mahasiswa'}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 4 }}>Lengkapi data mahasiswa bimbingan.</p>
              </div>
              <button className="icon-btn" onClick={() => setModal(null)} aria-label="Tutup"><IconX width={18} height={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-grid-2">
                  <div>
                    <label className="field-label" htmlFor="nim">NIM <span style={{ color: '#DC2626' }}>*</span></label>
                    <input id="nim" className="input" value={form.nim} onChange={(e) => setForm({ ...form, nim: e.target.value })} required placeholder="Contoh: 2301040001" />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="nama">Nama Lengkap <span style={{ color: '#DC2626' }}>*</span></label>
                    <input id="nama" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Nama mahasiswa" />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="prodi">Program Studi</label>
                    <input id="prodi" className="input" value={form.prodi} onChange={(e) => setForm({ ...form, prodi: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="angkatan">Angkatan</label>
                    <input id="angkatan" className="input" type="number" min="2018" max="2030" value={form.angkatan} onChange={(e) => setForm({ ...form, angkatan: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="semester">Semester</label>
                    <input id="semester" className="input" type="number" min="1" max="14" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="status">Status Akademik</label>
                    <select id="status" className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                      <option>Aktif</option>
                      <option>Evaluasi</option>
                      <option>Peringatan</option>
                      <option>Cuti</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ipk">IPK</label>
                    <input id="ipk" className="input" type="number" step="0.01" min="0" max="4" value={form.ipk} onChange={(e) => setForm({ ...form, ipk: e.target.value })} required placeholder="0.00 - 4.00" />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="ips">IPS Terakhir</label>
                    <input id="ips" className="input" type="number" step="0.01" min="0" max="4" value={form.ips} onChange={(e) => setForm({ ...form, ips: e.target.value })} required placeholder="0.00 - 4.00" />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Batal</button>
                <button type="submit" className="btn btn-primary">{modal.mode === 'add' ? 'Simpan Mahasiswa' : 'Simpan Perubahan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmDelete(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Hapus Mahasiswa</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: 6, lineHeight: 1.7 }}>
                  Anda akan menghapus <strong style={{ color: 'var(--ink)' }}>{confirmDelete.name}</strong> ({confirmDelete.nim}). Tindakan ini akan menghapus data dari database secara permanen.
                </p>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>Batal</button>
              <button className="btn btn-danger" onClick={async () => { try { await onDelete(confirmDelete.id); setConfirmDelete(null) } catch { /* handled */ } }}>Hapus</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .filters { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
        .search-input-wrap { position: relative; width: 280px; }
        .search-input-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #7E9492; display: flex; pointer-events: none; }
        .search-input { padding-left: 36px; }
        .form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        @media (max-width: 720px) {
          .filters { width: 100%; }
          .search-input-wrap { width: 100%; }
          .form-grid-2 { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  )
}
