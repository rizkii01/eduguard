import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts'
import { IconUsers, IconAlert, IconCheckCircle, IconClipboard, IconChevronRight, IconActivity } from '../components/Icons'

function RiskBadge({ level }) {
  const cls = level === 'Tinggi' ? 'badge-risk-tinggi' : level === 'Sedang' ? 'badge-risk-sedang' : 'badge-risk-rendah'
  return (
    <span className={`badge ${cls}`}>
      <span className="badge-dot" />
      {level}
    </span>
  )
}

function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Dashboard({ stats, consultations }) {
  const priorityCases = useMemo(() => {
    // latest per student, only Sedang/Tinggi, sorted
    const latest = new Map()
    for (const c of consultations) {
      if (!latest.has(c.studentId)) latest.set(c.studentId, c)
    }
    return Array.from(latest.values())
      .filter((c) => c.risk === 'Tinggi' || c.risk === 'Sedang')
      .sort((a, b) => {
        const p = { Tinggi: 2, Sedang: 1, Rendah: 0 }
        if (p[b.risk] !== p[a.risk]) return p[b.risk] - p[a.risk]
        return b.cf - a.cf
      })
      .slice(0, 5)
  }, [consultations])

  const recent = useMemo(() => consultations.slice(0, 6), [consultations])

  const distribution = useMemo(() => {
    const latest = new Map()
    for (const c of consultations) {
      if (!latest.has(c.studentId)) latest.set(c.studentId, c)
    }
    const vals = Array.from(latest.values())
    return [
      { name: 'Rendah', value: vals.filter((v) => v.risk === 'Rendah').length, color: '#16A34A' },
      { name: 'Sedang', value: vals.filter((v) => v.risk === 'Sedang').length, color: '#D97706' },
      { name: 'Tinggi', value: vals.filter((v) => v.risk === 'Tinggi').length, color: '#DC2626' },
    ]
  }, [consultations])

  const [recentMonths] = useState(() => {
    const now = new Date()
    const months = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        bulan: d.toLocaleDateString('id-ID', { month: 'short' }),
      })
    }
    return months
  })

  const monthlyTrend = useMemo(() => {
    const months = recentMonths.map((m) => ({ ...m, Rendah: 0, Sedang: 0, Tinggi: 0 }))
    for (const c of consultations) {
      const key = String(c.date || '').slice(0, 7)
      const bucket = months.find((m) => m.key === key)
      if (bucket && bucket[c.risk] !== undefined) bucket[c.risk] += 1
    }
    return months
  }, [consultations, recentMonths])

  return (
    <div>
      <div className="page-header">
        <div>
          <p style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal-700)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            Ringkasan
          </p>
          <h1 className="page-title">Dashboard Risiko Akademik</h1>
          <p className="page-desc">
            Pantau distribusi risiko mahasiswa bimbingan dan tindak lanjuti kasus prioritas berdasarkan hasil inferensi terbaru.
          </p>
        </div>
        <Link to="/konsultasi" className="btn btn-primary">
          <IconClipboard width={16} height={16} />
          Evaluasi Mahasiswa
        </Link>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total Mahasiswa</span>
            <div className="stat-icon teal"><IconUsers width={18} height={18} /></div>
          </div>
          <div className="stat-value">{stats.totalStudents}</div>
          <div className="stat-meta">Terdaftar pada sistem</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Risiko Tinggi</span>
            <div className="stat-icon rose"><IconAlert width={18} height={18} /></div>
          </div>
          <div className="stat-value" style={{ color: '#B91C1C' }}>{stats.tinggi}</div>
          <div className="stat-meta"><span className="up">Perlu intervensi</span> segera</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Risiko Sedang</span>
            <div className="stat-icon amber"><IconActivity width={18} height={18} /></div>
          </div>
          <div className="stat-value" style={{ color: '#B45309' }}>{stats.sedang}</div>
          <div className="stat-meta">Perlu pemantauan rutin</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Risiko Rendah</span>
            <div className="stat-icon green"><IconCheckCircle width={18} height={18} /></div>
          </div>
          <div className="stat-value" style={{ color: '#15803D' }}>{stats.rendah}</div>
          <div className="stat-meta">Kondisi relatif aman</div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="card dashboard-chart-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Tren Risiko per Bulan</h2>
              <p className="card-subtitle">Jumlah mahasiswa berdasarkan level risiko (6 bulan terakhir)</p>
            </div>
            <span className="badge badge-teal">Data dari database</span>
          </div>
          <div className="card-body" style={{ padding: '18px 12px 10px 4px' }}>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={monthlyTrend} margin={{ top: 10, right: 20, left: 0, bottom: 0 }} barCategoryGap="20%">
                  <CartesianGrid strokeDasharray="4 4" stroke="#E6EEEE" vertical={false} />
                  <XAxis dataKey="bulan" tick={{ fontSize: 12, fill: '#6B7F7D' }} axisLine={{ stroke: '#D9E7E5' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#6B7F7D' }} axisLine={false} tickLine={false} allowDecimals={false} width={36} />
                  <Tooltip
                    cursor={{ fill: '#F6FAF9' }}
                    contentStyle={{ borderRadius: 10, border: '1px solid #D9E7E5', boxShadow: '0 6px 16px rgba(15,31,30,0.06)', fontSize: 12 }}
                  />
                  <Bar dataKey="Rendah" stackId="a" fill="#86D9A4" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Sedang" stackId="a" fill="#F3C969" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Tinggi" stackId="a" fill="#F08A8A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="chart-legend">
              <span className="chart-legend-item"><span className="swatch" style={{ background: '#86D9A4' }} />Rendah</span>
              <span className="chart-legend-item"><span className="swatch" style={{ background: '#F3C969' }} />Sedang</span>
              <span className="chart-legend-item"><span className="swatch" style={{ background: '#F08A8A' }} />Tinggi</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Distribusi Risiko Saat Ini</h2>
              <p className="card-subtitle">Berdasarkan evaluasi terakhir per mahasiswa</p>
            </div>
          </div>
          <div className="card-body">
            <div style={{ width: '100%', height: 240, position: 'relative' }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={distribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={68}
                    outerRadius={96}
                    paddingAngle={3}
                    stroke="#FFFFFF"
                    strokeWidth={3}
                  >
                    {distribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #D9E7E5', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <span className="donut-center-value">{stats.evaluated}</span>
                <span className="donut-center-label">Dievaluasi</span>
              </div>
            </div>
            <div className="dist-list">
              {distribution.map((d) => (
                <div className="dist-row" key={d.name}>
                  <span className="dist-name"><span className="swatch" style={{ background: d.color }} />{d.name}</span>
                  <span className="dist-val">{d.value} mahasiswa</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="dashboard-grid-bottom">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Kasus Prioritas</h2>
              <p className="card-subtitle">Mahasiswa dengan risiko Sedang/Tinggi yang perlu tindak lanjut</p>
            </div>
            <Link to="/riwayat" className="btn btn-ghost btn-sm">
              Lihat semua <IconChevronRight width={14} height={14} />
            </Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Mahasiswa</th>
                  <th>Risiko</th>
                  <th>CF</th>
                  <th>Rule Terpicu</th>
                  <th>Tanggal</th>
                  <th>Rekomendasi Singkat</th>
                </tr>
              </thead>
              <tbody>
                {priorityCases.length === 0 ? (
                  <tr><td colSpan="6"><div className="empty-state"><p>Tidak ada kasus prioritas saat ini.</p></div></td></tr>
                ) : (
                  priorityCases.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div className="cell-primary">{c.studentName}</div>
                        <div className="cell-secondary">{c.nim}</div>
                      </td>
                      <td><RiskBadge level={c.risk} /></td>
                      <td className="mono" style={{ fontWeight: 600 }}>{Math.round(c.cf * 100)}%</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {c.triggered.length ? c.triggered.map((r) => (
                            <span key={r} className="badge badge-neutral" style={{ fontSize: '0.65rem' }}>{r}</span>
                          )) : <span className="faint">-</span>}
                        </div>
                      </td>
                      <td style={{ color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>{formatDate(c.date)}</td>
                      <td style={{ color: 'var(--ink-muted)', minWidth: 260, maxWidth: 360 }}>
                        <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{c.recommendation}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Aktivitas Terbaru</h2>
              <p className="card-subtitle">Evaluasi yang baru saja dilakukan</p>
            </div>
          </div>
          <div className="activity-list">
            {recent.map((c) => (
              <div className="activity-item" key={c.id}>
                <div className={`activity-dot ${c.risk === 'Tinggi' ? 'rose' : c.risk === 'Sedang' ? 'amber' : 'green'}`} />
                <div className="activity-main">
                  <p className="activity-title">{c.studentName} <span className="activity-id">{c.id}</span></p>
                  <p className="activity-meta">{c.risk} · CF {Math.round(c.cf * 100)}% · {formatDate(c.date)}</p>
                </div>
                <RiskBadge level={c.risk} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        .dashboard-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr);
          gap: 20px;
          margin-bottom: 20px;
        }
        .dashboard-grid-bottom {
          display: grid;
          grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr);
          gap: 20px;
        }
        .chart-legend {
          display: flex;
          gap: 18px;
          padding: 8px 16px 4px;
          flex-wrap: wrap;
        }
        .chart-legend-item, .dist-name {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 0.76rem;
          color: var(--ink-muted);
        }
        .swatch { width: 10px; height: 10px; border-radius: 3px; flex-shrink: 0; }
        .donut-center {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          padding-bottom: 6px;
        }
        .donut-center-value { font-size: 1.7rem; font-weight: 800; color: var(--ink); line-height: 1; }
        .donut-center-label { font-size: 0.72rem; color: var(--ink-faint); margin-top: 5px; }
        .dist-list { display: flex; flex-direction: column; gap: 10px; margin-top: 8px; padding-top: 16px; border-top: 1px solid var(--line-light); }
        .dist-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .dist-val { font-size: 0.8rem; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
        .activity-list { padding: 8px 0; }
        .activity-item {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          padding: 14px 22px;
          border-bottom: 1px solid var(--line-light);
        }
        .activity-item:last-child { border-bottom: none; }
        .activity-dot {
          width: 9px; height: 9px; border-radius: 50%; margin-top: 6px; flex-shrink: 0;
        }
        .activity-dot.rose { background: #DC2626; box-shadow: 0 0 0 3px #FEE2E2; }
        .activity-dot.amber { background: #D97706; box-shadow: 0 0 0 3px #FEF3C7; }
        .activity-dot.green { background: #16A34A; box-shadow: 0 0 0 3px #DCFCE7; }
        .activity-main { flex: 1; min-width: 0; }
        .activity-title { font-size: 0.84rem; font-weight: 600; color: var(--ink); }
        .activity-id { color: var(--ink-faint); font-weight: 500; margin-left: 6px; font-size: 0.75rem; }
        .activity-meta { font-size: 0.74rem; color: var(--ink-muted); margin-top: 3px; }
        @media (max-width: 1280px) {
          .dashboard-grid, .dashboard-grid-bottom { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  )
}
