import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useCallback, useEffect, useState } from 'react'
import Layout from './layouts/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Consultation from './pages/Consultation'
import Students from './pages/Students'
import KnowledgeBase from './pages/KnowledgeBase'
import History from './pages/History'
import CloudStatus from './pages/CloudStatus'
import Users from './pages/Users'
import { api, getToken, setToken, ApiError } from './lib/api'

const AUTH_KEY = 'eduguard_auth'

function loadUser() {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function ProtectedRoute({ user, children }) {
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  return children
}

export default function App() {
  const [user, setUser] = useState(loadUser)
  const [students, setStudents] = useState([])
  const [symptoms, setSymptoms] = useState([])
  const [rules, setRules] = useState([])
  const [consultations, setConsultations] = useState([])
  const [backups, setBackups] = useState([])
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState(null) // {type:'error'|'success', text}
  const [apiOnline, setApiOnline] = useState(true)

  const showError = useCallback((err) => {
    const text = err instanceof ApiError ? err.message : 'Terjadi kesalahan yang tidak terduga'
    setNotice({ type: 'error', text })
  }, [])
  const showSuccess = useCallback((text) => setNotice({ type: 'success', text }), [])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setNotice(null)
    try {
      const [s, g, r, c, b, h] = await Promise.all([
        api.students(), api.symptoms(), api.rules(), api.consultations(), api.backups(), api.health(),
      ])
      setStudents(s)
      setSymptoms(g)
      setRules(r)
      setConsultations(c)
      setBackups(b)
      setApiOnline(h?.database === 'connected')
    } catch (err) {
      setApiOnline(false)
      showError(err)
    } finally {
      setLoading(false)
    }
  }, [showError])

  // Re-validate token & load real data on reload
  useEffect(() => {
    if (!getToken()) return
    let active = true
    api.me()
      .then((me) => {
        if (!active) return
        setUser(me)
        localStorage.setItem(AUTH_KEY, JSON.stringify(me))
        loadAll()
      })
      .catch(() => {
        if (!active) return
        setToken(null)
        setUser(null)
        localStorage.removeItem(AUTH_KEY)
      })
    return () => { active = false }
  }, [loadAll])

  const handleLogin = async (email, password) => {
    const res = await api.login(email, password)
    setToken(res.access_token)
    setUser(res.user)
    localStorage.setItem(AUTH_KEY, JSON.stringify(res.user))
    await loadAll()
  }

  const handleLogout = () => {
    setToken(null)
    setUser(null)
    localStorage.removeItem(AUTH_KEY)
    setNotice(null)
  }

  const stats = (() => {
    const latestByStudent = new Map()
    for (const c of consultations) {
      if (!latestByStudent.has(c.studentId)) latestByStudent.set(c.studentId, c)
    }
    const latest = Array.from(latestByStudent.values())
    return {
      totalStudents: students.length,
      evaluated: latest.length,
      tinggi: latest.filter((c) => c.risk === 'Tinggi').length,
      sedang: latest.filter((c) => c.risk === 'Sedang').length,
      rendah: latest.filter((c) => c.risk === 'Rendah').length,
      totalConsultations: consultations.length,
    }
  })()

  // --- CRUD wrappers backed by API ---
  const wrap = async (fn, successText) => {
    try {
      const result = await fn()
      if (successText) showSuccess(successText)
      return result
    } catch (err) {
      showError(err)
      throw err
    }
  }

  const handleCreateStudent = async (payload) => {
    const created = await wrap(() => api.createStudent(payload), 'Mahasiswa berhasil ditambahkan')
    setStudents((prev) => [created, ...prev])
  }
  const handleImportStudents = async (rows) => {
    const res = await wrap(
      () => api.importStudents(rows),
      null,
    )
    if (res?.students?.length) {
      setStudents((prev) => [...res.students, ...prev])
    }
    showSuccess(`Impor selesai: ${res.inserted_count} ditambahkan, ${res.skipped_count} dilewati`)
    return res
  }
  const handleUpdateStudent = async (id, payload) => {
    const updated = await wrap(() => api.updateStudent(id, payload), 'Data mahasiswa diperbarui')
    setStudents((prev) => prev.map((s) => (s.id === id ? updated : s)))
  }
  const handleDeleteStudent = async (id) => {
    await wrap(() => api.deleteStudent(id), 'Mahasiswa dihapus')
    setStudents((prev) => prev.filter((s) => s.id !== id))
  }
  const handleCreateBackup = async () => {
    const created = await wrap(() => api.createBackup(), 'Backup database berhasil dibuat')
    setBackups((prev) => [created, ...prev])
    return created
  }
  const handleBatchConsultations = async (items) => {
    const res = await wrap(() => api.batchConsultations(items), null)
    if (res?.consultations?.length) {
      setConsultations((prev) => [...res.consultations, ...prev])
    }
    showSuccess(`Evaluasi batch selesai: ${res.created_count} berhasil, ${res.skipped_count} dilewati`)
    return res
  }

  const handleAddSymptom = async (payload) => {
    const created = await wrap(() => api.createSymptom(payload), 'Gejala ditambahkan')
    setSymptoms((prev) => [...prev, created])
  }
  const handleUpdateSymptom = async (id, payload) => {
    const updated = await wrap(() => api.updateSymptom(id, payload), 'Gejala diperbarui')
    setSymptoms((prev) => prev.map((g) => (g.id === id ? updated : g)))
  }
  const handleDeleteSymptom = async (id) => {
    await wrap(() => api.deleteSymptom(id), 'Gejala dihapus')
    setSymptoms((prev) => prev.filter((g) => g.id !== id))
  }

  const handleAddRule = async (payload) => {
    const created = await wrap(() => api.createRule(payload), 'Aturan ditambahkan')
    setRules((prev) => [...prev, created])
  }
  const handleUpdateRule = async (id, payload) => {
    const updated = await wrap(() => api.updateRule(id, payload), 'Aturan diperbarui')
    setRules((prev) => prev.map((r) => (r.id === id ? updated : r)))
  }
  const handleDeleteRule = async (id) => {
    await wrap(() => api.deleteRule(id), 'Aturan dihapus')
    setRules((prev) => prev.filter((r) => r.id !== id))
  }

  const handleSaveConsultation = async (record) => {
    const saved = await wrap(() => api.createConsultation(record), 'Hasil diagnosa tersimpan ke riwayat')
    setConsultations((prev) => [saved, ...prev])
    return saved
  }

  return (
    <>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login onLogin={handleLogin} />} />
        <Route
          path="/"
          element={
            <ProtectedRoute user={user}>
              <Layout
                user={user}
                onLogout={handleLogout}
                notice={notice}
                onDismissNotice={() => setNotice(null)}
                apiOnline={apiOnline}
                loading={loading}
                onRefresh={loadAll}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard stats={stats} consultations={consultations} />} />
          <Route
            path="konsultasi"
            element={
              <Consultation
                students={students}
                symptoms={symptoms}
                onSave={handleSaveConsultation}
                onError={showError}
              />
            }
          />
          <Route
            path="mahasiswa"
            element={
              <Students
                students={students}
                canManage={user?.role === 'Admin / Pakar'}
                onAdd={handleCreateStudent}
                onImport={handleImportStudents}
                onUpdate={handleUpdateStudent}
                onDelete={handleDeleteStudent}
                onError={showError}
              />
            }
          />
          <Route
            path="basis-pengetahuan"
            element={
              <KnowledgeBase
                symptoms={symptoms}
                rules={rules}
                canManage={user?.role === 'Admin / Pakar'}
                onAddSymptom={handleAddSymptom}
                onUpdateSymptom={handleUpdateSymptom}
                onDeleteSymptom={handleDeleteSymptom}
                onAddRule={handleAddRule}
                onUpdateRule={handleUpdateRule}
                onDeleteRule={handleDeleteRule}
              />
            }
          />
          <Route
            path="riwayat"
            element={
              <History
                consultations={consultations}
                onBatchImport={handleBatchConsultations}
                onError={showError}
              />
            }
          />
          <Route
            path="infrastruktur"
            element={
              <CloudStatus
                backups={backups}
                canManage={user?.role === 'Admin / Pakar'}
                apiOnline={apiOnline}
                onRefresh={loadAll}
                onCreateBackup={handleCreateBackup}
                onSuccess={showSuccess}
                onError={showError}
              />
            }
          />
          <Route
            path="pengguna"
            element={
              user?.role === 'Admin / Pakar'
                ? <Users currentUser={user} onSuccess={showSuccess} onError={showError} />
                : <Navigate to="/" replace />
            }
          />
        </Route>
        <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
      </Routes>
    </>
  )
}
