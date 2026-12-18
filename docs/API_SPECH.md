# API Specification — Dapur Pejabat POS Backend

**Base URL:** `http://localhost:3000/api/v1`
**Format:** JSON · **Auth:** `Authorization: Bearer <JWT>`
**Skema data:** konsisten dengan `sot_backend/database/demoData.sql`

---

## 1. Standard Response Envelope

Semua endpoint (sukses & gagal) memakai struktur tunggal:

```json
{
  "success": true,          // boolean, wajib
  "message": "string",      // deskripsi hasil, Bahasa Indonesia
  "data": null,             // object | array | null
  "meta": null              // paginasi / info tambahan, null bila tidak relevan
}
```

### Contoh meta paginasi
```json
{ "page": 1, "limit": 10, "total": 6, "totalPages": 1 }
```

## 2. HTTP Status Codes

| Kode | Dipakai saat |
|---|---|
| 200 | Sukses (GET/PUT/POST umum) |
| 201 | Resource dibuat |
| 400 | Body/param invalid (format salah) |
| 401 | Token hilang/kedaluwarsa/invalid |
| 403 | Peran tidak berhak, akun Nonaktif |
| 404 | Resource tidak ditemukan |
| 409 | Konflik (email duplikat, transisi status ilegal) |
| 422 | Validasi konten gagal (estimasi 0, alasan kosong, dll.) |
| 429 | Rate limit tercapai |
| 500 | Error server (tampilkan pesan generik, log detail) |

## 3. Endpoint Matrix (RBAC)

| Endpoint | Method | Public | Admin | Kasir | Staf Ops |
|---|---|:-:|:-:|:-:|:-:|
| `/health` | GET | ✅ | ✅ | ✅ | ✅ |
| `/auth/login` | POST | ✅ | — | — | — |
| `/auth/me`, `/auth/logout` | — | ❌ | ✅ | ✅ | ✅ |
| `/public/orders` | POST | ✅ | — | — | — |
| `/public/settings` | GET | ✅ | — | — | — |
| `/orders` (list) | GET | ❌ | ✅ | ✅ | ✅ |
| `/orders/:id` | GET | ❌ | ✅ | ✅ | ✅ |
| `/orders/:id` (update eval/estimasi) | PUT | ❌ | ✅ | ❌ | ✅ |
| `/orders/:id/approve\|reject\|complete\|verify-payment` | POST | ❌ | ✅ | ❌ | ❌ |
| `/orders/:id/wa-link` | GET | ❌ | ✅ | ✅ | ❌ |
| `/transactions` (create) | POST | ❌ | ✅ | ✅ | ❌ |
| `/transactions` (list/detail) | GET | ❌ | ✅ | ✅ | ❌ |
| `/users` CRUD | * | ❌ | ✅ | ❌ | ❌ |
| `/payment-methods`, `/bank-accounts`, `/transaction-categories` | * | ❌ | ✅ | ❌ | ❌ |
| `/wa-templates` (update/reset) | PUT/POST | ❌ | ✅ | ❌ | ❌ |
| `/wa-templates` (list) | GET | ❌ | ✅ | ✅ | ❌ |
| `/dashboard/*`, `/reports/*` | GET | ❌ | ✅ | ✅* | ❌ |

\* Kasir: hanya `reports/summary` dan `dashboard/stats`.

---

## 4. Health Check

### `GET /health`
```json
// 200
{
  "success": true,
  "message": "Service healthy",
  "data": { "status": "ok", "database": "connected", "latencyMs": 3, "version": "1.0.0" },
  "meta": null
}
```

---

## 5. Autentikasi

### 5.1 `POST /auth/login`
**Request**
```json
{ "email": "raka@dapurpejabat.id", "password": "password123" }
```
**Response 200**
```json
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "expiresAt": "2026-11-12T19:00:00.000Z",
    "user": {
      "userId": "USR-001",
      "fullName": "Raka Pratama",
      "email": "raka@dapurpejabat.id",
      "role": "Admin",
      "accountStatus": "Aktif"
    }
  },
  "meta": null
}
```
**Response 401** — `{ "success": false, "message": "Email atau password salah", "data": null, "meta": null }`
**Response 403** — akun Nonaktif.
**Response 429** — rate limit.

### 5.2 `GET /auth/me`
Header: `Authorization: Bearer <token>`
```json
{
  "success": true,
  "message": "Profil pengguna",
  "data": {
    "userId": "USR-001",
    "fullName": "Raka Pratama",
    "email": "raka@dapurpejabat.id",
    "phone": "0811-0001-0001",
    "role": "Admin",
    "accountStatus": "Aktif",
    "joinedDate": "2026-01-01"
  },
  "meta": null
}
```

### 5.3 `POST /auth/logout`
```json
{ "success": true, "message": "Logout berhasil", "data": null, "meta": null }
```

---

## 6. Form Publik Pelanggan (tanpa auth)

### 6.1 `POST /public/orders`
**Request**
```json
{
  "customerName": "Budi Santoso",
  "customerPhone": "0812-9999-8888",
  "requestDetail": "Nasi kotak 40 porsi untuk acara arisan",
  "portions": 40,
  "scheduledDate": "2026-11-20",
  "scheduledTime": "12:00"
}
```
**Response 201**
```json
{
  "success": true,
  "message": "Permintaan berhasil dikirim",
  "data": {
    "orderId": "DP-261112-009",
    "customerName": "Budi Santoso",
    "customerPhone": "08129998888",
    "status": "Menunggu evaluasi",
    "paymentStatus": "Belum dibayar",
    "waLink": "https://wa.me/6281200000000?text=..."
  },
  "meta": null
}
```
**422** — `portions < 1`, field kosong, format tanggal salah.

### 6.2 `GET /public/settings`
```json
{
  "success": true,
  "message": "Pengaturan publik",
  "data": { "adminWhatsapp": "6281200000000", "businessName": "Dapur Pejabat" },
  "meta": null
}
```

---

## 7. Pesanan (Admin workspace)

### 7.1 `GET /orders?status=&search=&page=&limit=`
Query: `status` (ENUM), `search` (nama/ID/telepon), `page` default 1, `limit` default 10.
```json
{
  "success": true,
  "message": "Daftar pesanan",
  "data": [
    {
      "orderId": "DP-261112-008",
      "customerName": "Nadia Putri",
      "customerPhone": "081234567890",
      "requestDetail": "Nasi box ayam bakar, sayur, sambal untuk rapat dinas",
      "portions": 35,
      "scheduledDate": "2026-11-12",
      "scheduledTime": "11:30:00",
      "estimateAmount": 1225000,
      "orderStatus": "Menunggu evaluasi",
      "paymentStatus": "Belum dibayar",
      "channel": "Form website",
      "kitchenEvaluation": null,
      "rejectionReason": null,
      "createdAt": "2026-11-12T02:00:00.000Z",
      "updatedAt": "2026-11-12T02:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 10, "total": 6, "totalPages": 1 }
}
```

### 7.2 `GET /orders/:id`
Menambah `transactions` terkait:
```json
{
  "success": true,
  "message": "Detail pesanan",
  "data": {
    "...field sama dengan 7.1": "...",
    "transactions": [
      {
        "transactionId": "TRX-261111-006",
        "amount": 950000,
        "methodName": "Transfer bank",
        "categoryName": "Pembayaran pesanan",
        "paymentStatus": "Menunggu verifikasi",
        "transactionDate": "2026-11-11"
      }
    ]
  },
  "meta": null
}
```
**404** — `{ "success": false, "message": "Pesanan tidak ditemukan", "data": null, "meta": null }`

### 7.3 `PUT /orders/:id` — evaluasi & estimasi
**Request** (semua field opsional; hanya dikirim yang diubah)
```json
{
  "kitchenEvaluation": "Bahan tersedia. Dapur siap melayani.",
  "estimateAmount": 1300000
}
```
**Response 200** — objek order terbaru (format 7.2).
**422** — `estimateAmount < 0`; **409** — order `Ditolak`/`Selesai`.

### 7.4 `POST /orders/:id/approve`
**Request**
```json
{ "estimateAmount": 1300000, "kitchenEvaluation": "Bahan tersedia, jadwal aman." }
```
**Response 200**
```json
{
  "success": true,
  "message": "Pesanan disetujui, instruksi pembayaran siap dikirim",
  "data": { "order": { "...order terbaru...": "..." } },
  "meta": null
}
```
**422** — `estimateAmount` 0/tidak dikirim.
**409** — status bukan `Menunggu evaluasi`.

### 7.5 `POST /orders/:id/reject`
**Request**
```json
{ "rejectionReason": "Bahan baku tidak tersedia sesuai tanggal permintaan." }
```
**Response 200** — order `Ditolak`, `paymentStatus: "Tidak ada"`.
**422** — `rejectionReason` kosong; **409** — status bukan `Menunggu evaluasi`.

### 7.6 `POST /orders/:id/verify-payment`
**Request**
```json
{ "methodName": "Transfer bank", "transactionNote": "Bukti via WA jam 09.14" }
```
**Response 200** — order `Diproses dapur`, `paymentStatus: "Lunas"`.
Aksi dalam SATU transaksi SQL (update order + upsert transaksi).
**409** — status bukan `Menunggu pembayaran`.

### 7.7 `POST /orders/:id/complete`
**Response 200** — order `Selesai`. **409** — status bukan `Diproses dapur`.

### 7.8 `GET /orders/:id/wa-link?template=orderReady`
Template key: `contact | orderApproved | orderRejected | paymentVerified | orderReady | statusUpdate`.
```json
{
  "success": true,
  "message": "Link WhatsApp siap",
  "data": {
    "waLink": "https://wa.me/6281234567890?text=Halo%20Nadia%20Putri%20...",
    "messageBody": "Halo Nadia Putri\n\nKabar gembira! Pesanan Anda DP-261112-008 ..."
  },
  "meta": null
}
```

---

## 8. Transaksi

### 8.1 `POST /transactions`
**Request**
```json
{
  "orderId": "DP-261112-008",
  "customerName": "Nadia Putri",
  "amount": 1225000,
  "methodId": "PM-001",
  "categoryId": "CAT-001",
  "paymentStatus": "Lunas",
  "note": "Bayar penuh via BCA"
}
```
`orderId` nullable (penjualan langsung). Bila `paymentStatus: "Lunas"` dan order terkait berstatus `Menunggu pembayaran` → order otomatis `Diproses dapur`.
**Response 201**
```json
{
  "success": true,
  "message": "Transaksi dicatat",
  "data": {
    "transactionId": "TRX-261112-010",
    "orderId": "DP-261112-008",
    "customerName": "Nadia Putri",
    "transactionDate": "2026-11-12",
    "amount": 1225000,
    "methodName": "Transfer bank",
    "categoryName": "Pembayaran pesanan",
    "paymentStatus": "Lunas",
    "note": "Bayar penuh via BCA"
  },
  "meta": null
}
```
**422** — amount ≤ 0, method/category tidak dikenal. **409** — order belum disetujui.

### 8.2 `GET /transactions?search=&from=&to=&status=&categoryId=&page=&limit=`
Filter sesuai `HistoriPage.jsx` frontend. Response seperti 8.1 dalam `data` array + `meta` paginasi, dengan join `methodName`, `categoryName`.

### 8.3 `GET /transactions/:id`
Detail + `order` ringkas bila `orderId` terisi.

---

## 9. Pengguna (Admin only)

### 9.1 `GET /users` — daftar (tanpa `password_hash`).
### 9.2 `POST /users`
```json
{
  "fullName": "Yuni Aulia",
  "email": "yuni@dapurpejabat.id",
  "phone": "0811-0005-0005",
  "password": "rahasia123",
  "role": "Kasir"
}
```
**201** — user tanpa hash. **409** — email sudah dipakai.
### 9.3 `PUT /users/:userId`
```json
{ "fullName": "Yuni Aulia S.", "role": "Admin", "accountStatus": "Nonaktif" }
```
### 9.4 `DELETE /users/:userId` — soft: set `Nonaktif` bila punya relasi; hard delete bila bebas. Respons 200.

---

## 10. Master Data (Admin only, kecuali GET)

### 10.1 Payment Methods
- `GET /payment-methods` → semua; `POST` body `{ "methodName", "description", "isActive" }`; `PUT /payment-methods/:methodId`; `DELETE /payment-methods/:methodId` (409 bila dipakai transaksi).
```json
{ "success": true, "message": "Daftar metode pembayaran",
  "data": [
    { "methodId": "PM-001", "methodName": "Transfer bank", "description": "Transfer ke rekening BCA Dapur Pejabat", "isActive": true }
  ], "meta": null }
```

### 10.2 Bank Accounts
- `GET | POST | PUT /bank-accounts/:accountId`, `DELETE`.
```json
{ "accountId": 1, "bankName": "BCA", "accountNumber": "123 456 7890", "accountHolder": "Dapur Pejabat", "isActive": true }
```

### 10.3 Transaction Categories
- `GET | POST | PUT /transaction-categories/:categoryId`, `DELETE` (409 bila dipakai).
```json
{ "categoryId": "CAT-003", "categoryName": "DP / Uang muka", "description": "Uang muka pesanan besar" }
```

---

## 11. Template WhatsApp

### 11.1 `GET /wa-templates`
```json
{
  "success": true,
  "message": "Daftar template",
  "data": [
    {
      "templateId": 5,
      "templateKey": "orderReady",
      "templateName": "Pesanan selesai & segera diantar",
      "messageBody": "Halo {nama}\n\nKabar gembira! Pesanan Anda {id_pesanan}...",
      "isActive": true,
      "isCustom": false,
      "availableVars": ["{nama}","{id_pesanan}","{detail}","{porsi}","{tanggal}","{waktu}"]
    }
  ],
  "meta": null
}
```
### 11.2 `PUT /wa-templates/:templateKey`
```json
{ "messageBody": "Halo {nama}! Pesanan {id_pesanan} siap diantar jam {waktu}. 🚚", "isActive": true }
```
### 11.3 `POST /wa-templates/:templateKey/reset` — kembalikan default. **404** bila key tidak dikenal.

---

## 12. Dashboard & Laporan

### 12.1 `GET /dashboard/stats`
```json
{
  "success": true,
  "message": "Statistik dashboard",
  "data": {
    "totalOrders": 6,
    "waitingAction": 3,
    "inProgress": 1,
    "completed": 1,
    "rejected": 1,
    "revenueLunas": 6425000
  },
  "meta": null
}
```
### 12.2 `GET /dashboard/activity` — 5 pesanan terbaru (format 7.1, `limit: 5`).

### 12.3 `GET /reports/summary?period=bulanan&categoryId=CAT-001`
`period`: `harian|mingguan|bulanan`.
```json
{
  "success": true,
  "message": "Rekapitulasi laporan",
  "data": {
    "period": "bulanan",
    "categoryFilter": "CAT-001",
    "countTransactions": 3,
    "countLunas": 3,
    "totalLunas": 6425000,
    "totalAll": 6425000,
    "averageLunas": 2141666,
    "byCategory": [
      { "categoryName": "Pembayaran pesanan", "count": 3, "sum": 6425000 }
    ],
    "byMethod": [
      { "methodName": "Transfer bank", "sum": 5275000 },
      { "methodName": "QRIS", "sum": 4800000 }
    ]
  },
  "meta": null
}
```
### 12.4 `GET /reports/export?format=csv&period=bulanan`
`Content-Type: text/csv`; baris pertama header; kolom: `transaction_id, order_id, customer_name, transaction_date, amount, method_name, category_name, payment_status`. Dispositions `attachment; filename="laporan-bulanan.csv"`.

---

## 13. Contoh Alur Uji End-to-End (konsisten demoData)

```bash
# 1. Login admin
TOKEN=$(curl -s -X POST localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"raka@dapurpejabat.id","password":"password123"}' | jq -r '.data.token')

# 2. Pelanggan kirim permintaan (tanpa token)
curl -X POST localhost:3000/api/v1/public/orders -H 'Content-Type: application/json' \
  -d '{"customerName":"Budi","customerPhone":"08129998888","requestDetail":"Nasi kotak 40 porsi","portions":40,"scheduledDate":"2026-11-20","scheduledTime":"12:00"}'

# 3. Admin evaluasi + setujui DP-261112-009
curl -X POST localhost:3000/api/v1/orders/DP-261112-009/approve -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"estimateAmount":1400000}'

# 4. Dapat link WA instruksi bayar
curl "localhost:3000/api/v1/orders/DP-261112-009/wa-link?template=orderApproved" -H "Authorization: Bearer $TOKEN"

# 5. Verifikasi pembayaran (order → Lunas + Diproses dapur, transaksi otomatis)
curl -X POST localhost:3000/api/v1/orders/DP-261112-009/verify-payment -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"methodName":"Transfer bank"}'

# 6. Selesaikan pesanan
curl -X POST localhost:3000/api/v1/orders/DP-261112-009/complete -H "Authorization: Bearer $TOKEN"

# 7. Cek laporan berubah
curl "localhost:3000/api/v1/reports/summary?period=bulanan" -H "Authorization: Bearer $TOKEN"
```
