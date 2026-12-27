#!/usr/bin/env bash
# =============================================================================
# Kasir KU — Script Backup Otomatis Database MySQL/MariaDB
#
# Cara pakai (via cron cPanel harian, contoh pukul 02:30):
#   DB_NAME=nama_db DB_USER=user_db DB_PASS='rahasia' BACKUP_DIR=/home/user/backups/kasirku \
#     bash /home/user/public_html/kasirku/migrations/backup_kasirku_db.sh
#
# Catatan keamanan:
#   - Jangan menulis password database langsung di dalam script ini.
#   - Simpan hasil backup di luar folder public_html.
#   - Berikan izin eksekusi: chmod +x backup_kasirku_db.sh
# =============================================================================

set -euo pipefail

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:?Wajib set env DB_NAME}"
DB_USER="${DB_USER:?Wajib set env DB_USER}"
DB_PASS="${DB_PASS:-}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/kasirku}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

TIMESTAMP="$(date '+%Y%m%d_%H%M%S')"
OUT_FILE="${BACKUP_DIR}/kasirku_${DB_NAME}_${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

TMP_CNF="$(mktemp)"
trap 'rm -f "$TMP_CNF"' EXIT
chmod 600 "$TMP_CNF"

cat > "$TMP_CNF" <<EOF
[client]
host=${DB_HOST}
port=${DB_PORT}
user=${DB_USER}
password=${DB_PASS}
EOF

echo "[$(date -Is)] Memulai backup database '${DB_NAME}'..."
mysqldump --defaults-extra-file="$TMP_CNF" \
  --single-transaction \
  --routines \
  --triggers \
  --hex-blob \
  --default-character-set=utf8mb4 \
  "$DB_NAME" | gzip -9 > "$OUT_FILE"

chmod 600 "$OUT_FILE"
FILE_SIZE="$(du -h "$OUT_FILE" | cut -f1)"
echo "[$(date -Is)] Backup selesai: ${OUT_FILE} (${FILE_SIZE})"

# Hapus backup lama melebihi masa retensi
find "$BACKUP_DIR" -maxdepth 1 -type f -name "kasirku_${DB_NAME}_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "[$(date -Is)] Rotasi retensi ${RETENTION_DAYS} hari selesai."
