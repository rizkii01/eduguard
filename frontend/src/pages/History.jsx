import { useMemo, useRef, useState } from 'react'
import { IconSearch, IconDownload, IconEye, IconX } from '../components/Icons'
import { exportCsv as downloadCsv, exportJson, parseCsvObjects } from '../lib/csv'

function RiskBadge({ level }) {
  const cls = level === 'Tinggi' ? 'badge-risk-tinggi' : level === 'Sedang' ? 'badge-risk-sedang' : 'badge-risk-rendah'
  return <span className={`badge ${cls}`}><span className="badge-dot" />{level}</span>
}
function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function History({ consultations, onBatchImport, onError }) {
  const [query, setQuery] = useState('')
  const [riskFilter, setRiskFilter] = useState('Semua')
  const [semesterFilter, setSemesterFilter] = useState('Semua')
  const [selected, setSelected] = useState(null)
  const [importing, setImporting] = useState(false)
  const fileRef = useRef(null)

  const semesters = useMemo(() => {
    const unique = Array.from(new Set(consultations.map((c) => c.semester).filter(Boolean)))
    return unique.sort().reverse()
  }, [consultations])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return consultations.filter((c) => {
      const matchQ = !q || c.studentName.toLowerCase().includes(q) || c.nim.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)
      const matchR = riskFilter === 'Semua' || c.risk === riskFilter
      const matchS = semesterFilter === 'Semua' || c.semester === semesterFilter
      return matchQ && matchR && matchS
    })
  }, [consultations, query, riskFilter, semesterFilter])

  const exportCsv = () => {
    const header = ['ID', 'Tanggal', 'NIM', 'Nama', 'Semester', 'Risiko', 'CF', 'Rule Terpicu', 'Evaluator', 'Rekomendasi']
    const rows = filtered.map((c) => [c.id, c.date, c.nim, c.studentName, c.semester, c.risk, c.cf, (c.triggered || []).join('; '), c.evaluator, c.recommendation])
    downloadCsv(header, rows, 'riwayat-evaluasi-eduguard.csv')
  }

  const handleExportJson = () => {
    exportJson(filtered, 'riwayat-evaluasi-eduguard.json')
  }

  const handleBatchJson = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !onBatchImport) return
    setImporting(true)
    try {
      const text = await file.text()
      let items = []
      if (file.name.toLowerCase().endsWith('.csv')) {
        const rows = parseCsvObjects(text)
        items = rows.map((r) => {
          const facts = {}
          Object.entries(r).forEach(([k, v]) => {
            if (/^g\d+$/i.test(k) && v !== '' && Number(v) > 0) {
              facts[k.toUpperCase()] = Number(v)
            }
          })
          return {
            student_id: String(r.student_id ?? r.nim ?? '').trim(),
            semester: String(r.semester ?? '2025/2026 Genap').trim() || '2025/2026 Genap',
            facts,
          }
        }).filter((it) => it.student_id)
      } else {
        const parsed = JSON.parse(text)
        items = Array.isArray(parsed) ? parsed : parsed.items || []
      }
      if (!items.length) {
        onError?.(new Error('File kosong atau format tidak valid. JSON: [{"student_id":"S01","semester":"2025/2026 Genap","facts":{"G01":1.0}}] atau CSV dengan kolom student_id,semester,G01,G02,...'))
        return
      }
      await onBatchImport(items)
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
            Audit & Pelaporan
          </p>
          <h1 className="page-title">Riwayat Evaluasi</h1>
          <p className="page-desc">Lihat hasil konsultasi yang tersimpan, termasuk tingkat risiko, CF, rule yang terpicu, dan rekomendasi.</p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input ref={fileRef} type="file" accept=".json,.csv" style={{ display: 'none' }} onChange={handleBatchJson} />
          <button className="btn btn-secondary" onClick={exportCsv}>
            <IconDownload width={16} height={16} />
            Ekspor CSV
          </button>
          <button className="btn btn-secondary" onClick={handleExportJson}>
            <IconDownload width={16} height={16} />
            Ekspor JSON
          </button>
          <button className="btn btn-secondary" onClick={() => window.print()}>
            Cetak / PDF
          </button>
          {onBatchImport && (
            <button className="btn btn-primary" onClick={() => fileRef.current?.click()} disabled={importing}>
              {importing ? 'Memproses...' : 'Impor Batch CSV/JSON'}
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Daftar Riwayat</h2>
            <p className="card-subtitle">{filtered.length} evaluasi ditampilkan</p>
          </div>
          <div className="filters">
            <div className="search-input-wrap">
              <span className="search-input-icon"><IconSearch width={16} height={16} /></span>
              <input className="input search-input" placeholder="Cari nama, NIM, atau ID..." value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <select className="select" style={{ width: 'auto', minWidth: 170 }} value={semesterFilter} onChange={(e) => setSemesterFilter(e.target.value)}>
              <option value="Semua">Semua Semester</option>
              {semesters.map((sem) => <option key={sem} value={sem}>{sem}</option>)}
            </select>
            <select className="select" style={{ width: 'auto', minWidth: 150 }} value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
              <option>Semua</option>
              <option>Tinggi</option>
              <option>Sedang</option>
              <option>Rendah</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Tanggal</th>
                <th>Mahasiswa</th>
                <th>Semester</th>
                <th>Risiko</th>
                <th>CF</th>
                <th>Rule Terpicu</th>
                <th>Evaluator</th>
                <th style={{ width: 80, textAlign: 'right' }}>Detail</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan="9"><div className="empty-state"><p>Tidak ada riwayat yang cocok.</p></div></td></tr>
              ) : filtered.map((c) => (
                <tr key={c.id}>
                  <td className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{c.id}</td>
                  <td style={{ whiteSpace: 'nowrap', color: 'var(--ink-muted)' }}>{formatDate(c.date)}</td>
                  <td>
                    <div className="cell-primary">{c.studentName}</div>
                    <div className="cell-secondary mono">{c.nim}</div>
                  </td>
                  <td style={{ color: 'var(--ink-muted)', fontSize: '0.8rem' }}>{c.semester}</td>
                  <td><RiskBadge level={c.risk} /></td>
                  <td className="mono" style={{ fontWeight: 700 }}>{Math.round(c.cf * 100)}%</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {(c.triggered && c.triggered.length) ? c.triggered.map((r) => <span key={r} className="badge badge-neutral" style={{ fontSize: '0.64rem' }}>{r}</span>) : <span className="faint">-</span>}
                    </div>
                  </td>
                  <td style={{ color: 'var(--ink-muted)', fontSize: '0.8rem' }}>{c.evaluator}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="icon-btn" aria-label={`Lihat detail ${c.id}`} onClick={() => setSelected(c)}><IconEye width={16} height={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Detail evaluasi" style={{ maxWidth: 760 }}>
            <div className="modal-header">
              <div>
                <p style={{ fontSize: '0.72rem', color: 'var(--ink-faint)', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6 }}>Detail Evaluasi</p>
                <h3 className="modal-title">{selected.id} — {selected.studentName}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 4 }}>{selected.nim} · {selected.semester} · {formatDate(selected.date)}</p>
              </div>
              <button className="icon-btn" onClick={() => setSelected(null)} aria-label="Tutup"><IconX width={18} height={18} /></button>
            </div>
            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-box">
                  <span className="detail-label">Tingkat Risiko</span>
                  <div style={{ marginTop: 6 }}><RiskBadge level={selected.risk} /></div>
                </div>
                <div className="detail-box">
                  <span className="detail-label">CF Gabungan</span>
                  <p className="detail-value mono">{Math.round(selected.cf * 100)}%</p>
                </div>
                <div className="detail-box">
                  <span className="detail-label">Evaluator</span>
                  <p className="detail-value" style={{ fontSize: '0.86rem' }}>{selected.evaluator}</p>
                </div>
                <div className="detail-box">
                  <span className="detail-label">Rule Terpicu</span>
                  <p className="detail-value">{(selected.triggered || []).length ? selected.triggered.join(', ') : '-'}</p>
                </div>
              </div>

              <div style={{ marginTop: 22 }}>
                <p className="result-section-title" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Rekomendasi Tindak Lanjut</p>
                <div className="recommendation-box" style={{ fontSize: '0.84rem', lineHeight: 1.75, color: 'var(--ink)', background: '#F7FAFA', border: '1px solid var(--line-light)', borderRadius: 10, padding: '14px 16px' }}>
                  {selected.recommendation}
                </div>
              </div>

              {selected.trace && selected.trace.length > 0 && (
                <div style={{ marginTop: 22 }}>
                  <p style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Jejak Aturan</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {selected.trace.map((t) => (
                      <div key={t.ruleCode} style={{ padding: 14, border: '1px solid var(--line-light)', borderRadius: 10, background: '#FBFDFD' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <span className="badge badge-teal">{t.ruleCode}</span>
                            <RiskBadge level={t.conclusion} />
                          </div>
                          <span className="mono" style={{ fontWeight: 700, fontSize: '0.82rem' }}>CF {Math.round(t.cf * 100)}%</span>
                        </div>
                        <p style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontFamily: "ui-monospace, 'SFMono-Regular', Consolas, monospace", marginBottom: 10 }}>
                          IF {t.conditions.join(' AND ')} THEN {t.conclusion}
                        </p>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {t.evidence.map((ev) => (
                            <span key={ev.code} style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', background: '#F2F7F6', border: '1px solid #E3ECEB', padding: '4px 8px', borderRadius: 6 }}>
                              {ev.code}: {ev.userCf.toFixed(1)} × {ev.expertCf.toFixed(2)} = <strong style={{ color: 'var(--ink)' }}>{ev.cfHE.toFixed(2)}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setSelected(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .filters { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
        .search-input-wrap { position: relative; width: 280px; }
        .search-input-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #7E9492; display: flex; pointer-events: none; }
        .search-input { padding-left: 36px; }
        .detail-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
        .detail-box { background: #F7FAFA; border: 1px solid var(--line-light); border-radius: 10px; padding: 14px; }
        .detail-label { display: block; font-size: 0.68rem; font-weight: 700; color: var(--ink-faint); text-transform: uppercase; letter-spacing: 0.05em; }
        .detail-value { margin-top: 6px; font-size: 1rem; font-weight: 700; color: var(--ink); }
        @media (max-width: 800px) { .detail-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .search-input-wrap { width: 100%; } .filters { width: 100%; } }
        @media (max-width: 480px) { .detail-grid { grid-template-columns: 1fr 1fr; } }
      `}</style>
    </div>
  )
}
