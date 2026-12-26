import { useMemo, useState } from 'react'
import { IconClipboard, IconInfo, IconActivity, IconFileText } from '../components/Icons'
import { formatCf } from '../lib/inference'
import { api } from '../lib/api'

const CF_OPTIONS = [
  { value: 0, label: '0,0 — Tidak yakin / tidak terjadi' },
  { value: 0.2, label: '0,2 — Sangat ragu' },
  { value: 0.4, label: '0,4 — Ragu-ragu' },
  { value: 0.6, label: '0,6 — Cukup yakin' },
  { value: 0.8, label: '0,8 — Yakin' },
  { value: 1.0, label: '1,0 — Sangat yakin' },
]

function RiskBadge({ level }) {
  const cls = level === 'Tinggi' ? 'badge-risk-tinggi' : level === 'Sedang' ? 'badge-risk-sedang' : 'badge-risk-rendah'
  return <span className={`badge ${cls}`}><span className="badge-dot" />{level}</span>
}

export default function Consultation({ students, symptoms, onSave, onError }) {
  const [studentId, setStudentId] = useState('')
  const [semester, setSemester] = useState('2025/2026 Genap')
  const [facts, setFacts] = useState({}) // code -> cfUser
  const [result, setResult] = useState(null)
  const [savedId, setSavedId] = useState('')
  const [running, setRunning] = useState(false)
  const [saving, setSaving] = useState(false)

  const selectedStudent = useMemo(() => students.find((s) => s.id === studentId), [students, studentId])

  const handleFactChange = (code, value) => {
    setFacts((prev) => ({ ...prev, [code]: Number(value) }))
    setResult(null)
    setSavedId('')
  }

  const handleRun = async (e) => {
    e.preventDefault()
    if (!studentId) return
    setRunning(true)
    setSavedId('')
    try {
      const res = await api.diagnose({ student_id: studentId, semester, facts })
      setResult({ ...res, recommendation: res.recommendation })
    } catch (err) {
      onError?.(err)
    } finally {
      setRunning(false)
    }
  }

  const handleReset = () => {
    setFacts({})
    setResult(null)
    setSavedId('')
  }

  const handleSave = async () => {
    if (!result || !selectedStudent) return
    setSaving(true)
    try {
      const saved = await onSave({ student_id: selectedStudent.id, semester, facts })
      setSavedId(saved?.id || 'tersimpan')
    } catch {
      // error already shown by App
    } finally {
      setSaving(false)
    }
  }

  const selectedFactsCount = Object.values(facts).filter((v) => v > 0).length

  return (
    <div>
      <div className="page-header">
        <div>
          <p style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal-700)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            Forward Chaining + Certainty Factor
          </p>
          <h1 className="page-title">Konsultasi & Deteksi Risiko</h1>
          <p className="page-desc">
            Pilih mahasiswa, masukkan kondisi gejala akademik beserta tingkat keyakinan, lalu jalankan mesin inferensi untuk mendapatkan tingkat risiko dan rekomendasi tindak lanjut.
          </p>
        </div>
      </div>

      <div className="consult-layout">
        <form className="consult-main" onSubmit={handleRun}>
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <div>
                <h2 className="card-title">Data Evaluasi</h2>
                <p className="card-subtitle">Identitas mahasiswa dan periode evaluasi.</p>
              </div>
            </div>
            <div className="card-body">
              <div className="form-grid">
                <div>
                  <label className="field-label" htmlFor="student">Mahasiswa <span style={{ color: '#DC2626' }}>*</span></label>
                  <select id="student" className="select" value={studentId} onChange={(e) => { setStudentId(e.target.value); setResult(null); setSavedId('') }} required>
                    <option value="">Pilih mahasiswa...</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.nim} — {s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="semester">Semester Evaluasi</label>
                  <select id="semester" className="select" value={semester} onChange={(e) => setSemester(e.target.value)}>
                    <option>2025/2026 Genap</option>
                    <option>2025/2026 Ganjil</option>
                    <option>2024/2025 Genap</option>
                    <option>2024/2025 Ganjil</option>
                  </select>
                </div>
              </div>
              {selectedStudent && (
                <div className="student-snapshot">
                  <div className="snapshot-item"><span className="snapshot-label">Program Studi</span><span className="snapshot-value">{selectedStudent.prodi}</span></div>
                  <div className="snapshot-item"><span className="snapshot-label">Angkatan</span><span className="snapshot-value">{selectedStudent.angkatan}</span></div>
                  <div className="snapshot-item"><span className="snapshot-label">IPK</span><span className="snapshot-value mono">{selectedStudent.ipk.toFixed(2)}</span></div>
                  <div className="snapshot-item"><span className="snapshot-label">IPS Terakhir</span><span className="snapshot-value mono">{selectedStudent.ips.toFixed(2)}</span></div>
                  <div className="snapshot-item"><span className="snapshot-label">Status</span><span className="snapshot-value">{selectedStudent.status}</span></div>
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Pilih Gejala / Indikator Akademik</h2>
                <p className="card-subtitle">Tentukan tingkat keyakinan (CF User) untuk setiap indikator yang teramati. Nilai 0 berarti tidak dipilih.</p>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className="badge badge-neutral">{selectedFactsCount} gejala dipilih</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>Reset</button>
              </div>
            </div>
            <div className="symptom-list">
              {symptoms.map((s) => {
                const val = facts[s.code] ?? 0
                const active = val > 0
                return (
                  <div className={`symptom-row ${active ? 'active' : ''}`} key={s.code}>
                    <div className="symptom-main">
                      <div className="symptom-code">{s.code}</div>
                      <div style={{ minWidth: 0 }}>
                        <p className="symptom-desc">{s.description}</p>
                        <div className="symptom-meta">
                          <span className="badge badge-neutral" style={{ fontSize: '0.64rem' }}>{s.category}</span>
                          <span className="symptom-cf-pakar">CF Pakar: <strong className="mono">{s.expertCf.toFixed(2)}</strong></span>
                        </div>
                      </div>
                    </div>
                    <div className="symptom-control">
                      <label className="field-label" htmlFor={`cf-${s.code}`} style={{ marginBottom: 4, fontSize: '0.72rem', color: 'var(--ink-muted)' }}>CF User</label>
                      <select
                        id={`cf-${s.code}`}
                        className="select"
                        value={val}
                        onChange={(e) => handleFactChange(s.code, e.target.value)}
                        style={{ minWidth: 240, maxWidth: 320 }}
                      >
                        {CF_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="consult-actions">
              <div className="consult-actions-note">
                <IconInfo width={16} height={16} />
                <span>Mesin inferensi akan mencocokkan gejala dengan basis aturan (Forward Chaining) dan menghitung CF gabungan.</span>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={handleReset}>Bersihkan</button>
                <button type="submit" className="btn btn-primary" disabled={!studentId || running}>
                  <IconActivity width={16} height={16} />
                  {running ? 'Memproses...' : 'Jalankan Diagnosa'}
                </button>
              </div>
            </div>
          </div>
        </form>

        <div className="consult-result">
          <div className="card" style={{ position: 'sticky', top: 88 }}>
            <div className="card-header">
              <div>
                <h2 className="card-title">Hasil Diagnosa</h2>
                <p className="card-subtitle">Tingkat risiko, keyakinan, dan jejak aturan.</p>
              </div>
            </div>
            <div className="card-body">
              {!result ? (
                <div className="empty-state" style={{ padding: '32px 10px' }}>
                  <IconClipboard width={36} height={36} />
                  <p style={{ fontWeight: 600, color: 'var(--ink)', marginBottom: 6 }}>Belum ada hasil</p>
                  <p style={{ fontSize: '0.8rem' }}>Pilih mahasiswa, isi gejala, lalu klik <strong>Jalankan Diagnosa</strong>.</p>
                </div>
              ) : (
                <div className="result-panel">
                  <div className={`result-banner ${result.finalRisk === 'Tinggi' ? 'tinggi' : result.finalRisk === 'Sedang' ? 'sedang' : 'rendah'}`}>
                    <div className="result-banner-top">
                      <span className="result-banner-label">Tingkat Risiko</span>
                      <RiskBadge level={result.finalRisk} />
                    </div>
                    <div className="result-risk">{result.finalRisk}</div>
                    <div className="result-cf">
                      <span className="result-cf-label">Nilai Keyakinan (CF Gabungan)</span>
                      <span className="result-cf-value">{formatCf(result.finalCf)}</span>
                    </div>
                    <div className="result-cf-bar">
                      <div className="result-cf-bar-fill" style={{ width: `${Math.round(result.finalCf * 100)}%` }} />
                    </div>
                  </div>

                  <div className="result-section">
                    <p className="result-section-title">Ringkasan</p>
                    <div className="result-summary-grid">
                      <div className="result-summary-item">
                        <span className="k">Gejala dipilih</span>
                        <span className="v">{result.factsCount}</span>
                      </div>
                      <div className="result-summary-item">
                        <span className="k">Rule terpicu</span>
                        <span className="v">{result.triggered.length}</span>
                      </div>
                      <div className="result-summary-item">
                        <span className="k">CF Rendah</span>
                        <span className="v mono">{formatCf(result.byLevel.Rendah)}</span>
                      </div>
                      <div className="result-summary-item">
                        <span className="k">CF Sedang</span>
                        <span className="v mono">{formatCf(result.byLevel.Sedang)}</span>
                      </div>
                      <div className="result-summary-item" style={{ gridColumn: '1 / -1' }}>
                        <span className="k">CF Tinggi</span>
                        <span className="v mono">{formatCf(result.byLevel.Tinggi)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="result-section">
                    <p className="result-section-title">Rekomendasi Tindak Lanjut</p>
                    <div className="recommendation-box">
                      {result.recommendation}
                    </div>
                  </div>

                  <div className="result-section">
                    <p className="result-section-title">Jejak Aturan (Rule Trace)</p>
                    {result.triggered.length === 0 ? (
                      <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.7 }}>
                        Tidak ada aturan yang terpicu sepenuhnya. Pertimbangkan menambah gejala atau meninjau ambang keyakinan.
                      </p>
                    ) : (
                      <div className="trace-list">
                        {result.triggered.map((t) => (
                          <div className="trace-item" key={t.ruleCode}>
                            <div className="trace-head">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span className="badge badge-teal">{t.ruleCode}</span>
                                <RiskBadge level={t.conclusion} />
                              </div>
                              <span className="trace-cf">CF {formatCf(t.cf)}</span>
                            </div>
                            <p className="trace-conditions">
                              IF {t.conditions.join(' AND ')} THEN {t.conclusion}
                            </p>
                            <div className="trace-evidence">
                              {t.evidence.map((ev) => (
                                <span key={ev.code} className="trace-ev">
                                  {ev.code}: {ev.userCf.toFixed(1)} × {ev.expertCf.toFixed(2)} = <strong>{ev.cfHE.toFixed(2)}</strong>
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="result-actions">
                    <button type="button" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleSave} disabled={!!savedId || saving}>
                      <IconFileText width={16} height={16} />
                      {savedId ? `Tersimpan (${savedId})` : saving ? 'Menyimpan...' : 'Simpan ke Riwayat Evaluasi'}
                    </button>
                    {savedId && (
                      <p style={{ fontSize: '0.75rem', color: '#15803D', marginTop: 10, textAlign: 'center' }}>
                        Hasil evaluasi berhasil disimpan ke riwayat.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .consult-layout {
          display: grid;
          grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
          gap: 20px;
          align-items: start;
        }
        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }
        .student-snapshot {
          margin-top: 20px;
          padding: 16px 18px;
          background: #F7FAFA;
          border: 1px solid var(--line-light);
          border-radius: 10px;
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 14px;
        }
        .snapshot-label { display: block; font-size: 0.68rem; color: var(--ink-faint); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; font-weight: 700; }
        .snapshot-value { font-size: 0.86rem; color: var(--ink); font-weight: 600; }
        .symptom-list { display: flex; flex-direction: column; }
        .symptom-row {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          padding: 16px 22px;
          border-bottom: 1px solid var(--line-light);
          transition: background-color var(--transition);
        }
        .symptom-row:last-child { border-bottom: none; }
        .symptom-row:hover { background: #FAFCFC; }
        .symptom-row.active { background: #F6FBFA; }
        .symptom-main { display: flex; gap: 14px; align-items: flex-start; min-width: 0; flex: 1; }
        .symptom-code {
          min-width: 42px;
          height: 28px;
          padding: 0 8px;
          border-radius: 7px;
          background: #F0F6F5;
          border: 1px solid #D9E7E5;
          color: var(--teal-800);
          font-size: 0.72rem;
          font-weight: 800;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .symptom-row.active .symptom-code { background: #E6F7F4; border-color: #A7D9D3; }
        .symptom-desc { font-size: 0.86rem; color: var(--ink); line-height: 1.6; font-weight: 500; }
        .symptom-meta { display: flex; align-items: center; gap: 10px; margin-top: 8px; flex-wrap: wrap; }
        .symptom-cf-pakar { font-size: 0.72rem; color: var(--ink-faint); }
        .symptom-control { flex-shrink: 0; }
        .consult-actions {
          padding: 18px 22px;
          border-top: 1px solid var(--line);
          background: #FAFCFC;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          border-radius: 0 0 var(--radius) var(--radius);
        }
        .consult-actions-note {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          font-size: 0.76rem;
          color: var(--ink-muted);
          line-height: 1.6;
          max-width: 520px;
        }
        .consult-actions-note svg { flex-shrink: 0; margin-top: 2px; color: var(--teal-700); }
        .result-banner {
          border-radius: 12px;
          padding: 20px;
          border: 1px solid;
          margin-bottom: 20px;
        }
        .result-banner.tinggi { background: #FFF8F8; border-color: #FECACA; }
        .result-banner.sedang { background: #FFFCF2; border-color: #FDE68A; }
        .result-banner.rendah { background: #F6FCF8; border-color: #BBF7D0; }
        .result-banner-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
        .result-banner-label { font-size: 0.74rem; font-weight: 700; color: var(--ink-muted); text-transform: uppercase; letter-spacing: 0.06em; }
        .result-risk { font-size: 1.9rem; font-weight: 800; color: var(--ink); letter-spacing: -0.02em; margin-bottom: 16px; }
        .result-cf { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
        .result-cf-label { font-size: 0.76rem; color: var(--ink-muted); }
        .result-cf-value { font-size: 1.1rem; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
        .result-cf-bar { height: 8px; background: rgba(15,31,30,0.08); border-radius: 999px; overflow: hidden; }
        .result-cf-bar-fill { height: 100%; background: var(--teal-700); border-radius: 999px; transition: width 300ms ease; }
        .result-banner.tinggi .result-cf-bar-fill { background: #DC2626; }
        .result-banner.sedang .result-cf-bar-fill { background: #D97706; }
        .result-banner.rendah .result-cf-bar-fill { background: #16A34A; }
        .result-section { margin-bottom: 20px; padding-bottom: 20px; border-bottom: 1px solid var(--line-light); }
        .result-section:last-of-type { border-bottom: none; padding-bottom: 0; }
        .result-section-title { font-size: 0.74rem; font-weight: 700; color: var(--ink-muted); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 12px; }
        .result-summary-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .result-summary-item { background: #F7FAFA; border: 1px solid var(--line-light); border-radius: 8px; padding: 10px 12px; }
        .result-summary-item .k { display: block; font-size: 0.7rem; color: var(--ink-faint); margin-bottom: 4px; }
        .result-summary-item .v { font-size: 1rem; font-weight: 700; color: var(--ink); }
        .recommendation-box {
          font-size: 0.84rem;
          line-height: 1.75;
          color: var(--ink);
          background: #F7FAFA;
          border: 1px solid var(--line-light);
          border-radius: 10px;
          padding: 14px 16px;
        }
        .trace-list { display: flex; flex-direction: column; gap: 10px; }
        .trace-item {
          padding: 14px;
          border: 1px solid var(--line-light);
          border-radius: 10px;
          background: #FBFDFD;
        }
        .trace-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
        .trace-cf { font-size: 0.8rem; font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
        .trace-conditions { font-size: 0.74rem; color: var(--ink-muted); font-family: ui-monospace, 'SFMono-Regular', Consolas, monospace; margin-bottom: 10px; line-height: 1.6; word-break: break-word; }
        .trace-evidence { display: flex; flex-wrap: wrap; gap: 6px; }
        .trace-ev {
          font-size: 0.68rem;
          color: var(--ink-muted);
          background: #F2F7F6;
          border: 1px solid #E3ECEB;
          padding: 4px 8px;
          border-radius: 6px;
          font-variant-numeric: tabular-nums;
        }
        .trace-ev strong { color: var(--ink); }
        .result-actions { margin-top: 20px; }
        @media (max-width: 1280px) {
          .consult-layout { grid-template-columns: 1fr; }
        }
        @media (max-width: 900px) {
          .form-grid { grid-template-columns: 1fr; }
          .student-snapshot { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .symptom-row { flex-direction: column; }
          .symptom-control { width: 100%; }
          .symptom-control .select { max-width: none !important; width: 100%; }
        }
        @media (max-width: 520px) {
          .student-snapshot { grid-template-columns: 1fr 1fr; }
        }
      `}</style>
    </div>
  )
}
