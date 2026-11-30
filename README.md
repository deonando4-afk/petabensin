# PertaminiFinder — Balun Ijuk

Web pencari Pertamini dengan antarmuka React + Tailwind, API Node.js/Express, MySQL, dan peta Leaflet/OpenStreetMap. Frontend dan API dijalankan dari terminal serta folder terpisah.

## Status database

Dump [petabensin_db.sql](C:/Users/dkris/Downloads/petabensin_db.sql) menjadi sumber skema yang digunakan. Proposal mencantumkan nama kolom yang lebih lama; aplikasi mengikuti nama kolom dalam dump: `users`, `merchants`, `fuel_listings`, `reviews`, `reports`, dan `merchant_claims`.

Skema sudah menyediakan koordinat lintang/bujur beserta `POINT SRID 4326` dan indeks spasial, jam buka/tutup, harga dan status stok biner, jenis Pertalite/Pertamax/Solar, rating/ulasan, pelaporan, serta klaim merchant. Jarak terdekat dihitung dari koordinat. Belum tersedia stok dalam satuan liter, jadwal per hari, atau hari libur.

Data contoh hanya memuat satu merchant beralamat Balun Ijuk/Pagarawan, satu data BBM (untuk merchant lain), serta belum ada ulasan/laporan. Data ini tidak cukup untuk mendemonstrasikan semua fitur; tambahkan data lokasi dan kontribusi yang telah diverifikasi sebelum dipakai sebagai direktori operasional. Jangan menganggap hash kata sandi contoh sebagai akun demo.

Tabel `reviews` membatasi satu ulasan per pengendara per merchant, tetapi validasi rating 1–5 saat ini dilakukan oleh API. Tabel `reports` belum memiliki kolom status/moderasi; laporan disimpan untuk ditinjau admin secara terpisah. Klaim toko dapat ditinjau oleh akun admin yang ditetapkan secara tepercaya melalui `users.is_admin`.

## Persiapan MySQL

1. Jalankan MySQL 8.4 (misalnya melalui Laragon) dan buat database `petabensin_db` dengan `utf8mb4`.
2. Impor dump terlampir ke database tersebut melalui phpMyAdmin (pilih database `petabensin_db`, lalu **Import**) atau Command Prompt/Laragon Terminal, contohnya:

   ```cmd
   "C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysql.exe" -u root -p petabensin_db < "C:\Users\dkris\Downloads\petabensin_db.sql"
   ```

3. Isi variabel koneksi pada `api/.env` berdasarkan `api/.env.example`. Gunakan `JWT_SECRET` acak setidaknya 32 karakter. Jangan commit file `.env`.
4. Salin `web-app/.env.example` menjadi `web-app/.env` bila alamat API bukan `http://localhost:4000/api`.

## Jalankan API

Terminal pertama:

```powershell
cd "C:\laragon\www\Pertamini temukan\api"
npm install
npm run dev
```

API tersedia di `http://localhost:4000`; health check `http://localhost:4000/api/health` juga menguji koneksi MySQL.

## Jalankan web

Terminal kedua:

```powershell
cd "C:\laragon\www\Pertamini temukan\web-app"
npm install
npm run dev
```

Buka URL Vite yang ditampilkan (umumnya `http://localhost:5173`). Geolokasi browser memerlukan izin pengguna dan konteks aman (localhost termasuk aman).

## Fitur MVP

- Peta dan daftar lokasi, pencarian area/nama toko, filter BBM dan stok, urutan jarak/rating/harga.
- Permintaan lokasi secara eksplisit, hasil terdekat, detail jam/BBM/harga/stok, ulasan dan petunjuk arah.
- Daftar/masuk pengendara atau merchant, tulis ulasan/laporan, pendaftaran lokasi, klaim lokasi yang ada, dan pembaruan harga/stok untuk toko yang dikelola akun.
- API membatasi akses operasi tulis dengan autentikasi token dan pengecekan kepemilikan merchant.

## API ringkas

- `GET /api/health`, `GET /api/merchants`, `GET /api/merchants/:id`
- `POST /api/auth/register`, `POST /api/auth/login`
- `POST /api/merchants`, `PUT /api/merchant/merchants/:merchantId`, `POST /api/merchants/:id/claim`
- `GET /api/merchant/managed`, `POST /api/merchant/merchants/:merchantId/fuel-listings`, `PUT /api/merchant/fuel-listings/:listingId`
- `POST /api/merchants/:id/reviews`, `POST /api/merchants/:id/reports`
- `GET /api/admin/claims`, `PATCH /api/admin/claims/:id` (admin; status `approved` atau `rejected`)

Filter daftar melalui query `q`, `fuelType`, `inStock=true`, `verified=true`, `minPrice`, `maxPrice`, `sort=price|rating|nearest`, dan pasangan `lat`/`lng`. Pembuatan akun publik tidak dapat membuat admin; admin harus ditetapkan melalui proses tepercaya di database.

## Pemeriksaan

Di folder `api`, jalankan `npm test` untuk tes koordinat dan perhitungan jarak. Di folder `web-app`, jalankan `npm run build`.
