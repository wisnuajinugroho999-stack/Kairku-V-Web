-- ============================================================================
-- KASIR KU — MIGRASI ADDITIVE & OPTIMASI INDEKS (2026, ZERO-DOWNTIME)
-- Kompatibel dengan MySQL 8.0+ / MariaDB 10.6+
--
-- AMAN UNTUK PRODUKSI:
-- - Hanya menambah tabel/kolom/indeks baru (tanpa DROP, tanpa merusak v1/v2 lama).
-- - Idempotent bila dijalankan ulang (menggunakan IF NOT EXISTS / cek information_schema).
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- 1. Tabel Daftar Blokir WhatsApp Pelanggan (per outlet)
--    Digunakan untuk mencegah nomor WA tertentu melakukan pemesanan online.
CREATE TABLE IF NOT EXISTS blocked_whatsapp_numbers (
    store_id          VARCHAR(64)  NOT NULL,
    phone_normalized  VARCHAR(32)  NOT NULL, -- format normalisasi 628...
    customer_name     VARCHAR(150) NOT NULL DEFAULT '',
    reason            VARCHAR(255) NOT NULL DEFAULT '',
    blocked_by        VARCHAR(64)  NOT NULL DEFAULT '',
    created_at_ms     BIGINT       NOT NULL DEFAULT 0,
    updated_at_ms     BIGINT       NOT NULL DEFAULT 0,
    PRIMARY KEY (store_id, phone_normalized),
    KEY idx_blocked_wa_created (store_id, created_at_ms)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tambah kolom opsional Ongkir pada tabel orders (additive, default kosong / 0)
SET @db_name := DATABASE();

SET @col_courier_exists := (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'courier_name'
);
SET @sql_add_courier := IF(
    @col_courier_exists = 0,
    "ALTER TABLE orders ADD COLUMN courier_name VARCHAR(80) NOT NULL DEFAULT '' AFTER payment_fee",
    "SELECT 'orders.courier_name already exists'"
);
PREPARE stmt_c FROM @sql_add_courier;
EXECUTE stmt_c;
DEALLOCATE PREPARE stmt_c;

SET @col_shipping_exists := (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'shipping_fee'
);
SET @sql_add_shipping := IF(
    @col_shipping_exists = 0,
    "ALTER TABLE orders ADD COLUMN shipping_fee BIGINT NOT NULL DEFAULT 0 AFTER courier_name",
    "SELECT 'orders.shipping_fee already exists'"
);
PREPARE stmt_s FROM @sql_add_shipping;
EXECUTE stmt_s;
DEALLOCATE PREPARE stmt_s;

-- 3. Indeks Optimasi Query (Tanggal, Rentang Tanggal, Status Pesanan, WA, Kurir)
--    Catatan: MySQL tidak selalu mendukung CREATE INDEX IF NOT EXISTS di semua versi,
--    sehingga memakai pengecekan information_schema.STATISTICS yang kompatibel lintas versi.

SET @idx_orders_date_status := (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'orders' AND INDEX_NAME = 'idx_orders_date_status'
);
SET @sql_idx1 := IF(
    @idx_orders_date_status = 0,
    "CREATE INDEX idx_orders_date_status ON orders (store_id, queue_date, order_status, is_deleted)",
    "SELECT 'idx_orders_date_status already exists'"
);
PREPARE s1 FROM @sql_idx1; EXECUTE s1; DEALLOCATE PREPARE s1;

SET @idx_orders_courier := (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'orders' AND INDEX_NAME = 'idx_orders_courier_date'
);
SET @sql_idx2 := IF(
    @idx_orders_courier = 0,
    "CREATE INDEX idx_orders_courier_date ON orders (store_id, courier_name, queue_date)",
    "SELECT 'idx_orders_courier_date already exists'"
);
PREPARE s2 FROM @sql_idx2; EXECUTE s2; DEALLOCATE PREPARE s2;

SET @idx_orders_shipping := (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'orders' AND INDEX_NAME = 'idx_orders_shipping_date'
);
SET @sql_idx3 := IF(
    @idx_orders_shipping = 0,
    "CREATE INDEX idx_orders_shipping_date ON orders (store_id, queue_date, shipping_fee)",
    "SELECT 'idx_orders_shipping_date already exists'"
);
PREPARE s3 FROM @sql_idx3; EXECUTE s3; DEALLOCATE PREPARE s3;

SET @idx_orders_source_status := (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'orders' AND INDEX_NAME = 'idx_orders_source_status'
);
SET @sql_idx4 := IF(
    @idx_orders_source_status = 0,
    "CREATE INDEX idx_orders_source_status ON orders (store_id, source, order_status, queue_date)",
    "SELECT 'idx_orders_source_status already exists'"
);
PREPARE s4 FROM @sql_idx4; EXECUTE s4; DEALLOCATE PREPARE s4;

SET @idx_notif_order := (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'notification_events' AND INDEX_NAME = 'idx_notif_events_order'
);
SET @sql_idx5 := IF(
    @idx_notif_order = 0,
    "CREATE INDEX idx_notif_events_order ON notification_events (store_id, order_id, created_at_ms)",
    "SELECT 'idx_notif_events_order already exists'"
);
PREPARE s5 FROM @sql_idx5; EXECUTE s5; DEALLOCATE PREPARE s5;

-- 4. Pastikan indeks tanggal transaksi legacy (jika tabel transactions ada)
SET @trx_tbl_exists := (
    SELECT COUNT(*) FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'transactions'
);
SET @idx_trx_date := (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'transactions' AND INDEX_NAME = 'idx_transactions_store_date_status'
);
SET @sql_idx6 := IF(
    @trx_tbl_exists > 0 AND @idx_trx_date = 0,
    "CREATE INDEX idx_transactions_store_date_status ON transactions (store_id, tanggal, status)",
    "SELECT 'idx_transactions_store_date_status skipped or already exists'"
);
PREPARE s6 FROM @sql_idx6; EXECUTE s6; DEALLOCATE PREPARE s6;

-- 5. Tabel metadata addon varian per order (pengganti file JSON uploads_private/order_addons/)
--    Rekomendasi jangka panjang: pindahkan penyimpanan decrement addon ke tabel ini.
CREATE TABLE IF NOT EXISTS order_item_addons (
    id          VARCHAR(64) NOT NULL,
    store_id    VARCHAR(64) NOT NULL,
    order_id    VARCHAR(64) NOT NULL,
    variant_id  VARCHAR(64) NOT NULL,
    qty         INT         NOT NULL DEFAULT 1,
    created_at_ms BIGINT    NOT NULL DEFAULT 0,
    PRIMARY KEY (store_id, id),
    KEY idx_order_item_addons_order (store_id, order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
