# Portofolio Ghafarel Zidane (Backend + Frontend Terpisah, React + Next.js + Docker)

Proyek ini dipisahkan menjadi dua layanan independen:
- **`backend/`** — API server **Node.js** (port `4000`) untuk autentikasi admin, CRUD proyek, penyimpanan **SQLite (`node:sqlite` WAL)**, dan penyajian gambar sampul (`/media/...`).
- **`frontend/`** — Web app **React 19 + Next.js App Router** (port `4173`) untuk portofolio dan panel admin `/admin`, dengan proxy runtime ke `BACKEND_URL`.

## Menjalankan dengan Docker

1. Pastikan **Docker Desktop** sudah berjalan.
2. (Opsional) Atur `ADMIN_PASSWORD` dan `ADMIN_SESSION_SECRET` di `.env` atau `.env.local` (bawaan Docker jika kosong: `ghafarel-admin`).
3. Jalankan kedua container (`backend` + `frontend`):

```bash
npm run docker:up
```

Perintah `npm run docker:up` otomatis memuat `.env` dan `.env.local`. Jika memakai `docker compose up --build -d` langsung, variabel dibaca dari `.env` (atau `--env-file .env.local`).

Buka `http://127.0.0.1:4173` untuk portofolio atau `http://127.0.0.1:4173/admin` untuk admin.

Perintah Docker lain: `npm run docker:ps`, `npm run docker:logs`, dan `npm run docker:down`.

## Menjalankan Lokal (Tanpa Docker)

1. Salin `.env.example` menjadi `.env.local` lalu atur `ADMIN_PASSWORD` dan `ADMIN_SESSION_SECRET`.
2. Pasang dependensi dan jalankan server lokal:

```bash
npm run install:all
npm run dev
```

Atau klik dua kali [buka-admin.bat](buka-admin.bat) di Windows.
- Frontend: `http://127.0.0.1:4173`
- Backend API: `http://127.0.0.1:4000`

## Perintah Root

- `npm run dev` — Jalankan backend (`4000`) dan frontend (`4173`) sekaligus.
- `npm run typecheck` — Periksa tipe TypeScript di `backend/` dan `frontend/`.
- `npm run build` — Build `backend/` dan `frontend/`.
- `npm test` — Uji integrasi end-to-end backend + frontend.
- `npm run docker:up` / `npm run docker:down` — Jalankan / hentikan container Docker.
