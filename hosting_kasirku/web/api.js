/**
 * Kasir KU Web — REST API Client & Pure Utilities
 * Menggunakan 1 database MySQL yang sama dengan aplikasi Android melalui endpoint /v2/*.
 */
(function (global) {
  'use strict';

  const cfg = global.KASIRKU_CONFIG || { apiBase: './v2', apiFallback: './api', orderUrl: './order' };
  const TOKEN_KEY = 'kasirku_web_jwt';
  const USER_KEY = 'kasirku_web_user';
  const STORE_KEY = 'kasirku_web_store';
  const THEME_KEY = 'kasirku_web_theme';

  // ---- Pure Helpers (Paritas Android Formatters / CommonComponents / OrderNotificationHelper) ----
  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeImgUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    if (s.startsWith('https://') || s.startsWith('http://') || s.startsWith('/')) return s;
    return '';
  }

  function formatNumber(n) {
    const num = Math.round(Number(n) || 0);
    return num.toLocaleString('id-ID');
  }

  function formatRupiah(n) {
    const num = Math.round(Number(n) || 0);
    const prefix = num < 0 ? '-Rp ' : 'Rp ';
    return prefix + Math.abs(num).toLocaleString('id-ID');
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function nowTime() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function genId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now()}_${rand}`;
  }

  function normalizePhone628(raw) {
    let digits = String(raw || '').replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) {
      digits = '62' + digits.slice(1);
    } else if (digits.startsWith('8')) {
      digits = '62' + digits;
    }
    return digits;
  }

  /**
   * Paritas persis dengan CommonComponents.kt::formatProductFallbackLabel
   * > 3 kata => 3 kata pertama utuh + sisa kata dijadikan inisial huruf besar.
   */
  function formatProductFallbackLabel(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'Produk';
    if (words.length <= 3) return words.join(' ');
    const head = words.slice(0, 3).join(' ');
    const initials = words.slice(3)
      .map((w) => {
        const m = w.match(/[A-Za-z0-9]/);
        return m ? m[0].toUpperCase() : '';
      })
      .filter(Boolean)
      .join(' ');
    return initials ? `${head} ${initials}` : head;
  }

  function buildDedupKey(orderId, orderStatus, updatedAtMs) {
    const id = String(orderId || '').trim();
    const st = String(orderStatus || '').trim().toUpperCase() || 'UNKNOWN';
    const ts = Math.max(0, Number(updatedAtMs) || 0);
    return `${id}|${st}|${ts}`;
  }

  function isActionableOrderStatus(status) {
    const st = String(status || '').trim().toUpperCase();
    return [
      'MENUNGGU_VALIDASI',
      'MENUNGGU_UPLOAD_BUKTI',
      'MENUNGGU_VALIDASI_BAYAR',
      'DIPROSES',
      'SIAP_DIAMBIL'
    ].includes(st);
  }

  function formatOrderStatusLabel(status, serviceMode) {
    const st = String(status || '').trim().toUpperCase();
    const isDineIn = String(serviceMode || '').trim().toUpperCase() !== 'TAKE_AWAY';
    switch (st) {
      case 'MENUNGGU_UPLOAD_BUKTI': return 'Diterima • Tunggu Bukti';
      case 'MENUNGGU_VALIDASI_BAYAR': return 'Validasi Bayar';
      case 'MENUNGGU_VALIDASI': return 'Menunggu Konfirmasi';
      case 'DIPROSES': return 'Diproses';
      case 'SIAP_DIAMBIL': return isDineIn ? 'Pesanan Siap' : 'Pesanan Siap Diambil';
      case 'SELESAI': return 'Selesai';
      case 'DITOLAK': return 'Ditolak';
      case 'DIBATALKAN': return 'Dibatalkan';
      default: return String(status || '-');
    }
  }

  function parseDetailJson(detailItemJson) {
    const raw = String(detailItemJson || '').trim();
    if (!raw) return { items: [] };
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return { items: parsed };
      if (parsed && typeof parsed === 'object') {
        return Object.assign({ items: [] }, parsed);
      }
    } catch (_) {
      /* ignore invalid json */
    }
    return { items: [] };
  }

  function csvEscape(v) {
    const s = String(v == null ? '' : v);
    if (/[",\n\r;]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function downloadCsv(filename, rows) {
    const bom = '\uFEFF';
    const content = bom + rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function parseCsvText(text) {
    const cleaned = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    // Auto-detect delimiter (comma or semicolon) from first line
    const firstLine = cleaned.split(/\r?\n/, 1)[0] || '';
    const delimiter = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';

    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i];
      const next = cleaned[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delimiter) {
          row.push(field.trim());
          field = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(field.trim());
          if (row.some((c) => c !== '')) rows.push(row);
          row = [];
          field = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(field.trim());
          if (row.some((c) => c !== '')) rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }
    row.push(field.trim());
    if (row.some((c) => c !== '')) rows.push(row);
    return rows;
  }

  // ---- Storage ----
  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; }
  }
  function setSession(token, user, store) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      if (store) localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (_) { /* ignore */ }
  }
  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(STORE_KEY);
    } catch (_) { /* ignore */ }
  }
  function getSavedUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (_) { return null; }
  }
  function getSavedStore() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (_) { return null; }
  }

  // ---- IndexedDB Delta Sync Cache (per store_id + table) ----
  const SYNC_TABLE_META = {
    users: { pk: 'id', ts: 'updated_at_ms' },
    store_settings: { pk: 'id', ts: 'updated_at_ms' },
    products: { pk: 'id', ts: 'updated_at_ms' },
    customers: { pk: 'id', ts: 'updated_at_ms' },
    transactions: { pk: 'id_transaksi', ts: 'updated_at_ms' },
    cash_flows: { pk: 'id_kas', ts: 'updated_at_ms' },
    suppliers: { pk: 'id', ts: 'updated_at_ms' },
    stock_movements: { pk: 'id', ts: 'updated_at_ms' },
    stock_opname: { pk: 'id', ts: 'updated_at_ms' },
    product_discounts: { pk: 'product_id', ts: 'updated_at_ms' },
    activity_logs: { pk: 'id', ts: 'created_at_ms' },
    tutup_kasir: { pk: 'id', ts: 'created_at_ms' },
    promo_vouchers: { pk: 'id', ts: 'updated_at_ms' },
    sales_returns: { pk: 'id', ts: 'updated_at_ms' },
    custom_items_history: { pk: 'id', ts: 'last_used_at_ms' }
  };
  const IDB_NAME = 'kasirku_web_sync_v1';
  const IDB_STORE = 'table_snapshots';
  let idbPromise = null;

  function openSyncDb() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  async function idbGet(key) {
    const db = await openSyncDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function idbPut(record) {
    const db = await openSyncDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async function idbDelete(key) {
    const db = await openSyncDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async function clearSyncCache() {
    const db = await openSyncDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  function getActiveStoreScope() {
    const u = getSavedUser();
    const s = getSavedStore();
    return String((u && u.store_id) || (s && s.store_id) || 'default').trim() || 'default';
  }
  function getTheme() {
    try { return localStorage.getItem(THEME_KEY) || 'light'; } catch (_) { return 'light'; }
  }
  function setTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0F172A' : '#1D4ED8');
    try { localStorage.setItem(THEME_KEY, t); } catch (_) { /* ignore */ }
    return t;
  }

  // ---- HTTP Request ----
  async function request(path, options) {
    const opts = options || {};
    const method = (opts.method || 'GET').toUpperCase();
    const headers = Object.assign({}, opts.headers || {});
    const token = getToken();
    if (token && !opts.noAuth) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let body = opts.body;
    if (body && !(body instanceof FormData) && typeof body === 'object') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    const base = opts.base || cfg.apiBase;
    const url = `${base}${path}`;
    const res = await fetch(url, {
      method,
      headers,
      body,
      cache: 'no-store'
    });

    if (opts.expectBlob) {
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        const err = new Error(errText || `HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return res.blob();
    }

    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : {}; } catch (_) { json = { raw: text }; }

    if (!res.ok) {
      const msg = (json && (json.error || json.message)) || `Permintaan gagal (HTTP ${res.status})`;
      const err = new Error(msg);
      err.status = res.status;
      err.code = json && json.code;
      err.payload = json;
      if (res.status === 401 && typeof global.onKasirUnauthorized === 'function') {
        global.onKasirUnauthorized();
      }
      throw err;
    }
    return json;
  }

  // ---- API Endpoints ----
  const api = {
    config: cfg,
    getToken, setSession, clearSession, getSavedUser, getSavedStore, getTheme, setTheme,
    request,

    async login(identifier, password) {
      const data = await request('/auth/login', {
        method: 'POST',
        noAuth: true,
        body: { identifier, password }
      });
      setSession(data.token, data.user, data.store_settings);
      return data;
    },

    async kasirLogin(tokenKasir) {
      const data = await request('/auth/kasir-login', {
        method: 'POST',
        noAuth: true,
        body: { token_kasir: tokenKasir }
      });
      setSession(data.token, data.user, data.store_settings);
      return data;
    },

    async health() {
      return request('/health', { noAuth: true });
    },

    clearSyncCache,

    async syncGet(table, limit, offset, opts) {
      const o = opts || {};
      const params = new URLSearchParams();
      params.set('limit', String(limit || 500));
      if (o.cursor) {
        params.set('cursor', String(o.cursor));
      } else {
        params.set('offset', String(offset || 0));
      }
      if (o.updatedAfterMs && Number(o.updatedAfterMs) > 0) {
        params.set('updated_after_ms', String(Math.floor(Number(o.updatedAfterMs))));
      }
      return request(`/sync/${encodeURIComponent(table)}?${params.toString()}`);
    },

    async syncGetAll(table, opts) {
      const options = opts || {};
      const forceFull = !!options.forceFull;
      const meta = SYNC_TABLE_META[table] || { pk: 'id', ts: 'updated_at_ms' };
      const cacheKey = `${getActiveStoreScope()}::${table}`;
      const pageSize = 500;
      const maxPages = 200; // Mendukung hingga 100.000 baris per tabel tanpa batas 5.000

      let cached = null;
      if (!forceFull) {
        cached = await idbGet(cacheKey);
      }

      const useDelta = !!(cached && Array.isArray(cached.rows) && Number(cached.lastSyncMs) > 0);
      // Mundur 5 detik (overlap safety window) agar tidak melewatkan baris dengan clock skew tipis
      const updatedAfterMs = useDelta ? Math.max(1, Number(cached.lastSyncMs) - 5000) : 0;

      let cursor = '';
      let fetched = [];
      let usedOffsetFallback = 0;

      for (let guard = 0; guard < maxPages; guard++) {
        const res = await api.syncGet(table, pageSize, usedOffsetFallback, {
          cursor: cursor || undefined,
          updatedAfterMs: updatedAfterMs || undefined
        });
        const rows = Array.isArray(res.rows) ? res.rows : (Array.isArray(res.data) ? res.data : []);
        if (rows.length > 0) {
          fetched = fetched.concat(rows);
        }
        const pg = res.pagination || null;
        if (pg && pg.has_more === false) break;
        if (res.has_more === false) break;
        if (rows.length < pageSize) break;

        if (pg && pg.next_cursor) {
          if (pg.next_cursor === cursor) break;
          cursor = String(pg.next_cursor);
        } else {
          usedOffsetFallback += rows.length;
        }
      }

      let finalRows = fetched;
      let maxTs = useDelta ? Number(cached.lastSyncMs) : 0;

      if (useDelta) {
        const map = new Map();
        for (const r of cached.rows) {
          const id = r && r[meta.pk] != null ? String(r[meta.pk]) : '';
          if (id) map.set(id, r);
        }
        for (const r of fetched) {
          const id = r && r[meta.pk] != null ? String(r[meta.pk]) : '';
          if (id) map.set(id, r);
        }
        finalRows = Array.from(map.values());
      } else {
        // Deduplicate full fetch by primary key
        const map = new Map();
        for (const r of fetched) {
          const id = r && r[meta.pk] != null ? String(r[meta.pk]) : '';
          if (id) map.set(id, r);
        }
        finalRows = map.size > 0 ? Array.from(map.values()) : fetched;
      }

      for (const r of finalRows) {
        const tsVal = Number(r && r[meta.ts]) || 0;
        if (tsVal > maxTs) maxTs = tsVal;
      }
      if (maxTs <= 0) maxTs = Date.now();

      // Simpan snapshot terbaru ke IndexedDB secara non-blocking
      idbPut({
        key: cacheKey,
        table,
        lastSyncMs: maxTs,
        savedAtMs: Date.now(),
        rows: finalRows
      }).catch(() => { /* ignore quota error */ });

      return finalRows;
    },

    async syncUpsert(table, rows) {
      return request(`/sync/${encodeURIComponent(table)}/upsert`, {
        method: 'POST',
        body: { rows: Array.isArray(rows) ? rows : [rows] }
      });
    },

    async syncDelete(table, ids) {
      const res = await request(`/sync/${encodeURIComponent(table)}/delete`, {
        method: 'POST',
        body: { ids: Array.isArray(ids) ? ids : [ids] }
      });
      await idbDelete(`${getActiveStoreScope()}::${table}`);
      return res;
    },

    async uploadImage(file, folder) {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', folder || 'kasir-images');
      return request('/storage/upload', { method: 'POST', body: fd });
    },

    async ordersGet(date, status, q) {
      const params = new URLSearchParams();
      params.set('date', date || todayIso());
      if (status && status !== 'SEMUA') params.set('status', status);
      if (q) params.set('q', q);
      return request(`/orders?${params.toString()}`);
    },

    async orderUpdateStatus(orderId, status, reason) {
      return request(`/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'POST',
        body: { status, reason: reason || '' }
      });
    },

    async orderUpdateShipping(orderId, courierName, shippingFee) {
      return request(`/orders/${encodeURIComponent(orderId)}/shipping`, {
        method: 'POST',
        body: { courier_name: courierName, shipping_fee: Math.max(0, Math.round(Number(shippingFee) || 0)) }
      });
    },

    async orderVerifyPayment(orderId, decision, reason) {
      return request(`/orders/${encodeURIComponent(orderId)}/verify-payment`, {
        method: 'POST',
        body: { decision, reason: reason || '' }
      });
    },

    async orderPaymentProofBlob(orderId) {
      return request(`/orders/${encodeURIComponent(orderId)}/payment-proof`, { expectBlob: true });
    },

    async blockedWaGet() {
      return request('/blocked-whatsapp');
    },

    async blockedWaAdd(phone, customerName, reason) {
      return request('/blocked-whatsapp', {
        method: 'POST',
        body: { phone, customer_name: customerName || '', reason: reason || '' }
      });
    },

    async blockedWaDelete(phoneNormalized) {
      return request(`/blocked-whatsapp/${encodeURIComponent(phoneNormalized)}`, {
        method: 'DELETE'
      });
    },

    async tablesGet() {
      return request('/tables');
    },

    async tableUpsert(payload) {
      return request('/tables', { method: 'POST', body: payload });
    },

    async tableRotateToken(tableCode) {
      return request(`/tables/${encodeURIComponent(tableCode)}/rotate-token`, { method: 'POST' });
    },

    async paymentMethodsGet() {
      return request('/payment-methods');
    },

    async paymentMethodUpsert(payload) {
      return request('/payment-methods', { method: 'POST', body: payload });
    },

    async syncDeleteAll(table) {
      const res = await request(`/sync/${encodeURIComponent(table)}`, {
        method: 'DELETE'
      });
      await idbDelete(`${getActiveStoreScope()}::${table}`);
      return res;
    },

    async verifyCredentials(identifier, password) {
      return request('/auth/login', {
        method: 'POST',
        noAuth: true,
        body: { identifier, password }
      });
    },

    async webMetaGet() {
      return request('/web-meta');
    },

    async webMetaSave(prepMinutes) {
      return request('/web-meta', {
        method: 'POST',
        body: { prep_minutes: Math.max(5, Math.min(120, Math.round(Number(prepMinutes) || 15))) }
      });
    },

    async releaseInfoGet() {
      return request('/app/release-info', { noAuth: true });
    },

    async requestPhoneChangeOtp(email, newPhone) {
      return request('/auth/request-phone-change-otp', {
        method: 'POST',
        body: { email, new_phone: newPhone }
      });
    },

    async verifyPhoneChangeOtp(email, newPhone, otpCode) {
      return request('/auth/verify-phone-change-otp', {
        method: 'POST',
        body: { email, new_phone: newPhone, otp_code: otpCode, device_label: 'Kasir KU Web' }
      });
    },

    async requestAccountResetOtp(email) {
      return request('/auth/request-account-reset-otp', {
        method: 'POST',
        body: { email }
      });
    },

    async verifyAccountResetOtp(email, otpCode) {
      return request('/auth/verify-account-reset-otp', {
        method: 'POST',
        body: { email, otp_code: otpCode }
      });
    }
  };

  global.KasirApi = api;
  global.KasirUtil = {
    esc, safeImgUrl, formatNumber, formatRupiah, todayIso, nowTime, genId,
    normalizePhone628, formatProductFallbackLabel, buildDedupKey,
    isActionableOrderStatus, formatOrderStatusLabel, parseDetailJson,
    csvEscape, downloadCsv, parseCsvText
  };
})(window);
