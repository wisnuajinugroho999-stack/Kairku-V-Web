/**
 * Kasir KU Web — Aplikasi POS & Manajemen Toko Responsif (HP, Tablet, PC)
 * 1 Database MySQL bersama Android melalui REST API /v2/*.
 * Zero mock data, XSS-safe rendering via esc(), touch target >= 48px.
 */
(function () {
  'use strict';

  const api = window.KasirApi;
  const U = window.KasirUtil;
  const esc = U.esc;

  const OWNER_NAV_ITEMS = [
    { id: 'dashboard', key: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'pos', key: 'pos', label: 'Transaksi (POS)', icon: '🛒' },
    { id: 'products', key: 'products', produkSub: 'menu', label: 'Produk', icon: '📦' },
    { id: 'orders', key: 'orders', label: 'Pesanan Online', icon: '🧾', badge: 'orders' },
    { id: 'history', key: 'history', label: 'Riwayat Penjualan', icon: '🕒' },
    { id: 'customers', key: 'customers', label: 'Pelanggan', icon: '👥' },
    { id: 'employees', key: 'employees', label: 'Daftar Karyawan', icon: '🧑‍💼', adminOnly: true },
    { id: 'reports', key: 'reports', label: 'Laporan', icon: '📈' },
    { id: 'tambahan', key: 'tambahan', tambahanSub: 'menu', label: 'Tambahan', icon: '🧩' },
    { id: 'quick_access', key: 'quick_access', label: 'Atur Akses Cepat', icon: '⚡' },
    { id: 'settings', key: 'settings', label: 'Pengaturan', icon: '⚙️' }
  ];

  const KASIR_NAV_ITEMS = [
    { id: 'dashboard', key: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'pos', key: 'pos', label: 'Transaksi (POS)', icon: '🛒' },
    { id: 'products_list', key: 'products', produkSub: 'daftar_produk', label: 'Produk', icon: '📦' },
    { id: 'products_diskon', key: 'products', produkSub: 'diskon', label: 'Diskon', icon: '🏷️' },
    { id: 'orders', key: 'orders', label: 'Pesanan Online', icon: '🧾', badge: 'orders' },
    { id: 'history', key: 'history', label: 'Riwayat Penjualan', icon: '🕒' },
    { id: 'reports_kas', key: 'reports', reportTab: 'arus_kas', label: 'Kas', icon: '💰' },
    { id: 'gudang', key: 'gudang', label: 'Gudang', icon: '🏭' },
    { id: 'customers', key: 'customers', label: 'Pelanggan', icon: '👥' },
    { id: 'tambahan_retur', key: 'tambahan', tambahanSub: 'retur_penjualan', label: 'Retur Penjualan', icon: '↩️' },
    { id: 'tambahan_qr', key: 'tambahan', tambahanSub: 'qr_code', label: 'QR Code', icon: '🏷️' },
    { id: 'tambahan_scanner', key: 'tambahan', tambahanSub: 'scanner', label: 'Scanner', icon: '📷' },
    { id: 'settings', key: 'settings', label: 'Pengaturan', icon: '⚙️' }
  ];

  const QUICK_COURIERS = [
    'Kurir Toko', 'GoSend', 'GrabExpress', 'JNE', 'J&T', 'SiCepat', 'ShopeeXpress', 'Maxim'
  ];

  const state = {
    user: api.getSavedUser(),
    store: api.getSavedStore() || {},
    token: api.getToken(),
    theme: api.setTheme(api.getTheme()),
    page: 'dashboard',
    sidebarMobileOpen: false,
    sidebarRail: false,
    loginTab: 'owner',
    loading: false,
    syncing: false,
    lastSyncAt: '',

    // Live DB datasets (single MySQL database)
    products: [],
    customers: [],
    transactions: [],
    cashFlows: [],
    stockMovements: [],
    suppliers: [],
    stockOpname: [],
    productDiscounts: [],
    tutupKasir: [],
    users: [],
    orders: [],
    ordersDate: U.todayIso(),
    ordersMainTab: 'online', // 'online' | 'pos'
    orderStatusFilter: 'SEMUA', // SEMUA (Aktif) | WAITING | DIPROSES | SIAP_DIAMBIL | CLOSED
    orderSearch: '',
    posOrderSelIds: new Set(),
    blockedWa: [],

    // Notification pop-up dedup (parity with OrderNotificationHelper)
    seenOrderPopupKeys: new Set(),
    activePopupOrder: null,
    pollTimer: null,

    // POS State
    posSearch: '',
    posCategory: 'Semua',
    cart: [],
    linkedOrderId: '',
    linkedOrderCode: '',
    shippingCourier: '',
    shippingFee: 0,
    cartCustomerId: '',
    cartNote: '',

    // Products Hub & Warehouse state
    prodSearch: '',
    prodCategory: 'Semua',
    produkSub: 'menu',
    warehouseTab: 'ringkasan',
    whSearch: '',
    expiryFilter: 'semua',

    // History filter
    histSearch: '',
    histStatus: 'Semua',

    // Customers state (default checkbox toggle: TERSEMBUNYI!)
    custSearch: '',
    custShowCheckboxes: false,
    custSelectedIds: new Set(),

    // Reports state (default Ongkir filter toggle: TERSEMBUNYI!)
    reportTab: 'ongkir',
    ongkirShowFilters: false,
    ongkirDateMode: 'Semua', // Semua | Tanggal | Rentang
    ongkirSingleDate: U.todayIso(),
    ongkirStartDate: U.todayIso(),
    ongkirEndDate: U.todayIso(),
    ongkirCourierChip: 'Semua Kurir',
    ongkirCourierQuery: '',

    // Tambahan Hub state
    tambahanSub: 'menu',
    tables: [],
    paymentMethods: [],
    salesReturns: [],
    vouchers: [],
    activityLogs: [],
    previewDevice: 'hp',
    logQuery: '',
    qrProdQuery: '',
    lastScanCode: '',

    // Dashboard state (paritas DashboardScreen.kt)
    dashShowSaldo: true,
    dashChartMode: 'DAILY_7',
    dashChartSelIdx: 6,

    // Platform & transient media refs
    csWhatsapp: '',
    proofBlobUrl: ''
  };

  window.onKasirUnauthorized = function () {
    stopPolling();
    api.clearSession();
    if (api.clearSyncCache) api.clearSyncCache();
    state.token = '';
    state.user = null;
    toast('Sesi berakhir, silakan login ulang.', 'warning');
    render();
  };

  function isAdmin() {
    const r = String((state.user && state.user.role) || '').toLowerCase();
    return r === 'admin' || r === 'owner';
  }

  function activeOnlineOrdersCount() {
    return state.orders.filter((o) => U.isActionableOrderStatus(o.order_status)).length;
  }

  // ---- Toast & Pop-up ----
  function toast(message, type) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3400);
  }

  function renderOrderPopup() {
    const root = document.getElementById('popup-root');
    if (!root) return;
    const o = state.activePopupOrder;
    if (!o || !U.isActionableOrderStatus(o.order_status)) {
      root.innerHTML = '';
      return;
    }
    const items = Array.isArray(o.items) ? o.items : [];
    const summary = items.slice(0, 3).map((it) => `${it.qty}x ${it.item_name}`).join(', ') +
      (items.length > 3 ? ` (+${items.length - 3} item)` : '');
    const cust = String(o.customer_name || '').trim() || 'Pelanggan';
    const tbl = String(o.table_code || '').trim();
    const idLabel = tbl ? `${cust} • Meja ${tbl}` : cust;

    root.innerHTML = `
      <div class="order-popup" role="alert">
        <div class="order-popup-head">
          <div class="row" style="gap:6px">
            <span class="badge badge-primary">${esc(U.formatOrderStatusLabel(o.order_status, o.service_mode))}</span>
            <span class="order-popup-title">#${esc(o.queue_code || String(o.id || '').slice(-6))}</span>
          </div>
          <span class="fw-700 text-primary">${esc(U.formatRupiah(o.grand_total))}</span>
        </div>
        <div class="order-popup-sub">
          <strong>${esc(idLabel)}</strong><br>
          ${esc(summary || 'Pesanan baru masuk dari web online')}
        </div>
        <div class="order-popup-actions">
          <button class="btn btn-primary btn-sm" id="popup-view-order">Lihat Pesanan</button>
          <button class="btn btn-outline btn-sm" id="popup-close-order">Tutup</button>
        </div>
      </div>
    `;
    document.getElementById('popup-view-order').onclick = () => {
      state.activePopupOrder = null;
      renderOrderPopup();
      goPage('orders');
    };
    document.getElementById('popup-close-order').onclick = () => {
      state.activePopupOrder = null;
      renderOrderPopup();
    };
  }

  function evaluateOrderPopup(orders, isInitialLogin) {
    const actionable = (orders || []).filter((o) =>
      o && !Number(o.is_deleted) && U.isActionableOrderStatus(o.order_status)
    );
    if (actionable.length === 0) {
      state.activePopupOrder = null;
      renderOrderPopup();
      return;
    }
    // Deduplikasi berdasarkan orderId | status | updatedAtMs
    const fresh = [];
    for (const o of actionable) {
      const key = U.buildDedupKey(o.id, o.order_status, o.updated_at_ms || o.created_at_ms || 0);
      if (!state.seenOrderPopupKeys.has(key)) {
        fresh.push({ o, key });
      }
    }
    if (fresh.length === 0) return;
    // Prioritaskan pesanan terbaru yang menunggu validasi / bukti bayar
    fresh.sort((a, b) => Number(b.o.updated_at_ms || 0) - Number(a.o.updated_at_ms || 0));
    const pick = fresh[0];
    // Tandai semua yang sudah terdeteksi agar tidak berulang saat refresh/login ulang
    fresh.forEach((f) => state.seenOrderPopupKeys.add(f.key));
    if (isInitialLogin || fresh.length > 0) {
      state.activePopupOrder = pick.o;
      renderOrderPopup();
      if (!isInitialLogin && fresh.length > 0 && window.KasirSettings && window.KasirSettings.playOrderNotifSound) {
        window.KasirSettings.playOrderNotifSound();
      }
    }
  }

  // ---- In-App Confirmation Modal (zero native confirm/prompt) ----
  function confirmDialog(opts) {
    const o = typeof opts === 'string' ? { message: opts } : (opts || {});
    return new Promise((resolve) => {
      let host = document.getElementById('confirm-modal-host');
      if (!host) {
        host = document.createElement('div');
        host.id = 'confirm-modal-host';
        document.body.appendChild(host);
      }
      const btnCls = o.danger ? 'btn-danger' : 'btn-primary';
      host.innerHTML = `
        <div class="modal-overlay" id="confirm-overlay" style="z-index:1200">
          <div class="modal-box" role="alertdialog" aria-modal="true" style="max-width:420px">
            <div class="modal-header">
              <h3>${esc(o.title || 'Konfirmasi')}</h3>
              <button class="btn-icon" id="cfm-close-x" aria-label="Tutup">✕</button>
            </div>
            <div class="modal-body">
              <p style="margin:0;line-height:1.5">${esc(o.message || 'Lanjutkan tindakan ini?')}</p>
            </div>
            <div class="modal-footer">
              <button class="btn btn-outline" id="cfm-cancel-btn">${esc(o.cancelText || 'Batal')}</button>
              <button class="btn ${btnCls}" id="cfm-ok-btn">${esc(o.confirmText || 'Ya, Lanjutkan')}</button>
            </div>
          </div>
        </div>
      `;
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        host.innerHTML = '';
        resolve(val);
      };
      document.getElementById('cfm-close-x').onclick = () => done(false);
      document.getElementById('cfm-cancel-btn').onclick = () => done(false);
      document.getElementById('cfm-ok-btn').onclick = () => done(true);
      document.getElementById('confirm-overlay').addEventListener('click', (e) => {
        if (e.target && e.target.id === 'confirm-overlay') done(false);
      });
    });
  }
  window.KasirConfirm = confirmDialog;

  // ---- Debounced search helper (smooth typing & exact cursor restore) ----
  const __searchTimers = {};
  function bindDebouncedSearch(inputId, onCommit, delayMs) {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.oninput = (e) => {
      const val = e.target.value;
      const posStart = el.selectionStart;
      const posEnd = el.selectionEnd;
      clearTimeout(__searchTimers[inputId]);
      __searchTimers[inputId] = setTimeout(() => {
        onCommit(val, () => {
          const next = document.getElementById(inputId);
          if (next) {
            next.focus();
            const len = next.value.length;
            const s = typeof posStart === 'number' ? Math.min(posStart, len) : len;
            const en = typeof posEnd === 'number' ? Math.min(posEnd, len) : len;
            try { next.setSelectionRange(s, en); } catch (_) { /* ignore */ }
          }
        });
      }, delayMs || 150);
    };
  }
  function clearSearchTimer(inputId) {
    if (__searchTimers[inputId]) clearTimeout(__searchTimers[inputId]);
  }

  // ---- Modal helpers ----
  function openModal(title, bodyHtml, footerHtml, wide) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="modal-overlay" id="active-modal-overlay">
        <div class="modal-box ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3>${esc(title)}</h3>
            <button class="btn-icon" id="modal-close-x" aria-label="Tutup">✕</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
        </div>
      </div>
    `;
    const overlay = document.getElementById('active-modal-overlay');
    document.getElementById('modal-close-x').onclick = closeModal;
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
  }

  function closeModal() {
    if (state.proofBlobUrl) {
      try { URL.revokeObjectURL(state.proofBlobUrl); } catch (_) { /* ignore */ }
      state.proofBlobUrl = '';
    }
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
  }

  // ---- Data Sync (1 MySQL Database) ----
  async function syncAllData(options) {
    if (!state.token) return;
    const opts = options || {};
    state.syncing = true;
    if (!opts.silent) renderTopbarOnly();

    const safeLoad = async (fn, fallback) => {
      try { return await fn(); } catch (err) {
        if (!opts.silent) console.warn('Sync warning:', err.message);
        return fallback;
      }
    };

    const syncOpts = { forceFull: !!opts.forceFull };
    const [
      products, customers, transactions, cashFlows,
      stockMovements, suppliers, stockOpname, productDiscounts,
      tutupKasir, storeRows, users, ordersRes, blockedRes, pmRes, healthRes
    ] = await Promise.all([
      safeLoad(() => api.syncGetAll('products', syncOpts), state.products),
      safeLoad(() => api.syncGetAll('customers', syncOpts), state.customers),
      safeLoad(() => api.syncGetAll('transactions', syncOpts), state.transactions),
      safeLoad(() => api.syncGetAll('cash_flows', syncOpts), state.cashFlows),
      safeLoad(() => api.syncGetAll('stock_movements', syncOpts), state.stockMovements),
      safeLoad(() => api.syncGetAll('suppliers', syncOpts), state.suppliers),
      safeLoad(() => api.syncGetAll('stock_opname', syncOpts), state.stockOpname),
      safeLoad(() => api.syncGetAll('product_discounts', syncOpts), state.productDiscounts),
      safeLoad(() => api.syncGetAll('tutup_kasir', syncOpts), state.tutupKasir),
      safeLoad(() => api.syncGetAll('store_settings', syncOpts), null),
      safeLoad(() => isAdmin() ? api.syncGetAll('users', syncOpts) : Promise.resolve(state.users), state.users),
      safeLoad(() => api.ordersGet(state.ordersDate), null),
      safeLoad(() => api.blockedWaGet(), null),
      safeLoad(() => api.paymentMethodsGet(), null),
      state.csWhatsapp ? Promise.resolve(null) : safeLoad(() => api.health(), null)
    ]);

    state.products = products || [];
    state.customers = customers || [];
    state.transactions = (transactions || []).sort((a, b) =>
      String(b.tanggal + ' ' + (b.waktu || '')).localeCompare(String(a.tanggal + ' ' + (a.waktu || '')))
    );
    state.cashFlows = (cashFlows || []).sort((a, b) =>
      String((b.tanggal || '') + ' ' + (b.waktu || '')).localeCompare(String((a.tanggal || '') + ' ' + (a.waktu || '')))
    );
    state.stockMovements = (stockMovements || []).sort((a, b) =>
      String((b.tanggal || '') + ' ' + (b.waktu || '')).localeCompare(String((a.tanggal || '') + ' ' + (a.waktu || '')))
    );
    state.suppliers = suppliers || [];
    state.stockOpname = (stockOpname || []).sort((a, b) =>
      String((b.tanggal || '') + ' ' + (b.waktu || '')).localeCompare(String((a.tanggal || '') + ' ' + (a.waktu || '')))
    );
    state.productDiscounts = productDiscounts || [];
    state.tutupKasir = (tutupKasir || []).sort((a, b) =>
      String((b.tanggal || '') + ' ' + (b.waktu || '')).localeCompare(String((a.tanggal || '') + ' ' + (a.waktu || '')))
    );
    if (Array.isArray(storeRows) && storeRows.length > 0) {
      state.store = Object.assign({}, state.store, storeRows[0]);
      api.setSession(state.token, state.user, state.store);
    }
    state.users = users || [];
    if (ordersRes && Array.isArray(ordersRes.orders)) {
      state.orders = ordersRes.orders;
      evaluateOrderPopup(state.orders, !!opts.isInitialLogin);
    }
    if (blockedRes && Array.isArray(blockedRes.blocked_numbers)) {
      state.blockedWa = blockedRes.blocked_numbers;
    }
    if (pmRes && Array.isArray(pmRes.payment_methods)) {
      state.paymentMethods = pmRes.payment_methods;
    }
    if (healthRes && healthRes.cs_whatsapp) {
      state.csWhatsapp = String(healthRes.cs_whatsapp).replace(/[^\d]/g, '');
    }

    state.syncing = false;
    state.lastSyncAt = U.nowTime();
    if (!opts.silent) {
      render();
      if (opts.showToast) toast('Data tersinkronisasi dengan database pusat.', 'success');
    } else {
      renderSidebarBadgeOnly();
      if (state.page === 'orders' || state.page === 'dashboard') render();
    }
  }

  async function pollOrdersOnly() {
    if (!state.token || document.hidden) return;
    try {
      const res = await api.ordersGet(state.ordersDate);
      if (res && Array.isArray(res.orders)) {
        state.orders = res.orders;
        evaluateOrderPopup(state.orders, false);
        renderSidebarBadgeOnly();
        if (state.page === 'orders') render();
      }
    } catch (_) {
      /* silent poll failure */
    }
  }

  function startPolling() {
    stopPolling();
    state.pollTimer = setInterval(pollOrdersOnly, 20000);
  }
  function stopPolling() {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }

  // ---- Shared Contexts ----
  function buildReceiptCtx() {
    return {
      state,
      api,
      toast,
      openModal,
      closeModal,
      store: state.store || {},
      paymentMethods: state.paymentMethods || []
    };
  }

  function buildSettingsCtx() {
    return {
      state,
      api,
      toast,
      openModal,
      closeModal,
      render,
      toggleTheme: openThemeModal,
      syncAllData,
      stopPolling,
      isAdmin,
      buildReceiptCtx
    };
  }

  function buildPageCtx() {
    return {
      state,
      api,
      toast,
      openModal,
      closeModal,
      confirmDialog,
      render,
      goPage,
      isAdmin,
      syncAllData,
      pollOrdersOnly,
      activeOnlineOrdersCount,
      renderSidebarBadgeOnly,
      renderProductThumbHtml,
      bindDebouncedSearch,
      clearSearchTimer,
      calcCartTotals,
      addToCart,
      updateCartQty,
      clearCart,
      loadOnlineOrderIntoCart,
      buildTrxFromOnlineOrder,
      openReceiptModal,
      buildGudangCtx,
      QUICK_COURIERS
    };
  }

  function buildGudangCtx() {
    return { state, api, toast, openModal, closeModal, render, syncAllData, renderProductsHtml };
  }

  function buildOngkirRows() {
    return window.KasirReports ? window.KasirReports.buildOngkirRows(state) : [];
  }

  function openCashFlowModal(kind) {
    if (window.KasirReports) window.KasirReports.openCashFlowModal(buildPageCtx(), kind);
  }

  function openTutupKasirModal() {
    if (window.KasirReports) window.KasirReports.openTutupKasirModal(buildPageCtx());
  }

  function renderProductsHtml() {
    return window.KasirMaster ? window.KasirMaster.renderProductsHtml(buildPageCtx()) : '';
  }

  // ---- Navigation ----
  function goPage(page) {
    state.page = page;
    state.sidebarMobileOpen = false;
    if (window.KasirSettings && window.KasirSettings.applyWakeLock) {
      window.KasirSettings.applyWakeLock(page);
    }
    render();
    if (page === 'orders') pollOrdersOnly();
  }

  function toggleTheme() {
    state.theme = api.setTheme(state.theme === 'dark' ? 'light' : 'dark');
    render();
  }

  function openThemeModal() {
    const isDark = state.theme === 'dark';
    openModal(
      'Pilih Tema Aplikasi',
      `
        <div class="col" style="gap:10px">
          <button type="button" class="btn ${!isDark ? 'btn-primary' : 'btn-outline'}" id="theme-pick-light" style="justify-content:space-between;min-height:52px">
            <span>☀️ Mode Terang (Light)</span>
            <span>${!isDark ? '✓ Aktif' : ''}</span>
          </button>
          <button type="button" class="btn ${isDark ? 'btn-primary' : 'btn-outline'}" id="theme-pick-dark" style="justify-content:space-between;min-height:52px">
            <span>🌙 Mode Gelap (Dark)</span>
            <span>${isDark ? '✓ Aktif' : ''}</span>
          </button>
        </div>
      `,
      `<button class="btn btn-outline" id="theme-cancel-btn">Tutup</button>`
    );
    document.getElementById('theme-pick-light').onclick = () => {
      state.theme = api.setTheme('light');
      closeModal();
      render();
    };
    document.getElementById('theme-pick-dark').onclick = () => {
      state.theme = api.setTheme('dark');
      closeModal();
      render();
    };
    document.getElementById('theme-cancel-btn').onclick = closeModal;
  }

  // ---- Cart Calculations (Paritas CheckoutScreen.kt) ----
  function calcCartTotals() {
    const subtotal = state.cart.reduce((s, it) => s + (it.hargaJual * it.qty), 0);
    const serviceEnabled = !!state.store.service_fee_enabled;
    const serviceType = String(state.store.service_fee_type || 'NOMINAL').toUpperCase();
    const serviceVal = Number(state.store.service_fee_value) || 0;
    const serviceFee = serviceEnabled
      ? (serviceType === 'PERCENT' ? Math.round(subtotal * (serviceVal / 100)) : Math.round(serviceVal))
      : 0;
    const taxEnabled = !!state.store.tax_enabled;
    const taxPercent = Number(state.store.tax_percent) || 0;
    const taxAmount = taxEnabled ? Math.round((subtotal + serviceFee) * (taxPercent / 100)) : 0;
    const ongkir = Math.max(0, Math.round(Number(state.shippingFee) || 0));
    const grandTotal = subtotal + serviceFee + taxAmount + ongkir;
    const itemCount = state.cart.reduce((s, it) => s + it.qty, 0);
    return { subtotal, serviceFee, taxAmount, taxPercent, ongkir, grandTotal, itemCount };
  }

  function addToCart(product) {
    if (!product) return;
    const existing = state.cart.find((c) => c.productId === product.id);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({
        productId: product.id,
        kodeBarcode: product.kode_barcode || '',
        namaProduk: product.nama_produk || 'Produk',
        hargaJual: Math.round(Number(product.harga_jual) || 0),
        qty: 1,
        satuan: product.satuan || 'pcs',
        fotoUrl: product.foto_url || ''
      });
    }
    toast(`+1 ${product.nama_produk}`, 'success');
    render();
  }

  function updateCartQty(productId, delta) {
    const idx = state.cart.findIndex((c) => c.productId === productId);
    if (idx < 0) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
    render();
  }

  function clearCart() {
    state.cart = [];
    state.linkedOrderId = '';
    state.linkedOrderCode = '';
    state.shippingCourier = '';
    state.shippingFee = 0;
    state.cartCustomerId = '';
    state.cartNote = '';
    render();
  }

  function loadOnlineOrderIntoCart(order) {
    if (!order) return;
    const items = Array.isArray(order.items) ? order.items : [];
    state.cart = items.map((it) => {
      const matchedProd = state.products.find((p) => p.id === it.product_id);
      const label = it.variant_label ? `${it.item_name} (${it.variant_label})` : it.item_name;
      return {
        productId: it.product_id || U.genId('item'),
        kodeBarcode: matchedProd ? (matchedProd.kode_barcode || '') : '',
        namaProduk: label || 'Item Pesanan',
        hargaJual: Math.round(Number(it.unit_price) || 0),
        qty: Math.max(1, Number(it.qty) || 1),
        satuan: matchedProd ? (matchedProd.satuan || 'pcs') : 'pcs',
        fotoUrl: matchedProd ? (matchedProd.foto_url || '') : ''
      };
    });
    state.linkedOrderId = order.id || '';
    state.linkedOrderCode = order.queue_code || String(order.id || '').slice(-6);
    state.shippingCourier = String(order.courier_name || '').trim();
    state.shippingFee = Math.max(0, Number(order.shipping_fee) || 0);
    state.cartNote = [order.customer_name, order.table_code ? `Meja ${order.table_code}` : ''].filter(Boolean).join(' • ');
    state.page = 'pos';
    toast(`Pesanan #${state.linkedOrderCode} dimuat ke keranjang.`, 'success');
    render();
  }

  // ---- Shared UI Snippets ----
  function renderProductThumbHtml(fotoUrl, namaProduk, small) {
    const safeUrl = U.safeImgUrl(fotoUrl);
    const label = U.formatProductFallbackLabel(namaProduk);
    const cls = small ? 'tbl-thumb' : 'product-thumb';
    if (safeUrl) {
      return `<div class="${cls}">
        <img src="${esc(safeUrl)}" alt="${esc(namaProduk)}" loading="lazy"
             onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
        <div class="product-fallback" style="display:none">${esc(label)}</div>
      </div>`;
    }
    return `<div class="${cls}"><div class="product-fallback">${esc(label)}</div></div>`;
  }

  function renderSidebarBadgeOnly() {
    const badge = document.querySelector('.sidebar .nav-badge[data-badge="orders"]');
    const count = activeOnlineOrdersCount();
    if (badge) {
      badge.textContent = String(count);
      badge.classList.toggle('hidden', count <= 0);
    }
  }

  function renderTopbarOnly() {
    const sub = document.getElementById('topbar-sub');
    if (sub) {
      sub.textContent = state.syncing
        ? 'Menyinkronkan ke database pusat...'
        : `${state.store.nama_warung || 'Kasir KU'} • Sinkron ${state.lastSyncAt || '-'}`;
    }
  }

  // =========================================================================
  // VIEW 1: LOGIN
  // =========================================================================
  function renderLogin() {
    const app = document.getElementById('app');
    const iconUrl = api.config.iconUrl || './web/assets/ic_launcher_logo.png';
    app.innerHTML = `
      <div class="login-shell">
        <div class="login-card">
          <div class="login-brand">
            <div class="login-logo">
              <img src="${esc(iconUrl)}" alt="Logo Kasir KU" class="login-logo-img">
            </div>
            <div>
              <h1>Kasir KU Web</h1>
              <p>Terhubung langsung dalam 1 database dengan aplikasi Android</p>
            </div>
          </div>

          <div class="login-tabs" role="tablist">
            <button class="login-tab ${state.loginTab === 'owner' ? 'active' : ''}" id="tab-login-owner">Pemilik / Admin</button>
            <button class="login-tab ${state.loginTab === 'kasir' ? 'active' : ''}" id="tab-login-kasir">Token Kasir</button>
          </div>

          <form id="login-form">
            ${state.loginTab === 'owner' ? `
              <div class="field">
                <label for="login-ident">Email / Username / No. HP</label>
                <input class="input" id="login-ident" type="text" autocomplete="username" placeholder="contoh: owner@toko.com" required>
              </div>
              <div class="field">
                <label for="login-pass">Kata Sandi</label>
                <input class="input" id="login-pass" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi" required>
              </div>
            ` : `
              <div class="field">
                <label for="login-token">Token Kasir</label>
                <input class="input" id="login-token" type="text" placeholder="Masukkan token akses kasir" required>
              </div>
            `}
            <div id="login-error" class="text-danger mb-2 hidden" style="font-weight:600;font-size:13px"></div>
            <button class="btn btn-primary" style="width:100%" type="submit" id="login-submit-btn">Masuk ke Kasir KU</button>
            ${state.loginTab === 'owner' ? `
              <button class="btn btn-outline-primary mt-2" style="width:100%" type="button" id="login-demo-btn">Coba Akun Demo (demo@kasirku.com)</button>
              <div class="text-muted mt-1" style="text-align:center;font-size:11.5px">Login demo sama dengan APK: <code>demo@kasirku.com</code> / <code>1234</code></div>
            ` : ''}
          </form>

          <div class="row-between mt-3">
            <span class="text-muted">Versi Web ${esc(api.config.version || '20261237')} • API v2</span>
            <button class="btn btn-outline btn-sm" id="login-theme-btn" type="button">
              ${state.theme === 'dark' ? '☀️ Mode Terang' : '🌙 Mode Gelap'}
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('tab-login-owner').onclick = () => { state.loginTab = 'owner'; renderLogin(); };
    document.getElementById('tab-login-kasir').onclick = () => { state.loginTab = 'kasir'; renderLogin(); };
    document.getElementById('login-theme-btn').onclick = () => { toggleTheme(); };
    const demoBtn = document.getElementById('login-demo-btn');
    if (demoBtn) {
      demoBtn.onclick = () => {
        const idEl = document.getElementById('login-ident');
        const pwEl = document.getElementById('login-pass');
        const formEl = document.getElementById('login-form');
        if (idEl && pwEl && formEl) {
          idEl.value = 'demo@kasirku.com';
          pwEl.value = '1234';
          if (typeof formEl.requestSubmit === 'function') {
            formEl.requestSubmit();
          } else {
            formEl.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          }
        }
      };
    }

    document.getElementById('login-form').onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById('login-submit-btn');
      const errEl = document.getElementById('login-error');
      errEl.classList.add('hidden');
      btn.disabled = true;
      btn.textContent = 'Memverifikasi...';
      try {
        let data;
        if (state.loginTab === 'owner') {
          const ident = document.getElementById('login-ident').value.trim();
          const pass = document.getElementById('login-pass').value;
          data = await api.login(ident, pass);
        } else {
          const tkn = document.getElementById('login-token').value.trim();
          data = await api.kasirLogin(tkn);
        }
        state.token = data.token;
        state.user = data.user;
        state.store = data.store_settings || {};
        state.page = isAdmin() ? 'dashboard' : 'pos';
        state.seenOrderPopupKeys.clear();
        toast(`Selamat datang, ${state.user.nama || state.user.username || 'User'}!`, 'success');
        startPolling();
        render();
        await syncAllData({ isInitialLogin: true });
      } catch (err) {
        errEl.textContent = err.message || 'Gagal login.';
        errEl.classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Masuk ke Kasir KU';
      }
    };
  }

  // =========================================================================
  // VIEW 2: DASHBOARD
  // =========================================================================
  function renderDashboardHtml() {
    if (window.KasirDashboard) {
      return window.KasirDashboard.renderDashboardHtml({
        state,
        activeOrders: activeOnlineOrdersCount(),
        openModal,
        closeModal,
        render,
        syncAllData,
        openCashFlowModal,
        openTutupKasirModal
      });
    }
    const today = U.todayIso();
    const todayTrx = state.transactions.filter((t) =>
      t.tanggal === today && !['dibatalkan', 'batal', 'digabung'].includes(String(t.status || '').toLowerCase())
    );
    const omzetToday = todayTrx.reduce((s, t) => s + (Number(t.total_harga) || 0), 0);
    const lowStock = state.products.filter((p) => Number(p.stok) >= 0 && Number(p.stok) <= 5);
    const activeOrders = activeOnlineOrdersCount();

    const todayOngkir = buildOngkirRows().filter((r) => r.date === today).reduce((s, r) => s + r.shippingFee, 0);

    return `
      ${activeOrders > 0 ? `
        <div class="alert-banner">
          <span>🔔 Ada <strong>${activeOrders}</strong> pesanan online aktif menunggu tindakan.</span>
          <button class="btn btn-warning btn-sm" data-go="orders">Buka Pesanan Online</button>
        </div>
      ` : ''}
      ${lowStock.length > 0 ? `
        <div class="alert-banner danger">
          <span>⚠️ <strong>${lowStock.length}</strong> produk memiliki stok menipis (&le; 5).</span>
          <button class="btn btn-danger btn-sm" data-go="gudang">Cek Stok Gudang</button>
        </div>
      ` : ''}

      <div class="kpi-grid">
        <div class="kpi-card kpi-primary">
          <span class="kpi-label">Omzet Hari Ini</span>
          <span class="kpi-value">${esc(U.formatRupiah(omzetToday))}</span>
          <span class="kpi-sub">${todayTrx.length} transaksi selesai • ${esc(today)}</span>
        </div>
        <div class="kpi-card kpi-teal">
          <span class="kpi-label">Pesanan Online Aktif</span>
          <span class="kpi-value">${activeOrders} Order</span>
          <span class="kpi-sub">Total ${state.orders.length} order hari ini</span>
        </div>
        <div class="kpi-card kpi-success">
          <span class="kpi-label">Ongkir Hari Ini</span>
          <span class="kpi-value">${esc(U.formatRupiah(todayOngkir))}</span>
          <span class="kpi-sub">POS &amp; Web Online</span>
        </div>
        <div class="kpi-card kpi-warning">
          <span class="kpi-label">Produk &amp; Pelanggan</span>
          <span class="kpi-value">${state.products.length} / ${state.customers.length}</span>
          <span class="kpi-sub">${state.blockedWa.length} WA diblokir</span>
        </div>
      </div>

      <div class="card mb-3">
        <div class="card-header">
          <div>
            <h2 class="card-title">Akses Cepat</h2>
            <p class="card-sub">Navigasi satu ketukan ke fitur operasional harian</p>
          </div>
          <button class="btn btn-outline btn-sm" id="dash-sync-btn">↻ Sinkron Database</button>
        </div>
        <div class="quick-grid">
          ${((window.KasirTambahan ? window.KasirTambahan.getSavedQuickKeys() : ['pos', 'orders', 'products', 'reports'])
            .map((k) => (window.KasirTambahan ? window.KasirTambahan.ALL_QUICK_MENUS : []).find((m) => m.key === k))
            .filter(Boolean)
            .map((m) => `
              <button class="quick-tile" data-go="${m.key}">
                <div class="quick-icon" style="background:${m.bg};color:${m.fg}">${m.icon}</div>
                <div>
                  <div class="quick-title">${esc(m.label)}</div>
                  <div class="quick-desc">${esc(m.key === 'orders' ? `${activeOrders} pesanan aktif` : m.desc)}</div>
                </div>
              </button>
            `).join(''))}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Transaksi Terbaru</h2>
          <button class="btn btn-outline btn-sm" data-go="history">Lihat Semua</button>
        </div>
        ${state.transactions.length === 0 ? `<div class="empty-state"><strong>Belum ada transaksi</strong>Mulai transaksi pertama di menu Transaksi (POS).</div>` : `
          <div class="table-wrap">
            <table>
              <thead><tr><th>ID Transaksi</th><th>Tanggal</th><th>Pelanggan</th><th>Metode</th><th>Status</th><th class="num">Total</th></tr></thead>
              <tbody>
                ${state.transactions.slice(0, 8).map((t) => {
                  const det = U.parseDetailJson(t.detail_item_json);
                  return `<tr>
                    <td><strong>#${esc(String(t.id_transaksi || '').slice(-8))}</strong></td>
                    <td>${esc(t.tanggal)} ${esc(t.waktu || '')}</td>
                    <td>${esc(det.customer || 'Pelanggan Umum')}</td>
                    <td>${esc(t.metode_bayar || '-')}</td>
                    <td><span class="badge badge-success">${esc(t.status || 'Selesai')}</span></td>
                    <td class="num"><strong>${esc(U.formatRupiah(t.total_harga))}</strong></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }

  // =========================================================================
  // VIEW 3: POS (dimuat dari modul web/pos.js)
  // =========================================================================
  function renderPosHtml() {
    return window.KasirPOS ? window.KasirPOS.renderPosHtml(buildPageCtx()) : '';
  }

  function buildReceiptHtml(trx) {
    if (window.KasirReceipt && window.KasirReceipt.buildReceiptHtml) {
      return window.KasirReceipt.buildReceiptHtml(trx, buildReceiptCtx());
    }
    return `<div class="receipt-box"><div class="receipt-center receipt-bold">${esc(state.store.nama_warung || 'Kasir KU')}</div></div>`;
  }

  function buildTrxFromOnlineOrder(order) {
    const items = Array.isArray(order.items) ? order.items : [];
    const queueTag = String(order.queue_code || String(order.id || '').slice(-6)).trim();
    const srcUpper = String(order.source || '').toUpperCase();
    const sourceReportLabel = srcUpper === 'QR_MEJA' ? 'QR Meja'
      : srcUpper === 'RESERVATION' ? 'Reservasi'
      : srcUpper === 'WEB_SELF_ORDER' ? 'Menu Web'
      : 'POS Kasir';
    const isDineIn = String(order.service_mode || '').toUpperCase() !== 'TAKE_AWAY';
    const tableCode = String(order.table_code || '').trim();
    const serviceModeLabel = !isDineIn ? 'Take Away' : (tableCode ? `Dine-In · Meja ${tableCode}` : 'Dine-In');
    const pmUpper = String(order.payment_method || '').toUpperCase();
    const paymentMethodReportLabel = pmUpper === 'QRIS' ? 'QRIS'
      : pmUpper === 'BANK_TRANSFER' ? 'Transfer Bank'
      : 'Tunai';

    const mappedItems = items.length > 0 ? items.map((it) => ({
      productId: it.product_id || 'ONL_ITEM',
      kodeBarcode: '',
      namaProduk: it.variant_label ? `${it.item_name} (${it.variant_label})` : (it.item_name || 'Item'),
      hargaJual: Math.round(Number(it.unit_price) || 0),
      qty: Math.max(1, Number(it.qty) || 1),
      satuan: 'pcs',
      catatanKhusus: String(it.item_note || '').trim()
    })) : [{
      productId: 'ONL_ORDER',
      kodeBarcode: '',
      namaProduk: `Pesanan Online ${queueTag}`,
      hargaJual: Math.round(Number(order.grand_total) || 0),
      qty: 1,
      satuan: 'paket'
    }];

    const extraNote = String(order.customer_note || '').trim();
    const noteSummary = `[${sourceReportLabel} • ${queueTag} • ${serviceModeLabel}]${extraNote ? ' ' + extraNote : ''}`;
    const det = {
      items: mappedItems,
      customer: String(order.customer_name || '').trim() || 'Pelanggan Online',
      customerPhone: String(order.customer_whatsapp || '').trim(),
      customerNote: noteSummary,
      splitServiceFee: Math.max(0, Number(order.service_fee) || 0),
      splitTaxAmount: Math.max(0, Number(order.tax_amount) || 0),
      courierName: String(order.courier_name || '').trim(),
      shippingFee: Math.max(0, Number(order.shipping_fee) || 0)
    };
    const total = Math.round(Number(order.grand_total) || 0);
    return {
      id_transaksi: `ONL_${order.id}`,
      tanggal: order.queue_date || U.todayIso(),
      waktu: U.nowTime(),
      kasir: (state.user && (state.user.nama || state.user.username)) || 'Online',
      metode_pesanan: `${sourceReportLabel} • ${serviceModeLabel}`,
      metode_bayar: paymentMethodReportLabel,
      total_harga: total,
      bayar: total,
      kembalian: 0,
      status: 'Selesai',
      detail_item_json: JSON.stringify(det),
      updated_at_ms: Date.now()
    };
  }

  function openReceiptModal(trx, opts) {
    if (window.KasirReceipt && window.KasirReceipt.openReceiptModal) {
      window.KasirReceipt.openReceiptModal(trx, buildReceiptCtx(), opts);
      return;
    }
    const html = buildReceiptHtml(trx);
    openModal((opts && opts.title) || 'Struk Transaksi', html, `<button class="btn btn-outline" id="rcp-close-btn">Tutup</button>`);
    document.getElementById('rcp-close-btn').onclick = closeModal;
  }

  // =========================================================================
  // VIEW 4–9: ORDERS, MASTER DATA & REPORTS (dimuat dari modul terpisah)
  // =========================================================================
  function renderOrdersHtml() {
    return window.KasirOrders ? window.KasirOrders.renderOrdersHtml(buildPageCtx()) : '';
  }
  function renderHistoryHtml() {
    return window.KasirMaster ? window.KasirMaster.renderHistoryHtml(buildPageCtx()) : '';
  }
  function renderCustomersHtml() {
    return window.KasirMaster ? window.KasirMaster.renderCustomersHtml(buildPageCtx()) : '';
  }
  function renderEmployeesHtml() {
    return window.KasirMaster ? window.KasirMaster.renderEmployeesHtml(buildPageCtx()) : '';
  }
  function renderReportsHtml() {
    return window.KasirReports ? window.KasirReports.renderReportsHtml(buildPageCtx()) : '';
  }

  // =========================================================================
  // VIEW 10: PENGATURAN
  // =========================================================================
  function renderSettingsHtml() {
    if (window.KasirSettings && window.KasirSettings.renderSettingsHtml) {
      return window.KasirSettings.renderSettingsHtml(buildSettingsCtx());
    }
    return `<div class="card"><p class="text-muted">Modul Pengaturan belum termuat.</p></div>`;
  }

  // =========================================================================
  // MAIN SHELL RENDER
  // =========================================================================
  function getActiveNavList() {
    return isAdmin() ? OWNER_NAV_ITEMS : KASIR_NAV_ITEMS;
  }

  function isNavItemActive(it) {
    if (state.page !== it.key) return false;
    if (it.produkSub && it.produkSub !== 'menu') return state.produkSub === it.produkSub;
    if (it.tambahanSub && it.tambahanSub !== 'menu') return state.tambahanSub === it.tambahanSub;
    if (it.reportTab) return state.reportTab === it.reportTab;
    return true;
  }

  function render() {
    if (!state.token || !state.user) {
      renderLogin();
      return;
    }

    const navList = getActiveNavList();
    const currentNav = navList.find((it) => isNavItemActive(it)) || navList.find((it) => it.key === state.page) || navList[0];
    const badgeCount = activeOnlineOrdersCount();

    const storeId = (state.user && state.user.store_id) || '';
    const menuUrl = `${window.location.origin}${api.config.orderUrl}?outlet=${encodeURIComponent(storeId)}`;
    const iconUrl = api.config.iconUrl || './web/assets/ic_launcher_logo.png';
    const tambCtx = { state, api, toast, openModal, closeModal, render, goPage, calcCartTotals, renderProductThumbHtml, storeId, menuUrl };

    let bodyHtml = '';
    if (state.page === 'dashboard') bodyHtml = renderDashboardHtml();
    else if (state.page === 'pos') bodyHtml = renderPosHtml();
    else if (state.page === 'orders') bodyHtml = renderOrdersHtml();
    else if (state.page === 'products') bodyHtml = window.KasirGudang ? window.KasirGudang.renderProdukHubHtml(buildGudangCtx()) : renderProductsHtml();
    else if (state.page === 'gudang') bodyHtml = window.KasirGudang ? window.KasirGudang.renderWarehouseHtml(buildGudangCtx()) : renderProductsHtml();
    else if (state.page === 'history') bodyHtml = renderHistoryHtml();
    else if (state.page === 'customers') bodyHtml = renderCustomersHtml();
    else if (state.page === 'employees') bodyHtml = renderEmployeesHtml();
    else if (state.page === 'reports') bodyHtml = renderReportsHtml();
    else if (state.page === 'tambahan' && window.KasirTambahan) bodyHtml = window.KasirTambahan.renderTambahanHtml(tambCtx);
    else if (state.page === 'quick_access' && window.KasirTambahan) bodyHtml = window.KasirTambahan.renderQuickAccessHtml();
    else if (state.page === 'settings') bodyHtml = renderSettingsHtml();

    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="app-shell">
        <div class="sidebar-backdrop ${state.sidebarMobileOpen ? 'open' : ''}" id="sidebar-backdrop"></div>
        <aside class="sidebar ${state.sidebarRail ? 'rail' : ''} ${state.sidebarMobileOpen ? 'mobile-open' : ''}">
          <div class="sidebar-header">
            <div class="brand-badge">
              <img src="${esc(iconUrl)}" alt="Logo Kasir KU" class="brand-logo-img">
            </div>
            <div class="brand-meta">
              <div class="brand-name">${esc(state.store.nama_warung || 'Kasir KU')}</div>
              <div class="brand-role">${esc(state.user.nama || state.user.username || 'User')} • ${esc(state.user.role || 'Kasir')}</div>
            </div>
          </div>
          <nav class="sidebar-nav" aria-label="Menu Utama">
            ${navList.map((it) => `
              <button class="nav-item ${isNavItemActive(it) ? 'active' : ''}" data-nav-id="${esc(it.id)}" data-nav="${esc(it.key)}" title="${esc(it.label)}">
                <span class="nav-icon">${it.icon}</span>
                <span class="nav-label">${esc(it.label)}</span>
                ${it.badge === 'orders' ? `<span class="nav-badge ${badgeCount > 0 ? '' : 'hidden'}" data-badge="orders">${badgeCount}</span>` : ''}
              </button>
            `).join('')}
          </nav>
          ${state.csWhatsapp ? `
            <button type="button" class="cs-banner-btn" id="sidebar-cs-btn" title="Hubungi Customer Service">
              <span>💬</span>
              <span class="cs-label">Hubungi CS</span>
            </button>
          ` : ''}
          <div class="sidebar-footer">
            <button class="nav-item" id="sidebar-theme-btn" title="Pilih Tema">
              <span class="nav-icon">${state.theme === 'dark' ? '☀️' : '🌙'}</span>
              <span class="nav-label footer-label">Tema</span>
            </button>
            <button class="nav-item" id="sidebar-logout-btn" title="Keluar">
              <span class="nav-icon">🚪</span>
              <span class="nav-label footer-label">Keluar</span>
            </button>
          </div>
        </aside>

        <div class="main-area">
          <header class="topbar">
            <button class="btn-icon mobile-menu-btn" id="btn-mobile-menu" aria-label="Buka Menu">☰</button>
            <button class="btn-icon rail-toggle-btn" id="btn-rail-toggle" aria-label="Perkecil Sidebar">⇄</button>
            <div class="topbar-title-wrap">
              <h1 class="topbar-title">${esc(currentNav.label)}</h1>
              <div class="topbar-sub" id="topbar-sub">
                ${state.syncing ? 'Menyinkronkan ke database pusat...' : `${esc(state.store.nama_warung || 'Kasir KU')} • Sinkron ${esc(state.lastSyncAt || '-')}`}
              </div>
            </div>
            <div class="topbar-actions">
              <button class="btn-icon bordered" id="btn-top-sync" title="Sinkronisasi Database" aria-label="Sinkronisasi">↻</button>
              <button class="btn-icon bordered desktop-only-inline" id="btn-top-theme" title="Pilih Tema" aria-label="Pilih Tema">${state.theme === 'dark' ? '☀️' : '🌙'}</button>
            </div>
          </header>

          <main class="content-body ${state.page === 'pos' ? 'pos-mode' : ''}">
            ${bodyHtml}
          </main>
        </div>
      </div>
    `;

    bindShellEvents();
    bindPageEvents();
  }

  function bindShellEvents() {
    document.getElementById('sidebar-backdrop').onclick = () => { state.sidebarMobileOpen = false; render(); };
    document.getElementById('btn-mobile-menu').onclick = () => { state.sidebarMobileOpen = !state.sidebarMobileOpen; render(); };
    document.getElementById('btn-rail-toggle').onclick = () => { state.sidebarRail = !state.sidebarRail; render(); };
    document.getElementById('btn-top-sync').onclick = () => syncAllData({ showToast: true, forceFull: true });
    const topTheme = document.getElementById('btn-top-theme');
    if (topTheme) topTheme.onclick = openThemeModal;
    document.getElementById('sidebar-theme-btn').onclick = openThemeModal;
    const csBtn = document.getElementById('sidebar-cs-btn');
    if (csBtn) {
      csBtn.onclick = () => {
        const wa = String(state.csWhatsapp || '').replace(/[^\d]/g, '');
        if (!wa) return;
        const msg = encodeURIComponent(`Halo CS Kasir KU, saya butuh bantuan untuk toko ${state.store.nama_warung || ''}.`);
        window.open(`https://wa.me/${wa}?text=${msg}`, '_blank', 'noopener,noreferrer');
      };
    }
    document.getElementById('sidebar-logout-btn').onclick = async () => {
      const ok = await confirmDialog({
        title: 'Keluar Akun',
        message: 'Keluar dari Kasir KU Web? Anda perlu login kembali untuk mengakses data toko.',
        confirmText: 'Keluar',
        danger: true
      });
      if (!ok) return;
      stopPolling();
      api.clearSession();
      if (api.clearSyncCache) api.clearSyncCache();
      state.token = '';
      state.user = null;
      render();
    };
    const navList = getActiveNavList();
    document.querySelectorAll('[data-nav-id]').forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.getAttribute('data-nav-id');
        const item = navList.find((n) => n.id === id);
        if (!item) return;
        if (item.produkSub) state.produkSub = item.produkSub;
        if (item.tambahanSub) state.tambahanSub = item.tambahanSub;
        if (item.reportTab) state.reportTab = item.reportTab;
        goPage(item.key);
        if (item.tambahanSub === 'retur_penjualan') {
          try { state.salesReturns = await api.syncGetAll('sales_returns'); render(); } catch (_) { /* silent */ }
        }
      };
    });
    document.querySelectorAll('[data-go]').forEach((btn) => {
      btn.onclick = () => goPage(btn.getAttribute('data-go'));
    });
  }

  function bindPageEvents() {
    const ctx = buildPageCtx();
    if (state.page === 'dashboard') {
      if (window.KasirDashboard) {
        window.KasirDashboard.bindDashboardEvents({
          state,
          activeOrders: activeOnlineOrdersCount(),
          openModal,
          closeModal,
          render,
          syncAllData,
          openCashFlowModal,
          openTutupKasirModal
        });
      } else {
        const ds = document.getElementById('dash-sync-btn');
        if (ds) ds.onclick = () => syncAllData({ showToast: true });
      }
    }

    if (state.page === 'pos' && window.KasirPOS) {
      window.KasirPOS.bindPosEvents(ctx);
    }

    if (state.page === 'orders' && window.KasirOrders) {
      window.KasirOrders.bindOrdersEvents(ctx);
    }

    if (state.page === 'products') {
      if (window.KasirGudang) window.KasirGudang.bindProdukHubEvents(buildGudangCtx());
      if ((!window.KasirGudang || state.produkSub === 'daftar_produk') && window.KasirMaster) {
        window.KasirMaster.bindProductsToolbarEvents(ctx);
      }
    }

    if (state.page === 'gudang' && window.KasirGudang) {
      window.KasirGudang.bindProdukHubEvents(buildGudangCtx());
    }

    if (state.page === 'history' && window.KasirMaster) {
      window.KasirMaster.bindHistoryEvents(ctx);
    }

    if (state.page === 'customers' && window.KasirMaster) {
      window.KasirMaster.bindCustomersEvents(ctx);
    }

    if (state.page === 'employees' && window.KasirMaster) {
      window.KasirMaster.bindEmployeesEvents(ctx);
    }

    if (state.page === 'reports' && window.KasirReports) {
      window.KasirReports.bindReportsEvents(ctx);
    }

    if (state.page === 'tambahan' && window.KasirTambahan) {
      const storeId = (state.user && state.user.store_id) || '';
      const menuUrl = `${window.location.origin}${api.config.orderUrl}?outlet=${encodeURIComponent(storeId)}`;
      window.KasirTambahan.bindTambahanEvents({ state, api, toast, openModal, closeModal, render, goPage, calcCartTotals, renderProductThumbHtml, storeId, menuUrl });
    }

    if (state.page === 'quick_access' && window.KasirTambahan) {
      window.KasirTambahan.bindQuickAccessEvents({ state, toast, goPage });
    }

    if (state.page === 'settings' && window.KasirSettings) {
      window.KasirSettings.bindSettingsEvents(buildSettingsCtx());
    }
  }

  // ---- Boot ----
  if (state.token && state.user) {
    render();
    if (window.KasirSettings && window.KasirSettings.applyWakeLock) {
      window.KasirSettings.applyWakeLock(state.page);
    }
    startPolling();
    syncAllData({ isInitialLogin: true });
  } else {
    renderLogin();
  }
})();
