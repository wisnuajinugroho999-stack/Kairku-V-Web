/**
 * Kasir KU Web — Modul Fitur "Tambahan" (11 Sub-Menu) & "Atur Akses Cepat"
 * Paritas penuh dengan TambahanHubScreen.kt & OwnerPage.ATUR_AKSES_CEPAT di Android.
 * Terhubung langsung ke 1 database MySQL yang sama (/v2/*).
 */
(function (global) {
  'use strict';

  const U = global.KasirUtil;
  const esc = U.esc;

  const TAMBAHAN_MENU_OPTIONS = [
    { key: 'atur_menu_web', icon: '🏪', title: 'Atur Produk Menu Web', sub: 'Pilih produk, harga tampil & link web self-order pelanggan.' },
    { key: 'preview_menu_web', icon: '👁️', title: 'Preview Menu Web', sub: 'Lihat pratinjau tampilan web pelanggan (HP, Tablet, PC).' },
    { key: 'pembayaran_qr', icon: '💳', title: 'QR Code Pembayaran (QRIS & Bank)', sub: 'Upload/ganti gambar QRIS aktif & kelola rekening bank toko.' },
    { key: 'qr_meja', icon: '🪑', title: 'QR Code Meja & Take Away', sub: 'Kelola, rotasi token, dan cetak kartu QR Meja serta Take Away.' },
    { key: 'retur_penjualan', icon: '↩️', title: 'Retur Penjualan & Penyesuaian Nota', sub: 'Pengembalian barang, refund, dan pemulihan stok otomatis.' },
    { key: 'loyalty_voucher', icon: '🎁', title: 'Poin, Voucher & Member Loyalty', sub: 'Kelola kode promo kupon diskon dan poin pelanggan.' },
    { key: 'layanan', icon: '🛎️', title: 'Layanan', sub: 'Atur biaya layanan (service fee) dan persentase pajak struk.' },
    { key: 'layar_pelanggan', icon: '🖥️', title: 'Layar Pelanggan (Customer Display)', sub: 'Mode tampilan khusus keranjang & total belanja live.' },
    { key: 'log_aktivitas', icon: '📋', title: 'Log Aktivitas Karyawan', sub: 'Pantau riwayat login, transaksi, stok, dan tindakan kasir.' },
    { key: 'qr_code', icon: '🏷️', title: 'QR Code (Label Produk)', sub: 'Generate dan cetak label Barcode / QR Code produk.' },
    { key: 'scanner', icon: '📷', title: 'Scanner', sub: 'Konfigurasi & tes scanner USB OTG / Bluetooth HID.' }
  ];

  const ALL_QUICK_MENUS = [
    { key: 'pos', label: 'Kasir / POS', desc: 'Transaksi cepat & + Ongkir', icon: '🛒', bg: 'var(--primary-container)', fg: 'var(--on-primary-container)' },
    { key: 'orders', label: 'Pesanan Online', desc: 'Antrean pesanan web & QR meja', icon: '🧾', bg: 'var(--teal-bg)', fg: 'var(--teal-text)' },
    { key: 'products', label: 'Produk & Stok', desc: 'Katalog, diskon & expired', icon: '📦', bg: 'var(--success-bg)', fg: 'var(--success-text)' },
    { key: 'gudang', label: 'Gudang & Stok', desc: 'Masuk/keluar, opname & supplier', icon: '🏭', bg: 'var(--primary-container)', fg: 'var(--on-primary-container)' },
    { key: 'reports', label: 'Laporan Ongkir', desc: 'Filter tanggal & kurir', icon: '📈', bg: 'var(--warning-bg)', fg: 'var(--warning-text)' },
    { key: 'customers', label: 'Pelanggan', desc: 'Toggle ceklis & Blokir WA', icon: '👥', bg: 'var(--primary-container)', fg: 'var(--on-primary-container)' },
    { key: 'history', label: 'Riwayat Penjualan', desc: 'Cari transaksi & cetak struk', icon: '🕒', bg: 'var(--surface-var)', fg: 'var(--text)' },
    { key: 'tambahan', label: 'Tambahan', desc: 'QR, Menu Web, Voucher, Retur', icon: '🧩', bg: 'var(--warning-bg)', fg: 'var(--warning-text)' },
    { key: 'settings', label: 'Pengaturan', desc: 'Profil toko, pajak & tema', icon: '⚙️', bg: 'var(--teal-bg)', fg: 'var(--teal-text)' }
  ];

  const QUICK_PREF_KEY = 'kasirku_web_quick_menus';

  function getSavedQuickKeys() {
    try {
      const arr = JSON.parse(localStorage.getItem(QUICK_PREF_KEY) || 'null');
      if (Array.isArray(arr) && arr.length > 0) return arr;
    } catch (_) { /* ignore */ }
    return ['pos', 'orders', 'products', 'reports'];
  }

  function saveQuickKeys(keys) {
    try { localStorage.setItem(QUICK_PREF_KEY, JSON.stringify(keys)); } catch (_) { /* ignore */ }
  }

  function playBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 1100;
      gain.gain.value = 0.15;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, 130);
    } catch (_) { /* ignore */ }
  }

  function qrImgUrl(text, size) {
    const sz = size || 180;
    if (global.KasirQR && global.KasirQR.toDataUrl) {
      return global.KasirQR.toDataUrl(String(text || ''), sz);
    }
    return '';
  }

  async function askConfirm(opts) {
    if (global.KasirConfirm) return global.KasirConfirm(opts);
    return true;
  }

  function renderTambahanHtml(ctx) {
    const { state, storeId, menuUrl } = ctx;
    const sub = state.tambahanSub || 'menu';

    if (sub === 'menu') {
      return `
        <div class="tambahan-section-title">Fitur Tambahan &amp; Perangkat</div>
        <div class="tambahan-list">
          ${TAMBAHAN_MENU_OPTIONS.map((opt) => `
            <button type="button" class="tambahan-row" data-tamb-open="${opt.key}">
              <div class="tambahan-icon">${opt.icon}</div>
              <div class="tambahan-text">
                <div class="tambahan-title">${esc(opt.title)}</div>
                <div class="tambahan-sub">${esc(opt.sub)}</div>
              </div>
              <span class="tambahan-chevron">›</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    const opt = TAMBAHAN_MENU_OPTIONS.find((o) => o.key === sub) || { title: sub };
    const backBar = `
      <div class="subpage-bar">
        <button type="button" class="btn btn-outline btn-sm" id="tamb-back-btn">← Kembali</button>
        <div style="min-width:0;flex:1">
          <div style="font-weight:800;font-size:15px">${esc(opt.title)}</div>
          <div class="text-muted">Tambahan / ${esc(opt.title)}</div>
        </div>
      </div>
    `;

    if (sub === 'atur_menu_web') {
      return backBar + `
        <div class="card mb-3">
          <div class="card-header">
            <div><h3 class="card-title">Link Menu Web Pelanggan</h3><p class="card-sub">Bagikan link ini agar pelanggan bisa memesan langsung ke sistem antrean Kasir KU.</p></div>
            <button type="button" class="btn btn-teal btn-sm" data-tamb-open="preview_menu_web">Preview Menu Web</button>
          </div>
          <div class="row">
            <input class="input" style="flex:1;min-width:220px" readonly value="${esc(menuUrl)}" id="tamb-menu-url">
            <button type="button" class="btn btn-outline-primary" id="tamb-copy-menu-url">Salin Link</button>
            <a class="btn btn-primary" href="${esc(menuUrl)}" target="_blank" rel="noopener">Buka Tab Baru</a>
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Produk Aktif di Menu Web (${state.products.length})</h3>
            <button type="button" class="btn btn-outline btn-sm" data-go="products">Kelola Produk</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Produk</th><th>Kategori</th><th class="num">Harga Jual</th><th class="num">Stok</th></tr></thead>
              <tbody>
                ${state.products.map((p) => `
                  <tr>
                    <td>
                      <div class="row" style="flex-wrap:nowrap">
                        ${ctx.renderProductThumbHtml(p.foto_url, p.nama_produk, true)}
                        <strong>${esc(p.nama_produk)}</strong>
                      </div>
                    </td>
                    <td>${esc(p.kategori || 'Umum')}</td>
                    <td class="num fw-700 text-primary">${esc(U.formatRupiah(p.harga_jual))}</td>
                    <td class="num">${Number(p.stok) || 0}</td>
                  </tr>
                `).join('') || '<tr><td colspan="4" class="empty-state">Belum ada produk.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    if (sub === 'preview_menu_web') {
      const mode = state.previewDevice || 'hp';
      const frameW = mode === 'hp' ? '390px' : (mode === 'tablet' ? '768px' : '100%');
      return backBar + `
        <div class="toolbar">
          <button type="button" class="chip ${mode === 'hp' ? 'active' : ''}" data-prev-dev="hp">📱 HP (390px)</button>
          <button type="button" class="chip ${mode === 'tablet' ? 'active' : ''}" data-prev-dev="tablet">📲 Tablet (768px)</button>
          <button type="button" class="chip ${mode === 'pc' ? 'active' : ''}" data-prev-dev="pc">💻 PC (100%)</button>
          <a class="btn btn-outline btn-sm" href="${esc(menuUrl)}" target="_blank" rel="noopener">Buka Penuh ↗</a>
        </div>
        <div class="preview-frame-wrap" style="width:min(${frameW}, 100%)">
          <iframe class="preview-iframe" src="${esc(menuUrl)}" title="Preview Menu Web Kasir KU"></iframe>
        </div>
      `;
    }

    if (sub === 'pembayaran_qr') {
      const methods = state.paymentMethods || [];
      return backBar + `
        <div class="card mb-3">
          <div class="card-header">
            <div><h3 class="card-title">Metode Pembayaran Non-Tunai (QRIS &amp; Bank)</h3><p class="card-sub">Tersinkronisasi ke halaman Menu Web &amp; endpoint /v2/payment-methods.</p></div>
            <button type="button" class="btn btn-primary btn-sm" id="pm-add-btn">+ Tambah QRIS / Bank</button>
          </div>
          ${methods.length === 0 ? `<div class="empty-state">Belum ada QRIS atau rekening bank terdaftar.</div>` : `
            <div class="order-grid">
              ${methods.map((m) => `
                <div class="order-card">
                  <div class="row-between">
                    <div>
                      <span class="badge ${m.method_type === 'QRIS' ? 'badge-primary' : 'badge-teal'}">${esc(m.method_type)}</span>
                      <div class="fw-700 mt-2">${esc(m.label)}</div>
                    </div>
                    <span class="badge ${Number(m.is_active) ? 'badge-success' : 'badge-danger'}">${Number(m.is_active) ? 'Aktif' : 'Nonaktif'}</span>
                  </div>
                  ${m.qris_image_url ? `<img src="${esc(U.safeImgUrl(m.qris_image_url))}" alt="QRIS" style="max-height:140px;object-fit:contain;border-radius:10px;background:#fff;padding:6px;border:1px solid var(--border)">` : ''}
                  ${m.bank_name ? `<div class="text-muted">${esc(m.bank_name)} • ${esc(m.account_number || '-')} a/n ${esc(m.account_holder || '-')}</div>` : ''}
                  <button type="button" class="btn btn-outline btn-sm" data-pm-edit="${esc(m.id)}">Edit</button>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;
    }

    if (sub === 'qr_meja') {
      const tables = state.tables || [];
      const takeawayUrl = `${menuUrl}&mode=TAKE_AWAY`;
      return backBar + `
        <div class="card mb-3">
          <div class="row-between">
            <div>
              <h3 class="card-title">QR Take Away</h3>
              <p class="card-sub">Pelanggan memesan tanpa nomor meja (bawa pulang).</p>
            </div>
            <button type="button" class="btn btn-outline-primary btn-sm" id="qr-print-all">🖨️ Cetak Semua Kartu QR</button>
          </div>
          <div class="row mt-2">
            <img src="${esc(qrImgUrl(takeawayUrl, 120))}" alt="QR Take Away" style="width:92px;height:92px;border-radius:10px;border:1px solid var(--border);background:#fff;padding:4px">
            <div style="flex:1;min-width:200px">
              <div class="text-muted mb-2">${esc(takeawayUrl)}</div>
              <button type="button" class="btn btn-outline btn-sm" id="qr-copy-ta">Salin Link Take Away</button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Daftar Meja Dine-In (${tables.length})</h3>
            <button type="button" class="btn btn-primary btn-sm" id="tbl-add-btn">+ Tambah Meja</button>
          </div>
          ${tables.length === 0 ? `<div class="empty-state">Belum ada meja terdaftar. Klik <strong>+ Tambah Meja</strong> untuk membuat QR Meja.</div>` : `
            <div class="order-grid">
              ${tables.map((t) => `
                <div class="order-card">
                  <div class="row-between">
                    <div>
                      <div class="order-code">${esc(t.table_name)} (${esc(t.table_code)})</div>
                      <div class="text-muted">Kapasitas ${t.capacity || 4} orang • Token v${t.token_version || 1}</div>
                    </div>
                    <span class="badge ${Number(t.is_active) ? 'badge-success' : 'badge-danger'}">${Number(t.is_active) ? 'Aktif' : 'Nonaktif'}</span>
                  </div>
                  <div class="row" style="justify-content:center">
                    <img src="${esc(qrImgUrl(t.qr_url, 150))}" alt="QR ${esc(t.table_code)}" style="width:130px;height:130px;background:#fff;padding:6px;border-radius:10px;border:1px solid var(--border)">
                  </div>
                  <div class="order-actions">
                    <button type="button" class="btn btn-outline btn-sm" data-tbl-copy="${esc(t.qr_url || '')}">Salin URL</button>
                    <button type="button" class="btn btn-outline-primary btn-sm" data-tbl-rotate="${esc(t.table_code)}">Rotasi QR</button>
                    <button type="button" class="btn btn-outline btn-sm" data-tbl-edit="${esc(t.table_code)}">Edit</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;
    }

    if (sub === 'retur_penjualan') {
      const returns = state.salesReturns || [];
      return backBar + `
        <div class="card">
          <div class="card-header">
            <div><h3 class="card-title">Retur Penjualan &amp; Penyesuaian Nota (${returns.length})</h3><p class="card-sub">Tersinkron ke tabel sales_returns.</p></div>
            <button type="button" class="btn btn-primary btn-sm" id="ret-add-btn">+ Catat Retur</button>
          </div>
          ${returns.length === 0 ? `<div class="empty-state">Belum ada riwayat retur penjualan.</div>` : `
            <div class="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>Nota Asal</th><th>Tanggal</th><th>Pelanggan</th><th>Resolusi</th><th>Alasan</th><th class="num">Nilai Retur</th></tr></thead>
                <tbody>
                  ${returns.map((r) => `
                    <tr>
                      <td><strong>#${esc(String(r.id || '').slice(-8))}</strong></td>
                      <td>#${esc(String(r.transaction_id || '').slice(-8))}</td>
                      <td>${esc(r.tanggal)} ${esc(r.waktu || '')}</td>
                      <td>${esc(r.customer_name || 'Umum')}</td>
                      <td><span class="badge badge-warning">${esc(r.resolution_mode || 'REFUND')}</span></td>
                      <td>${esc(r.alasan || '-')}</td>
                      <td class="num fw-700 text-danger">${esc(U.formatRupiah(r.total_return_value))}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      `;
    }

    if (sub === 'loyalty_voucher') {
      const vouchers = state.vouchers || [];
      const topMembers = [...state.customers].sort((a, b) => (Number(b.loyalty_points) || 0) - (Number(a.loyalty_points) || 0)).slice(0, 12);
      return backBar + `
        <div class="card mb-3">
          <div class="card-header">
            <div><h3 class="card-title">Kode Promo &amp; Voucher (${vouchers.length})</h3><p class="card-sub">Tersinkron ke tabel promo_vouchers.</p></div>
            <button type="button" class="btn btn-primary btn-sm" id="vch-add-btn">+ Tambah Voucher</button>
          </div>
          ${vouchers.length === 0 ? `<div class="empty-state">Belum ada voucher promo aktif.</div>` : `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Kode</th><th>Nama Promo</th><th>Diskon</th><th class="num">Min. Belanja</th><th class="num">Kuota</th><th>Berakhir</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  ${vouchers.map((v) => `
                    <tr>
                      <td><strong>${esc(v.code)}</strong></td>
                      <td>${esc(v.name)}</td>
                      <td>${v.discount_type === 'PERCENT' ? `${v.discount_value}%` : esc(U.formatRupiah(v.discount_value))}</td>
                      <td class="num">${esc(U.formatRupiah(v.min_purchase))}</td>
                      <td class="num">${v.used_count || 0} / ${v.quota || '∞'}</td>
                      <td>${esc(v.expiry_date || '-')}</td>
                      <td><span class="badge ${v.active ? 'badge-success' : 'badge-danger'}">${v.active ? 'Aktif' : 'Nonaktif'}</span></td>
                      <td>
                        <div class="row" style="flex-wrap:nowrap">
                          <button type="button" class="btn btn-outline btn-sm" data-vch-edit="${esc(v.id)}">Edit</button>
                          <button type="button" class="btn btn-outline-danger btn-sm" data-vch-del="${esc(v.id)}">Hapus</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
        <div class="card">
          <h3 class="card-title mb-2">Top Member &amp; Poin Loyalitas</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Pelanggan</th><th>No. WA</th><th class="num">Poin</th><th class="num">Saldo Kredit</th><th>Tier</th></tr></thead>
              <tbody>
                ${topMembers.map((c) => `
                  <tr>
                    <td><strong>${esc(c.nama)}</strong></td>
                    <td>${esc(c.no_telepon || '-')}</td>
                    <td class="num fw-700 text-primary">${U.formatNumber(c.loyalty_points || 0)}</td>
                    <td class="num">${esc(U.formatRupiah(c.credit_balance || 0))}</td>
                    <td><span class="badge badge-teal">${esc(c.tier_override || 'Reguler')}</span></td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="empty-state">Belum ada pelanggan.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    if (sub === 'layanan') {
      const s = state.store || {};
      return backBar + `
        <div class="card">
          <h3 class="card-title mb-2">Pengaturan Biaya Layanan &amp; Pajak</h3>
          <form id="tamb-layanan-form">
            <div class="form-grid-2">
              <label class="check-pill"><input type="checkbox" id="ly-svc-on" ${s.service_fee_enabled ? 'checked' : ''}> Aktifkan Biaya Layanan</label>
              <label class="check-pill"><input type="checkbox" id="ly-tax-on" ${s.tax_enabled ? 'checked' : ''}> Aktifkan Pajak (PPN)</label>
              <div class="field"><label>Nama Layanan</label><input class="input" id="ly-svc-name" value="${esc(s.service_fee_name || 'Biaya Layanan')}"></div>
              <div class="field"><label>Tipe Layanan</label>
                <select class="select" id="ly-svc-type">
                  <option value="NOMINAL" ${String(s.service_fee_type).toUpperCase() !== 'PERCENT' ? 'selected' : ''}>Nominal (Rp)</option>
                  <option value="PERCENT" ${String(s.service_fee_type).toUpperCase() === 'PERCENT' ? 'selected' : ''}>Persen (%)</option>
                </select>
              </div>
              <div class="field"><label>Nilai Biaya Layanan</label><input class="input" id="ly-svc-val" type="number" min="0" value="${Number(s.service_fee_value) || 0}"></div>
              <div class="field"><label>Nama Pajak</label><input class="input" id="ly-tax-name" value="${esc(s.tax_name || 'PPN')}"></div>
              <div class="field"><label>Persentase Pajak (%)</label><input class="input" id="ly-tax-pct" type="number" min="0" step="0.5" value="${Number(s.tax_percent) || 0}"></div>
            </div>
            <button type="submit" class="btn btn-primary mt-2">Simpan Pengaturan Layanan</button>
          </form>
        </div>
      `;
    }

    if (sub === 'layar_pelanggan') {
      const totals = ctx.calcCartTotals();
      return backBar + `
        <div class="customer-display-box">
          <div class="cd-card">
            <div class="row mb-3">
              <img src="${esc(global.KasirApi.config.iconUrl)}" alt="Kasir KU" style="width:44px;height:44px;border-radius:10px;background:#fff;padding:4px">
              <div>
                <div style="font-size:20px;font-weight:800">${esc(state.store.nama_warung || 'Kasir KU')}</div>
                <div style="opacity:.75;font-size:12px">Layar Pelanggan • Live Keranjang</div>
              </div>
            </div>
            ${state.cart.length === 0 ? `<div style="padding:36px 0;opacity:.8;font-size:16px">Selamat datang! Silakan lakukan pemesanan di kasir.</div>` : `
              <div class="stack">
                ${state.cart.map((it) => `
                  <div class="row-between" style="border-bottom:1px solid rgba(255,255,255,.15);padding-bottom:8px">
                    <span><strong>${it.qty}x</strong> ${esc(it.namaProduk)}</span>
                    <span style="font-weight:700">${esc(U.formatRupiah(it.hargaJual * it.qty))}</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
          <div class="cd-card" style="display:flex;flex-direction:column;justify-content:center;text-align:center;gap:10px">
            <div style="opacity:.8;font-size:14px">TOTAL PEMBAYARAN</div>
            <div style="font-size:36px;font-weight:800">${esc(U.formatRupiah(totals.grandTotal))}</div>
            ${totals.ongkir > 0 ? `<div style="opacity:.85">Termasuk ongkir ${esc(U.formatRupiah(totals.ongkir))}</div>` : ''}
            <div style="margin-top:14px;opacity:.7;font-size:12px">Terima kasih telah berbelanja!</div>
          </div>
        </div>
      `;
    }

    if (sub === 'log_aktivitas') {
      const q = (state.logQuery || '').trim().toLowerCase();
      const logs = (state.activityLogs || []).filter((l) =>
        !q || String(l.action_title || '').toLowerCase().includes(q) ||
        String(l.description || '').toLowerCase().includes(q) ||
        String(l.user_name || '').toLowerCase().includes(q)
      );
      return backBar + `
        <div class="toolbar">
          <input class="input grow" id="log-search-in" type="search" value="${esc(state.logQuery || '')}" placeholder="Cari aktivitas atau nama karyawan...">
          <button type="button" class="btn btn-outline" id="log-refresh-btn">↻ Muat Ulang</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Waktu</th><th>Karyawan</th><th>Kategori</th><th>Aktivitas</th><th>Keterangan</th></tr></thead>
            <tbody>
              ${logs.map((l) => `
                <tr>
                  <td>${esc(l.tanggal)} ${esc(l.waktu || '')}</td>
                  <td><strong>${esc(l.user_name || '-')}</strong> <span class="badge badge-neutral">${esc(l.user_role || '')}</span></td>
                  <td><span class="badge badge-primary">${esc(l.category || '-')}</span></td>
                  <td class="fw-700">${esc(l.action_title || '-')}</td>
                  <td>${esc(l.description || '-')}</td>
                </tr>
              `).join('') || '<tr><td colspan="5" class="empty-state">Belum ada log aktivitas.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    }

    if (sub === 'qr_code') {
      const q = (state.qrProdQuery || '').trim().toLowerCase();
      const list = state.products.filter((p) =>
        !q || String(p.nama_produk || '').toLowerCase().includes(q) || String(p.kode_barcode || '').toLowerCase().includes(q)
      ).slice(0, 60);
      return backBar + `
        <div class="toolbar">
          <input class="input grow" id="qrp-search-in" type="search" value="${esc(state.qrProdQuery || '')}" placeholder="Filter produk untuk cetak label...">
          <button type="button" class="btn btn-primary" id="qrp-print-btn">🖨️ Cetak Label QR</button>
        </div>
        <div class="label-grid" id="qrp-grid-print">
          ${list.map((p) => {
            const code = p.kode_barcode || p.id;
            return `
              <div class="qr-label-card">
                <strong style="font-size:12px">${esc(p.nama_produk)}</strong>
                <img src="${esc(qrImgUrl(code, 140))}" alt="${esc(code)}">
                <div style="font-size:11px;font-family:monospace">${esc(code)}</div>
                <strong style="color:#1D4ED8;font-size:13px">${esc(U.formatRupiah(p.harga_jual))}</strong>
              </div>
            `;
          }).join('') || '<div class="empty-state">Belum ada produk.</div>'}
        </div>
      `;
    }

    if (sub === 'scanner') {
      const code = String(state.lastScanCode || '').trim();
      const found = code ? state.products.find((p) =>
        String(p.kode_barcode || '').toLowerCase() === code.toLowerCase() ||
        String(p.id || '').toLowerCase() === code.toLowerCase()
      ) : null;
      return backBar + `
        <div class="card">
          <h3 class="card-title mb-2">Tes Scanner USB OTG / Bluetooth HID</h3>
          <p class="card-sub mb-3">Arahkan scanner ke kotak di bawah lalu scan barcode produk (scanner otomatis mengirim Enter).</p>
          <div class="field">
            <label for="scan-test-in">Input Barcode / QR</label>
            <input class="input" id="scan-test-in" type="text" value="${esc(code)}" placeholder="Scan barcode atau ketik kode lalu Enter..." autofocus>
          </div>
          <div class="row">
            <button type="button" class="btn btn-primary" id="scan-test-go">Cek Produk</button>
            <button type="button" class="btn btn-outline" id="scan-test-beep">🔊 Tes Bunyi Beep</button>
          </div>
          ${code ? `
            <div class="card mt-3" style="background:var(--surface-var);box-shadow:none">
              ${found ? `
                <div class="row-between">
                  <div>
                    <span class="badge badge-success">Produk Ditemukan</span>
                    <div class="fw-700 mt-2">${esc(found.nama_produk)}</div>
                    <div class="text-muted">Kode: ${esc(found.kode_barcode || found.id)} • Stok: ${found.stok}</div>
                  </div>
                  <div class="fw-700 text-primary" style="font-size:18px">${esc(U.formatRupiah(found.harga_jual))}</div>
                </div>
              ` : `<div class="text-danger fw-700">Kode "${esc(code)}" tidak ditemukan di database produk.</div>`}
            </div>
          ` : ''}
        </div>
      `;
    }

    return backBar;
  }

  function renderQuickAccessHtml() {
    const selected = new Set(getSavedQuickKeys());
    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Atur Akses Cepat Dashboard</h2>
            <p class="card-sub">Pilih menu pintasan yang ingin tampil di halaman Dashboard Web.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="qa-save-btn">Simpan Pilihan</button>
        </div>
        <div class="stack">
          ${ALL_QUICK_MENUS.map((m) => `
            <label class="check-pill" style="justify-content:space-between;padding:10px 14px">
              <span class="row">
                <span style="font-size:20px">${m.icon}</span>
                <span>
                  <strong style="display:block">${esc(m.label)}</strong>
                  <span class="text-muted">${esc(m.desc)}</span>
                </span>
              </span>
              <input type="checkbox" data-qa-chk="${m.key}" ${selected.has(m.key) ? 'checked' : ''}>
            </label>
          `).join('')}
        </div>
      </div>
    `;
  }

  function bindTambahanEvents(ctx) {
    const { state, api, toast, openModal, closeModal, render, menuUrl } = ctx;
    document.querySelectorAll('[data-tamb-open]').forEach((b) => {
      b.onclick = async () => {
        const key = b.getAttribute('data-tamb-open');
        state.tambahanSub = key;
        if (key === 'qr_meja') {
          try { const r = await api.tablesGet(); state.tables = r.tables || []; } catch (e) { toast(e.message, 'warning'); }
        } else if (key === 'pembayaran_qr') {
          try { const r = await api.paymentMethodsGet(); state.paymentMethods = r.payment_methods || []; } catch (e) { toast(e.message, 'warning'); }
        } else if (key === 'retur_penjualan') {
          try { state.salesReturns = await api.syncGetAll('sales_returns'); } catch (e) { toast(e.message, 'warning'); }
        } else if (key === 'loyalty_voucher') {
          try { state.vouchers = await api.syncGetAll('promo_vouchers'); } catch (e) { toast(e.message, 'warning'); }
        } else if (key === 'log_aktivitas') {
          try { state.activityLogs = await api.syncGetAll('activity_logs'); } catch (e) { toast(e.message, 'warning'); }
        }
        render();
      };
    });

    const backBtn = document.getElementById('tamb-back-btn');
    if (backBtn) backBtn.onclick = () => { state.tambahanSub = 'menu'; render(); };

    const cpMenu = document.getElementById('tamb-copy-menu-url');
    if (cpMenu) cpMenu.onclick = () => navigator.clipboard.writeText(menuUrl).then(() => toast('Link Menu Web disalin.', 'success'));

    document.querySelectorAll('[data-prev-dev]').forEach((b) => {
      b.onclick = () => { state.previewDevice = b.getAttribute('data-prev-dev'); render(); };
    });

    // Payment QR modal
    const pmAdd = document.getElementById('pm-add-btn');
    const openPmModal = (existing) => {
      const m = existing || { method_type: 'QRIS', is_active: 1, fee_type: 'NOMINAL', fee_value: 0 };
      openModal(existing ? 'Edit Metode Pembayaran' : 'Tambah QRIS / Rekening Bank', `
        <div class="form-grid-2">
          <div class="field"><label>Tipe</label><select class="select" id="pm-type"><option value="QRIS" ${m.method_type === 'QRIS' ? 'selected' : ''}>QRIS</option><option value="BANK_TRANSFER" ${m.method_type === 'BANK_TRANSFER' ? 'selected' : ''}>Transfer Bank</option></select></div>
          <div class="field"><label>Label *</label><input class="input" id="pm-label" value="${esc(m.label || '')}" placeholder="QRIS Toko / BCA"></div>
          <div class="field"><label>Nama Bank</label><input class="input" id="pm-bank" value="${esc(m.bank_name || '')}"></div>
          <div class="field"><label>No. Rekening</label><input class="input" id="pm-acc" value="${esc(m.account_number || '')}"></div>
          <div class="field"><label>Atas Nama</label><input class="input" id="pm-holder" value="${esc(m.account_holder || '')}"></div>
          <div class="field"><label>URL Gambar QRIS (https://)</label><input class="input" id="pm-qris" value="${esc(m.qris_image_url || '')}"></div>
        </div>
        <div class="row mb-2">
          <label class="btn btn-outline btn-sm" style="cursor:pointer">📤 Upload Gambar QRIS<input type="file" accept="image/png,image/jpeg,image/webp" id="pm-qris-file" class="hidden"></label>
          <span class="text-muted" id="pm-qris-st"></span>
        </div>
        <label class="check-pill"><input type="checkbox" id="pm-active" ${Number(m.is_active) ? 'checked' : ''}> Aktif di Menu Web</label>
      `, `<button class="btn btn-outline" id="pm-c">Batal</button><button class="btn btn-primary" id="pm-s">Simpan</button>`, true);
      document.getElementById('pm-c').onclick = closeModal;
      document.getElementById('pm-qris-file').onchange = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        document.getElementById('pm-qris-st').textContent = 'Mengunggah...';
        try {
          const r = await api.uploadImage(file, 'qris');
          document.getElementById('pm-qris').value = r.url || r.public_url || '';
          document.getElementById('pm-qris-st').textContent = 'Berhasil!';
        } catch (err) { document.getElementById('pm-qris-st').textContent = err.message; }
      };
      document.getElementById('pm-s').onclick = async () => {
        try {
          await api.paymentMethodUpsert({
            id: existing ? existing.id : undefined,
            method_type: document.getElementById('pm-type').value,
            label: document.getElementById('pm-label').value.trim(),
            bank_name: document.getElementById('pm-bank').value.trim(),
            account_number: document.getElementById('pm-acc').value.trim(),
            account_holder: document.getElementById('pm-holder').value.trim(),
            qris_image_url: document.getElementById('pm-qris').value.trim(),
            is_active: document.getElementById('pm-active').checked ? 1 : 0
          });
          const res = await api.paymentMethodsGet();
          state.paymentMethods = res.payment_methods || [];
          closeModal(); toast('Metode pembayaran disimpan.', 'success'); render();
        } catch (err) { toast(err.message, 'error'); }
      };
    };
    if (pmAdd) pmAdd.onclick = () => openPmModal(null);
    document.querySelectorAll('[data-pm-edit]').forEach((b) => {
      b.onclick = () => openPmModal((state.paymentMethods || []).find((x) => x.id === b.getAttribute('data-pm-edit')));
    });

    // Tables QR
    const cpTa = document.getElementById('qr-copy-ta');
    if (cpTa) cpTa.onclick = () => navigator.clipboard.writeText(`${menuUrl}&mode=TAKE_AWAY`).then(() => toast('Link Take Away disalin.', 'success'));
    const printAllQr = document.getElementById('qr-print-all');
    if (printAllQr) printAllQr.onclick = () => {
      const cards = (state.tables || []).map((t) => `<div class="qr-label-card"><strong>${esc(t.table_name)}</strong><img src="${esc(qrImgUrl(t.qr_url, 180))}"><div style="font-size:11px">${esc(t.table_code)}</div></div>`).join('');
      document.getElementById('print-root').innerHTML = `<div class="label-grid">${cards}</div>`;
      window.print();
    };
    const openTblModal = (existing) => {
      const t = existing || { table_code: '', table_name: '', capacity: 4, is_active: 1 };
      openModal(existing ? 'Edit Meja' : 'Tambah Meja Dine-In', `
        <div class="field"><label>Kode Meja *</label><input class="input" id="tbl-code" value="${esc(t.table_code)}" ${existing ? 'readonly' : ''} placeholder="Contoh: M01"></div>
        <div class="field"><label>Nama Meja *</label><input class="input" id="tbl-name" value="${esc(t.table_name)}" placeholder="Contoh: Meja 01"></div>
        <div class="field"><label>Kapasitas (Orang)</label><input class="input" id="tbl-cap" type="number" min="1" value="${t.capacity || 4}"></div>
        <label class="check-pill"><input type="checkbox" id="tbl-active" ${Number(t.is_active) ? 'checked' : ''}> Meja Aktif</label>
      `, `<button class="btn btn-outline" id="tbl-c">Batal</button><button class="btn btn-primary" id="tbl-s">Simpan Meja</button>`);
      document.getElementById('tbl-c').onclick = closeModal;
      document.getElementById('tbl-s').onclick = async () => {
        try {
          await api.tableUpsert({
            table_code: document.getElementById('tbl-code').value.trim(),
            table_name: document.getElementById('tbl-name').value.trim(),
            capacity: Number(document.getElementById('tbl-cap').value) || 4,
            is_active: document.getElementById('tbl-active').checked ? 1 : 0
          });
          const res = await api.tablesGet();
          state.tables = res.tables || [];
          closeModal(); toast('Data meja disimpan.', 'success'); render();
        } catch (err) { toast(err.message, 'error'); }
      };
    };
    const tblAdd = document.getElementById('tbl-add-btn');
    if (tblAdd) tblAdd.onclick = () => openTblModal(null);
    document.querySelectorAll('[data-tbl-edit]').forEach((b) => b.onclick = () => openTblModal((state.tables || []).find((x) => x.table_code === b.getAttribute('data-tbl-edit'))));
    document.querySelectorAll('[data-tbl-copy]').forEach((b) => b.onclick = () => navigator.clipboard.writeText(b.getAttribute('data-tbl-copy')).then(() => toast('URL QR meja disalin.', 'success')));
    document.querySelectorAll('[data-tbl-rotate]').forEach((b) => {
      b.onclick = async () => {
        const code = b.getAttribute('data-tbl-rotate');
        const ok = await askConfirm({
          title: 'Rotasi Token QR Meja',
          message: `Rotasi token QR untuk meja ${code}? QR lama tidak akan berlaku lagi.`,
          confirmText: 'Ya, Rotasi Token',
          danger: true
        });
        if (!ok) return;
        try { await api.tableRotateToken(code); const res = await api.tablesGet(); state.tables = res.tables || []; toast('Token QR meja dirotasi.', 'success'); render(); }
        catch (err) { toast(err.message, 'error'); }
      };
    });

    // Returns
    const retAdd = document.getElementById('ret-add-btn');
    if (retAdd) retAdd.onclick = () => {
      const trxOpts = state.transactions.slice(0, 50).map((t) => `<option value="${esc(t.id_transaksi)}">#${esc(String(t.id_transaksi).slice(-8))} • ${esc(U.formatRupiah(t.total_harga))} (${esc(t.tanggal)})</option>`).join('');
      openModal('Catat Retur Penjualan', `
        <div class="field"><label>Pilih Transaksi Asal</label><select class="select" id="ret-trx">${trxOpts}</select></div>
        <div class="field"><label>Resolusi</label><select class="select" id="ret-mode"><option value="REFUND_TUNAI">Refund Tunai</option><option value="REFUND_SALDO">Refund Saldo Kredit</option><option value="TUKAR_BARANG">Tukar Barang</option></select></div>
        <div class="field"><label>Nominal Retur (Rp)</label><input class="input" id="ret-val" type="number" min="0" value="0"></div>
        <div class="field"><label>Alasan Retur</label><input class="input" id="ret-reason" placeholder="Contoh: Barang rusak / salah pesan"></div>
      `, `<button class="btn btn-outline" id="ret-c">Batal</button><button class="btn btn-primary" id="ret-s">Simpan Retur</button>`);
      document.getElementById('ret-c').onclick = closeModal;
      document.getElementById('ret-s').onclick = async () => {
        const trxId = document.getElementById('ret-trx').value;
        const trx = state.transactions.find((t) => t.id_transaksi === trxId) || {};
        const det = U.parseDetailJson(trx.detail_item_json);
        const now = Date.now();
        const row = {
          id: U.genId('RET'), transaction_id: trxId, customer_id: trx.customer_id || null,
          customer_name: det.customer || 'Pelanggan Umum', customer_phone: det.customerPhone || '',
          tanggal: U.todayIso(), waktu: U.nowTime(), kasir: (state.user && (state.user.nama || state.user.username)) || 'Kasir',
          resolution_mode: document.getElementById('ret-mode').value, payment_method: trx.metode_bayar || 'Tunai',
          alasan: document.getElementById('ret-reason').value.trim(), catatan: '',
          returned_items_json: '[]', exchange_items_json: '[]',
          total_return_value: Math.max(0, Math.round(Number(document.getElementById('ret-val').value) || 0)),
          total_exchange_value: 0, net_adjustment_amount: 0, stock_restored_count: 0,
          created_at_ms: now, updated_at_ms: now
        };
        try { await api.syncUpsert('sales_returns', [row]); state.salesReturns = await api.syncGetAll('sales_returns'); closeModal(); toast('Retur dicatat.', 'success'); render(); }
        catch (err) { toast(err.message, 'error'); }
      };
    };

    // Vouchers
    const openVchModal = (existing) => {
      const v = existing || { code: '', name: '', discount_type: 'NOMINAL', discount_value: 0, min_purchase: 0, max_discount: 0, quota: 0, used_count: 0, expiry_date: '', min_tier: '', active: true };
      openModal(existing ? 'Edit Voucher' : 'Tambah Voucher Promo', `
        <div class="form-grid-2">
          <div class="field"><label>Kode Voucher *</label><input class="input" id="v-code" value="${esc(v.code)}" placeholder="PROMO10"></div>
          <div class="field"><label>Nama Promo *</label><input class="input" id="v-name" value="${esc(v.name)}"></div>
          <div class="field"><label>Tipe Diskon</label><select class="select" id="v-type"><option value="NOMINAL" ${v.discount_type !== 'PERCENT' ? 'selected' : ''}>Nominal (Rp)</option><option value="PERCENT" ${v.discount_type === 'PERCENT' ? 'selected' : ''}>Persen (%)</option></select></div>
          <div class="field"><label>Nilai Diskon</label><input class="input" id="v-val" type="number" min="0" value="${Number(v.discount_value) || 0}"></div>
          <div class="field"><label>Min. Belanja (Rp)</label><input class="input" id="v-min" type="number" min="0" value="${Number(v.min_purchase) || 0}"></div>
          <div class="field"><label>Kuota (0 = tanpa batas)</label><input class="input" id="v-quota" type="number" min="0" value="${Number(v.quota) || 0}"></div>
          <div class="field"><label>Tanggal Berakhir</label><input class="input" id="v-exp" type="date" value="${esc(v.expiry_date || '')}"></div>
          <label class="check-pill" style="margin-top:20px"><input type="checkbox" id="v-active" ${v.active ? 'checked' : ''}> Aktif</label>
        </div>
      `, `<button class="btn btn-outline" id="v-c">Batal</button><button class="btn btn-primary" id="v-s">Simpan Voucher</button>`, true);
      document.getElementById('v-c').onclick = closeModal;
      document.getElementById('v-s').onclick = async () => {
        const code = document.getElementById('v-code').value.trim().toUpperCase();
        const name = document.getElementById('v-name').value.trim();
        if (!code || !name) { toast('Kode dan nama voucher wajib diisi.', 'error'); return; }
        const row = {
          id: existing ? existing.id : U.genId('VCH'), code, name,
          discount_type: document.getElementById('v-type').value,
          discount_value: Math.max(0, Math.round(Number(document.getElementById('v-val').value) || 0)),
          min_purchase: Math.max(0, Math.round(Number(document.getElementById('v-min').value) || 0)),
          max_discount: Number(v.max_discount) || 0,
          quota: Math.max(0, Math.round(Number(document.getElementById('v-quota').value) || 0)),
          used_count: Number(v.used_count) || 0,
          expiry_date: document.getElementById('v-exp').value,
          min_tier: v.min_tier || '',
          active: document.getElementById('v-active').checked,
          updated_at_ms: Date.now()
        };
        try { await api.syncUpsert('promo_vouchers', [row]); state.vouchers = await api.syncGetAll('promo_vouchers'); closeModal(); toast('Voucher disimpan.', 'success'); render(); }
        catch (err) { toast(err.message, 'error'); }
      };
    };
    const vchAdd = document.getElementById('vch-add-btn');
    if (vchAdd) vchAdd.onclick = () => openVchModal(null);
    document.querySelectorAll('[data-vch-edit]').forEach((b) => b.onclick = () => openVchModal((state.vouchers || []).find((x) => x.id === b.getAttribute('data-vch-edit'))));
    document.querySelectorAll('[data-vch-del]').forEach((b) => b.onclick = async () => {
      const ok = await askConfirm({
        title: 'Hapus Voucher',
        message: 'Hapus voucher promo ini dari database toko?',
        confirmText: 'Hapus Voucher',
        danger: true
      });
      if (!ok) return;
      try { await api.syncDelete('promo_vouchers', [b.getAttribute('data-vch-del')]); state.vouchers = await api.syncGetAll('promo_vouchers'); toast('Voucher dihapus.', 'success'); render(); }
      catch (err) { toast(err.message, 'error'); }
    });

    // Layanan
    const lyForm = document.getElementById('tamb-layanan-form');
    if (lyForm) lyForm.onsubmit = async (e) => {
      e.preventDefault();
      const nextStore = Object.assign({}, state.store, {
        id: Number(state.store.id) || 1,
        service_fee_enabled: document.getElementById('ly-svc-on').checked,
        service_fee_name: document.getElementById('ly-svc-name').value.trim() || 'Biaya Layanan',
        service_fee_type: document.getElementById('ly-svc-type').value,
        service_fee_value: Math.max(0, Math.round(Number(document.getElementById('ly-svc-val').value) || 0)),
        tax_enabled: document.getElementById('ly-tax-on').checked,
        tax_name: document.getElementById('ly-tax-name').value.trim() || 'PPN',
        tax_percent: Math.max(0, Number(document.getElementById('ly-tax-pct').value) || 0),
        updated_at_ms: Date.now()
      });
      try { await api.syncUpsert('store_settings', [nextStore]); state.store = nextStore; api.setSession(state.token, state.user, state.store); toast('Pengaturan layanan & pajak disimpan.', 'success'); render(); }
      catch (err) { toast(err.message, 'error'); }
    };

    // Logs
    const logIn = document.getElementById('log-search-in');
    if (logIn) logIn.oninput = (e) => { state.logQuery = e.target.value; render(); const el = document.getElementById('log-search-in'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } };
    const logRef = document.getElementById('log-refresh-btn');
    if (logRef) logRef.onclick = async () => { try { state.activityLogs = await api.syncGetAll('activity_logs'); toast('Log diperbarui.', 'success'); render(); } catch (err) { toast(err.message, 'error'); } };

    // QR labels
    const qrpIn = document.getElementById('qrp-search-in');
    if (qrpIn) qrpIn.oninput = (e) => { state.qrProdQuery = e.target.value; render(); const el = document.getElementById('qrp-search-in'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } };
    const qrpPr = document.getElementById('qrp-print-btn');
    if (qrpPr) qrpPr.onclick = () => {
      const grid = document.getElementById('qrp-grid-print');
      if (grid) { document.getElementById('print-root').innerHTML = grid.outerHTML; window.print(); }
    };

    // Scanner
    const scIn = document.getElementById('scan-test-in');
    const scGo = document.getElementById('scan-test-go');
    const scBeep = document.getElementById('scan-test-beep');
    const runScan = () => {
      const val = scIn ? scIn.value.trim() : '';
      state.lastScanCode = val;
      if (val) playBeep();
      render();
    };
    if (scIn) scIn.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); runScan(); } };
    if (scGo) scGo.onclick = runScan;
    if (scBeep) scBeep.onclick = playBeep;
  }

  function bindQuickAccessEvents(ctx) {
    const btn = document.getElementById('qa-save-btn');
    if (btn) {
      btn.onclick = () => {
        const picked = [];
        document.querySelectorAll('[data-qa-chk]').forEach((cb) => {
          if (cb.checked) picked.push(cb.getAttribute('data-qa-chk'));
        });
        if (picked.length === 0) { ctx.toast('Pilih minimal 1 menu akses cepat.', 'warning'); return; }
        saveQuickKeys(picked);
        ctx.toast('Akses cepat dashboard disimpan.', 'success');
        ctx.goPage('dashboard');
      };
    }
  }

  global.KasirTambahan = {
    ALL_QUICK_MENUS,
    getSavedQuickKeys,
    renderTambahanHtml,
    renderQuickAccessHtml,
    bindTambahanEvents,
    bindQuickAccessEvents
  };
})(window);
