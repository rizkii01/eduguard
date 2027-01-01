# EduGuard — Sistem Pakar Deteksi Risiko Akademik Mahasiswa Berbasis Cloud

Aplikasi web terpadu untuk **Sistem Pakar** (Forward Chaining + Certainty Factor) dan **Cloud Computing** (FastAPI + PostgreSQL Cloud + Docker + backup/restore).

Data awal yang sebelumnya berupa dummy di frontend **sudah dijadikan data asli** dan di-seed otomatis ke database saat backend pertama kali dijalankan.

---

## 1. Struktur Proyek

```
D:\EDUGUARD
├── frontend/          React + Vite (UI, routing, chart, CSV export)
├── backend/           FastAPI + SQLAlchemy (auth JWT, CRUD, mesin inferensi, /health)
│   ├── app/
│   │   ├── main.py          Seluruh endpoint API
│   │   ├── models.py        6 tabel: users, students, symptoms, rules, consultations, backup_logs
│   │   ├── inference.py     Forward Chaining + Certainty Factor
│   │   ├── seed.py          Seed data awal (idempotent)
│   │   └── core/            config, database, security (bcrypt + JWT)
│   ├── .env.example
│   ├── requirements.txt
│   └── smoke_test.py
├── scripts/
│   └── backup_restore.py    Backup & restore seluruh tabel (kompatibel Neon)
├── docker-compose.yml       api (FastAPI) + web (Nginx + React build)
└── README.md
```

---

## 2. Yang Harus Kamu Kerjakan (Neon Cloud DB)

Saat ini backend sudah berjalan memakai **SQLite lokal** (`backend/eduguard.db`) agar aplikasi langsung bisa dipakai. Untuk mengarahkan ke **Neon PostgreSQL**:

1. Buat akun & project di https://neon.tech (Free Tier cukup).
2. Buat database, misalnya `eduguard`.
3. Di **Neon Console → Connection Details**, salin **Connection string** (biasanya diawali `postgresql://...` dan sudah ada `?sslmode=require`).
4. Salin `backend/.env.example` menjadi `backend/.env`:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

5. Edit `backend\.env`:

   ```env
   DATABASE_URL=postgresql://USER:PASSWORD@EP-xxxx.neon.tech/eduguard?sslmode=require
   JWT_SECRET=ganti-dengan-string-random-panjang-minimal-32-karakter
   CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   ```

6. **Matikan backend yang sedang jalan**, lalu jalankan ulang (lihat bagian 3). Saat startup, tabel dibuat otomatis (`CREATE TABLE`) dan data awal di-seed otomatis jika masih kosong.

> Catatan: `backend/app/core/config.py` otomatis mengubah `postgresql://` menjadi `postgresql+psycopg://` untuk SQLAlchemy 2.x, jadi **tidak perlu mengubah format connection string Neon**.

---

## 3. Menjalankan Aplikasi (Lokal)

**Terminal 1 — Backend:**
```powershell
cd D:\EDUGUARD\backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Dokumentasi API otomatis (Swagger): http://127.0.0.1:8000/docs

**Terminal 2 — Frontend:**
```powershell
cd D:\EDUGUARD\frontend
npm install
npm run dev
```
Buka: http://localhost:5173

**Akun yang sudah ada di database (seed):**
| Peran | Email | Kata sandi | Hak akses |
|---|---|---|---|
| Dosen Wali | `rina.wulandari@kampus.ac.id` | `dosen123` | Evaluasi, lihat data, simpan riwayat, ekspor |
| Admin / Pakar | `admin@kampus.ac.id` | `admin123` | Semua + CRUD gejala/aturan & hapus mahasiswa |

---

## 4. Data Awal yang Masuk Database (Seed)

| Tabel | Jumlah | Isi |
|---|---|---|
| `users` | 2 | Dosen Wali & Admin/Pakar (password bcrypt) |
| `students` | 8 | Mahasiswa bimbingan lengkap dengan NIM, prodi, IPK, IPS, status |
| `symptoms` | 10 | 8 gejala dari PRD (G01–G08) + 2 tambahan (G09, G10) beserta CF pakar |
| `rules` | 10 | Aturan IF–THEN (R01–R10) + CF rule + rekomendasi |
| `consultations` | 8 | Riwayat evaluasi awal per mahasiswa |
| `backup_logs` | 5 | Log pencadangan untuk panel Cloud |

Seed bersifat **idempotent** (tidak menduplikasi data jika dijalankan ulang).

---

## 5. Alur Fitur Utama

1. **Login** → JWT disimpan di browser, diverifikasi ulang lewat `/api/auth/me`.
2. **Konsultasi & Deteksi** → pilih mahasiswa + gejala + CF User (0,0–1,0) → `POST /api/diagnose` menghitung Forward Chaining + CF → tampilkan risiko, CF gabungan, rekomendasi, dan jejak aturan → `POST /api/consultations` menyimpan hasil ke DB.
3. **Dashboard** → statistik, tren bulanan, dan distribusi risiko dihitung dari data DB nyata.
4. **Basis Pengetahuan** → Admin/Pakar dapat CRUD gejala & aturan; perubahan langsung memengaruhi hasil diagnosa.
5. **Riwayat Evaluasi** → filter, detail jejak aturan, ekspor CSV.
6. **Status & Infrastruktur** → `GET /health` (status API + koneksi DB, latensi nyata) + tabel `backup_logs`.

---

## 6. Backup & Restore (Bukti Cloud Computing)

```powershell
# Backup seluruh 6 tabel ke file JSON
python scripts\backup_restore.py backup backup.json

# Simulasi: ubah/hapus data uji, lalu pulihkan
python scripts\backup_restore.py restore backup.json
```

Skrip ini memakai `DATABASE_URL` dari `backend\.env`, sehingga langsung bekerja ke **Neon** maupun SQLite lokal. Untuk deployment produksi, simpan file backup ke S3/R2 dan catat ke `backup_logs`.

---

## 7. Docker + Nginx (Deployment)

1. Pastikan `backend\.env` sudah berisi `DATABASE_URL` Neon & `JWT_SECRET`.
2. Jalankan:
   ```powershell
   docker compose up --build -d
   ```
3. Frontend: http://localhost:8080 · API: http://localhost:8000/docs

Nginx bertindak sebagai reverse proxy: `/api/*` dan `/health` diteruskan ke container `api`.

---

## 8. Pengujian & Validasi

```powershell
# Automated unit/PRD test backend (SQLite in-memory, aman tanpa menyentuh Neon)
backend\.venv\Scripts\python.exe backend\tests\test_api_prd.py

# Smoke test end-to-end API (pastikan backend berjalan di 127.0.0.1:8000)
cd D:\ProjekApp\eduguard\backend
.\.venv\Scripts\python.exe smoke_test.py

# Validasi akurasi sistem pakar (15 skenario draf — sesuaikan dengan penilaian dosen/pakar)
backend\.venv\Scripts\python.exe scripts\validate_expert_cases.py loadtest\sample_validation_cases.json

# Uji beban (20, 50, 100 VU)
k6 run loadtest\k6_diagnose.js
# atau: locust -f loadtest\locustfile.py --host=http://127.0.0.1:8000
```

Backup terjadwal otomatis tersedia di `scripts/scheduled_backup.ps1` (Windows Task Scheduler) dan `.github/workflows/scheduled_backup.yml` (GitHub Actions — tambahkan `DATABASE_URL` pada repository Secrets).

---

## 9. Catatan Keamanan

- Kata sandi di-hash dengan **bcrypt**, token memakai **JWT**, dan `APP_ENV=production` menolak `JWT_SECRET` default/pendek.
- `JWT_SECRET` & `DATABASE_URL` disimpan di environment variables (`.env`), **tidak di-commit**.
- Backup JSON menyertakan checksum **SHA-256** yang diverifikasi sebelum restore, serta reset sequence PostgreSQL `users.id`.
- CORS dibatasi lewat `CORS_ORIGINS`; Nginx menyertakan security headers dasar.
- Rate limiting: 180 req/menit per IP (mendukung `X-Forwarded-For`) untuk `/api/*`.
- Operasi tulis mahasiswa, basis pengetahuan, manajemen akun, dan backup/restore hanya untuk `Admin / Pakar` (`403` untuk Dosen Wali).
