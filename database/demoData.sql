-- ============================================================
--  demoData.sql — Dapur Pejabat POS · Backend Database
--  Konversi data dummy frontend (src/data.js + src/whatsapp.js)
--  Kompatibel MySQL 8+ · Tanpa ORM
--
--  Aturan penamaan:
--  - Hindari reserved keywords: order→orders, status→order_status/
--    payment_status, date→scheduled_date, time→scheduled_time
--  - Semua kolom uang: DECIMAL(12,0) (Rupiah tanpa sen)
--  - ENUM dipakai untuk status agar konsisten dengan SOT
-- ============================================================

CREATE DATABASE IF NOT EXISTS dapur_pejabat_pos
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE dapur_pejabat_pos;

-- ------------------------------------------------------------
--  Peran pengguna
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  role_id     TINYINT UNSIGNED PRIMARY KEY,
  role_name   VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) DEFAULT NULL
) ENGINE=InnoDB;

INSERT INTO roles (role_id, role_name, description) VALUES
  (1, 'Admin',            'Akses penuh seluruh modul'),
  (2, 'Kasir',            'Transaksi POS, histori, detail pesanan'),
  (3, 'Staf Operasional', 'Lihat permintaan, input evaluasi dapur')
ON DUPLICATE KEY UPDATE role_name = VALUES(role_name);

-- ------------------------------------------------------------
--  Pengguna / staf  (sumber: initialStaff di src/data.js)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  user_id        VARCHAR(20)  PRIMARY KEY,
  full_name      VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,
  phone          VARCHAR(25)  DEFAULT NULL,
  password_hash  VARCHAR(255) NOT NULL,          -- bcrypt; dummy = 'password123'
  role_id        TINYINT UNSIGNED NOT NULL,
  account_status ENUM('Aktif','Nonaktif') NOT NULL DEFAULT 'Aktif',
  joined_date    DATE NOT NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(role_id)
) ENGINE=InnoDB;

-- Dummy hash bcrypt untuk 'password123' (contoh; diganti saat seed nyata)
INSERT INTO users (user_id, full_name, email, phone, password_hash, role_id, account_status, joined_date) VALUES
  ('USR-001','Raka Pratama','raka@dapurpejabat.id','0811-0001-0001','$2b$10$dummyhashRakaPratama0000000000000000000000000000',1,'Aktif','2026-01-01'),
  ('USR-002','Mira Lestari','mira@dapurpejabat.id','0811-0002-0002','$2b$10$dummyhashMiraLestari000000000000000000000000000',2,'Aktif','2026-03-15'),
  ('USR-003','Dimas Saputra','dimas@dapurpejabat.id','0811-0003-0003','$2b$10$dummyhashDimasSaputra0000000000000000000000000',3,'Aktif','2026-06-02'),
  ('USR-004','Salsa Putri','salsa@dapurpejabat.id','0811-0004-0004','$2b$10$dummyhashSalsaPutri000000000000000000000000000',2,'Nonaktif','2026-08-10')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

-- ------------------------------------------------------------
--  Pesanan / permintaan  (sumber: initialOrders di src/data.js)
--  Status pesanan:  Menunggu evaluasi → Menunggu pembayaran
--                   → Diproses dapur → Selesai | Ditolak
--  Status bayar:    Belum dibayar | Menunggu verifikasi | Lunas | Tidak ada
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  order_id          VARCHAR(20)  PRIMARY KEY,          -- 'DP-261112-008'
  customer_name      VARCHAR(100) NOT NULL,
  customer_phone    VARCHAR(25)  NOT NULL,
  request_detail    TEXT         NOT NULL,
  portions          INT UNSIGNED NOT NULL DEFAULT 1,
  scheduled_date    DATE         NOT NULL,
  scheduled_time    TIME         NOT NULL,
  estimate_amount   DECIMAL(12,0) NOT NULL DEFAULT 0,
  order_status      ENUM('Menunggu evaluasi','Menunggu pembayaran','Diproses dapur','Selesai','Ditolak')
                                  NOT NULL DEFAULT 'Menunggu evaluasi',
  payment_status    ENUM('Belum dibayar','Menunggu verifikasi','Lunas','Tidak ada')
                                  NOT NULL DEFAULT 'Belum dibayar',
  channel           VARCHAR(30)  NOT NULL DEFAULT 'Form website',
  kitchen_evaluation TEXT        DEFAULT NULL,
  rejection_reason  VARCHAR(500) DEFAULT NULL,
  created_by        VARCHAR(20)  DEFAULT NULL,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_creator FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL,
  INDEX idx_orders_status (order_status),
  INDEX idx_orders_sched (scheduled_date),
  INDEX idx_orders_phone (customer_phone)
) ENGINE=InnoDB;

INSERT INTO orders
  (order_id, customer_name, customer_phone, request_detail, portions,
   scheduled_date, scheduled_time, estimate_amount, order_status, payment_status,
   channel, kitchen_evaluation, rejection_reason) VALUES
  ('DP-261112-008','Nadia Putri','0812-3456-7890','Nasi box ayam bakar, sayur, sambal untuk rapat dinas',35,'2026-11-12','11:30:00',1225000,'Menunggu evaluasi','Belum dibayar','Form website',NULL,NULL),
  ('DP-261112-007','Rizal Maulana','0813-2244-5511','Snack box rapat (isi 3 macam) dengan minuman teh manis',50,'2026-11-12','14:00:00',950000,'Menunggu pembayaran','Menunggu verifikasi','WhatsApp','Bahan tersedia. Tim dapur siap melayani sesuai jadwal.',NULL),
  ('DP-261112-006','Siti Rahma','0857-1199-2200','Prasmanan sederhana untuk acara syukuran keluarga, nasi, lauk 4 macam, minuman',80,'2026-11-13','10:00:00',4800000,'Diproses dapur','Lunas','Form website','Bahan dikonfirmasi tersedia. Jadwal dapur sudah dialokasikan.',NULL),
  ('DP-261112-005','Andi Saputra','0812-9087-1122','Kopi, teh, dan gorengan untuk pertemuan komunitas',25,'2026-11-11','15:30:00',625000,'Selesai','Lunas','WhatsApp','Semua item sesuai permintaan. Pengiriman tepat waktu.',NULL),
  ('DP-261112-004','Dewi Anggraini','0821-7788-3322','Nasi kotak ikan fillet dengan lontong dan sayur lodeh',20,'2026-11-11','12:00:00',700000,'Ditolak','Tidak ada','Form website','Stok ikan fillet tidak mencukupi pada tanggal diminta.','Bahan baku tidak tersedia sesuai tanggal permintaan.'),
  ('DP-261111-003','Bagas Wicaksono','0819-5566-7733','Makan siang box untuk pelatihan internal 2 hari berturut-turut',60,'2026-11-14','12:00:00',3600000,'Menunggu evaluasi','Belum dibayar','Form website',NULL,NULL)
ON DUPLICATE KEY UPDATE estimate_amount = VALUES(estimate_amount);

-- ------------------------------------------------------------
--  Metode pembayaran  (sumber: paymentMethods di src/data.js)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payment_methods (
  method_id    VARCHAR(10) PRIMARY KEY,          -- 'PM-001'
  method_name  VARCHAR(50)  NOT NULL UNIQUE,
  description  VARCHAR(255) DEFAULT NULL,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

INSERT INTO payment_methods (method_id, method_name, description, is_active) VALUES
  ('PM-001','Transfer bank','Transfer ke rekening BCA Dapur Pejabat',TRUE),
  ('PM-002','QRIS','Scan QRIS dari aplikasi dompet digital',TRUE)
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- ------------------------------------------------------------
--  Rekening bank  (sumber: bankAccounts di src/data.js)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bank_accounts (
  account_id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  bank_name      VARCHAR(50)  NOT NULL,
  account_number VARCHAR(30)  NOT NULL,
  account_holder VARCHAR(100) NOT NULL,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE KEY uq_bank_number (bank_name, account_number)
) ENGINE=InnoDB;

INSERT INTO bank_accounts (bank_name, account_number, account_holder, is_active) VALUES
  ('BCA','123 456 7890','Dapur Pejabat',TRUE),
  ('Mandiri','098 765 4321','Dapur Pejabat',FALSE)
ON DUPLICATE KEY UPDATE account_holder = VALUES(account_holder);

-- ------------------------------------------------------------
--  Kategori transaksi  (sumber: transactionCategories)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transaction_categories (
  category_id   VARCHAR(10) PRIMARY KEY,          -- 'CAT-001'
  category_name VARCHAR(80) NOT NULL UNIQUE,
  description   VARCHAR(255) DEFAULT NULL
) ENGINE=InnoDB;

INSERT INTO transaction_categories (category_id, category_name, description) VALUES
  ('CAT-001','Pembayaran pesanan','Pembayaran dari pesanan yang disetujui'),
  ('CAT-002','Penjualan langsung','Transaksi walk-in atau tanpa pesanan'),
  ('CAT-003','DP / Uang muka','Uang muka pesanan besar'),
  ('CAT-004','Pelunasan','Sisa pelunasan setelah DP')
ON DUPLICATE KEY UPDATE description = VALUES(description);

-- ------------------------------------------------------------
--  Transaksi  (sumber: initialTransactions di src/data.js)
--  order_id NULL = penjualan langsung (frontend: '-')
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transactions (
  transaction_id  VARCHAR(20) PRIMARY KEY,        -- 'TRX-261112-009'
  order_id        VARCHAR(20) DEFAULT NULL,        -- NULL bila tanpa pesanan
  customer_name   VARCHAR(100) NOT NULL,
  transaction_date DATE NOT NULL,
  amount          DECIMAL(12,0) NOT NULL,
  method_id       VARCHAR(10) NOT NULL,
  category_id     VARCHAR(10) NOT NULL,
  payment_status  ENUM('Lunas','Menunggu verifikasi','Belum dibayar')
                              NOT NULL DEFAULT 'Belum dibayar',
  note            VARCHAR(255) DEFAULT NULL,
  created_by      VARCHAR(20) DEFAULT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_trx_order    FOREIGN KEY (order_id)   REFERENCES orders(order_id) ON DELETE SET NULL,
  CONSTRAINT fk_trx_method   FOREIGN KEY (method_id)  REFERENCES payment_methods(method_id),
  CONSTRAINT fk_trx_category FOREIGN KEY (category_id) REFERENCES transaction_categories(category_id),
  CONSTRAINT fk_trx_creator  FOREIGN KEY (created_by)  REFERENCES users(user_id) ON DELETE SET NULL,
  INDEX idx_trx_date (transaction_date),
  INDEX idx_trx_status (payment_status)
) ENGINE=InnoDB;

INSERT INTO transactions
  (transaction_id, order_id, customer_name, transaction_date, amount,
   method_id, category_id, payment_status, note) VALUES
  ('TRX-261112-009','DP-261112-005','Andi Saputra','2026-11-12',625000,'PM-001','CAT-001','Lunas','Lunas via BCA'),
  ('TRX-261112-008','DP-261112-006','Siti Rahma','2026-11-12',4800000,'PM-002','CAT-001','Lunas','Konfirmasi WA jam 09.14'),
  ('TRX-261111-007',NULL,'Penjualan langsung','2026-11-11',325000,'PM-002','CAT-002','Lunas','Walk-in pelanggan'),
  ('TRX-261111-006','DP-261112-007','Rizal Maulana','2026-11-11',950000,'PM-001','CAT-001','Menunggu verifikasi','Bukti diterima via WA'),
  ('TRX-261110-005',NULL,'Penjualan langsung','2026-11-10',150000,'PM-002','CAT-002','Lunas',NULL),
  ('TRX-261109-004',NULL,'Penjualan langsung','2026-11-09',475000,'PM-001','CAT-002','Lunas',NULL),
  ('TRX-261108-003',NULL,'Penjualan langsung','2026-11-08',2100000,'PM-001','CAT-003','Lunas','DP pesanan bulan depan')
ON DUPLICATE KEY UPDATE amount = VALUES(amount);

-- ------------------------------------------------------------
--  Template pesan WhatsApp
--  (sumber: DEFAULT_TEMPLATES di src/whatsapp.js — key dipakai
--   tombol WA di OrderDetail/OrdersPage)
--  Variabel: {nama} {id_pesanan} {detail} {porsi} {tanggal}
--            {waktu} {total} {status} {alasan}
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS wa_message_templates (
  template_id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  template_key  VARCHAR(40) NOT NULL UNIQUE,     -- 'orderApproved', 'orderReady', dst.
  template_name VARCHAR(100) NOT NULL,
  message_body   TEXT NOT NULL,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO wa_message_templates (template_key, template_name, message_body, is_active) VALUES
  ('contact','Chat bebas ke pelanggan','Halo {nama}, saya admin Dapur Pejabat. Ada yang bisa kami bantu terkait pesanan Anda?',TRUE),
  ('orderApproved','Pesanan disetujui & instruksi pembayaran','Halo {nama}, permintaan Anda {id_pesanan} telah DISETUJUI.\n\nDetail: {detail}\nPorsi: {porsi}\nJadwal: {tanggal} {waktu}\nTotal: {total}\n\nPembayaran via transfer bank atau QRIS. Setelah membayar, kirim bukti pembayaran melalui chat ini. Terima kasih.',TRUE),
  ('orderRejected','Pesanan ditolak','Halo {nama}, mohon maaf permintaan Anda {id_pesanan} tidak dapat kami penuhi saat ini.\n\nAlasan: {alasan}\n\nSilakan hubungi kami untuk alternatif.',TRUE),
  ('paymentVerified','Pembayaran terverifikasi','Halo {nama}, pembayaran untuk {id_pesanan} sudah kami VERIFIKASI. Pesanan Anda sedang diproses tim dapur. Terima kasih!',TRUE),
  ('orderReady','Pesanan selesai & segera diantar','Halo {nama}\n\nKabar gembira! Pesanan Anda {id_pesanan} sudah SELESAI dan akan segera DIANTARKAN.\n\nDetail pesanan:\n- {detail}\n- {porsi} porsi\n- Jadwal: {tanggal} pukul {waktu}\n\nMohon pastikan ada yang menerima di lokasi. Hubungi kami jika ada pertanyaan.\n\nTerima kasih telah memesan di Dapur Pejabat!',TRUE),
  ('statusUpdate','Perubahan status pesanan','Halo {nama}, update pesanan {id_pesanan}: status saat ini \"{status}\". Terima kasih telah memesan di Dapur Pejabat.',TRUE)
ON DUPLICATE KEY UPDATE message_body = VALUES(message_body);

-- ------------------------------------------------------------
--  Pengaturan aplikasi  (sumber: localStorage keys frontend)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key   VARCHAR(50) PRIMARY KEY,          -- 'admin_whatsapp'
  setting_value TEXT NOT NULL,
  description   VARCHAR(255) DEFAULT NULL,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO app_settings (setting_key, setting_value, description) VALUES
  ('admin_whatsapp','6281200000000','Nomor WhatsApp admin utama (frontend: dp_admin_whatsapp)'),
  ('business_name','Dapur Pejabat','Nama usaha'),
  ('business_tagline','Solusi konsumsi acara profesional','Tagline'),
  ('language','id','Bahasa antarmuka default')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);

-- ============================================================
--  Verifikasi cepat (jalankan setelah seed):
--  SELECT COUNT(*) FROM orders;          -- 6
--  SELECT COUNT(*) FROM transactions;    -- 7
--  SELECT COUNT(*) FROM users;           -- 4
--  SELECT COUNT(*) FROM wa_message_templates; -- 6
-- ============================================================
