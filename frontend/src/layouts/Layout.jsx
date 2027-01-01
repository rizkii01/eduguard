import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useMemo, useState } from 'react'
import {
  IconLayout, IconClipboard, IconUsers, IconBook, IconHistory, IconServer,
  IconLogout, IconShield, IconMenu, IconSearch, IconX, IconCheckCircle, IconAlert, IconShieldCheck,
} from '../components/Icons'

const baseNavItems = [
  { to: '/', label: 'Dashboard', icon: IconLayout, end: true },
  { to: '/konsultasi', label: 'Konsultasi & Deteksi', icon: IconClipboard },
  { to: '/mahasiswa', label: 'Data Mahasiswa', icon: IconUsers },
  { to: '/basis-pengetahuan', label: 'Basis Pengetahuan', icon: IconBook },
  { to: '/riwayat', label: 'Riwayat Evaluasi', icon: IconHistory },
  { to: '/infrastruktur', label: 'Status Infrastruktur', icon: IconServer },
]

const titles = {
  '/': 'Dashboard',
  '/konsultasi': 'Konsultasi & Deteksi Risiko',
  '/mahasiswa': 'Data Mahasiswa',
  '/basis-pengetahuan': 'Basis Pengetahuan',
  '/riwayat': 'Riwayat Evaluasi',
  '/infrastruktur': 'Status & Infrastruktur Cloud',
  '/pengguna': 'Manajemen Akun Pengguna',
}

export default function Layout({ user, onLogout, notice, onDismissNotice, apiOnline, loading, onRefresh }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const navItems = useMemo(() => (
    user?.role === 'Admin / Pakar'
      ? [...baseNavItems, { to: '/pengguna', label: 'Manajemen Akun', icon: IconShieldCheck }]
      : baseNavItems
  ), [user?.role])

  const pageTitle = useMemo(() => titles[location.pathname] || 'EduGuard', [location.pathname])

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <IconShield width={22} height={22} />
          </div>
          <div className="brand-text">
            <span className="brand-name">EduGuard</span>
            <span className="brand-tag">Academic Risk System</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Navigasi utama">
          <p className="nav-section-label">Menu Utama</p>
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                <Icon width={19} height={19} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-foot">
          <div className="env-pill">
            <span className={`env-dot ${apiOnline ? '' : 'offline'}`} />
            <div>
              <p className="env-label">{apiOnline ? 'API & DB Terhubung' : 'API Tidak Terhubung'}</p>
              <p className="env-sub">{apiOnline ? 'Data tersimpan di database' : 'Periksa backend / DATABASE_URL'}</p>
            </div>
          </div>
          <button className="nav-item logout-btn" onClick={onLogout}>
            <IconLogout width={19} height={19} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {mobileOpen && <button className="sidebar-overlay" aria-label="Tutup menu" onClick={() => setMobileOpen(false)} />}

      <div className="main-wrap">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn mobile-menu-btn" onClick={() => setMobileOpen(true)} aria-label="Buka menu">
              <IconMenu width={20} height={20} />
            </button>
            <div className="topbar-breadcrumb">
              <span className="topbar-breadcrumb-root">EduGuard</span>
              <span className="topbar-breadcrumb-sep">/</span>
              <span className="topbar-breadcrumb-current">{pageTitle}</span>
            </div>
          </div>
          <div className="topbar-right">
            <div className="topbar-search" aria-hidden="true">
              <IconSearch width={16} height={16} />
              <span>Cari mahasiswa atau riwayat...</span>
            </div>
            <button className="icon-btn" onClick={onRefresh} aria-label="Muat ulang data" title="Muat ulang data">
              <IconHistory width={18} height={18} style={loading ? { animation: 'spin 1s linear infinite' } : undefined} />
            </button>
            <button className="icon-btn notif-btn" aria-label="Status koneksi" title={apiOnline ? 'API terhubung' : 'API terputus'}>
              {apiOnline ? <IconCheckCircle width={19} height={19} style={{ color: '#16A34A' }} /> : <IconAlert width={19} height={19} style={{ color: '#DC2626' }} />}
            </button>
            <div className="topbar-user">
              <div className="avatar">{user?.initials || 'U'}</div>
              <div className="topbar-user-meta">
                <p className="topbar-user-name">{user?.name || 'Pengguna'}</p>
                <p className="topbar-user-role">{user?.role || 'Dosen Wali'}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="content">
          {notice && (
            <div className={`app-notice ${notice.type}`} role="alert">
              {notice.type === 'error' ? <IconAlert width={18} height={18} /> : <IconCheckCircle width={18} height={18} />}
              <span style={{ flex: 1 }}>{notice.text}</span>
              <button className="icon-btn" onClick={onDismissNotice} aria-label="Tutup pemberitahuan" style={{ width: 28, height: 28 }}>
                <IconX width={15} height={15} />
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      <style>{`
        .app-shell {
          display: flex;
          min-height: 100vh;
          background: var(--bg);
        }
        .sidebar {
          width: 272px;
          background: #FBFDFD;
          border-right: 1px solid var(--line);
          display: flex;
          flex-direction: column;
          padding: 24px 16px 20px;
          position: sticky;
          top: 0;
          align-self: flex-start;
          min-height: 100vh;
          flex-shrink: 0;
          z-index: 40;
        }
        .sidebar-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 6px 8px 24px;
          margin-bottom: 8px;
          border-bottom: 1px solid var(--line-light);
        }
        .brand-mark {
          width: 42px; height: 42px;
          background: linear-gradient(160deg, #0F766E, #0D9488);
          color: #ECFDFB;
          border-radius: 12px;
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 4px 10px rgba(15, 118, 110, 0.2);
          flex-shrink: 0;
        }
        .brand-name {
          display: block;
          font-size: 1.2rem;
          font-weight: 800;
          color: var(--ink);
          letter-spacing: -0.01em;
          line-height: 1.2;
        }
        .brand-tag {
          display: block;
          font-size: 0.68rem;
          color: var(--ink-faint);
          margin-top: 3px;
          letter-spacing: 0.02em;
        }
        .sidebar-nav { padding: 20px 0; flex: 1; }
        .nav-section-label {
          font-size: 0.67rem;
          font-weight: 700;
          color: #7A8E8C;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          padding: 0 12px;
          margin-bottom: 10px;
        }
        .nav-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 11px 12px;
          border-radius: 10px;
          color: var(--ink-muted);
          font-size: 0.86rem;
          font-weight: 500;
          transition: all var(--transition);
          margin-bottom: 2px;
          width: 100%;
          text-align: left;
        }
        .nav-item:hover { background: #F0F7F6; color: var(--ink); }
        .nav-item.active {
          background: #ECF9F7;
          color: var(--teal-800);
          font-weight: 600;
          box-shadow: inset 3px 0 0 var(--teal-700);
        }
        .nav-item.active svg { color: var(--teal-700); }
        .sidebar-foot { margin-top: auto; padding-top: 16px; border-top: 1px solid var(--line-light); display: flex; flex-direction: column; gap: 10px; }
        .env-pill {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 12px 12px;
          background: #F5FAF9;
          border: 1px solid var(--line-light);
          border-radius: 10px;
        }
        .env-dot {
          width: 8px; height: 8px;
          background: #22C55E;
          border-radius: 50%;
          margin-top: 5px;
          flex-shrink: 0;
          box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.12);
        }
        .env-dot.offline { background: #DC2626; box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.12); }
        .app-notice {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 12px 16px;
          border-radius: 10px;
          font-size: 0.84rem;
          line-height: 1.6;
          margin-bottom: 22px;
          border: 1px solid;
        }
        .app-notice.error { background: #FEF2F2; border-color: #FECACA; color: #B91C1C; }
        .app-notice.success { background: #F0FDF4; border-color: #BBF7D0; color: #15803D; }
        .app-notice svg { flex-shrink: 0; margin-top: 2px; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .env-label { font-size: 0.75rem; font-weight: 600; color: var(--ink); }
        .env-sub { font-size: 0.68rem; color: var(--ink-faint); margin-top: 2px; }
        .logout-btn { color: #7A5A5A; }
        .logout-btn:hover { background: #FEF7F7; color: #B91C1C; }

        .main-wrap { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .topbar {
          height: 68px;
          background: rgba(251, 253, 253, 0.92);
          border-bottom: 1px solid var(--line);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 0 28px;
          position: sticky;
          top: 0;
          z-index: 20;
          backdrop-filter: blur(8px);
        }
        .topbar-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
        .mobile-menu-btn { display: none; }
        .topbar-breadcrumb { display: flex; align-items: center; gap: 8px; font-size: 0.84rem; min-width: 0; }
        .topbar-breadcrumb-root { color: var(--ink-faint); }
        .topbar-breadcrumb-sep { color: #A8BCBA; }
        .topbar-breadcrumb-current { color: var(--ink); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .topbar-right { display: flex; align-items: center; gap: 14px; }
        .topbar-search {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 280px;
          height: 40px;
          padding: 0 14px;
          background: #F4F8F8;
          border: 1px solid #DCE8E7;
          border-radius: 9px;
          color: #7E9492;
          font-size: 0.8rem;
        }
        .notif-btn { position: relative; }
        .notif-dot {
          position: absolute;
          top: 7px; right: 7px;
          width: 8px; height: 8px;
          background: #DC2626;
          border-radius: 50%;
          border: 2px solid #FBFDFD;
          box-sizing: content-box;
        }
        .topbar-user {
          display: flex;
          align-items: center;
          gap: 12px;
          padding-left: 14px;
          border-left: 1px solid var(--line);
          margin-left: 4px;
        }
        .avatar {
          width: 36px; height: 36px;
          border-radius: 10px;
          background: #E6F5F3;
          color: var(--teal-800);
          display: flex; align-items: center; justify-content: center;
          font-size: 0.75rem;
          font-weight: 800;
          border: 1px solid #BFE3DD;
          flex-shrink: 0;
        }
        .topbar-user-name { font-size: 0.82rem; font-weight: 700; color: var(--ink); line-height: 1.2; }
        .topbar-user-role { font-size: 0.7rem; color: var(--ink-faint); margin-top: 2px; }
        .content {
          padding: 32px 28px 40px;
          flex: 1;
        }
        .sidebar-overlay { display: none; }

        @media (max-width: 1120px) {
          .topbar-search { display: none; }
        }
        @media (max-width: 860px) {
          .sidebar {
            position: fixed;
            left: 0; top: 0; bottom: 0;
            min-height: auto;
            transform: translateX(-105%);
            transition: transform 220ms ease;
            box-shadow: none;
          }
          .sidebar.open {
            transform: translateX(0);
            box-shadow: 8px 0 30px rgba(15,31,30,0.12);
          }
          .sidebar-overlay {
            display: block;
            position: fixed;
            inset: 0;
            background: rgba(15,31,30,0.28);
            border: none;
            z-index: 30;
            cursor: default;
          }
          .mobile-menu-btn { display: inline-flex; }
          .topbar { padding: 0 18px; }
          .content { padding: 24px 18px 32px; }
          .topbar-user-meta { display: none; }
          .topbar-user { padding-left: 0; border-left: none; margin-left: 0; }
        }
        @media (max-width: 520px) {
          .topbar-breadcrumb-root, .topbar-breadcrumb-sep { display: none; }
        }
      `}</style>
    </div>
  )
}
