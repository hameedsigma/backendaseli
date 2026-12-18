# Dapur Pejabat POS — Backend

REST API POS Dapur Pejabat: Express.js + MySQL (`mysql2/promise`, **tanpa ORM**), autentikasi JWT + RBAC, form publik pelanggan, alur persetujuan pesanan, transaksi kasir, dashboard, dan laporan.

## Persyaratan

- Node.js 18+
- MySQL 8 (dikembangkan & teruji di MariaDB 10.4/XAMPP; skema `demoData.sql` kompatibel keduanya)
- Database dijalankan lokal di port 3306

## Setup

```bash
# 1. Seed database (jalankan dari root workspace)
mysql -u root --default-character-set=utf8mb4 -e "source database/demoData.sql"

# 2. Siapkan environment
cd backend
cp .env.example .env        # sesuaikan DB_USER/DB_PASSWORD/JWT_SECRET

# 3. Install & jalankan
npm install
node scripts/hashSeedPasswords.js   # hash bcrypt nyata untuk 4 user demo (password123)
npm run dev                         # atau: npm run start
```

## Verifikasi

```bash
curl http://localhost:3000/api/v1/health
# -> {"success":true,...,"data":{"status":"ok","database":"connected",...}}
```

Login demo (semua user: `password123`):

| Email | Peran |
|---|---|
| raka@dapurpejabat.id | Admin |
| mira@dapurpejabat.id | Kasir |
| dimas@dapurpejabat.id | Staf Operasional |
| salsa@dapurpejabat.id | Kasir (Nonaktif) |

## Struktur

```
config/        env, pool mysql2, transaksi helper
middleware/    auth JWT, RBAC, rate limit, error handler, validator
repositories/  SEMUA query SQL (prepared statement)
services/      logika bisnis + transaksi SQL
controllers/   parsing request -> response envelope
routes/        mount /api/v1
utils/         envelope, generator ID (DP-/TRX-YYMMDD-NNN), phone
scripts/       hashSeedPasswords, checkAll (node --check), smoke.ps1
```

Alur request: `route -> middleware -> controller -> service -> repository -> MySQL`.

## Aturan penting

- Tanpa ORM; semua query `pool.execute(sql, [params])`.
- Respons seragam: `{ success, message, data, meta }`.
- Uang dikirim sebagai integer Rupiah.
- Endpoint lengkap: lihat `../docs/API_SPECH.md`.

## Smoke test

Dengan server berjalan (`npm run start`), di PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\smoke.ps1
```

Catatan: lima percobaan login pertama tiap menit dibatasi rate limit (5/menit/IP) — jalankan smoke tidak lebih dari sekali per menit.
