import { useEffect, useState } from 'react'
import { IconPlus, IconTrash, IconX, IconShieldCheck } from '../components/Icons'
import { api } from '../lib/api'

const emptyForm = { name: '', email: '', password: '', role: 'Dosen Wali' }

export default function Users({ currentUser, onError, onSuccess }) {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api.users()
      .then((data) => { if (active) setUsers(data) })
      .catch((err) => { if (active) onError?.(err) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [onError])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const created = await api.createUser({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      })
      setUsers((prev) => [...prev, created])
      setModal(false)
      setForm(emptyForm)
      onSuccess?.('Akun pengguna berhasil ditambahkan')
    } catch (err) {
      onError?.(err)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) return
    try {
      await api.deleteUser(confirmDelete.id)
      setUsers((prev) => prev.filter((u) => u.id !== confirmDelete.id))
      setConfirmDelete(null)
      onSuccess?.('Akun pengguna dihapus')
    } catch (err) {
      onError?.(err)
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <p style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal-700)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            Keamanan & Akses
          </p>
          <h1 className="page-title">Manajemen Akun Pengguna</h1>
          <p className="page-desc">Kelola akun Admin / Pakar dan Dosen Wali yang dapat masuk ke sistem EduGuard.</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setForm(emptyForm); setModal(true) }}>
          <IconPlus width={16} height={16} />
          Tambah Akun
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Daftar Akun</h2>
            <p className="card-subtitle">{users.length} akun terdaftar</p>
          </div>
          <span className="badge badge-teal"><IconShieldCheck width={14} height={14} />bcrypt + JWT</span>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nama</th>
                <th>Email</th>
                <th>Peran</th>
                <th style={{ width: 90, textAlign: 'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5"><div className="empty-state"><p>Memuat akun...</p></div></td></tr>
              ) : users.map((u) => (
                <tr key={u.id}>
                  <td className="mono" style={{ color: 'var(--ink-muted)' }}>#{u.id}</td>
                  <td><span className="cell-primary">{u.name}</span></td>
                  <td style={{ color: 'var(--ink-muted)' }}>{u.email}</td>
                  <td>
                    <span className={`badge ${u.role === 'Admin / Pakar' ? 'badge-teal' : 'badge-neutral'}`}>
                      <span className="badge-dot" />
                      {u.role}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {u.id === currentUser?.id ? (
                      <span className="faint" style={{ fontSize: '0.72rem' }}>Akun aktif</span>
                    ) : (
                      <button className="icon-btn" aria-label={`Hapus ${u.email}`} onClick={() => setConfirmDelete(u)} style={{ color: '#B91C1C' }}>
                        <IconTrash width={16} height={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(false) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Tambah akun">
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Tambah Akun Pengguna</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 4 }}>Kata sandi otomatis di-hash dengan bcrypt sebelum disimpan.</p>
              </div>
              <button className="icon-btn" onClick={() => setModal(false)} aria-label="Tutup"><IconX width={18} height={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label className="field-label" htmlFor="u-name">Nama Lengkap</label>
                  <input id="u-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="Contoh: Budi Santoso, M.Kom." />
                </div>
                <div>
                  <label className="field-label" htmlFor="u-email">Email</label>
                  <input id="u-email" className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required placeholder="nama@kampus.ac.id" />
                </div>
                <div>
                  <label className="field-label" htmlFor="u-role">Peran</label>
                  <select id="u-role" className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    <option>Dosen Wali</option>
                    <option>Admin / Pakar</option>
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="u-pass">Kata Sandi (min. 6 karakter)</label>
                  <input id="u-pass" className="input" type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required placeholder="Masukkan kata sandi" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan Akun'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmDelete(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus akun" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Hapus Akun</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: 6, lineHeight: 1.7 }}>
                  Hapus akun <strong style={{ color: 'var(--ink)' }}>{confirmDelete.name}</strong> ({confirmDelete.email})?
                </p>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>Batal</button>
              <button className="btn btn-danger" onClick={handleDelete}>Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
