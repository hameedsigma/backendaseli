# Implementation Plan — Backend Dapur Pejabat POS

**Pendekatan:** phase-gated. Tiap phase selesai → **berhenti, tunggu approval user** sebelum lanjut.
**Lokasi kode backend:** `backend/` (folder baru di root workspace, terpisah dari frontend).
**Skema DB:** `sot_backend/database/demoData.sql` — dijalankan pada Phase 1.

---

## Struktur Arsitektur Folder (Modular, Tanpa ORM)

```
backend/
├── .env                      # secret (TIDAK di-commit)
├── .env.example              # template env
├── package.json
├── server.js                 # entry point Express
├── config/
│   ├── db.js                 # mysql2/promise pool + getConnection helper
│   └── env.js                # validasi & expose env vars
├── middleware/
│   ├── auth.js               # verify JWT → req.user
│   ├── rbac.js               # requireRole('Admin', ...)
│   ├── validate.js           # schema validator (manual/Zod)
│   ├── rateLimit.js          # limiter login & form publik
│   └── errorHandler.js       # error handler terpusat
├── repositories/
│   ├── orderRepository.js
│   ├── transactionRepository.js
│   ├── userRepository.js
│   ├── masterDataRepository.js   # methods/banks/categories
│   ├── waTemplateRepository.js
│   └── settingsRepository.js
├── services/
│   ├── authService.js
│   ├── userService.js
│   ├── orderService.js          # transisi status + transaksi SQL
│   ├── transactionService.js
│   ├── reportService.js
│   └── waTemplateService.js     # fillTemplate server-side
├── controllers/
│   ├── authController.js
│   ├── userController.js
│   ├── orderController.js
│   ├── publicController.js
│   ├── transactionController.js
│   ├── masterDataController.js
│   ├── reportController.js
│   └── healthController.js
├── routes/
│   ├── index.js                 # mount /api/v1
│   ├── authRoutes.js
│   ├── userRoutes.js
│   ├── orderRoutes.js
│   ├── publicRoutes.js
│   ├── transactionRoutes.js
│   ├── masterDataRoutes.js
│   ├── reportRoutes.js
│   └── healthRoutes.js
└── utils/
    ├── response.js              # envelope { success, message, data, meta }
    ├── idGenerator.js           # DP-YYMMDD-NNN / TRX-YYMMDD-NNN
    ├── phone.js                 # normalisasi 62xx
    └── asyncHandler.js          # wrapper try-catch
```

**Alur request:** `route → middleware (auth/rbac/validate) → controller → service → repository → MySQL`. Mundurnya: error → `errorHandler` → envelope.

---

## Phase 0 — SOT Approval *(kondisi: dokumen ini disetujui user)*

**Deliverable:** semua file `sot_backend/` terbaca & disetujui; `demoData.sql` di-review user.
**Stop:** konfirmasi user "SOT approved".

## Phase 1 — Foundation & Database Setup

**Scope:**
1. `backend/` init: `npm init`, deps: `express`, `mysql2`, `dotenv`, `bcryptjs`, `jsonwebtoken`, `cors`, `helmet`, `express-rate-limit` (alasan: kebutuhan inti, tanpa ORM).
2. `config/env.js` + `.env.example` (PORT, DB_HOST/USER/PASSWORD/DATABASE, JWT_SECRET, JWT_EXPIRES).
3. `config/db.js`: pool `mysql2/promise`, `testConnection()`.
4. Load `demoData.sql` ke MySQL (jalankan via CLI `mysql -u root -p < demoData.sql` atau skrip `scripts/seed.js`).
5. Middleware dasar: helmet, cors, json parser, request logger, `asyncHandler`, `errorHandler`.
6. `utils/response.js` (envelope) + `utils/idGenerator.js`.
7. `routes/healthRoutes.js` + controller: `GET /api/v1/health` → cek DB (`SELECT 1`).
8. `server.js` start; verifikasi manual curl.

**Checklist verifikasi:**
- [ ] `npm run start` jalan tanpa error.
- [ ] `curl http://localhost:3000/api/v1/health` → `200`, `data.database: "connected"`.
- [ ] `SELECT COUNT(*) FROM orders` = 6; `transactions` = 7.

**STOP — tunggu approval user sebelum Phase 2.**

## Phase 2 — Autentikasi & Pengguna

**Scope:**
1. `authService`: login (bcrypt compare, cek `account_status`), sign JWT; `userRepository.findByEmail` (prepared).
2. Middleware `auth.js` (verify Bearer) + `rbac.js` (`requireRole`).
3. `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`.
4. Rate limit login 5/menit/IP.
5. CRUD users (`GET/POST/PUT/DELETE /api/v1/users`) — Admin only; hash password; 409 email duplikat.
6. Ganti `password_hash` dummy seed → hash bcrypt nyata untuk 4 user demo.

**Checklist:**
- [ ] Login `raka@dapurpejabat.id` + `password123` → 200 + token.
- [ ] Akses `/users` tanpa token → 401; token Kasir → 403.
- [ ] `GET /users` menampilkan 4 staf tanpa `password_hash`.

**STOP — approval.**

## Phase 3 — Master Data & Konfigurasi

**Scope:**
1. CRUD `payment-methods`, `bank-accounts`, `transaction-categories` (Admin).
2. `GET/PUT /wa-templates`, `POST /wa-templates/:key/reset`; `settingsRepository` untuk `app_settings`; `GET /public/settings` (whitelist key).
3. `waTemplateService.fillTemplate(body, vars)` — port logika `src/whatsapp.js`.

**Checklist:**
- [ ] Update template `orderReady` via API terbaca di `GET /wa-templates`.
- [ ] `GET /public/settings` tanpa auth mengembalikan `admin_whatsapp`.

**STOP — approval.**

## Phase 4 — Pesanan: Form Publik & Alur Persetujuan (inti)

**Scope:**
1. `POST /public/orders` (validasi + rate limit + generator ID `DP-YYMMDD-NNN`).
2. `GET /orders` (filter status, search, paginasi `?page&limit`) — Admin/Kasir/Staf.
3. `GET /orders/:id` (+ transaksi terkait).
4. `PUT /orders/:id` — evaluasi dapur (staf/admin), estimasi.
5. `POST /orders/:id/approve` | `reject` | `complete` — validasi transisi status (PRD FR-04).
6. `GET /orders/:id/wa-link?template=key` — build pesan + `wa.me` URL.

**Checklist:**
- [ ] Submit form publik (tanpa token) → muncul di `GET /orders` status `Menunggu evaluasi`.
- [ ] Approve tanpa estimasi → 422; dengan estimasi → 200, status berubah.
- [ ] Reject tanpa alasan → 422.
- [ ] `wa-link` mengembalikan URL `https://wa.me/62...?text=...` dengan variabel terisi.

**STOP — approval.**

## Phase 5 — Transaksi POS, Pembayaran & Histori

**Scope:**
1. `POST /transactions` (generator `TRX-YYMMDD-NNN`, validasi order eligible).
2. `POST /orders/:id/verify-payment` — **transaksi SQL**: update order + upsert transaksi Lunas.
2b. Sinkronisasi satu kode path dengan pembuatan transaksi Lunas (FR-06.3).
3. `GET /transactions` (filter from/to, status, kategori, search) & `GET /transactions/:id`.

**Checklist:**
- [ ] Verifikasi pembayaran mengubah `orders.payment_status=Lunas` + `order_status=Diproses dapur` secara atomik (uji dengan error injeksi → rollback).
- [ ] Histori filter tanggal bekerja.

**STOP — approval.**

## Phase 6 — Dashboard & Laporan

**Scope:**
1. `GET /dashboard/stats` + `GET /dashboard/activity` — agregasi SQL nyata.
2. `GET /reports/summary?period&category` — rekap per kategori & metode, rata-rata.
3. `GET /reports/export?format=csv` — stream CSV.

**Checklist:**
- [ ] Buat 1 transaksi baru → angka dashboard & laporan berubah.
- [ ] `reports/summary` konsisten dengan `LaporanPage.jsx` frontend (per periode).

**STOP — approval.**

## Phase 7 — Final Verification & Handoff

**Scope:**
1. Smoke test seluruh endpoint berurutan (script `scripts/smoke.sh` atau manual).
2. Uji negatif: 401/403/422/404/500.
3. Cek kewajaran: tidak ada `console.log` password, tidak ada query mentah.
4. README backend + cara seed.
5. Integrasi frontend: ganti base URL fetch (pekerjaan terpisah, perlu approval).

**Definition of Done:** lihat `sot_backend/agent.md` §7.

---

## Estimasi Relatif per Phase

| Phase | Kompleksitas | Catatan |
|---|---|---|
| 1 | Rendah | Fondasi + seed |
| 2 | Sedang | JWT + RBAC |
| 3 | Rendah | CRUD master data |
| 4 | **Tinggi** | Alur bisnis inti + transisi status |
| 5 | **Tinggi** | Transaksi SQL multi-tabel |
| 6 | Sedang | Agregasi SQL |
| 7 | Rendah | Verifikasi & dokumentasi |
