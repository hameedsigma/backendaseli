# agent.md — Kontrak Kerja Agent Backend Dapur Pejabat POS

## 1. Identitas Proyek

| Item | Nilai |
|---|---|
| Nama | Sistem Informasi POS Dapur Pejabat — Backend |
| Tahap | Perancangan SOT & implementasi bertahap |
| Stack | Node.js (ESM) + Express.js + MySQL 8 (`mysql2/promise`) — **tanpa ORM** |
| Basis data | `sot_backend/database/demoData.sql` (skema + seed) |
| Konsumen API | Frontend React+Vite (workspace ini) + form publik pelanggan |
| Bahasa | UI & pesan: Indonesia · Kode & komentar: Inggris/Indonesia konsisten |

## 2. Source of Truth — Urutan Prioritas

Konflik antar dokumen diselesaikan dengan urutan berikut (nomor kecil menang):

1. `sot_backend/docs/API_SPECH.md` — kontrak endpoint & struktur respons
2. `sot_backend/database/demoData.sql` — skema & nama kolom final
3. `sot_backend/docs/prd.md` — kebutuhan fungsional
4. `sot_backend/docs/implementation_plan.md` — urutan phase & struktur folder
5. `docs/SOT.md` (frontend) — konteks alur bisnis
6. Instruksi user di percakapan

Jika ada instruksi yang bertentangan dengan dokumen di atas, **agent wajib berhenti dan bertanya**, bukan mengubah diam-diam.

## 3. Aturan Wajib

### 3.1 Keamanan SQL
- **DILARANG** string concatenation / template literal untuk menyusun SQL.
- SEMUA query memakai prepared statement `pool.execute(sql, [params])`.
- Identifier dinamis (kolom sort/filter) di-whitelist di layer repository, bukan dari input mentah.

### 3.2 Arsitektur berlapis (wajib)
```
config/        → koneksi DB, env, konstanta
middleware/    → auth JWT, RBAC, error handler, request logger, validator
repositories/  → SATU-SATUNYA tempat query SQL berada
services/      → logika bisnis, transaksi (BEGIN/COMMIT/ROLLBACK), memanggil repository
controllers/   → parsing request, memanggil service, membentuk response
routes/        → definisi route + middleware chain
utils/         → helper (formatRupiah, generator ID, response envelope)
```
- Controller **tidak boleh** memanggil repository langsung.
- Service **tidak boleh** tahu detail HTTP (req/res).
- Repository **tidak boleh** berisi logika bisnis.

### 3.3 Transaksi SQL
- Operasi multi-tabel (mis. verifikasi pembayaran → update `orders` + update `transactions`) WAJIB dibungkus `connection.beginTransaction()` / `commit()` / `rollback()`.
- Pola: `const conn = await pool.getConnection(); try { ... } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }`

### 3.4 Format respons seragam
```json
{ "success": true|false, "message": "string", "data": object|null, "meta": object|null }
```
- Dibangun oleh helper tunggal di `utils/response.js` — controller tidak boleh hardcode struktur.

### 3.5 Phase Gate (WAJIB)
- Setiap phase di `implementation_plan.md` harus selesai penuh sebelum lanjut.
- **Setelah tiap phase selesai, agent WAJIB berhenti** dan menunggu approval user sebelum membuka phase berikutnya.
- Output tiap phase: ringkasan file yang dibuat/diubah, hasil verifikasi, dan pertanyaan bila ada.

### 3.6 Keamanan lain
- Password: bcrypt (cost ≥ 10). Tidak pernah dikembalikan dalam respons.
- JWT: HS256, secret dari env, exp 8 jam. Payload minimal: `sub (user_id)`, `role`.
- Rate limit pada endpoint login (mis. 5/menit/IP) dan form publik (10/menit/IP).
- Validasi input di middleware (Zod atau validator manual) sebelum masuk service.
- Error tidak membocorkan struktur SQL; gunakan HTTP status yang benar.

## 4. Larangan Keras

- ❌ ORM apapun (Sequelize, Prisma, TypeORM, Knex query builder) — hanya `mysql2/promise` murni.
- ❌ `pool.query` dengan string yang digabung dari input.
- ❌ Menyimpan secret di repo (`.env.example` boleh; `.env` di-gitignore).
- ❌ Mengubah skema `demoData.sql` tanpa approval user (skema = SOT).
- ❌ Membuat endpoint di luar `API_SPECH.md` tanpa persetujuan.
- ❌ Menambahkan katalog menu pelanggan (aturan bisnis SOT frontend).
- ❌ Autentikasi untuk form publik pelanggan — form publik tetap tanpa login.
- ❌ Gateway WhatsApp auto-send — backend hanya menyediakan template + link `wa.me` (sesuai scope saat ini; gateway = fase berikutnya yang butuh approval terpisah).
- ❌ Melompati phase gate.
- ❌ `SELECT *` — sebutkan kolom eksplisit.

## 5. Konvensi Kode

- ESM (`"type": "module"`), Node 18+.
- Nama file: kebab-case (`orderRepository.js`, `authMiddleware.js`).
- Response error mengikuti envelope: `{ success:false, message, data:null }`.
- Pesan error dalam Bahasa Indonesia, kode error teknis dalam Inggris (field `error.code` internal).
- ID pesanan/transaksi: format frontend dipertahankan (`DP-YYMMDD-NNN`, `TRX-YYMMDD-NNN`) — generator di `utils/idGenerator.js`.
- Uang dikirim sebagai integer Rupiah (bukan float) di JSON.
- Tanggal respons: ISO 8601 UTC; field display frontend yang memformat.

## 6. Alur Kerja Agent per Task

1. Baca dokumen SOT yang relevan (API_SPECH → demoData.sql → PRD).
2. Nyatakan ringkasan perubahan + file yang akan disentuh.
3. Implement sesuai scope phase — tidak lebih.
4. Verifikasi: `node --check`, jalankan server, tes endpoint manual (curl) termasuk health check.
5. Laporkan: fitur selesai, hasil tes, keterbatasan, pertanyaan.
6. **STOP → tunggu approval user.**

## 7. Definition of Done (Keseluruhan Backend)

- `npm run start` berjalan; `GET /api/v1/health` → `200` dengan status DB.
- Login menghasilkan JWT; endpoint terproteksi menolak tanpa token (`401`).
- Alur inti lengkap via API: form publik → evaluasi → estimasi → approve/reject → pembayaran → verifikasi → diproses → selesai.
- Transaksi POS tersimpan dan muncul di histori & laporan.
- Laporan dihitung dari data transaksi nyata (bukan hardcode).
- Semua respons memakai envelope; tidak ada SQL injection (semua prepared).
- Seed `demoData.sql` load tanpa error di MySQL 8.
- Dokumentasi phase diperbarui bila ada keputusan desain baru.
