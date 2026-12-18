# PRD — Backend Sistem Informasi POS Dapur Pejabat

**Versi:** 1.0.0 · **Status:** Draft untuk approval
**Referensi skema:** `sot_backend/database/demoData.sql`
**Referensi frontend:** `docs/SOT.md`, `src/data.js`, `src/whatsapp.js`, `src/AppContext.jsx`

---

## 1. Product Vision

Menjadi tulang punggung operasional Dapur Pejabat: satu API yang mengelola permintaan pesanan pelanggan tanpa login, evaluasi dapur, persetujuan, pembayaran, transaksi kasir, dan pelaporan — dengan integrasi WhatsApp sebagai kanal komunikasi utama.

## 2. Problem Statement

Prototype frontend saat ini menyimpan semua data di React state + localStorage. Akibatnya:

1. Data hilang saat browser ditutup atau ganti perangkat.
2. Tidak ada satu sumber kebenaran — tiap browser punya salinan sendiri.
3. Multi-user (admin, kasir, staf) tidak bisa bekerja simultan.
4. Verifikasi pembayaran tidak bisa diaudit.
5. Laporan tidak bisa dihitung lintas perangkat.

## 3. Goals & Non-Goals

### Goals
- Migrasi seluruh data dummy frontend ke MySQL 8 (via `demoData.sql`).
- REST API `/api/v1/*` yang melayani seluruh 9 modul frontend.
- Autentikasi JWT + RBAC untuk 3 peran (Admin, Kasir, Staf Operasional).
- Form publik pelanggan tetap **tanpa login** (publik, rate-limited).
- Alur persetujuan pesanan end-to-end via API.
- Laporan dihitung dari data transaksi nyata.

### Non-Goals (fase ini)
- ❌ WhatsApp gateway auto-send (Business API/Fonnte) — hanya template + link `wa.me`.
- ❌ Upload file bukti pembayaran (pencatatan verifikasi manual via WA).
- ❌ Katalog menu pelanggan (aturan bisnis SOT frontend).
- ❌ Ekspor PDF/Excel nyata (CSV sederhana diperbolehkan).
- ❌ Realtime WebSocket (polling dari frontend).
- ❌ Payment gateway otomatis.

## 4. Target Actors & Hak Akses

| Aktor | Akses | Auth |
|---|---|---|
| Pelanggan | Submit form permintaan publik; cek status via WA | **Tanpa akun** |
| Admin | Semua endpoint; evaluasi/approve/reject; kelola staf & master data | JWT |
| Kasir | Transaksi POS, histori transaksi, baca detail pesanan | JWT |
| Staf Operasional | Baca permintaan; tulis catatan evaluasi dapur | JWT |

Matriks detail per-endpoint ada di `API_SPECH.md` § Endpoint Matrix.

## 5. Database Schema Overview

Skema lengkap: `sot_backend/database/demoData.sql`. Ringkasan relasi:

```
roles (1) ──< users (N)
users (1) ──< orders (N)          [created_by]
users (1) ──< transactions (N)    [created_by]
orders (1) ──< transactions (N)   [order_id, nullable]
payment_methods (1) ──< transactions (N)
transaction_categories (1) ──< transactions (N)
wa_message_templates   [6 template, key unik]
app_settings           [key-value: admin_whatsapp, business_name, dst.]
bank_accounts          [rekening aktif/nonaktif]
```

### Tabel & fungsi

| Tabel | Fungsi | Sumber dummy |
|---|---|---|
| `roles` | 3 peran bawaan | `staff[].role` |
| `users` | Akun staf + kredensial bcrypt | `initialStaff` |
| `orders` | Permintaan pelanggan + evaluasi + status | `initialOrders` |
| `transactions` | Transaksi kasir/pembayaran | `initialTransactions` |
| `payment_methods` | Transfer bank / QRIS | `paymentMethods` |
| `bank_accounts` | Rekening tujuan transfer | `bankAccounts` |
| `transaction_categories` | 4 kategori | `transactionCategories` |
| `wa_message_templates` | 6 template pesan WA | `DEFAULT_TEMPLATES` (whatsapp.js) |
| `app_settings` | Nomor WA admin, identitas usaha | localStorage keys |

### Aturan status (ENUM, final — jangan diubah tanpa approval)

- **order_status:** `Menunggu evaluasi → Menunggu pembayaran → Diproses dapur → Selesai` | cabang `Ditolak`
- **payment_status (orders):** `Belum dibayar → Menunggu verifikasi → Lunas` | `Tidak ada` (pesanan ditolak)
- **payment_status (transactions):** `Belum dibayar | Menunggu verifikasi | Lunas`

### Transisi yang divalidasi service layer

| Dari | Ke | Syarat |
|---|---|---|
| Menunggu evaluasi | Menunggu pembayaran | `estimate_amount > 0` |
| Menunggu evaluasi | Ditolak | `rejection_reason` wajib terisi |
| Menunggu pembayaran | Diproses dapur | Ada transaksi `Lunas` terkait (verifikasi pembayaran) |
| Diproses dapur | Selesai | Aksi admin, bebas |
| (Selesai) | — | Terminal, tidak bisa mundur |

## 6. Functional Requirements

### FR-01 · Otentikasi & Sesi (M1)
- FR-01.1 Login email+password, verifikasi bcrypt, terbitkan JWT (exp 8 jam).
- FR-01.2 `GET /auth/me` mengembalikan profil + peran.
- FR-01.3 Logout (opsional: blacklist token in-memory dengan exp asli).
- FR-01.4 Middleware JWT memvalidasi `Authorization: Bearer <token>`.
- FR-01.5 Akun `Nonaktif` ditolak login (403).

### FR-02 · Kelola Pengguna/Staf (M2)
- FR-02.1 CRUD users (hanya Admin).
- FR-02.2 Set peran dan status aktif/nonaktif.
- FR-02.3 Password di-hash bcrypt; tidak pernah dikembalikan respons.
- FR-02.4 Email unik (409 bila duplikat).

### FR-03 · Form Publik Pelanggan (M9, tanpa login)
- FR-03.1 `POST /public/orders` menerima: `customer_name`, `customer_phone`, `request_detail`, `portions` (≥1), `scheduled_date`, `scheduled_time`.
- FR-03.2 Server generate `order_id` format `DP-YYMMDD-NNN` (counter per hari).
- FR-03.3 Status awal selalu `Menunggu evaluasi`, `Belum dibayar`, channel `Form website`.
- FR-03.4 Rate limit 10/menit/IP. Validasi input ketat.
- FR-03.5 `GET /public/settings` (whitelist: `admin_whatsapp`, `business_name`) untuk halaman publik frontend.

### FR-04 · Evaluasi & Persetujuan Pesanan (M9)
- FR-04.1 `GET /orders` — daftar + filter status + pencarian + paginasi.
- FR-04.2 `GET /orders/:id` — detail lengkap + transaksi terkait.
- FR-04.3 `PUT /orders/:id` — update `kitchen_evaluation` (staf ops & admin), `estimate_amount`.
- FR-04.4 `POST /orders/:id/approve` — syarat FR-04 transisi; set `Menunggu pembayaran`.
- FR-04.5 `POST /orders/:id/reject` — wajib `rejection_reason`; set `Ditolak` + `Tidak ada`.
- FR-04.6 `POST /orders/:id/complete` — `Diproses dapur` → `Selesai`.

### FR-05 · Pembayaran & Verifikasi (M9)
- FR-05.1 Admin tandai `Menunggu verifikasi` saat bukti bayar diterima via WA.
- FR-05.2 `POST /orders/:id/verify-payment` — dalam SATU transaksi SQL: update `orders.payment_status=Lunas`, `order_status=Diproses dapur`, dan upsert transaksi `Lunas` bila belum ada.
- FR-05.3 Semua nomor WA direspons dinormalisasi format 62xx.

### FR-06 · Transaksi POS (M4)
- FR-06.1 `POST /transactions` — nomor `TRX-YYMMDD-NNN` otomatis, amount integer > 0, wajib `method_id` + `category_id`.
- FR-06.2 `order_id` opsional; bila terisi harus pesanan berstatus disetujui (validasi).
- FR-06.3 Bila transaksi `Lunas` terkait pesanan → status pesanan tersinkron (sama dengan FR-05.2, satu kode path di service).

### FR-07 · Histori Transaksi (M5)
- FR-07.1 `GET /transactions` — filter tanggal (from/to), status, kategori, pencarian nomor/nama.
- FR-07.2 `GET /transactions/:id` — detail + data pesanan join.
- FR-07.3 Hanya Admin & Kasir.

### FR-08 · Dashboard (M6)
- FR-08.1 `GET /dashboard/stats` — total pesanan, menunggu tindakan, selesai, pendapatan lunas — dihitung dari DB, bukan hardcode.
- FR-08.2 `GET /dashboard/activity` — pesanan 5 terbaru.

### FR-09 · Laporan (M7)
- FR-09.1 `GET /reports/summary?period=harian|mingguan|bulanan&category=...` — jumlah transaksi, total lunas, rata-rata, rekap per kategori & per metode — dari data transaksi nyata.
- FR-09.2 `GET /reports/export?format=csv` — CSV stream sederhana (PDF/Excel = fase berikut).

### FR-10 · Master Data (M3)
- FR-10.1 CRUD `payment-methods`, `bank-accounts`, `transaction-categories` (Admin).
- FR-10.2 Tidak ada entitas menu/katalog (aturan SOT).

### FR-11 · Template WhatsApp (M8)
- FR-11.1 `GET /wa-templates` — semua template + flag `is_custom`.
- FR-11.2 `PUT /wa-templates/:key` — update `message_body` (Admin).
- FR-11.3 `POST /wa-templates/:key/reset` — kembalikan default (default tersimpan sebagai seed/migrasi).
- FR-11.4 `GET /orders/:id/wa-link?template=<key>` — balikkan URL `wa.me` + pesan terisi variabel (server-side fillTemplate, logika sama dengan `src/whatsapp.js`).
- FR-11.5 Variabel didukung: `{nama} {id_pesanan} {detail} {porsi} {tanggal} {waktu} {total} {status} {alasan}`.

### FR-12 · Health Check
- FR-12.1 `GET /health` — status app + ping DB (`SELECT 1`), latensi ms.

## 7. Non-Functional Requirements

| ID | Kategori | Requirement |
|---|---|---|
| NFR-01 | Keamanan | 100% prepared statement; tidak ada string SQL dari input. |
| NFR-02 | Keamanan | Secret (JWT, DB) dari `.env`; repo hanya `.env.example`. |
| NFR-03 | Keamanan | bcrypt cost ≥ 10; rate limit login 5/menit/IP. |
| NFR-04 | Keamanan | Respons tidak pernah mengandung `password_hash`/stack trace SQL. |
| NFR-05 | Integritas | Semua aksi multi-tabel dalam transaksi SQL (rollback saat gagal). |
| NFR-06 | Konsistensi | Envelope respons seragam `{success, message, data, meta}`. |
| NFR-07 | Kinerja | Pool `mysql2` connectionLimit 10; index pada kolom filter utama (sudah di skema). |
| NFR-08 | Kinerja | Response < 500ms untuk query terindeks pada 10k baris. |
| NFR-09 | Audit | `created_at`/`updated_at` di semua tabel operasional. |
| NFR-10 | Reliabilitas | Health check gagal-graceful (200 dgn `db:"down"` atau 503). |
| NFR-11 | Kompatibilitas | Field JSON 100% selaras dengan konsumsi frontend (nama field = kolom alias di repository). |
| NFR-12 | Error handling | Error handler terpusat; pesan Bahasa Indonesia, kode HTTP benar. |

## 8. Acceptance Criteria

1. `demoData.sql` load bersih di MySQL 8; verifikasi count: orders=6, transactions=7, users=4, templates=6.
2. Semua endpoint di `API_SPECH.md` mengembalikan envelope; error konsisten.
3. Pelanggan bisa submit form publik tanpa token; pesanan muncul di `GET /orders` (Admin).
4. Alur penuh FR-04 → FR-06 → FR-05 → FR-06 selesai via curl/REST client tanpa menyentuh DB manual.
5. Laporan berubah angkanya setelah transaksi baru dibuat.
6. `GET /health` hijau.
