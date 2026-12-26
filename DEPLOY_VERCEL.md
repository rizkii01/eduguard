# Deploy EduGuard ke Vercel

Vercel dipakai untuk frontend React/Vite. Backend FastAPI perlu memiliki URL publik sendiri (misalnya dari Render atau Railway) dan database PostgreSQL yang bisa diakses dari backend.

## Frontend

1. Push repository ini ke GitHub, lalu import repository tersebut di Vercel.
2. Pada pengaturan proyek Vercel, isi **Root Directory** dengan `frontend`.
3. Gunakan pengaturan build berikut:
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Tambahkan Environment Variable `VITE_API_URL` dengan URL publik backend, misalnya `https://nama-api.onrender.com` (tanpa `/` di akhir).
5. Deploy. `frontend/vercel.json` mengarahkan navigasi halaman aplikasi ke `index.html` agar route React tetap berfungsi.

## Backend

Deploy folder `backend` sebagai layanan Python/Docker di penyedia yang mendukung proses FastAPI. Atur perintah start:

```text
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Set environment variable backend `DATABASE_URL` ke PostgreSQL yang dapat dijangkau dari layanan tersebut, `JWT_SECRET` ke nilai acak panjang, `APP_ENV=production`, dan `CORS_ORIGINS` ke domain Vercel (contoh `https://eduguard.vercel.app`). Setelah domain Vercel diketahui, simpan juga domain preview yang diperlukan dalam daftar CORS, pisahkan dengan koma.

Sesudah mengubah `VITE_API_URL` atau environment variable backend, jalankan ulang deployment terkait. Cek backend di `https://URL-BACKEND/health`, lalu buka domain Vercel dan coba login.

## Catatan

Jangan masukkan `DATABASE_URL` atau `JWT_SECRET` sebagai variable frontend. Variable `VITE_*` ikut dikirim ke browser, jadi hanya isi dengan URL API publik.
