import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IconShield, IconCheckCircle, IconBook, IconActivity, IconEye, IconEyeOff } from '../components/Icons'

const HIDE_DEMO_HINTS = import.meta.env.VITE_HIDE_DEMO_HINTS === 'true'

export default function Login({ onLogin }) {
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname || '/'

  const [email, setEmail] = useState(HIDE_DEMO_HINTS ? '' : 'rina.wulandari@kampus.ac.id')
  const [password, setPassword] = useState(HIDE_DEMO_HINTS ? '' : 'dosen123')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await onLogin(email.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err?.message || 'Login gagal. Periksa koneksi ke server API.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-brand">
        <div className="login-brand-logo">
          <div className="login-brand-mark">
            <IconShield width={24} height={24} />
          </div>
          <div>
            <p className="login-brand-name">EduGuard</p>
            <p className="login-brand-sub">Academic Risk Early Warning System</p>
          </div>
        </div>

        <div className="login-hero">
          <h1>Deteksi risiko akademik lebih awal, tindak lanjut lebih tepat.</h1>
          <p>
            EduGuard membantu dosen wali mengidentifikasi mahasiswa yang membutuhkan perhatian
            melalui mesin inferensi Forward Chaining dan Certainty Factor yang transparan dan dapat diaudit.
          </p>
        </div>

        <div className="login-features">
          <div className="login-feature">
            <div className="login-feature-icon"><IconActivity width={18} height={18} /></div>
            <div>
              <h4>Diagnosis Transparan</h4>
              <p>Setiap hasil menampilkan jejak aturan (rule trace) dan nilai keyakinan (CF) yang bisa diaudit.</p>
            </div>
          </div>
          <div className="login-feature">
            <div className="login-feature-icon"><IconBook width={18} height={18} /></div>
            <div>
              <h4>Basis Pengetahuan Terkelola</h4>
              <p>Gejala, bobot pakar, dan aturan IF-THEN dapat diperbarui tanpa mengubah logika program.</p>
            </div>
          </div>
          <div className="login-feature">
            <div className="login-feature-icon"><IconCheckCircle width={18} height={18} /></div>
            <div>
              <h4>Siap untuk Cloud Deployment</h4>
              <p>Dirancang untuk arsitektur container dengan pemisahan layanan aplikasi dan basis data cloud.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="login-form-side">
        <div className="login-form-wrap">
          <div className="login-form-header">
            <p style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--teal-700)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
              Masuk ke Sistem
            </p>
            <h2>Selamat datang kembali</h2>
            <p>Masuk untuk memantau risiko akademik mahasiswa dan menjalankan evaluasi berbasis aturan pakar.</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            {error && <div className="login-error" role="alert">{error}</div>}

            <div>
              <label className="field-label" htmlFor="email">Email</label>
              <input
                id="email"
                className="input"
                type="email"
                autoComplete="email"
                placeholder="nama@kampus.ac.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="field-label" htmlFor="password">Kata sandi</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingRight: 44 }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="icon-btn"
                  style={{
                    position: 'absolute',
                    right: 4,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    width: 36,
                    height: 36,
                  }}
                >
                  {showPassword ? <IconEyeOff width={18} height={18} /> : <IconEye width={18} height={18} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', minHeight: 46 }} disabled={loading}>
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          {!HIDE_DEMO_HINTS && (
            <div className="login-demo">
              <p className="login-demo-title">Akun Seeded di Database</p>
              <div className="login-demo-row">
                <span>Dosen Wali</span>
                <span>rina.wulandari@kampus.ac.id / dosen123</span>
              </div>
              <div className="login-demo-row">
                <span>Admin / Pakar</span>
                <span>admin@kampus.ac.id / admin123</span>
              </div>
            </div>
          )}

          <p className="login-footer-note">
            Autentikasi memakai JWT dan kata sandi ter-hash (bcrypt). Data diambil langsung dari database.
          </p>
        </div>
      </div>
    </div>
  )
}
