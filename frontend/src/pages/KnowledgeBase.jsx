import { useMemo, useState } from 'react'
import { IconPlus, IconEdit, IconTrash, IconX, IconBook, IconInfo } from '../components/Icons'

function RiskBadge({ level }) {
  const cls = level === 'Tinggi' ? 'badge-risk-tinggi' : level === 'Sedang' ? 'badge-risk-sedang' : 'badge-risk-rendah'
  return <span className={`badge ${cls}`}><span className="badge-dot" />{level}</span>
}

const emptySymptom = { code: '', description: '', category: 'Nilai', expertCf: 0.7, impact: 'Sedang' }
const emptyRule = { code: '', conditions: '', conclusion: 'Sedang', baseCf: 0.7, recommendation: '' }

export default function KnowledgeBase({
  symptoms, rules, canManage = true,
  onAddSymptom, onUpdateSymptom, onDeleteSymptom,
  onAddRule, onUpdateRule, onDeleteRule,
}) {
  const [tab, setTab] = useState('symptoms')
  const [symptomModal, setSymptomModal] = useState(null)
  const [ruleModal, setRuleModal] = useState(null)
  const [symptomForm, setSymptomForm] = useState(emptySymptom)
  const [ruleForm, setRuleForm] = useState(emptyRule)
  const [confirm, setConfirm] = useState(null) // {type:'symptom'|'rule', item}

  const symptomByCode = useMemo(() => new Map(symptoms.map((s) => [s.code, s])), [symptoms])

  const openAddSymptom = () => { setSymptomForm({ ...emptySymptom }); setSymptomModal({ mode: 'add' }) }
  const openEditSymptom = (s) => { setSymptomForm({ code: s.code, description: s.description, category: s.category, expertCf: s.expertCf, impact: s.impact }); setSymptomModal({ mode: 'edit', data: s }) }
  const saveSymptom = async (e) => {
    e.preventDefault()
    const payload = { code: symptomForm.code.trim().toUpperCase(), description: symptomForm.description.trim(), category: symptomForm.category, expertCf: Number(symptomForm.expertCf), impact: symptomForm.impact }
    try {
      if (symptomModal.mode === 'edit') await onUpdateSymptom(symptomModal.data.id, payload)
      else await onAddSymptom(payload)
      setSymptomModal(null)
    } catch { /* error shown by App */ }
  }

  const openAddRule = () => { setRuleForm({ ...emptyRule }); setRuleModal({ mode: 'add' }) }
  const openEditRule = (r) => { setRuleForm({ code: r.code, conditions: r.conditions.join(', '), conclusion: r.conclusion, baseCf: r.baseCf, recommendation: r.recommendation }); setRuleModal({ mode: 'edit', data: r }) }
  const saveRule = async (e) => {
    e.preventDefault()
    const conditions = ruleForm.conditions.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean)
    const payload = { code: ruleForm.code.trim().toUpperCase(), conditions, conclusion: ruleForm.conclusion, baseCf: Number(ruleForm.baseCf), recommendation: ruleForm.recommendation.trim() }
    try {
      if (ruleModal.mode === 'edit') await onUpdateRule(ruleModal.data.id, payload)
      else await onAddRule(payload)
      setRuleModal(null)
    } catch { /* error shown by App */ }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <p style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal-700)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            Knowledge Base
          </p>
          <h1 className="page-title">Basis Pengetahuan</h1>
          <p className="page-desc">
            Kelola gejala, bobot CF pakar, dan aturan produksi IF-THEN yang digunakan oleh mesin inferensi Forward Chaining.
          </p>
        </div>
        {canManage && (
          <button className="btn btn-primary" onClick={tab === 'symptoms' ? openAddSymptom : openAddRule}>
            <IconPlus width={16} height={16} />
            {tab === 'symptoms' ? 'Tambah Gejala' : 'Tambah Aturan'}
          </button>
        )}
      </div>

      <div className="kb-tabs">
        <button className={`kb-tab ${tab === 'symptoms' ? 'active' : ''}`} onClick={() => setTab('symptoms')}>
          <IconBook width={16} height={16} />
          Gejala / Indikator
          <span className="kb-tab-count">{symptoms.length}</span>
        </button>
        <button className={`kb-tab ${tab === 'rules' ? 'active' : ''}`} onClick={() => setTab('rules')}>
          <IconInfo width={16} height={16} />
          Aturan Produksi (IF-THEN)
          <span className="kb-tab-count">{rules.length}</span>
        </button>
      </div>

      {tab === 'symptoms' ? (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Daftar Gejala Akademik</h2>
              <p className="card-subtitle">Setiap gejala memiliki bobot CF pakar yang digunakan dalam perhitungan keyakinan.</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Deskripsi Gejala</th>
                  <th>Kategori</th>
                  <th>CF Pakar</th>
                  <th>Dampak</th>
                  <th style={{ width: 100, textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {symptoms.map((s) => (
                  <tr key={s.id}>
                    <td><span className="badge badge-teal">{s.code}</span></td>
                    <td style={{ minWidth: 320 }}><span className="cell-primary" style={{ fontWeight: 500 }}>{s.description}</span></td>
                    <td><span className="badge badge-neutral">{s.category}</span></td>
                    <td className="mono" style={{ fontWeight: 700 }}>{Number(s.expertCf).toFixed(2)}</td>
                    <td style={{ color: 'var(--ink-muted)', fontSize: '0.8rem' }}>{s.impact}</td>
                    <td>
                      {canManage ? (
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                          <button className="icon-btn" aria-label={`Edit ${s.code}`} onClick={() => openEditSymptom(s)}><IconEdit width={16} height={16} /></button>
                          <button className="icon-btn" aria-label={`Hapus ${s.code}`} onClick={() => setConfirm({ type: 'symptom', item: s })} style={{ color: '#B91C1C' }}><IconTrash width={16} height={16} /></button>
                        </div>
                      ) : <span className="faint" style={{ fontSize: '0.75rem' }}>Lihat saja</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Daftar Aturan Produksi</h2>
              <p className="card-subtitle">Aturan IF-THEN yang dipakai mesin Forward Chaining untuk menyimpulkan tingkat risiko.</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Kondisi (IF)</th>
                  <th>Kesimpulan</th>
                  <th>CF Rule</th>
                  <th>Rekomendasi</th>
                  <th style={{ width: 100, textAlign: 'right' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td><span className="badge badge-teal">{r.code}</span></td>
                    <td style={{ minWidth: 220 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        {r.conditions.map((c, i) => (
                          <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span className="badge badge-neutral" title={symptomByCode.get(c)?.description || c}>{c}</span>
                            {i < r.conditions.length - 1 && <span style={{ fontSize: '0.65rem', color: 'var(--ink-faint)', fontWeight: 700 }}>AND</span>}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td><RiskBadge level={r.conclusion} /></td>
                    <td className="mono" style={{ fontWeight: 700 }}>{Number(r.baseCf).toFixed(2)}</td>
                    <td style={{ minWidth: 280, color: 'var(--ink-muted)', lineHeight: 1.7 }}>
                      <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{r.recommendation}</span>
                    </td>
                    <td>
                      {canManage ? (
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                          <button className="icon-btn" aria-label={`Edit ${r.code}`} onClick={() => openEditRule(r)}><IconEdit width={16} height={16} /></button>
                          <button className="icon-btn" aria-label={`Hapus ${r.code}`} onClick={() => setConfirm({ type: 'rule', item: r })} style={{ color: '#B91C1C' }}><IconTrash width={16} height={16} /></button>
                        </div>
                      ) : <span className="faint" style={{ fontSize: '0.75rem' }}>Lihat saja</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {symptomModal && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setSymptomModal(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Form gejala">
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{symptomModal.mode === 'add' ? 'Tambah Gejala' : 'Edit Gejala'}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 4 }}>Definisikan indikator akademik dan bobot CF pakar.</p>
              </div>
              <button className="icon-btn" onClick={() => setSymptomModal(null)} aria-label="Tutup"><IconX width={18} height={18} /></button>
            </div>
            <form onSubmit={saveSymptom}>
              <div className="modal-body">
                <div className="form-grid-2">
                  <div>
                    <label className="field-label" htmlFor="g-code">Kode Gejala</label>
                    <input id="g-code" className="input" value={symptomForm.code} onChange={(e) => setSymptomForm({ ...symptomForm, code: e.target.value })} placeholder="Contoh: G11" required disabled={symptomModal.mode === 'edit'} />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="g-cat">Kategori</label>
                    <select id="g-cat" className="select" value={symptomForm.category} onChange={(e) => setSymptomForm({ ...symptomForm, category: e.target.value })}>
                      <option>Nilai</option>
                      <option>Presensi</option>
                      <option>Kedisiplinan</option>
                      <option>Status</option>
                      <option>Beban Studi</option>
                      <option>Partisipasi</option>
                    </select>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="field-label" htmlFor="g-desc">Deskripsi Gejala</label>
                    <textarea id="g-desc" className="textarea" value={symptomForm.description} onChange={(e) => setSymptomForm({ ...symptomForm, description: e.target.value })} placeholder="Jelaskan indikator akademik secara terukur..." required />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="g-cf">CF Pakar (0 - 1)</label>
                    <input id="g-cf" className="input" type="number" min="0" max="1" step="0.05" value={symptomForm.expertCf} onChange={(e) => setSymptomForm({ ...symptomForm, expertCf: e.target.value })} required />
                    <p className="field-hint">Contoh: 0.80 = sangat berpengaruh.</p>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="g-impact">Dampak Risiko</label>
                    <select id="g-impact" className="select" value={symptomForm.impact} onChange={(e) => setSymptomForm({ ...symptomForm, impact: e.target.value })}>
                      <option>Rendah</option>
                      <option>Rendah-Sedang</option>
                      <option>Sedang</option>
                      <option>Sedang-Tinggi</option>
                      <option>Tinggi</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setSymptomModal(null)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {ruleModal && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setRuleModal(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Form aturan" style={{ maxWidth: 720 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">{ruleModal.mode === 'add' ? 'Tambah Aturan Produksi' : 'Edit Aturan Produksi'}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 4 }}>Format: IF kondisi (kode gejala) THEN kesimpulan risiko.</p>
              </div>
              <button className="icon-btn" onClick={() => setRuleModal(null)} aria-label="Tutup"><IconX width={18} height={18} /></button>
            </div>
            <form onSubmit={saveRule}>
              <div className="modal-body">
                <div className="form-grid-2">
                  <div>
                    <label className="field-label" htmlFor="r-code">Kode Aturan</label>
                    <input id="r-code" className="input" value={ruleForm.code} onChange={(e) => setRuleForm({ ...ruleForm, code: e.target.value })} placeholder="Contoh: R11" required disabled={ruleModal.mode === 'edit'} />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="r-cf">CF Rule (0 - 1)</label>
                    <input id="r-cf" className="input" type="number" min="0" max="1" step="0.05" value={ruleForm.baseCf} onChange={(e) => setRuleForm({ ...ruleForm, baseCf: e.target.value })} required />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="field-label" htmlFor="r-cond">Kondisi (IF) — kode gejala dipisah koma</label>
                    <input id="r-cond" className="input" value={ruleForm.conditions} onChange={(e) => setRuleForm({ ...ruleForm, conditions: e.target.value })} placeholder="Contoh: G01, G03, G09" required />
                    <p className="field-hint">Gunakan kode gejala yang ada. Contoh: G01, G03</p>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="r-conc">Kesimpulan (THEN)</label>
                    <select id="r-conc" className="select" value={ruleForm.conclusion} onChange={(e) => setRuleForm({ ...ruleForm, conclusion: e.target.value })}>
                      <option>Rendah</option>
                      <option>Sedang</option>
                      <option>Tinggi</option>
                    </select>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label className="field-label" htmlFor="r-rec">Rekomendasi Tindak Lanjut</label>
                    <textarea id="r-rec" className="textarea" value={ruleForm.recommendation} onChange={(e) => setRuleForm({ ...ruleForm, recommendation: e.target.value })} placeholder="Tuliskan rekomendasi yang dapat ditindaklanjuti dosen wali..." required />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setRuleModal(null)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan Aturan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirm && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirm(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Hapus {confirm.type === 'symptom' ? 'Gejala' : 'Aturan'}</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: 6, lineHeight: 1.7 }}>
                  Hapus <strong style={{ color: 'var(--ink)' }}>{confirm.item.code}</strong>? Perubahan ini akan langsung memengaruhi hasil inferensi berikutnya.
                </p>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setConfirm(null)}>Batal</button>
              <button className="btn btn-danger" onClick={async () => {
                try {
                  if (confirm.type === 'symptom') await onDeleteSymptom(confirm.item.id)
                  else await onDeleteRule(confirm.item.id)
                  setConfirm(null)
                } catch { /* handled */ }
              }}>Hapus</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .kb-tabs {
          display: inline-flex;
          gap: 6px;
          padding: 5px;
          background: #EDF4F3;
          border: 1px solid #D7E7E5;
          border-radius: 12px;
          margin-bottom: 20px;
          flex-wrap: wrap;
        }
        .kb-tab {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 16px;
          border-radius: 8px;
          font-size: 0.84rem;
          font-weight: 600;
          color: var(--ink-muted);
          border: none;
          background: transparent;
          cursor: pointer;
          font-family: inherit;
        }
        .kb-tab:hover { color: var(--ink); background: rgba(255,255,255,0.6); }
        .kb-tab.active { background: var(--surface); color: var(--teal-800); box-shadow: var(--shadow); }
        .kb-tab-count {
          font-size: 0.68rem;
          padding: 2px 7px;
          border-radius: 999px;
          background: #E6EEED;
          color: var(--ink-muted);
          font-weight: 700;
        }
        .kb-tab.active .kb-tab-count { background: #DDF3EF; color: var(--teal-800); }
        .form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        @media (max-width: 720px) { .form-grid-2 { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  )
}
