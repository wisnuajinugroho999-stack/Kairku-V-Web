/**
 * Kasir KU Web — Modul Pengaturan Lengkap (Paritas SettingsScreen.kt Android)
 * 14 bagian pengaturan: Profil Owner, Ubah Sandi, Profil Toko (+ Logo & OTP HP),
 * Struk & Printer (+ ReceiptExtraSettings), Scanner Audio/HID, Notifikasi Pesanan Online
 * (+ Estimasi Waktu Siap tersinkron ke /web-meta), WhatsApp Struk Digital, Link Menu Web,
 * Reset Saldo Toko, Reset/Hapus Akun (OTP Email), Server & Keamanan (Dev Mode 7x ketuk),
 * Pembaruan Web, Retensi Riwayat Lokal, Layar Tetap Menyala (Wake Lock), Tema & Logout.
 */
(function (global) {
  'use strict';

  const SCANNER_KEY = 'kasirku_scanner_settings_v1';
  const NOTIF_KEY = 'kasirku_order_notif_settings_v1';
  const RETENTION_KEY = 'kasirku_retention_days_v1';
  const WAKE_KEY = 'kasirku_keep_screen_on_v1';
  const PRIVACY_URL_DEFAULT = 'https://mahika.mitraweb.it/kasirku/privacy-policy.html';
  const DELETE_URL_DEFAULT = 'https://mahika.mitraweb.it/kasirku/delete-account.html';

  let audioCtx = null;
  let wakeLockSentinel = null;
  let devTapCount = 0;
  let devUnlocked = false;
  let lastPingText = '';
  let lastPingOk = null;
  let serverHealthInfo = null;

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => { /* ignore */ });
    }
    return audioCtx;
  }

  function playToneBurst(freq, startOffset, duration, volume01, waveType) {
    const ac = ensureAudioCtx();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = waveType || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime + startOffset);
    gain.gain.setValueAtTime(Math.max(0.001, Math.min(1, volume01)) * 0.25, ac.currentTime + startOffset);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + startOffset + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(ac.currentTime + startOffset);
    osc.stop(ac.currentTime + startOffset + duration + 0.02);
  }

  function getScannerSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(SCANNER_KEY) || '{}');
      return {
        mode: raw.mode || 'ALL',
        beepSound: raw.beepSound !== false,
        vibrateFeedback: raw.vibrateFeedback !== false,
        continuousScan: Boolean(raw.continuousScan),
        autoSubmitHid: raw.autoSubmitHid !== false,
        beepVolume: Math.max(0, Math.min(100, Number.isFinite(Number(raw.beepVolume)) ? Number(raw.beepVolume) : 100)),
        beepTone: raw.beepTone || 'BEEP_LOUD'
      };
    } catch (_) {
      return { mode: 'ALL', beepSound: true, vibrateFeedback: true, continuousScan: false, autoSubmitHid: true, beepVolume: 100, beepTone: 'BEEP_LOUD' };
    }
  }

  function saveScannerSettings(next) {
    const clean = {
      mode: ['ALL', 'CAMERA_ONLY', 'HID_ONLY'].includes(next.mode) ? next.mode : 'ALL',
      beepSound: next.beepSound !== false,
      vibrateFeedback: next.vibrateFeedback !== false,
      continuousScan: Boolean(next.continuousScan),
      autoSubmitHid: next.autoSubmitHid !== false,
      beepVolume: Math.max(0, Math.min(100, Math.round(Number(next.beepVolume) || 0))),
      beepTone: ['BEEP_LOUD', 'DOUBLE_BEEP', 'HIGH_PING', 'CHIME_CASHIER'].includes(next.beepTone) ? next.beepTone : 'BEEP_LOUD'
    };
    try { localStorage.setItem(SCANNER_KEY, JSON.stringify(clean)); } catch (_) { /* ignore */ }
    return clean;
  }

  function playScannerBeep(override) {
    const sc = override || getScannerSettings();
    if (!sc.beepSound) return;
    const vol = Math.max(0, Math.min(1, (Number(sc.beepVolume) || 100) / 100));
    if (sc.vibrateFeedback && navigator.vibrate) {
      try { navigator.vibrate(45); } catch (_) { /* ignore */ }
    }
    if (sc.beepTone === 'DOUBLE_BEEP') {
      playToneBurst(1900, 0, 0.08, vol, 'square');
      playToneBurst(1900, 0.12, 0.08, vol, 'square');
    } else if (sc.beepTone === 'HIGH_PING') {
      playToneBurst(2600, 0, 0.14, vol, 'sine');
    } else if (sc.beepTone === 'CHIME_CASHIER') {
      playToneBurst(880, 0, 0.1, vol, 'triangle');
      playToneBurst(1320, 0.09, 0.18, vol, 'triangle');
    } else {
      playToneBurst(1800, 0, 0.12, vol, 'square');
    }
  }

  function getOrderNotifSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(NOTIF_KEY) || '{}');
      return {
        soundEnabled: raw.soundEnabled !== false,
        vibrateEnabled: raw.vibrateEnabled !== false,
        volume: Math.max(10, Math.min(100, Number.isFinite(Number(raw.volume)) ? Number(raw.volume) : 90)),
        tone: raw.tone || 'DING_DONG',
        estimatedPrepMinutes: [5, 10, 15, 20, 30].includes(Number(raw.estimatedPrepMinutes)) ? Number(raw.estimatedPrepMinutes) : 15
      };
    } catch (_) {
      return { soundEnabled: true, vibrateEnabled: true, volume: 90, tone: 'DING_DONG', estimatedPrepMinutes: 15 };
    }
  }

  function saveOrderNotifSettings(next) {
    const clean = {
      soundEnabled: next.soundEnabled !== false,
      vibrateEnabled: next.vibrateEnabled !== false,
      volume: Math.max(10, Math.min(100, Math.round(Number(next.volume) || 90))),
      tone: ['DING_DONG', 'CHIME_POS', 'ALARM_LOUD', 'SYSTEM_DEFAULT'].includes(next.tone) ? next.tone : 'DING_DONG',
      estimatedPrepMinutes: Math.max(5, Math.min(120, Math.round(Number(next.estimatedPrepMinutes) || 15)))
    };
    try { localStorage.setItem(NOTIF_KEY, JSON.stringify(clean)); } catch (_) { /* ignore */ }
    return clean;
  }

  function playOrderNotifSound(override) {
    const st = override || getOrderNotifSettings();
    if (!st.soundEnabled) return;
    const vol = Math.max(0.1, Math.min(1, (Number(st.volume) || 90) / 100));
    if (st.vibrateEnabled && navigator.vibrate) {
      try { navigator.vibrate([180, 90, 180]); } catch (_) { /* ignore */ }
    }
    if (st.tone === 'ALARM_LOUD') {
      playToneBurst(1040, 0, 0.16, vol, 'sawtooth');
      playToneBurst(880, 0.18, 0.16, vol, 'sawtooth');
      playToneBurst(1040, 0.36, 0.22, vol, 'sawtooth');
    } else if (st.tone === 'CHIME_POS') {
      playToneBurst(660, 0, 0.14, vol, 'triangle');
      playToneBurst(990, 0.12, 0.14, vol, 'triangle');
      playToneBurst(1320, 0.24, 0.26, vol, 'triangle');
    } else if (st.tone === 'SYSTEM_DEFAULT') {
      playToneBurst(784, 0, 0.18, vol, 'sine');
    } else {
      playToneBurst(880, 0, 0.22, vol, 'sine');
      playToneBurst(659.25, 0.22, 0.36, vol, 'sine');
    }
  }

  function getRetentionDays() {
    try {
      const v = Number(localStorage.getItem(RETENTION_KEY));
      return [90, 120, 150, 180].includes(v) ? v : 180;
    } catch (_) { return 180; }
  }

  function saveRetentionDays(days) {
    const clean = [90, 120, 150, 180].includes(Number(days)) ? Number(days) : 180;
    try { localStorage.setItem(RETENTION_KEY, String(clean)); } catch (_) { /* ignore */ }
    return clean;
  }

  function getKeepScreenOnMode() {
    try {
      const v = String(localStorage.getItem(WAKE_KEY) || 'TRANSACTION_ONLY');
      return ['TRANSACTION_ONLY', 'ALWAYS', 'OFF'].includes(v) ? v : 'TRANSACTION_ONLY';
    } catch (_) { return 'TRANSACTION_ONLY'; }
  }

  function saveKeepScreenOnMode(mode) {
    const clean = ['TRANSACTION_ONLY', 'ALWAYS', 'OFF'].includes(mode) ? mode : 'TRANSACTION_ONLY';
    try { localStorage.setItem(WAKE_KEY, clean); } catch (_) { /* ignore */ }
    return clean;
  }

  async function applyWakeLock(pageKey) {
    const mode = getKeepScreenOnMode();
    const shouldHold = mode === 'ALWAYS' || (mode === 'TRANSACTION_ONLY' && (pageKey === 'pos' || pageKey === 'orders' || pageKey === 'tambahan'));
    if (!navigator.wakeLock) return;
    try {
      if (shouldHold && document.visibilityState === 'visible') {
        if (!wakeLockSentinel) {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
          wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
        }
      } else if (wakeLockSentinel) {
        await wakeLockSentinel.release();
        wakeLockSentinel = null;
      }
    } catch (_) { /* ignore browser policy */ }
  }

  function renderSwitchRow(id, title, sub, checked) {
    return `
      <label class="st-switch-row" for="${id}">
        <span class="st-switch-text">
          <strong>${title}</strong>
          ${sub ? `<span class="text-muted">${sub}</span>` : ''}
        </span>
        <span class="st-toggle">
          <input type="checkbox" id="${id}" ${checked ? 'checked' : ''}>
          <span class="st-toggle-track"></span>
        </span>
      </label>
    `;
  }

  function renderSettingsHtml(ctx) {
    const U = global.KasirUtil;
    const esc = U.esc;
    const R = global.KasirReceipt;
    const s = ctx.state.store || {};
    const u = ctx.state.user || {};
    const storeId = u.store_id || '';
    const basePath = (ctx.api.config && typeof ctx.api.config.basePath === 'string')
      ? ctx.api.config.basePath.replace(/\/+$/, '')
      : String((ctx.api.config && ctx.api.config.orderUrl) || '/order').replace(/\/order\/?$/, '');
    const orderUrlPath = (ctx.api.config && ctx.api.config.orderUrl) || `${basePath}/order`;
    const menuUrl = `${window.location.origin}${orderUrlPath}?outlet=${encodeURIComponent(storeId)}`;
    const webAppUrl = `${window.location.origin}${basePath}/app`;
    const privacyUrl = PRIVACY_URL_DEFAULT;
    const deleteUrl = DELETE_URL_DEFAULT;
    const appVersion = (ctx.api.config && ctx.api.config.version) || '20261236';
    const extra = R ? R.getReceiptExtraSettings() : {};
    const localPrefs = R ? R.getLocalStorePrefs() : { tampil_logo: true, wa_store_number: '', wa_prefer_business: false };
    const scanner = getScannerSettings();
    const notif = getOrderNotifSettings();
    const retDays = getRetentionDays();
    const wakeMode = getKeepScreenOnMode();
    const ownerFoto = U.safeImgUrl(u.foto_url);
    const storeLogo = U.safeImgUrl(s.logo_url);
    const tampilLogo = s.tampil_logo !== undefined ? Boolean(s.tampil_logo) : localPrefs.tampil_logo;
    const waStoreNum = String(s.wa_store_number || localPrefs.wa_store_number || '');
    const waPreferBiz = s.wa_prefer_business !== undefined ? Boolean(s.wa_prefer_business) : localPrefs.wa_prefer_business;
    const admin = ctx.isAdmin();

    return `
      <div class="st-page">
        ${admin ? `
        <!-- 1. Profil Owner -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Profil Owner</h2>
              <p class="card-sub">Foto &amp; nama pemilik toko yang tampil di aplikasi &amp; laporan</p>
            </div>
            <span class="badge badge-primary">${esc(u.role || 'Admin')}</span>
          </div>
          <div class="st-media-row">
            <div class="st-avatar">
              ${ownerFoto ? `<img src="${esc(ownerFoto)}" alt="Foto Owner">` : `<span>${esc((u.nama || 'O').slice(0, 1).toUpperCase())}</span>`}
            </div>
            <div class="row" style="flex:1">
              <label class="btn btn-outline-primary btn-sm" for="st-owner-photo-in">Ganti Foto Owner</label>
              <input type="file" id="st-owner-photo-in" accept="image/jpeg,image/png,image/webp" class="hidden">
              <span class="text-muted">JPG/PNG/WEBP maks 5 MB</span>
            </div>
          </div>
          <div class="form-grid-2 mt-3">
            <div class="field"><label for="st-owner-name">Nama Owner</label><input class="input" id="st-owner-name" value="${esc(u.nama || '')}"></div>
            <div class="field"><label for="st-owner-email">Email Terdaftar</label><input class="input" id="st-owner-email" value="${esc(u.email || '-')}" readonly></div>
          </div>
          <button class="btn btn-primary" id="st-save-owner-btn">Simpan Profil Owner</button>
        </div>

        <!-- 2. Ubah Kata Sandi Owner -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Ubah Kata Sandi Owner</h2>
              <p class="card-sub">Verifikasi kata sandi lama sebelum menyimpan kata sandi baru (min. 6 karakter)</p>
            </div>
          </div>
          <div class="form-grid-2">
            <div class="field"><label for="st-old-pwd">Kata Sandi Lama</label><input class="input" id="st-old-pwd" type="password" autocomplete="current-password"></div>
            <div class="field"><label for="st-new-pwd">Kata Sandi Baru</label><input class="input" id="st-new-pwd" type="password" autocomplete="new-password" placeholder="Min. 6 karakter"></div>
          </div>
          <button class="btn btn-outline-primary" id="st-save-pwd-btn">Perbarui Kata Sandi</button>
        </div>
        ` : ''}

        <!-- 3. Profil Warung / Toko -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Profil Warung / Toko</h2>
              <p class="card-sub">Tersinkron langsung ke Android &amp; Menu Web (1 Database)</p>
            </div>
            <span class="badge badge-teal">Outlet: ${esc(storeId || '-')}</span>
          </div>
          <div class="st-media-row mb-3">
            <div class="st-logo-box">
              ${storeLogo ? `<img src="${esc(storeLogo)}" alt="Logo Toko">` : `<span>LOGO</span>`}
            </div>
            <div class="row" style="flex:1">
              <label class="btn btn-outline-primary btn-sm" for="st-logo-in">Upload Logo Toko</label>
              <input type="file" id="st-logo-in" accept="image/jpeg,image/png,image/webp" class="hidden">
              ${storeLogo ? `<button class="btn btn-outline-danger btn-sm" type="button" id="st-logo-clear-btn">Hapus Logo</button>` : ''}
            </div>
          </div>
          <form id="settings-store-form">
            <div class="form-grid-2">
              <div class="field"><label for="st-name">Nama Toko / Warung</label><input class="input" id="st-name" value="${esc(s.nama_warung || '')}"></div>
              <div class="field">
                <label for="st-phone">No. Telepon / WA Toko</label>
                <div class="row" style="flex-wrap:nowrap">
                  <input class="input" id="st-phone" value="${esc(s.no_telepon || '')}">
                  ${admin ? `<button class="btn btn-outline btn-sm" type="button" id="st-otp-phone-btn" title="Ganti Nomor HP Terverifikasi OTP Email">OTP</button>` : ''}
                </div>
              </div>
            </div>
            <div class="field"><label for="st-addr">Alamat Toko</label><input class="input" id="st-addr" value="${esc(s.alamat || '')}"></div>
            <div class="field"><label for="st-note">Catatan Kaki Struk</label><input class="input" id="st-note" value="${esc(s.catatan_struk || '')}"></div>
            <div class="form-grid-2">
              <label class="check-pill"><input type="checkbox" id="st-svc-on" ${s.service_fee_enabled ? 'checked' : ''}> Aktifkan Biaya Layanan</label>
              <label class="check-pill"><input type="checkbox" id="st-tax-on" ${s.tax_enabled ? 'checked' : ''}> Aktifkan Pajak (PPN)</label>
              <div class="field"><label for="st-svc-name">Label Biaya Layanan</label><input class="input" id="st-svc-name" value="${esc(s.service_fee_name || 'Biaya Layanan')}"></div>
              <div class="field"><label for="st-tax-name">Label Pajak</label><input class="input" id="st-tax-name" value="${esc(s.tax_name || 'Pajak')}"></div>
              <div class="field">
                <label for="st-svc-type">Tipe Biaya Layanan</label>
                <select class="select" id="st-svc-type">
                  <option value="NOMINAL" ${String(s.service_fee_type || 'NOMINAL').toUpperCase() === 'NOMINAL' ? 'selected' : ''}>Nominal (Rp)</option>
                  <option value="PERCENT" ${String(s.service_fee_type || '').toUpperCase() === 'PERCENT' ? 'selected' : ''}>Persentase (%)</option>
                </select>
              </div>
              <div class="field"><label for="st-svc-val">Nilai Layanan (Rp / %)</label><input class="input" id="st-svc-val" type="number" min="0" value="${Number(s.service_fee_value) || 0}"></div>
              <div class="field"><label for="st-tax-pct">Persentase Pajak (%)</label><input class="input" id="st-tax-pct" type="number" min="0" max="100" step="0.5" value="${Number(s.tax_percent) || 0}"></div>
            </div>
            <div class="row mt-2">
              <button class="btn btn-primary" type="submit">Simpan Profil Toko</button>
              <button class="btn btn-outline-primary" type="button" id="st-preview-receipt-btn">Preview Struk</button>
            </div>
          </form>
        </div>

        <!-- 4. Pengaturan Struk & Printer -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Pengaturan Struk &amp; Printer</h2>
              <p class="card-sub">Layout disamakan persis dengan struk thermal POS Android</p>
            </div>
            <span class="badge badge-neutral">${esc(s.kertas_ukuran || '58mm')}</span>
          </div>
          <div class="form-grid-2">
            <div class="field">
              <label for="st-printer-modul">Modul Printer</label>
              <select class="select" id="st-printer-modul">
                <option value="v1" ${String(s.printer_modul || 'v1') === 'v1' ? 'selected' : ''}>Modul v1 (Standar)</option>
                <option value="v2" ${String(s.printer_modul || '') === 'v2' ? 'selected' : ''}>Modul v2 (Grafis/ESC-POS)</option>
              </select>
            </div>
            <div class="field">
              <label for="st-printer-tipe">Tipe Koneksi Printer</label>
              <select class="select" id="st-printer-tipe">
                <option value="Bluetooth" ${String(s.printer_tipe || 'Bluetooth') === 'Bluetooth' ? 'selected' : ''}>Bluetooth Thermal</option>
                <option value="Thermal USB" ${String(s.printer_tipe || '') === 'Thermal USB' ? 'selected' : ''}>Thermal USB</option>
                <option value="Browser Print" ${String(s.printer_tipe || '') === 'Browser Print' ? 'selected' : ''}>Browser / Sistem Cetak</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>Ukuran Kertas Thermal</label>
            <div class="chip-row">
              <button type="button" class="chip ${String(s.kertas_ukuran || '58mm').includes('58') ? 'active' : ''}" data-paper-btn="58mm">58 mm (Kecil)</button>
              <button type="button" class="chip ${String(s.kertas_ukuran || '').includes('80') ? 'active' : ''}" data-paper-btn="80mm">80 mm (Lebar)</button>
            </div>
          </div>
          <div class="field">
            <label for="st-rcp-subtitle">Subjudul Header Struk (Opsional)</label>
            <input class="input" id="st-rcp-subtitle" placeholder="Contoh: Buka Setiap Hari 08.00 - 22.00" value="${esc(extra.headerSubtitle || '')}">
          </div>
          <div class="st-switch-group">
            ${renderSwitchRow('st-tampil-logo', 'Tampilkan Logo di Struk', 'Tampilkan logo toko di bagian atas nota', tampilLogo)}
            ${renderSwitchRow('st-tampil-alamat', 'Tampilkan Alamat Toko', '', s.tampil_alamat !== false)}
            ${renderSwitchRow('st-tampil-telp', 'Tampilkan Nomor Telepon Toko', '', s.tampil_telp !== false)}
            ${renderSwitchRow('st-rcp-layanan', 'Tampilkan Mode Layanan', 'Dine-In / Take Away / Harga Khusus', extra.tampilModeLayanan)}
            ${renderSwitchRow('st-rcp-nowa', 'Tampilkan No. WA Pelanggan', '', extra.tampilNoWaPelanggan)}
            ${renderSwitchRow('st-rcp-catatan', 'Tampilkan Catatan per Item', '', extra.tampilCatatanItem)}
            ${renderSwitchRow('st-rcp-loyalty', 'Tampilkan Info Member & Poin', '', extra.tampilInfoLoyalty)}
            ${renderSwitchRow('st-rcp-bank', 'Tampilkan Info Rekening Non-Tunai', 'Muncul saat bayar Non-Tunai / Transfer', extra.tampilInfoNonTunai)}
            ${renderSwitchRow('st-rcp-qr', 'Tampilkan Barcode ID Transaksi', 'Barcode offline Code39 di bawah nota', extra.tampilQrTransaksi)}
            ${renderSwitchRow('st-rcp-promo', 'Tampilkan Footer Aplikasi', '"create by aplikasi Kasir KU"', extra.tampilFooterPromo)}
          </div>
          <div class="field mt-2">
            <label for="st-rcp-feed">Spasi Baris Bawah Sebelum Potong Kertas: <strong id="st-rcp-feed-val">${Number(extra.feedLinesMinimal) || 0}</strong> baris</label>
            <input type="range" id="st-rcp-feed" class="st-slider" min="0" max="3" step="1" value="${Number(extra.feedLinesMinimal) || 0}">
          </div>
          <div class="row mt-2">
            <button class="btn btn-primary" id="st-save-printer-btn">Simpan Pengaturan Struk &amp; Printer</button>
            <button class="btn btn-outline-primary" id="st-test-print-btn">Tes Print</button>
          </div>
        </div>

        <!-- 5. Bunyi & Pengaturan Scanner -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Bunyi &amp; Pengaturan Scanner</h2>
              <p class="card-sub">Atur suara beep Web Audio, getaran, dan mode scanner USB/Bluetooth HID</p>
            </div>
          </div>
          <div class="field">
            <label>Mode Input Scanner</label>
            <div class="chip-row">
              ${[['ALL', 'Kamera + Hardware'], ['CAMERA_ONLY', 'Kamera Saja'], ['HID_ONLY', 'USB / Bluetooth Saja']].map(([k, l]) => `<button type="button" class="chip ${scanner.mode === k ? 'active' : ''}" data-sc-mode="${k}">${esc(l)}</button>`).join('')}
            </div>
          </div>
          <div class="st-switch-group">
            ${renderSwitchRow('st-sc-beep', 'Suara Beep Saat Barcode Terbaca', '', scanner.beepSound)}
            ${renderSwitchRow('st-sc-vib', 'Getaran Haptik (HP)', '', scanner.vibrateFeedback)}
            ${renderSwitchRow('st-sc-cont', 'Mode Scan Beruntun', '', scanner.continuousScan)}
            ${renderSwitchRow('st-sc-hid', 'Auto-Submit Enter / Tab (HID)', 'Untuk scanner USB/Bluetooth mode keyboard', scanner.autoSubmitHid)}
          </div>
          <div class="field mt-2">
            <label for="st-sc-vol">Volume Bunyi Scan: <strong id="st-sc-vol-val">${scanner.beepVolume}%</strong></label>
            <input type="range" id="st-sc-vol" class="st-slider" min="0" max="100" value="${scanner.beepVolume}">
          </div>
          <div class="field">
            <label>Pilihan Nada Beep</label>
            <div class="chip-row">
              ${[['BEEP_LOUD', 'Beep Tajam'], ['DOUBLE_BEEP', 'Beep Ganda'], ['HIGH_PING', 'Ping Tinggi'], ['CHIME_CASHIER', 'Nada Kasir']].map(([k, l]) => `<button type="button" class="chip ${scanner.beepTone === k ? 'active' : ''}" data-sc-tone="${k}">${esc(l)}</button>`).join('')}
            </div>
          </div>
          <div class="row mt-2">
            <button class="btn btn-primary" id="st-save-sc-btn">Simpan Scanner</button>
            <button class="btn btn-outline-primary" id="st-test-sc-btn">Tes Bunyi Scan</button>
          </div>
        </div>

        <!-- 6. Notifikasi & Estimasi Waktu Siap Pesanan Online -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Notifikasi &amp; Estimasi Pesanan Online</h2>
              <p class="card-sub">Nada khusus saat pesanan baru masuk &amp; estimasi waktu siap yang tampil di Menu Web</p>
            </div>
          </div>
          <div class="st-switch-group">
            ${renderSwitchRow('st-nt-sound', 'Suara Notifikasi Pesanan Baru', '', notif.soundEnabled)}
            ${renderSwitchRow('st-nt-vib', 'Getar Saat Pesanan Masuk', '', notif.vibrateEnabled)}
          </div>
          <div class="field mt-2">
            <label for="st-nt-vol">Volume Notifikasi Pesanan: <strong id="st-nt-vol-val">${notif.volume}%</strong></label>
            <input type="range" id="st-nt-vol" class="st-slider" min="10" max="100" value="${notif.volume}">
          </div>
          <div class="field">
            <label>Pilih Nada Pesanan Baru</label>
            <div class="chip-row">
              ${[['DING_DONG', 'Ding-Dong'], ['CHIME_POS', 'Chime Kasir'], ['ALARM_LOUD', 'Kencang (Alarm)'], ['SYSTEM_DEFAULT', 'Default']].map(([k, l]) => `<button type="button" class="chip ${notif.tone === k ? 'active' : ''}" data-nt-tone="${k}">${esc(l)}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>Estimasi Waktu Siap (Tersinkron ke Menu Web)</label>
            <div class="chip-row">
              ${[5, 10, 15, 20, 30].map((m) => `<button type="button" class="chip ${notif.estimatedPrepMinutes === m ? 'active' : ''}" data-nt-prep="${m}">${m} mnt</button>`).join('')}
            </div>
          </div>
          <div class="row mt-2">
            <button class="btn btn-primary" id="st-save-nt-btn">Simpan Notifikasi</button>
            <button class="btn btn-outline-primary" id="st-test-nt-btn">Uji Suara Pesanan Baru</button>
          </div>
        </div>

        <!-- 7. Koneksi WhatsApp (Struk Digital) -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Koneksi WhatsApp (Struk Digital)</h2>
              <p class="card-sub">Nomor WhatsApp toko untuk pengirim struk &amp; kontak pelanggan</p>
            </div>
          </div>
          <div class="field">
            <label for="st-wa-num">Nomor WhatsApp Toko (08... / 628...)</label>
            <input class="input" id="st-wa-num" inputmode="tel" placeholder="081234567890" value="${esc(waStoreNum)}">
          </div>
          <div class="st-switch-group">
            ${renderSwitchRow('st-wa-biz', 'Utamakan WhatsApp Business', 'Catatan preferensi aplikasi pengirim struk', waPreferBiz)}
          </div>
          <div class="row mt-2">
            <button class="btn btn-primary" id="st-save-wa-btn">Simpan WhatsApp</button>
            <button class="btn btn-outline-success" id="st-test-wa-btn">Tes Kirim WA</button>
          </div>
        </div>

        <!-- 8. Informasi & Tautan Web -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Informasi &amp; Tautan Web</h2>
              <p class="card-sub">Salin atau buka tautan resmi Kasir KU — semua terhubung ke 1 database server toko yang sama</p>
            </div>
          </div>
          <div class="st-link-list">
            <div class="st-link-item">
              <div class="st-link-head">
                <strong>Menu Web &amp; Self-Order Pelanggan</strong>
                <span class="text-muted">Bagikan ke pelanggan via WhatsApp atau media sosial agar bisa memesan sendiri secara online.</span>
              </div>
              <div class="row">
                <input class="input st-link-input" readonly value="${esc(menuUrl)}" id="menu-url-in" aria-label="Tautan Menu Web Pelanggan">
                <button type="button" class="btn btn-outline-primary" id="copy-menu-url" data-copy-url="${esc(menuUrl)}" data-copy-label="Menu Web">Salin</button>
                <a class="btn btn-teal" href="${esc(menuUrl)}" target="_blank" rel="noopener">Buka</a>
              </div>
            </div>
            <div class="st-link-item">
              <div class="st-link-head">
                <strong>Kasir KU Web (Dasbor Browser)</strong>
                <span class="text-muted">Akses kasir, laporan, dan pengaturan toko dari laptop, PC, atau tablet melalui browser.</span>
              </div>
              <div class="row">
                <input class="input st-link-input" readonly value="${esc(webAppUrl)}" id="webapp-url-in" aria-label="Tautan Kasir KU Web">
                <button type="button" class="btn btn-outline-primary" data-copy-url="${esc(webAppUrl)}" data-copy-label="Kasir KU Web">Salin</button>
                <a class="btn btn-teal" href="${esc(webAppUrl)}" target="_blank" rel="noopener">Buka</a>
              </div>
            </div>
            <div class="st-link-item">
              <div class="st-link-head">
                <strong>Kebijakan Privasi (Web)</strong>
                <span class="text-muted">Informasi penggunaan data, keamanan server, izin perangkat, dan hak privasi pengguna.</span>
              </div>
              <div class="row">
                <input class="input st-link-input" readonly value="${esc(privacyUrl)}" id="privacy-url-in" aria-label="Tautan Kebijakan Privasi">
                <button type="button" class="btn btn-outline-primary" data-copy-url="${esc(privacyUrl)}" data-copy-label="Kebijakan Privasi">Salin</button>
                <a class="btn btn-outline" href="${esc(privacyUrl)}" target="_blank" rel="noopener">Buka</a>
              </div>
            </div>
            <div class="st-link-item">
              <div class="st-link-head">
                <strong>Halaman Penghapusan Akun (Web)</strong>
                <span class="text-muted">Formulir resmi untuk mengajukan penghapusan akun dan data toko secara permanen.</span>
              </div>
              <div class="row">
                <input class="input st-link-input" readonly value="${esc(deleteUrl)}" id="delete-url-in" aria-label="Tautan Penghapusan Akun">
                <button type="button" class="btn btn-outline-primary" data-copy-url="${esc(deleteUrl)}" data-copy-label="Halaman Hapus Akun">Salin</button>
                <a class="btn btn-outline-danger" href="${esc(deleteUrl)}" target="_blank" rel="noopener">Buka</a>
              </div>
            </div>
          </div>
          <div class="row mt-2">
            <button type="button" class="btn btn-outline-primary" id="copy-all-web-links" style="width:100%">Salin Semua Info &amp; Tautan</button>
          </div>
        </div>

        <!-- 9. Retensi Riwayat Lokal & Layar Tetap Menyala -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Performa &amp; Layar</h2>
              <p class="card-sub">Retensi tampilan cache lokal dan pencegahan layar redup saat kasir sibuk</p>
            </div>
          </div>
          <div class="field">
            <label>Retensi Riwayat Lokal (Filter Cache Perangkat)</label>
            <div class="chip-row">
              ${[90, 120, 150, 180].map((d) => `<button type="button" class="chip ${retDays === d ? 'active' : ''}" data-ret-days="${d}">${d} Hari</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>Layar Tetap Menyala (Screen Wake Lock)</label>
            <div class="chip-row">
              ${[['TRANSACTION_ONLY', 'Halaman Transaksi'], ['ALWAYS', 'Selalu Menyala'], ['OFF', 'Nonaktif']].map(([k, l]) => `<button type="button" class="chip ${wakeMode === k ? 'active' : ''}" data-wake-mode="${k}">${esc(l)}</button>`).join('')}
            </div>
          </div>
        </div>

        <!-- 10. Server Hosting, Pembaruan & Keamanan -->
        <div class="card st-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Server Hosting, Pembaruan &amp; Keamanan</h2>
              <p class="card-sub">Status koneksi database MySQL bersama &amp; informasi legal aplikasi</p>
            </div>
            <span class="badge ${lastPingOk === false ? 'badge-danger' : 'badge-success'}">${lastPingOk === false ? 'Gangguan' : 'Terhubung'}</span>
          </div>
          ${lastPingText ? `<div class="text-muted mb-2">${esc(lastPingText)}</div>` : ''}
          <div class="row">
            <button class="btn btn-outline-primary" id="st-ping-btn">Ping Server</button>
            <button class="btn btn-outline-primary" id="st-sync-btn">Sinkronisasi Penuh</button>
            <button class="btn btn-outline" id="st-check-upd-btn">Cek Versi Web</button>
            <button class="btn btn-outline" id="st-privacy-btn">Kebijakan Privasi &amp; Ketentuan</button>
          </div>
          ${devUnlocked ? `
            <div class="st-dev-box mt-3">
              <div class="fw-700 mb-2">Mode Developer Aktif</div>
              <div class="text-muted">API Base: <code>${esc(ctx.api.config.apiBase || '')}</code></div>
              <div class="text-muted">API Fallback: <code>${esc(ctx.api.config.apiFallback || '')}</code></div>
              <div class="text-muted">Order URL: <code>${esc(ctx.api.config.orderUrl || '')}</code></div>
              ${serverHealthInfo ? `<div class="text-muted">Slot Aktif: <code>${esc(serverHealthInfo.active_slot || '-')}</code> · API: <code>${esc(serverHealthInfo.api_version || '-')}</code></div>` : ''}
              <div class="row mt-2">
                <a class="btn btn-sm btn-outline" href="${esc(PRIVACY_URL_DEFAULT)}" target="_blank" rel="noopener">Privacy Policy Web</a>
                <a class="btn btn-sm btn-outline-danger" href="${esc(DELETE_URL_DEFAULT)}" target="_blank" rel="noopener">Halaman Hapus Akun</a>
              </div>
            </div>
          ` : ''}
        </div>

        ${admin ? `
        <!-- 11. Zona Berbahaya: Reset Saldo & Reset Akun -->
        <div class="card st-card st-danger-card">
          <div class="card-header">
            <div>
              <h2 class="card-title text-danger">Zona Berbahaya (Khusus Owner)</h2>
              <p class="card-sub">Tindakan di bawah ini bersifat permanen di server MySQL</p>
            </div>
          </div>
          <div class="row">
            <button class="btn btn-outline-danger" id="st-reset-saldo-btn">Reset Saldo Toko</button>
            <button class="btn btn-danger" id="st-reset-akun-btn">Hapus / Reset Akun Permanen</button>
          </div>
        </div>
        ` : ''}

        <!-- 12. Tampilan, Logout & Versi -->
        <div class="card st-card">
          <div class="row-between">
            <div class="row">
              <button class="btn btn-outline" id="st-theme-btn">${ctx.state.theme === 'dark' ? '☀️ Mode Terang' : '🌙 Mode Gelap'}</button>
              <button class="btn btn-outline-danger" id="st-logout-btn">Keluar Akun</button>
            </div>
            <button type="button" class="st-version-btn" id="st-version-tap">Kasir KU Web v${esc(appVersion)}</button>
          </div>
        </div>
      </div>
    `;
  }

  function bindSettingsEvents(ctx) {
    const { state, api, toast, openModal, closeModal, render, toggleTheme, syncAllData, stopPolling } = ctx;
    const R = global.KasirReceipt;
    const U = global.KasirUtil;

    // 1. Upload Foto Owner & Simpan Profil Owner
    const ownerPhotoIn = document.getElementById('st-owner-photo-in');
    if (ownerPhotoIn) {
      ownerPhotoIn.onchange = async () => {
        const file = ownerPhotoIn.files && ownerPhotoIn.files[0];
        if (!file) return;
        try {
          toast('Mengunggah foto owner...', 'info');
          const res = await api.uploadImage(file, 'owner-profiles');
          const nextUser = Object.assign({}, state.user, { foto_url: res.url, updated_at_ms: Date.now() });
          await api.syncUpsert('users', [nextUser]);
          state.user = nextUser;
          api.setSession(state.token, state.user, state.store);
          toast('Foto profil owner diperbarui.', 'success');
          render();
        } catch (err) { toast('Gagal unggah foto: ' + err.message, 'error'); }
      };
    }

    const saveOwnerBtn = document.getElementById('st-save-owner-btn');
    if (saveOwnerBtn) {
      saveOwnerBtn.onclick = async () => {
        const nama = (document.getElementById('st-owner-name').value || '').trim();
        if (!nama) { toast('Nama owner wajib diisi.', 'warning'); return; }
        const nextUser = Object.assign({}, state.user, { nama, updated_at_ms: Date.now() });
        try {
          await api.syncUpsert('users', [nextUser]);
          state.user = nextUser;
          api.setSession(state.token, state.user, state.store);
          toast('Profil owner disimpan & tersinkron.', 'success');
          render();
        } catch (err) { toast(err.message, 'error'); }
      };
    }

    // 2. Ubah Kata Sandi Owner (verifikasi sandi lama via /auth/login)
    const savePwdBtn = document.getElementById('st-save-pwd-btn');
    if (savePwdBtn) {
      savePwdBtn.onclick = async () => {
        const oldPwd = document.getElementById('st-old-pwd').value;
        const newPwd = document.getElementById('st-new-pwd').value;
        if (!oldPwd || newPwd.length < 6) {
          toast('Isi sandi lama dan sandi baru minimal 6 karakter.', 'warning'); return;
        }
        savePwdBtn.disabled = true;
        try {
          const ident = state.user.email || state.user.username || state.user.no_telepon;
          await api.verifyCredentials(ident, oldPwd);
          const nextUser = Object.assign({}, state.user, { password: newPwd, updated_at_ms: Date.now() });
          await api.syncUpsert('users', [nextUser]);
          document.getElementById('st-old-pwd').value = '';
          document.getElementById('st-new-pwd').value = '';
          toast('Kata sandi owner berhasil diperbarui.', 'success');
        } catch (err) {
          toast('Gagal ubah sandi: ' + err.message, 'error');
        } finally {
          savePwdBtn.disabled = false;
        }
      };
    }

    // 3. Logo Toko Upload / Hapus + Ganti No HP OTP + Simpan Toko
    const logoIn = document.getElementById('st-logo-in');
    if (logoIn) {
      logoIn.onchange = async () => {
        const file = logoIn.files && logoIn.files[0];
        if (!file) return;
        try {
          toast('Mengunggah logo toko...', 'info');
          const res = await api.uploadImage(file, 'store-logos');
          const nextStore = Object.assign({}, state.store, { id: Number(state.store.id) || 1, logo_url: res.url, updated_at_ms: Date.now() });
          await api.syncUpsert('store_settings', [nextStore]);
          state.store = nextStore;
          api.setSession(state.token, state.user, state.store);
          toast('Logo toko berhasil diperbarui.', 'success');
          render();
        } catch (err) { toast('Gagal unggah logo: ' + err.message, 'error'); }
      };
    }

    const logoClear = document.getElementById('st-logo-clear-btn');
    if (logoClear) {
      logoClear.onclick = async () => {
        const nextStore = Object.assign({}, state.store, { id: Number(state.store.id) || 1, logo_url: '', updated_at_ms: Date.now() });
        try {
          await api.syncUpsert('store_settings', [nextStore]);
          state.store = nextStore;
          api.setSession(state.token, state.user, state.store);
          toast('Logo toko dihapus.', 'success');
          render();
        } catch (err) { toast(err.message, 'error'); }
      };
    }

    const otpPhoneBtn = document.getElementById('st-otp-phone-btn');
    if (otpPhoneBtn) {
      otpPhoneBtn.onclick = () => {
        const email = state.user.email || '';
        openModal(
          'Ganti Nomor HP (Verifikasi OTP Email)',
          `
            <p class="text-muted mb-3">Kode OTP 6 digit akan dikirim ke email terdaftar: <strong>${U.esc(email || '-')}</strong></p>
            <div class="field"><label for="otp-new-phone">Nomor HP / WA Baru</label><input class="input" id="otp-new-phone" placeholder="0812..." value="${U.esc(document.getElementById('st-phone').value || '')}"></div>
            <div class="field"><label for="otp-phone-code">Kode OTP 6 Digit</label><input class="input" id="otp-phone-code" placeholder="Masukkan setelah klik Kirim OTP"></div>
          `,
          `
            <button class="btn btn-outline" id="otp-ph-cancel">Batal</button>
            <button class="btn btn-outline-primary" id="otp-ph-send">Kirim OTP</button>
            <button class="btn btn-primary" id="otp-ph-verify">Verifikasi &amp; Simpan</button>
          `
        );
        document.getElementById('otp-ph-cancel').onclick = closeModal;
        document.getElementById('otp-ph-send').onclick = async () => {
          const newPhone = document.getElementById('otp-new-phone').value.trim();
          try {
            const res = await api.requestPhoneChangeOtp(email, newPhone);
            toast(res.message || 'OTP dikirim ke email.', 'success');
          } catch (err) { toast(err.message, 'error'); }
        };
        document.getElementById('otp-ph-verify').onclick = async () => {
          const newPhone = document.getElementById('otp-new-phone').value.trim();
          const code = document.getElementById('otp-phone-code').value.trim();
          try {
            const res = await api.verifyPhoneChangeOtp(email, newPhone, code);
            if (res.token) state.token = res.token;
            if (res.user) state.user = res.user;
            if (res.store_settings) state.store = res.store_settings;
            api.setSession(state.token, state.user, state.store);
            closeModal();
            toast('Nomor HP berhasil diperbarui.', 'success');
            render();
          } catch (err) { toast(err.message, 'error'); }
        };
      };
    }

    const storeForm = document.getElementById('settings-store-form');
    if (storeForm) {
      storeForm.onsubmit = async (e) => {
        e.preventDefault();
        const nextStore = Object.assign({}, state.store, {
          id: Number(state.store.id) || 1,
          nama_warung: document.getElementById('st-name').value.trim(),
          no_telepon: document.getElementById('st-phone').value.trim(),
          alamat: document.getElementById('st-addr').value.trim(),
          catatan_struk: document.getElementById('st-note').value.trim(),
          service_fee_enabled: document.getElementById('st-svc-on').checked,
          service_fee_name: document.getElementById('st-svc-name').value.trim() || 'Biaya Layanan',
          service_fee_type: document.getElementById('st-svc-type').value,
          service_fee_value: Math.max(0, Math.round(Number(document.getElementById('st-svc-val').value) || 0)),
          tax_enabled: document.getElementById('st-tax-on').checked,
          tax_name: document.getElementById('st-tax-name').value.trim() || 'Pajak',
          tax_percent: Math.max(0, Math.min(100, Number(document.getElementById('st-tax-pct').value) || 0)),
          updated_at_ms: Date.now()
        });
        try {
          await api.syncUpsert('store_settings', [nextStore]);
          state.store = nextStore;
          api.setSession(state.token, state.user, state.store);
          toast('Profil toko disimpan & tersinkron.', 'success');
          render();
        } catch (err) { toast(err.message, 'error'); }
      };
    }

    const prevBtn = document.getElementById('st-preview-receipt-btn');
    if (prevBtn && R) {
      prevBtn.onclick = () => {
        const sample = R.buildSampleTransaction(state.store);
        R.openReceiptModal(sample, ctx.buildReceiptCtx(), { title: 'Preview Struk Toko', subtitle: 'Ini adalah contoh tampilan struk thermal sesuai pengaturan aktif.' });
      };
    }

    // 4. Struk & Printer
    let draftPaper = state.store.kertas_ukuran || '58mm';
    document.querySelectorAll('[data-paper-btn]').forEach((btn) => {
      btn.onclick = () => {
        draftPaper = btn.getAttribute('data-paper-btn');
        document.querySelectorAll('[data-paper-btn]').forEach((b) => b.classList.toggle('active', b === btn));
      };
    });
    const feedEl = document.getElementById('st-rcp-feed');
    if (feedEl) feedEl.oninput = () => { document.getElementById('st-rcp-feed-val').textContent = feedEl.value; };

    const savePrinterBtn = document.getElementById('st-save-printer-btn');
    if (savePrinterBtn && R) {
      savePrinterBtn.onclick = async () => {
        const tampilLogo = document.getElementById('st-tampil-logo').checked;
        R.saveLocalStorePrefs({ tampil_logo: tampilLogo });
        R.saveReceiptExtraSettings({
          headerSubtitle: document.getElementById('st-rcp-subtitle').value,
          tampilModeLayanan: document.getElementById('st-rcp-layanan').checked,
          tampilNoWaPelanggan: document.getElementById('st-rcp-nowa').checked,
          tampilCatatanItem: document.getElementById('st-rcp-catatan').checked,
          tampilInfoLoyalty: document.getElementById('st-rcp-loyalty').checked,
          tampilInfoNonTunai: document.getElementById('st-rcp-bank').checked,
          tampilQrTransaksi: document.getElementById('st-rcp-qr').checked,
          tampilFooterPromo: document.getElementById('st-rcp-promo').checked,
          feedLinesMinimal: Number(document.getElementById('st-rcp-feed').value) || 0
        });
        const nextStore = Object.assign({}, state.store, {
          id: Number(state.store.id) || 1,
          printer_modul: document.getElementById('st-printer-modul').value,
          printer_tipe: document.getElementById('st-printer-tipe').value,
          kertas_ukuran: draftPaper,
          tampil_alamat: document.getElementById('st-tampil-alamat').checked,
          tampil_telp: document.getElementById('st-tampil-telp').checked,
          tampil_logo: tampilLogo,
          updated_at_ms: Date.now()
        });
        try {
          await api.syncUpsert('store_settings', [nextStore]);
          state.store = nextStore;
          api.setSession(state.token, state.user, state.store);
          toast('Pengaturan struk & printer disimpan.', 'success');
          render();
        } catch (err) { toast(err.message, 'error'); }
      };
    }

    const testPrintBtn = document.getElementById('st-test-print-btn');
    if (testPrintBtn && R) {
      testPrintBtn.onclick = () => {
        const sample = R.buildSampleTransaction(state.store);
        const printRoot = document.getElementById('print-root');
        printRoot.innerHTML = R.buildReceiptHtml(sample, ctx.buildReceiptCtx());
        window.print();
      };
    }

    // 5. Scanner
    const curSc = getScannerSettings();
    let scMode = curSc.mode;
    let scTone = curSc.beepTone;
    document.querySelectorAll('[data-sc-mode]').forEach((b) => {
      b.onclick = () => { scMode = b.getAttribute('data-sc-mode'); document.querySelectorAll('[data-sc-mode]').forEach((x) => x.classList.toggle('active', x === b)); };
    });
    document.querySelectorAll('[data-sc-tone]').forEach((b) => {
      b.onclick = () => {
        scTone = b.getAttribute('data-sc-tone');
        document.querySelectorAll('[data-sc-tone]').forEach((x) => x.classList.toggle('active', x === b));
        playScannerBeep(Object.assign({}, getScannerSettings(), { beepSound: true, beepTone: scTone, beepVolume: Number(document.getElementById('st-sc-vol').value) }));
      };
    });
    const scVol = document.getElementById('st-sc-vol');
    if (scVol) scVol.oninput = () => { document.getElementById('st-sc-vol-val').textContent = scVol.value + '%'; };
    const testScBtn = document.getElementById('st-test-sc-btn');
    if (testScBtn) testScBtn.onclick = () => playScannerBeep({ beepSound: true, beepTone: scTone, beepVolume: Number(scVol.value), vibrateFeedback: document.getElementById('st-sc-vib').checked });
    const saveScBtn = document.getElementById('st-save-sc-btn');
    if (saveScBtn) saveScBtn.onclick = () => {
      saveScannerSettings({
        mode: scMode,
        beepSound: document.getElementById('st-sc-beep').checked,
        vibrateFeedback: document.getElementById('st-sc-vib').checked,
        continuousScan: document.getElementById('st-sc-cont').checked,
        autoSubmitHid: document.getElementById('st-sc-hid').checked,
        beepVolume: Number(scVol.value),
        beepTone: scTone
      });
      toast('Pengaturan scanner disimpan.', 'success');
    };

    // 6. Order Notif & Prep Time
    const curNt = getOrderNotifSettings();
    let ntTone = curNt.tone;
    let ntPrep = curNt.estimatedPrepMinutes;
    document.querySelectorAll('[data-nt-tone]').forEach((b) => {
      b.onclick = () => {
        ntTone = b.getAttribute('data-nt-tone');
        document.querySelectorAll('[data-nt-tone]').forEach((x) => x.classList.toggle('active', x === b));
        playOrderNotifSound(Object.assign({}, getOrderNotifSettings(), { soundEnabled: true, tone: ntTone, volume: Number(document.getElementById('st-nt-vol').value) }));
      };
    });
    document.querySelectorAll('[data-nt-prep]').forEach((b) => {
      b.onclick = async () => {
        ntPrep = Number(b.getAttribute('data-nt-prep')) || 15;
        document.querySelectorAll('[data-nt-prep]').forEach((x) => x.classList.toggle('active', x === b));
        saveOrderNotifSettings(Object.assign({}, getOrderNotifSettings(), { estimatedPrepMinutes: ntPrep }));
        if (ctx.isAdmin()) {
          try {
            await api.webMetaSave(ntPrep);
            toast(`Estimasi siap ~${ntPrep} menit disinkronkan ke Menu Web.`, 'success');
          } catch (err) {
            toast(`Disimpan lokal (~${ntPrep} mnt). Sinkron server gagal: ${err.message}`, 'warning');
          }
        } else {
          toast(`Estimasi lokal ~${ntPrep} menit disimpan.`, 'success');
        }
      };
    });
    const ntVol = document.getElementById('st-nt-vol');
    if (ntVol) ntVol.oninput = () => { document.getElementById('st-nt-vol-val').textContent = ntVol.value + '%'; };
    const testNtBtn = document.getElementById('st-test-nt-btn');
    if (testNtBtn) testNtBtn.onclick = () => playOrderNotifSound({ soundEnabled: true, tone: ntTone, volume: Number(ntVol.value), vibrateEnabled: document.getElementById('st-nt-vib').checked });
    const saveNtBtn = document.getElementById('st-save-nt-btn');
    if (saveNtBtn) saveNtBtn.onclick = () => {
      saveOrderNotifSettings({
        soundEnabled: document.getElementById('st-nt-sound').checked,
        vibrateEnabled: document.getElementById('st-nt-vib').checked,
        volume: Number(ntVol.value),
        tone: ntTone,
        estimatedPrepMinutes: ntPrep
      });
      toast('Pengaturan notifikasi pesanan disimpan.', 'success');
    };

    // 7. WhatsApp Store Config
    const saveWaBtn = document.getElementById('st-save-wa-btn');
    if (saveWaBtn && R) {
      saveWaBtn.onclick = () => {
        const num = document.getElementById('st-wa-num').value.trim();
        const biz = document.getElementById('st-wa-biz').checked;
        R.saveLocalStorePrefs({ wa_store_number: num, wa_prefer_business: biz });
        state.store.wa_store_number = num;
        state.store.wa_prefer_business = biz;
        api.setSession(state.token, state.user, state.store);
        toast('Pengaturan WhatsApp Struk Digital disimpan.', 'success');
      };
    }
    const testWaBtn = document.getElementById('st-test-wa-btn');
    if (testWaBtn) {
      testWaBtn.onclick = () => {
        const norm = U.normalizePhone628(document.getElementById('st-wa-num').value);
        if (!norm) { toast('Isi nomor WhatsApp toko yang valid terlebih dahulu.', 'warning'); return; }
        window.open(`https://wa.me/${norm}?text=${encodeURIComponent('Tes koneksi Struk Digital dari Kasir KU Web.')}`, '_blank', 'noopener');
      };
    }

    // 8. Informasi & Tautan Web (Salin satu per satu & salin semua)
    function copyTextWithFallback(text) {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).catch(() => fallbackExecCopy(text));
      }
      return fallbackExecCopy(text);
    }
    function fallbackExecCopy(text) {
      return new Promise((resolve, reject) => {
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.top = '-9999px';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          const ok = document.execCommand('copy');
          document.body.removeChild(ta);
          if (ok) resolve(); else reject(new Error('copy_failed'));
        } catch (err) {
          reject(err);
        }
      });
    }
    document.querySelectorAll('[data-copy-url]').forEach((btn) => {
      btn.onclick = () => {
        const val = btn.getAttribute('data-copy-url') || '';
        const label = btn.getAttribute('data-copy-label') || 'Tautan';
        const prev = btn.textContent;
        copyTextWithFallback(val)
          .then(() => {
            btn.textContent = 'Disalin';
            toast(`Tautan ${label} disalin.`, 'success');
            setTimeout(() => { btn.textContent = prev; }, 1800);
          })
          .catch(() => toast(`Gagal menyalin tautan ${label}. Silakan salin manual.`, 'warning'));
      };
    });
    const copyAllBtn = document.getElementById('copy-all-web-links');
    if (copyAllBtn) {
      copyAllBtn.onclick = () => {
        const storeName = (state.store && state.store.nama_warung) || 'Kasir KU';
        const mUrl = (document.getElementById('menu-url-in') || {}).value || '';
        const wUrl = (document.getElementById('webapp-url-in') || {}).value || '';
        const pUrl = (document.getElementById('privacy-url-in') || {}).value || PRIVACY_URL_DEFAULT;
        const dUrl = (document.getElementById('delete-url-in') || {}).value || DELETE_URL_DEFAULT;
        const summary = [
          `Informasi & Tautan Resmi — ${storeName} (Kasir KU)`,
          '',
          `Menu Web & Self-Order Pelanggan:\n${mUrl}`,
          '',
          `Kasir KU Web (Dasbor Browser):\n${wUrl}`,
          '',
          `Kebijakan Privasi (Web):\n${pUrl}`,
          '',
          `Halaman Penghapusan Akun (Web):\n${dUrl}`
        ].join('\n');
        const prev = copyAllBtn.textContent;
        copyTextWithFallback(summary)
          .then(() => {
            copyAllBtn.textContent = 'Semua Tautan Disalin';
            toast('Semua informasi & tautan web disalin.', 'success');
            setTimeout(() => { copyAllBtn.textContent = prev; }, 1800);
          })
          .catch(() => toast('Gagal menyalin semua tautan.', 'warning'));
      };
    }

    // 9. Retensi & Wake Lock
    document.querySelectorAll('[data-ret-days]').forEach((b) => {
      b.onclick = () => {
        const days = saveRetentionDays(Number(b.getAttribute('data-ret-days')));
        document.querySelectorAll('[data-ret-days]').forEach((x) => x.classList.toggle('active', x === b));
        toast(`Retensi cache riwayat lokal diatur ${days} hari.`, 'success');
      };
    });
    document.querySelectorAll('[data-wake-mode]').forEach((b) => {
      b.onclick = () => {
        saveKeepScreenOnMode(b.getAttribute('data-wake-mode'));
        document.querySelectorAll('[data-wake-mode]').forEach((x) => x.classList.toggle('active', x === b));
        applyWakeLock(state.page);
        toast('Preferensi layar tetap menyala diperbarui.', 'success');
      };
    });

    // 10. Server Hosting, Update & Legal
    const pingBtn = document.getElementById('st-ping-btn');
    if (pingBtn) {
      pingBtn.onclick = async () => {
        pingBtn.disabled = true; pingBtn.textContent = 'Memeriksa...';
        try {
          const t0 = performance.now();
          const h = await api.health();
          const ms = Math.round(performance.now() - t0);
          serverHealthInfo = h;
          lastPingOk = Boolean(h && h.ok);
          lastPingText = `Server aktif (${ms} ms) · DB: ${h.db_connected ? 'OK' : 'Gagal'} · v2 Tables: ${h.v2_tables_ready ? 'Siap' : 'Perlu cek'}`;
          toast(lastPingText, 'success');
        } catch (err) {
          lastPingOk = false;
          lastPingText = 'Ping gagal: ' + err.message;
          toast(lastPingText, 'error');
        }
        render();
      };
    }

    const syncBtn = document.getElementById('st-sync-btn');
    if (syncBtn) syncBtn.onclick = () => syncAllData({ showToast: true, forceFull: true });

    const updBtn = document.getElementById('st-check-upd-btn');
    if (updBtn) {
      updBtn.onclick = async () => {
        try {
          const info = await api.releaseInfoGet();
          openModal(
            'Pembaruan Aplikasi',
            `
              <p><strong>Kasir KU Web</strong> — Build <code>${U.esc((api.config && api.config.version) || '-')}</code></p>
              <p class="text-muted">Versi Android terbaru di Play Store: <strong>${U.esc(info.latest_version_name || '-')}</strong> (build ${Number(info.latest_version_code) || 1})</p>
              ${info.changelog_md ? `<div class="card mt-2" style="padding:10px;font-size:12px">${U.esc(info.changelog_md)}</div>` : ''}
            `,
            `
              <button class="btn btn-outline" id="upd-close">Tutup</button>
              <button class="btn btn-primary" id="upd-reload">Muat Ulang Versi Web Terbaru</button>
            `
          );
          document.getElementById('upd-close').onclick = closeModal;
          document.getElementById('upd-reload').onclick = () => window.location.reload();
        } catch (err) {
          toast('Gagal memeriksa info rilis: ' + err.message, 'error');
        }
      };
    }

    const privBtn = document.getElementById('st-privacy-btn');
    if (privBtn) {
      privBtn.onclick = () => {
        openModal(
          'Kebijakan Privasi & Ketentuan Layanan',
          `
            <p class="mb-2">Data transaksi, katalog, pelanggan, dan pengaturan toko Anda disimpan di server MySQL pribadi outlet Anda dan terhubung dengan aplikasi Android Kasir KU.</p>
            <p class="text-muted mb-3">Tautan dokumen resmi:</p>
            <div class="stack">
              <a class="btn btn-outline-primary" href="${U.esc(PRIVACY_URL_DEFAULT)}" target="_blank" rel="noopener">Buka Kebijakan Privasi Web</a>
              <a class="btn btn-outline-danger" href="${U.esc(DELETE_URL_DEFAULT)}" target="_blank" rel="noopener">Halaman Penghapusan Akun</a>
            </div>
          `,
          `<button class="btn btn-primary" id="priv-close">Tutup</button>`
        );
        document.getElementById('priv-close').onclick = closeModal;
      };
    }

    // 11. Danger Zone (Admin Only)
    const rstSaldoBtn = document.getElementById('st-reset-saldo-btn');
    if (rstSaldoBtn) {
      rstSaldoBtn.onclick = () => {
        openModal(
          'Reset Saldo Toko',
          `
            <div class="alert-banner danger">Seluruh riwayat <strong>transaksi penjualan</strong> dan <strong>arus kas</strong> toko akan dihapus permanen dari server.</div>
            <div class="field"><label for="rs-pass">Konfirmasi Kata Sandi Owner</label><input class="input" id="rs-pass" type="password" placeholder="Masukkan kata sandi Owner"></div>
          `,
          `<button class="btn btn-outline" id="rs-cancel">Batal</button><button class="btn btn-danger" id="rs-go">Ya, Reset Saldo</button>`
        );
        document.getElementById('rs-cancel').onclick = closeModal;
        document.getElementById('rs-go').onclick = async () => {
          const pwd = document.getElementById('rs-pass').value;
          if (!pwd) { toast('Kata sandi Owner wajib diisi.', 'warning'); return; }
          try {
            const ident = state.user.email || state.user.username || state.user.no_telepon;
            await api.verifyCredentials(ident, pwd);
            await api.syncDeleteAll('transactions');
            await api.syncDeleteAll('cash_flows');
            closeModal();
            toast('Saldo toko berhasil direset.', 'success');
            await syncAllData({ forceFull: true });
          } catch (err) { toast('Gagal reset saldo: ' + err.message, 'error'); }
        };
      };
    }

    const rstAkunBtn = document.getElementById('st-reset-akun-btn');
    if (rstAkunBtn) {
      rstAkunBtn.onclick = () => {
        const email = state.user.email || '';
        openModal(
          'Hapus / Reset Akun Permanen',
          `
            <div class="alert-banner danger">Tindakan ini menghapus <strong>seluruh akun, kasir, produk, transaksi, dan pengaturan toko</strong> secara permanen.</div>
            <p class="text-muted mb-2">Email terdaftar: <strong>${U.esc(email || '-')}</strong> · No. HP: <strong>${U.esc(state.user.no_telepon || '-')}</strong></p>
            <div class="field"><label for="ra-otp">Kode OTP Email</label><input class="input" id="ra-otp" placeholder="Klik Kirim OTP terlebih dahulu"></div>
          `,
          `
            <button class="btn btn-outline" id="ra-cancel">Batal</button>
            <button class="btn btn-outline-danger" id="ra-send">Kirim OTP Reset</button>
            <button class="btn btn-danger" id="ra-verify">Hapus Permanen</button>
          `
        );
        document.getElementById('ra-cancel').onclick = closeModal;
        document.getElementById('ra-send').onclick = async () => {
          try {
            const res = await api.requestAccountResetOtp(email);
            toast(res.message || 'OTP reset akun dikirim ke email.', 'warning');
          } catch (err) { toast(err.message, 'error'); }
        };
        document.getElementById('ra-verify').onclick = async () => {
          const otp = document.getElementById('ra-otp').value.trim();
          if (!otp) { toast('Masukkan kode OTP terlebih dahulu.', 'warning'); return; }
          try {
            await api.verifyAccountResetOtp(email, otp);
            closeModal();
            stopPolling();
            api.clearSession();
            if (api.clearSyncCache) api.clearSyncCache();
            state.token = '';
            state.user = null;
            toast('Akun dan seluruh data toko telah dihapus.', 'success');
            render();
          } catch (err) { toast(err.message, 'error'); }
        };
      };
    }

    // 12. Theme, Logout, 7x Dev Tap
    const themeBtn = document.getElementById('st-theme-btn');
    if (themeBtn) themeBtn.onclick = toggleTheme;

    const logoutBtn = document.getElementById('st-logout-btn');
    if (logoutBtn) {
      logoutBtn.onclick = () => {
        stopPolling();
        api.clearSession();
        if (api.clearSyncCache) api.clearSyncCache();
        state.token = '';
        state.user = null;
        render();
      };
    }

    const verBtn = document.getElementById('st-version-tap');
    if (verBtn) {
      verBtn.onclick = () => {
        devTapCount++;
        if (devTapCount >= 7) {
          devUnlocked = !devUnlocked;
          devTapCount = 0;
          toast(devUnlocked ? 'Mode Developer diaktifkan.' : 'Mode Developer disembunyikan.', 'info');
          render();
        }
      };
    }
  }

  global.KasirSettings = {
    getScannerSettings,
    saveScannerSettings,
    playScannerBeep,
    getOrderNotifSettings,
    saveOrderNotifSettings,
    playOrderNotifSound,
    getRetentionDays,
    saveRetentionDays,
    getKeepScreenOnMode,
    saveKeepScreenOnMode,
    applyWakeLock,
    renderSettingsHtml,
    bindSettingsEvents
  };
})(window);
