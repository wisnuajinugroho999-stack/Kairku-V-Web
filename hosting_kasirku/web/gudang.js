/**
 * Kasir KU Web — Produk Hub (6 Sub-Menu), Gudang Lengkap (4 Tab), Diskon, Produk Terjual,
 * Riwayat Stok, Masa Berlaku Produk, Arus Kas CRUD & Tutup Kasir (Shift).
 * Paritas penuh dengan ProdukHubScreen.kt & WarehouseScreen.kt di Android.
 */
(function (global) {
  'use strict';

  const U = global.KasirUtil;
  const EX = global.KasirExport;
  const esc = U.esc;

  function daysUntil(isoDate) {
    const s = String(isoDate || '').trim();
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(s + 'T00:00:00');
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  function expiryBadge(isoDate) {
    const d = daysUntil(isoDate);
    if (d === null) return `<span class="badge badge-neutral">Tanpa Tgl Exp</span>`;
    if (d < 0) return `<span class="badge badge-danger">Kadaluarsa (${Math.abs(d)} hr lalu)</span>`;
    if (d === 0) return `<span class="badge badge-danger">Kadaluarsa Hari Ini</span>`;
    if (d <= 30) return `<span class="badge badge-warning">Sisa ${d} hari</span>`;
    return `<span class="badge badge-success">Aman (${d} hari)</span>`;
  }

  function computeWarehouseStats(products) {
    let totalSku = products.length;
    let totalUnit = 0;
    let lowCount = 0;
    let outCount = 0;
    let assetVal = 0;
    for (const p of products) {
      const s = Number(p.stok) || 0;
      const buy = Number(p.harga_beli) || 0;
      if (s >= 0 && s < 999999) {
        totalUnit += s;
        assetVal += s * buy;
        if (s === 0) outCount++;
        else if (s <= 5) lowCount++;
      }
    }
    return { totalSku, totalUnit, lowCount, outCount, assetVal };
  }

  // ---- PRODUK HUB (6 Sub-Menu matching ProdukHubScreen.kt) ----
  function renderProdukHubHtml(ctx) {
    const { state, renderProductsHtml } = ctx;
    const sub = state.produkSub || 'menu';

    if (sub === 'menu') {
      const stats = computeWarehouseStats(state.products);
      const lowOrOut = stats.lowCount + stats.outCount;
      const activeDisc = (state.productDiscounts || []).filter((d) => d.active && Number(d.discount_value) > 0).length;
      const nearExp = state.products.filter((p) => { const d = daysUntil(p.expired_date); return d !== null && d <= 30; }).length;
      const today = U.todayIso();
      const soldToday = state.transactions
        .filter((t) => t.tanggal === today && ['selesai', 'lunas'].includes(String(t.status || '').toLowerCase()))
        .reduce((s, t) => s + (U.parseDetailJson(t.detail_item_json).items || []).reduce((a, it) => a + (Number(it.qty) || 0), 0), 0);

      const mainItems = [
        { key: 'daftar_produk', icon: '📦', title: 'Daftar Produk', sub: 'Kelola katalog barang, harga beli/jual, barcode, foto & template Excel.', badge: `${stats.totalSku} SKU`, cls: 'badge-primary' },
        { key: 'gudang', icon: '🏭', title: 'Gudang', sub: 'Barang masuk, stok keluar, stock opname, valuasi aset & supplier.', badge: lowOrOut > 0 ? `${lowOrOut} Perlu Cek` : 'Aman', cls: lowOrOut > 0 ? 'badge-warning' : 'badge-success' },
        { key: 'diskon', icon: '🏷️', title: 'Diskon', sub: 'Atur potongan persen atau nominal per produk.', badge: activeDisc > 0 ? `${activeDisc} Aktif` : '', cls: 'badge-success' }
      ];
      const monItems = [
        { key: 'produk_terjual', icon: '🛍️', title: 'Produk Terjual', sub: 'Rekap jumlah unit terjual, omzet, dan profit per barang.', badge: soldToday > 0 ? `${soldToday} Hari Ini` : '', cls: 'badge-primary' },
        { key: 'riwayat_stok', icon: '🕒', title: 'Riwayat Stok', sub: 'Pantau log stok masuk, keluar, penjualan, dan opname.', badge: `${(state.stockMovements || []).length}`, cls: 'badge-neutral' },
        { key: 'masa_berlaku', icon: '⏳', title: 'Masa Berlaku Produk', sub: 'Pantau barang kedaluwarsa & mendekati tanggal expired.', badge: nearExp > 0 ? `${nearExp} Peringatan` : '', cls: 'badge-danger' }
      ];

      return `
        <div class="tambahan-section-title">Katalog &amp; Operasional</div>
        <div class="tambahan-list mb-3">
          ${mainItems.map((it) => `
            <button type="button" class="tambahan-row" data-prod-hub="${it.key}">
              <div class="tambahan-icon">${it.icon}</div>
              <div class="tambahan-text">
                <div class="tambahan-title">${esc(it.title)}</div>
                <div class="tambahan-sub">${esc(it.sub)}</div>
              </div>
              ${it.badge ? `<span class="badge ${it.cls}">${esc(it.badge)}</span>` : ''}
              <span class="tambahan-chevron">›</span>
            </button>
          `).join('')}
        </div>

        <div class="tambahan-section-title">Pemantauan &amp; Riwayat</div>
        <div class="tambahan-list">
          ${monItems.map((it) => `
            <button type="button" class="tambahan-row" data-prod-hub="${it.key}">
              <div class="tambahan-icon">${it.icon}</div>
              <div class="tambahan-text">
                <div class="tambahan-title">${esc(it.title)}</div>
                <div class="tambahan-sub">${esc(it.sub)}</div>
              </div>
              ${it.badge ? `<span class="badge ${it.cls}">${esc(it.badge)}</span>` : ''}
              <span class="tambahan-chevron">›</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    const titles = {
      daftar_produk: 'Daftar Produk',
      gudang: 'Gudang & Stok',
      diskon: 'Diskon Produk',
      produk_terjual: 'Produk Terjual',
      riwayat_stok: 'Riwayat Stok',
      masa_berlaku: 'Masa Berlaku Produk'
    };
    const backBar = `
      <div class="subpage-bar">
        <button type="button" class="btn btn-outline btn-sm" id="prod-hub-back">← Kembali</button>
        <div style="flex:1;min-width:0">
          <div style="font-weight:800;font-size:15px">${esc(titles[sub] || sub)}</div>
          <div class="text-muted">Produk / ${esc(titles[sub] || sub)}</div>
        </div>
      </div>
    `;

    if (sub === 'daftar_produk') return backBar + renderProductsHtml();
    if (sub === 'gudang') return backBar + renderWarehouseHtml(ctx);
    if (sub === 'diskon') return backBar + renderDiscountsHtml(ctx);
    if (sub === 'produk_terjual') return backBar + renderSoldProductsHtml(ctx);
    if (sub === 'riwayat_stok') return backBar + renderStockHistoryHtml(ctx);
    if (sub === 'masa_berlaku') return backBar + renderExpiryHtml(ctx);
    return backBar;
  }

  // ---- GUDANG (4 Tabs matching WarehouseScreen.kt) ----
  function renderWarehouseHtml(ctx) {
    const { state } = ctx;
    const tab = state.warehouseTab || 'ringkasan';
    const stats = computeWarehouseStats(state.products);
    const tabs = [
      { key: 'ringkasan', label: '📦 Ringkasan & Stok' },
      { key: 'mutasi', label: '⇄ Masuk / Keluar' },
      { key: 'opname', label: '🧮 Stock Opname' },
      { key: 'supplier', label: `🚚 Supplier (${(state.suppliers || []).length})` }
    ];

    let content = '';
    if (tab === 'ringkasan') {
      const q = (state.whSearch || '').trim().toLowerCase();
      const rows = state.products.filter((p) => !q || String(p.nama_produk || '').toLowerCase().includes(q) || String(p.kode_barcode || '').toLowerCase().includes(q));
      content = `
        <div class="card mb-3">
          ${EX.renderActionBarHtml('gudang', { allowImport: true })}
        </div>
        <div class="kpi-grid">
          <div class="kpi-card kpi-primary"><span class="kpi-label">Total SKU</span><span class="kpi-value">${U.formatNumber(stats.totalSku)}</span><span class="kpi-sub">Total ${U.formatNumber(stats.totalUnit)} unit</span></div>
          <div class="kpi-card kpi-success"><span class="kpi-label">Valuasi Aset Gudang</span><span class="kpi-value">${esc(U.formatRupiah(stats.assetVal))}</span><span class="kpi-sub">Berdasarkan harga beli</span></div>
          <div class="kpi-card kpi-warning"><span class="kpi-label">Stok Menipis (&le;5)</span><span class="kpi-value">${stats.lowCount} SKU</span></div>
          <div class="kpi-card kpi-danger"><span class="kpi-label">Stok Habis (0)</span><span class="kpi-value">${stats.outCount} SKU</span></div>
        </div>
        <div class="toolbar">
          <input class="input grow" id="wh-search-in" type="search" value="${esc(state.whSearch || '')}" placeholder="Cari barang di gudang...">
          <button type="button" class="btn btn-success btn-sm" id="wh-quick-in">+ Barang Masuk</button>
          <button type="button" class="btn btn-danger btn-sm" id="wh-quick-out">− Barang Keluar</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Produk</th><th>Kategori</th><th class="num">Stok</th><th class="num">Harga Beli</th><th class="num">Valuasi Aset</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${rows.map((p) => {
                const s = Number(p.stok) || 0;
                const val = s > 0 && s < 999999 ? s * (Number(p.harga_beli) || 0) : 0;
                const stBadge = s === 0 ? '<span class="badge badge-danger">Habis</span>' : s <= 5 ? '<span class="badge badge-warning">Menipis</span>' : '<span class="badge badge-success">Aman</span>';
                return `<tr>
                  <td><strong>${esc(p.nama_produk)}</strong><div class="text-muted">${esc(p.kode_barcode || p.id)}</div></td>
                  <td>${esc(p.kategori || 'Umum')}</td>
                  <td class="num fw-700">${s} ${esc(p.satuan || 'pcs')}</td>
                  <td class="num">${esc(U.formatRupiah(p.harga_beli))}</td>
                  <td class="num">${esc(U.formatRupiah(val))}</td>
                  <td>${stBadge}</td>
                  <td>
                    <div class="row" style="flex-wrap:nowrap">
                      <button type="button" class="btn btn-outline-success btn-sm" data-wh-in="${esc(p.id)}">+ Masuk</button>
                      <button type="button" class="btn btn-outline-danger btn-sm" data-wh-out="${esc(p.id)}">− Keluar</button>
                    </div>
                  </td>
                </tr>`;
              }).join('') || '<tr><td colspan="7" class="empty-state">Belum ada barang di gudang.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    } else if (tab === 'mutasi') {
      const mList = state.stockMovements || [];
      content = `
        <div class="toolbar">
          <button type="button" class="btn btn-success" id="wh-quick-in">+ Catat Barang Masuk</button>
          <button type="button" class="btn btn-danger" id="wh-quick-out">− Catat Stok Keluar</button>
        </div>
        <div class="card mb-3">${EX.renderActionBarHtml('riwayat_stok', { allowImport: false })}</div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Produk</th><th>Jenis</th><th>Supplier</th><th class="num">Perubahan</th><th class="num">Sebelum → Sesudah</th><th>Catatan</th></tr></thead>
            <tbody>
              ${mList.map((m) => `
                <tr>
                  <td>${esc(m.tanggal)} ${esc(m.waktu || '')}</td>
                  <td><strong>${esc(m.nama_produk)}</strong></td>
                  <td><span class="badge ${Number(m.qty_perubahan) >= 0 ? 'badge-success' : 'badge-danger'}">${esc(m.jenis)}</span></td>
                  <td>${esc(m.supplier_nama || '-')}</td>
                  <td class="num fw-700 ${Number(m.qty_perubahan) >= 0 ? 'text-success' : 'text-danger'}">${Number(m.qty_perubahan) >= 0 ? '+' : ''}${m.qty_perubahan}</td>
                  <td class="num">${m.stok_sebelum} → <strong>${m.stok_sesudah}</strong></td>
                  <td>${esc(m.catatan || '-')}</td>
                </tr>
              `).join('') || '<tr><td colspan="7" class="empty-state">Belum ada mutasi stok.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    } else if (tab === 'opname') {
      const opList = state.stockOpname || [];
      content = `
        <div class="toolbar">
          <button type="button" class="btn btn-primary" id="wh-opname-new">+ Mulai Stock Opname</button>
        </div>
        <div class="card mb-3">
          <h3 class="card-title mb-2">Riwayat Stock Opname (${opList.length})</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Tanggal</th><th>Produk</th><th class="num">Stok Sistem</th><th class="num">Stok Fisik</th><th class="num">Selisih</th><th class="num">Nilai Selisih</th><th>Catatan</th></tr></thead>
              <tbody>
                ${opList.map((o) => `
                  <tr>
                    <td>${esc(o.tanggal)} ${esc(o.waktu || '')}</td>
                    <td><strong>${esc(o.nama_produk)}</strong></td>
                    <td class="num">${o.stok_sistem}</td>
                    <td class="num fw-700">${o.stok_fisik}</td>
                    <td class="num fw-700 ${Number(o.selisih) < 0 ? 'text-danger' : 'text-success'}">${Number(o.selisih) > 0 ? '+' : ''}${o.selisih}</td>
                    <td class="num">${esc(U.formatRupiah(o.nilai_selisih))}</td>
                    <td>${esc(o.catatan || '-')}</td>
                  </tr>
                `).join('') || '<tr><td colspan="7" class="empty-state">Belum ada riwayat stock opname.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (tab === 'supplier') {
      const supList = state.suppliers || [];
      content = `
        <div class="toolbar">
          <button type="button" class="btn btn-primary" id="sup-add-btn">+ Tambah Supplier</button>
        </div>
        <div class="order-grid">
          ${supList.map((s) => `
            <div class="order-card">
              <div class="row-between">
                <div>
                  <div class="order-code">${esc(s.nama)}</div>
                  <span class="badge badge-teal">${esc(s.kategori_pasokan || 'Umum')}</span>
                </div>
              </div>
              <div class="text-muted">Kontak: ${esc(s.kontak || '-')} • Telp: ${esc(s.no_telepon || '-')}</div>
              ${s.alamat ? `<div class="text-muted">${esc(s.alamat)}</div>` : ''}
              ${s.catatan ? `<div class="text-muted"><em>${esc(s.catatan)}</em></div>` : ''}
              <div class="order-actions">
                <button type="button" class="btn btn-outline btn-sm" data-sup-edit="${esc(s.id)}">Edit</button>
                <button type="button" class="btn btn-outline-danger btn-sm" data-sup-del="${esc(s.id)}">Hapus</button>
              </div>
            </div>
          `).join('') || '<div class="card empty-state"><strong>Belum ada supplier</strong>Klik + Tambah Supplier untuk menyimpan data pemasok.</div>'}
        </div>
      `;
    }

    return `
      <div class="chip-row mb-3">
        ${tabs.map((t) => `<button type="button" class="chip ${tab === t.key ? 'active' : ''}" data-wh-tab="${t.key}">${t.label}</button>`).join('')}
      </div>
      ${content}
    `;
  }

  // ---- DISKON PRODUK ----
  function renderDiscountsHtml(ctx) {
    const { state } = ctx;
    const discMap = {};
    (state.productDiscounts || []).forEach((d) => { discMap[d.product_id] = d; });
    return `
      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">Diskon per Produk</h3><p class="card-sub">Tersinkron ke tabel product_discounts.</p></div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Produk</th><th class="num">Harga Normal</th><th>Diskon Aktif</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${state.products.map((p) => {
                const d = discMap[p.id];
                const label = d && Number(d.discount_value) > 0
                  ? (d.discount_type === 'PERCENT' ? `${d.discount_value}%` : U.formatRupiah(d.discount_value))
                  : '-';
                return `<tr>
                  <td><strong>${esc(p.nama_produk)}</strong></td>
                  <td class="num">${esc(U.formatRupiah(p.harga_jual))}</td>
                  <td class="fw-700 text-primary">${esc(label)}</td>
                  <td><span class="badge ${d && d.active ? 'badge-success' : 'badge-neutral'}">${d && d.active ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td><button type="button" class="btn btn-outline-primary btn-sm" data-disc-edit="${esc(p.id)}">Atur Diskon</button></td>
                </tr>`;
              }).join('') || '<tr><td colspan="5" class="empty-state">Belum ada produk.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ---- PRODUK TERJUAL ----
  function computeSoldRows(transactions) {
    const map = {};
    transactions.filter((t) => !['dibatalkan', 'batal', 'digabung'].includes(String(t.status || '').toLowerCase()))
      .forEach((t) => {
        (U.parseDetailJson(t.detail_item_json).items || []).forEach((it) => {
          const name = it.namaProduk || it.item_name || 'Produk';
          if (!map[name]) map[name] = { name, qty: 0, revenue: 0 };
          const qty = Number(it.qty) || 1;
          map[name].qty += qty;
          map[name].revenue += qty * (Number(it.hargaJual || it.unit_price) || 0);
        });
      });
    return Object.values(map).sort((a, b) => b.qty - a.qty);
  }

  function renderSoldProductsHtml(ctx) {
    const rows = computeSoldRows(ctx.state.transactions);
    return `
      <div class="card mb-3">${EX.renderActionBarHtml('produk_terjual', { allowImport: false })}</div>
      <div class="card">
        <div class="card-header"><h3 class="card-title">Rekap Produk Terjual (${rows.length})</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Produk</th><th class="num">Qty Terjual</th><th class="num">Omzet Penjualan</th></tr></thead>
            <tbody>
              ${rows.map((r) => `<tr><td><strong>${esc(r.name)}</strong></td><td class="num">${r.qty}</td><td class="num fw-700 text-success">${esc(U.formatRupiah(r.revenue))}</td></tr>`).join('') || '<tr><td colspan="3" class="empty-state">Belum ada penjualan.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ---- RIWAYAT STOK ----
  function renderStockHistoryHtml(ctx) {
    const list = ctx.state.stockMovements || [];
    return `
      <div class="card mb-3">${EX.renderActionBarHtml('riwayat_stok', { allowImport: false })}</div>
      <div class="card">
        <div class="card-header"><h3 class="card-title">Log Riwayat Stok (${list.length})</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Produk</th><th>Jenis</th><th class="num">Perubahan</th><th class="num">Stok Akhir</th><th>Petugas</th></tr></thead>
            <tbody>
              ${list.map((m) => `<tr><td>${esc(m.tanggal)} ${esc(m.waktu || '')}</td><td><strong>${esc(m.nama_produk)}</strong></td><td>${esc(m.jenis)}</td><td class="num fw-700 ${Number(m.qty_perubahan) >= 0 ? 'text-success' : 'text-danger'}">${Number(m.qty_perubahan) >= 0 ? '+' : ''}${m.qty_perubahan}</td><td class="num">${m.stok_sesudah}</td><td>${esc(m.petugas || '-')}</td></tr>`).join('') || '<tr><td colspan="6" class="empty-state">Belum ada riwayat stok.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ---- MASA BERLAKU PRODUK ----
  function renderExpiryHtml(ctx) {
    const { state } = ctx;
    const filter = state.expiryFilter || 'semua';
    const enriched = state.products.map((p) => ({ p, days: daysUntil(p.expired_date) }));
    const filtered = enriched.filter(({ days }) => {
      if (filter === 'expired') return days !== null && days <= 0;
      if (filter === 'near') return days !== null && days > 0 && days <= 30;
      if (filter === 'safe') return days !== null && days > 30;
      return true;
    }).sort((a, b) => (a.days === null ? 99999 : a.days) - (b.days === null ? 99999 : b.days));

    return `
      <div class="card mb-3">${EX.renderActionBarHtml('masa_berlaku', { allowImport: false })}</div>
      <div class="chip-row mb-3">
        ${[
          ['semua', 'Semua'],
          ['expired', 'Kadaluarsa'],
          ['near', 'Mendekati (≤ 30 Hr)'],
          ['safe', 'Aman (> 30 Hr)']
        ].map(([k, lbl]) => `<button type="button" class="chip ${filter === k ? 'active' : ''}" data-exp-filter="${k}">${lbl}</button>`).join('')}
      </div>
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Produk</th><th>Tanggal Expired</th><th class="num">Stok</th><th>Status</th></tr></thead>
            <tbody>
              ${filtered.map(({ p }) => `<tr><td><strong>${esc(p.nama_produk)}</strong></td><td>${esc(p.expired_date || '-')}</td><td class="num">${p.stok} ${esc(p.satuan || 'pcs')}</td><td>${expiryBadge(p.expired_date)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty-state">Tidak ada produk sesuai filter.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ---- Events ----
  function bindProdukHubEvents(ctx) {
    const { state, api, toast, openModal, closeModal, render, syncAllData } = ctx;

    document.querySelectorAll('[data-prod-hub]').forEach((b) => {
      b.onclick = () => { state.produkSub = b.getAttribute('data-prod-hub'); render(); };
    });
    const back = document.getElementById('prod-hub-back');
    if (back) back.onclick = () => { state.produkSub = 'menu'; render(); };

    document.querySelectorAll('[data-wh-tab]').forEach((b) => {
      b.onclick = () => { state.warehouseTab = b.getAttribute('data-wh-tab'); render(); };
    });
    const whIn = document.getElementById('wh-search-in');
    if (whIn) whIn.oninput = (e) => { state.whSearch = e.target.value; render(); const el = document.getElementById('wh-search-in'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } };

    // Barang Masuk / Keluar modal
    const openMoveModal = (jenis, presetProductId) => {
      const isIn = jenis === 'MASUK';
      const pOpts = state.products.map((p) => `<option value="${esc(p.id)}" ${p.id === presetProductId ? 'selected' : ''}>${esc(p.nama_produk)} (Stok: ${p.stok})</option>`).join('');
      const sOpts = (state.suppliers || []).map((s) => `<option value="${esc(s.id)}">${esc(s.nama)}</option>`).join('');
      openModal(isIn ? 'Catat Barang Masuk' : 'Catat Stok Keluar', `
        <div class="field"><label>Produk *</label><select class="select" id="mv-prod">${pOpts}</select></div>
        <div class="form-grid-2">
          <div class="field"><label>Jumlah *</label><input class="input" id="mv-qty" type="number" min="1" value="1"></div>
          <div class="field"><label>Harga Satuan (Rp)</label><input class="input" id="mv-price" type="number" min="0" value="0"></div>
        </div>
        ${isIn ? `<div class="field"><label>Supplier (Opsional)</label><select class="select" id="mv-sup"><option value="">-- Tanpa Supplier --</option>${sOpts}</select></div>` : ''}
        <div class="field"><label>Catatan / Alasan</label><input class="input" id="mv-note" placeholder="${isIn ? 'Restok pembelian' : 'Rusak / dipakai toko / retur'}"></div>
      `, `<button type="button" class="btn btn-outline" id="mv-c">Batal</button><button type="button" class="btn ${isIn ? 'btn-success' : 'btn-danger'}" id="mv-s">Simpan Mutasi</button>`);
      document.getElementById('mv-c').onclick = closeModal;
      document.getElementById('mv-s').onclick = async () => {
        const pid = document.getElementById('mv-prod').value;
        const p = state.products.find((x) => x.id === pid);
        if (!p) { toast('Pilih produk terlebih dahulu.', 'error'); return; }
        const qty = Math.max(1, Math.round(Number(document.getElementById('mv-qty').value) || 1));
        const delta = isIn ? qty : -qty;
        const before = Number(p.stok) || 0;
        const after = Math.max(0, before + delta);
        const supSel = document.getElementById('mv-sup');
        const supId = supSel ? supSel.value : '';
        const sup = (state.suppliers || []).find((x) => x.id === supId);
        const now = Date.now();
        const move = {
          id: U.genId('MOV'), product_id: p.id, nama_produk: p.nama_produk,
          jenis: isIn ? 'STOK_MASUK' : 'STOK_KELUAR',
          qty_perubahan: delta, stok_sebelum: before, stok_sesudah: after,
          harga_satuan: Math.max(0, Math.round(Number(document.getElementById('mv-price').value) || Number(p.harga_beli) || 0)),
          supplier_id: supId, supplier_nama: sup ? sup.nama : '',
          no_referensi: '', catatan: document.getElementById('mv-note').value.trim(),
          tanggal: U.todayIso(), waktu: U.nowTime(),
          petugas: (state.user && (state.user.nama || state.user.username)) || 'Admin',
          updated_at_ms: now
        };
        const nextProd = Object.assign({}, p, { stok: after, updated_at_ms: now });
        try {
          await api.syncUpsert('stock_movements', [move]);
          await api.syncUpsert('products', [nextProd]);
          closeModal(); toast('Mutasi stok berhasil disimpan.', 'success');
          await syncAllData({ silent: true }); render();
        } catch (err) { toast(err.message, 'error'); }
      };
    };

    const qIn = document.getElementById('wh-quick-in');
    if (qIn) qIn.onclick = () => openMoveModal('MASUK');
    const qOut = document.getElementById('wh-quick-out');
    if (qOut) qOut.onclick = () => openMoveModal('KELUAR');
    document.querySelectorAll('[data-wh-in]').forEach((b) => b.onclick = () => openMoveModal('MASUK', b.getAttribute('data-wh-in')));
    document.querySelectorAll('[data-wh-out]').forEach((b) => b.onclick = () => openMoveModal('KELUAR', b.getAttribute('data-wh-out')));

    // Stock Opname modal
    const opNew = document.getElementById('wh-opname-new');
    if (opNew) opNew.onclick = () => {
      const pOpts = state.products.map((p) => `<option value="${esc(p.id)}">${esc(p.nama_produk)} (Sistem: ${p.stok})</option>`).join('');
      openModal('Stock Opname Baru', `
        <div class="field"><label>Produk *</label><select class="select" id="op-prod">${pOpts}</select></div>
        <div class="field"><label>Stok Fisik Aktual *</label><input class="input" id="op-phys" type="number" min="0" value="0"></div>
        <div class="field"><label>Catatan Opname</label><input class="input" id="op-note" placeholder="Hitung fisik rak"></div>
      `, `<button type="button" class="btn btn-outline" id="op-c">Batal</button><button type="button" class="btn btn-primary" id="op-s">Simpan Opname</button>`);
      const sel = document.getElementById('op-prod');
      const phys = document.getElementById('op-phys');
      const fill = () => { const p = state.products.find((x) => x.id === sel.value); if (p) phys.value = p.stok; };
      sel.onchange = fill; fill();
      document.getElementById('op-c').onclick = closeModal;
      document.getElementById('op-s').onclick = async () => {
        const p = state.products.find((x) => x.id === sel.value);
        if (!p) return;
        const sysStok = Number(p.stok) || 0;
        const realStok = Math.max(0, Math.round(Number(phys.value) || 0));
        const diff = realStok - sysStok;
        const now = Date.now();
        const opRow = {
          id: U.genId('OPN'), tanggal: U.todayIso(), waktu: U.nowTime(),
          product_id: p.id, nama_produk: p.nama_produk,
          stok_sistem: sysStok, stok_fisik: realStok, selisih: diff,
          nilai_selisih: diff * (Number(p.harga_beli) || 0),
          catatan: document.getElementById('op-note').value.trim(),
          petugas: (state.user && (state.user.nama || state.user.username)) || 'Admin',
          updated_at_ms: now
        };
        const moveRow = {
          id: U.genId('MOV'), product_id: p.id, nama_produk: p.nama_produk,
          jenis: 'OPNAME', qty_perubahan: diff, stok_sebelum: sysStok, stok_sesudah: realStok,
          harga_satuan: Number(p.harga_beli) || 0, supplier_id: '', supplier_nama: '',
          no_referensi: opRow.id, catatan: opRow.catatan || 'Penyesuaian Stock Opname',
          tanggal: opRow.tanggal, waktu: opRow.waktu, petugas: opRow.petugas, updated_at_ms: now
        };
        try {
          await api.syncUpsert('stock_opname', [opRow]);
          await api.syncUpsert('stock_movements', [moveRow]);
          await api.syncUpsert('products', [Object.assign({}, p, { stok: realStok, updated_at_ms: now })]);
          closeModal(); toast('Stock opname disimpan & stok diperbarui.', 'success');
          await syncAllData({ silent: true }); render();
        } catch (err) { toast(err.message, 'error'); }
      };
    };

    // Supplier CRUD
    const openSupModal = (existing) => {
      const s = existing || {};
      openModal(existing ? 'Edit Supplier' : 'Tambah Supplier', `
        <div class="field"><label>Nama Supplier *</label><input class="input" id="sp-name" value="${esc(s.nama || '')}"></div>
        <div class="form-grid-2">
          <div class="field"><label>Nama Kontak (PIC)</label><input class="input" id="sp-pic" value="${esc(s.kontak || '')}"></div>
          <div class="field"><label>No. Telepon / WA</label><input class="input" id="sp-tel" value="${esc(s.no_telepon || '')}"></div>
        </div>
        <div class="field"><label>Kategori Pasokan</label><input class="input" id="sp-cat" value="${esc(s.kategori_pasokan || 'Umum')}"></div>
        <div class="field"><label>Alamat</label><input class="input" id="sp-addr" value="${esc(s.alamat || '')}"></div>
        <div class="field"><label>Catatan</label><input class="input" id="sp-note" value="${esc(s.catatan || '')}"></div>
      `, `<button type="button" class="btn btn-outline" id="sp-c">Batal</button><button type="button" class="btn btn-primary" id="sp-s">Simpan Supplier</button>`);
      document.getElementById('sp-c').onclick = closeModal;
      document.getElementById('sp-s').onclick = async () => {
        const nama = document.getElementById('sp-name').value.trim();
        if (!nama) { toast('Nama supplier wajib diisi.', 'error'); return; }
        const row = {
          id: existing ? existing.id : U.genId('SUP'), nama,
          kontak: document.getElementById('sp-pic').value.trim(),
          no_telepon: document.getElementById('sp-tel').value.trim(),
          kategori_pasokan: document.getElementById('sp-cat').value.trim() || 'Umum',
          alamat: document.getElementById('sp-addr').value.trim(),
          catatan: document.getElementById('sp-note').value.trim(),
          updated_at_ms: Date.now()
        };
        try { await api.syncUpsert('suppliers', [row]); closeModal(); toast('Supplier disimpan.', 'success'); await syncAllData({ silent: true }); render(); }
        catch (err) { toast(err.message, 'error'); }
      };
    };
    const supAdd = document.getElementById('sup-add-btn');
    if (supAdd) supAdd.onclick = () => openSupModal(null);
    document.querySelectorAll('[data-sup-edit]').forEach((b) => b.onclick = () => openSupModal((state.suppliers || []).find((x) => x.id === b.getAttribute('data-sup-edit'))));
    document.querySelectorAll('[data-sup-del]').forEach((b) => b.onclick = async () => {
      const ok = window.KasirConfirm ? await window.KasirConfirm({
        title: 'Hapus Supplier',
        message: 'Hapus data supplier ini dari database toko?',
        confirmText: 'Hapus Supplier',
        danger: true
      }) : true;
      if (!ok) return;
      try { await api.syncDelete('suppliers', [b.getAttribute('data-sup-del')]); toast('Supplier dihapus.', 'success'); await syncAllData({ silent: true }); render(); }
      catch (err) { toast(err.message, 'error'); }
    });

    // Diskon CRUD
    document.querySelectorAll('[data-disc-edit]').forEach((b) => {
      b.onclick = () => {
        const p = state.products.find((x) => x.id === b.getAttribute('data-disc-edit'));
        if (!p) return;
        const cur = (state.productDiscounts || []).find((d) => d.product_id === p.id) || { discount_type: 'PERCENT', discount_value: 0, active: false };
        openModal(`Diskon: ${p.nama_produk}`, `
          <div class="field"><label>Tipe Diskon</label><select class="select" id="dc-type"><option value="PERCENT" ${cur.discount_type === 'PERCENT' ? 'selected' : ''}>Persen (%)</option><option value="NOMINAL" ${cur.discount_type !== 'PERCENT' ? 'selected' : ''}>Nominal (Rp)</option></select></div>
          <div class="field"><label>Nilai Diskon</label><input class="input" id="dc-val" type="number" min="0" value="${Number(cur.discount_value) || 0}"></div>
          <label class="check-pill"><input type="checkbox" id="dc-on" ${cur.active ? 'checked' : ''}> Aktifkan Diskon</label>
        `, `<button type="button" class="btn btn-outline" id="dc-c">Batal</button><button type="button" class="btn btn-primary" id="dc-s">Simpan Diskon</button>`);
        document.getElementById('dc-c').onclick = closeModal;
        document.getElementById('dc-s').onclick = async () => {
          const row = {
            product_id: p.id, product_name: p.nama_produk,
            discount_type: document.getElementById('dc-type').value,
            discount_value: Math.max(0, Math.round(Number(document.getElementById('dc-val').value) || 0)),
            active: document.getElementById('dc-on').checked,
            updated_at_ms: Date.now()
          };
          try { await api.syncUpsert('product_discounts', [row]); closeModal(); toast('Diskon produk disimpan.', 'success'); await syncAllData({ silent: true }); render(); }
          catch (err) { toast(err.message, 'error'); }
        };
      };
    });

    // Expiry filter
    document.querySelectorAll('[data-exp-filter]').forEach((b) => {
      b.onclick = () => { state.expiryFilter = b.getAttribute('data-exp-filter'); render(); };
    });

    // Bind Export Bars for Produk Hub sub-pages
    const prodTplRows = [
      ['id', 'kode_barcode', 'nama_produk', 'kategori', 'harga_beli', 'harga_jual', 'stok', 'satuan', 'foto_url', 'expired_date'],
      ['', '899100200300', 'Kopi Susu Gula Aren', 'Minuman', 10000, 18000, 50, 'cup', 'https://contoh.com/kopi.jpg', '2027-12-31']
    ];
    const prodExportRows = () => [
      ['id', 'kode_barcode', 'nama_produk', 'kategori', 'harga_beli', 'harga_jual', 'stok', 'satuan', 'foto_url', 'expired_date'],
      ...state.products.map((p) => [p.id, p.kode_barcode || '', p.nama_produk || '', p.kategori || '', Number(p.harga_beli) || 0, Number(p.harga_jual) || 0, Number(p.stok) || 0, p.satuan || 'pcs', p.foto_url || '', p.expired_date || ''])
    ];
    const importProductsFile = async (file) => {
      try {
        const parsed = await EX.parseSpreadsheetFile(file);
        if (parsed.length < 2) { toast('File kosong atau tidak valid.', 'error'); return; }
        const headers = parsed[0].map((h) => h.toLowerCase().trim());
        const idx = (n) => headers.indexOf(n);
        const rows = [];
        for (let i = 1; i < parsed.length; i++) {
          const r = parsed[i];
          const nama = r[idx('nama_produk')] || '';
          if (!nama) continue;
          const fIdx = idx('foto_url') >= 0 ? idx('foto_url') : idx('gambar_url');
          rows.push({
            id: (idx('id') >= 0 && r[idx('id')]) ? r[idx('id')] : U.genId('PRD'),
            kode_barcode: idx('kode_barcode') >= 0 ? (r[idx('kode_barcode')] || '') : '',
            nama_produk: nama,
            kategori: idx('kategori') >= 0 ? (r[idx('kategori')] || 'Umum') : 'Umum',
            harga_beli: idx('harga_beli') >= 0 ? Math.max(0, Math.round(Number(r[idx('harga_beli')]) || 0)) : 0,
            harga_jual: idx('harga_jual') >= 0 ? Math.max(0, Math.round(Number(r[idx('harga_jual')]) || 0)) : 0,
            stok: idx('stok') >= 0 ? Math.max(0, Math.round(Number(r[idx('stok')]) || 0)) : 0,
            satuan: idx('satuan') >= 0 ? (r[idx('satuan')] || 'pcs') : 'pcs',
            foto_url: fIdx >= 0 ? (r[fIdx] || '') : '',
            expired_date: idx('expired_date') >= 0 ? (r[idx('expired_date')] || '') : '',
            updated_at_ms: Date.now()
          });
        }
        if (rows.length === 0) { toast('Tidak ada baris produk valid.', 'warning'); return; }
        await api.syncUpsert('products', rows);
        toast(`${rows.length} produk berhasil diimpor.`, 'success');
        await syncAllData({ silent: true }); render();
      } catch (err) { toast(err.message, 'error'); }
    };

    const st = computeWarehouseStats(state.products);
    EX.bindActionBarEvents('gudang', {
      onTemplate: () => { EX.downloadXlsx('Template_Gudang_Produk_KasirKU.xlsx', 'Produk', prodTplRows); toast('Template Excel Gudang & Produk (.xlsx) diunduh.', 'success'); },
      onXlsx: () => { EX.downloadXlsx(`Laporan_Gudang_${U.todayIso()}.xlsx`, 'Gudang', prodExportRows()); toast('Ekspor Excel Gudang (.xlsx) berhasil.', 'success'); },
      onCsv: () => { U.downloadCsv(`Laporan_Gudang_${U.todayIso()}.csv`, prodExportRows()); toast('Ekspor CSV Gudang berhasil.', 'success'); },
      onPdf: () => EX.printFormalPdf({
        title: 'Laporan Gudang & Stok Produk',
        subtitle: `Total ${st.totalSku} SKU • ${st.totalUnit} unit`,
        store: state.store, brandLogoUrl: api.config.brandLogoUrl,
        kpis: [
          { label: 'Total SKU', value: `${st.totalSku}` },
          { label: 'Total Unit', value: `${U.formatNumber(st.totalUnit)}` },
          { label: 'Valuasi Aset', value: U.formatRupiah(st.assetVal) },
          { label: 'Stok Habis/Menipis', value: `${st.outCount + st.lowCount} SKU` }
        ],
        headers: ['Kode', 'Nama Produk', 'Kategori', { label: 'Stok', num: true }, { label: 'Harga Beli', num: true }, { label: 'Harga Jual', num: true }],
        rows: state.products.map((p) => [p.kode_barcode || p.id, p.nama_produk, p.kategori || 'Umum', `${p.stok} ${p.satuan || 'pcs'}`, U.formatRupiah(p.harga_beli), U.formatRupiah(p.harga_jual)])
      }),
      onImport: importProductsFile
    });

    EX.bindActionBarEvents('riwayat_stok', {
      onTemplate: () => EX.downloadXlsx('Template_Riwayat_Stok.xlsx', 'Riwayat_Stok', [['tanggal', 'nama_produk', 'jenis', 'qty_perubahan', 'stok_sebelum', 'stok_sesudah', 'supplier_nama', 'catatan']]),
      onXlsx: () => EX.downloadXlsx(`Riwayat_Stok_${U.todayIso()}.xlsx`, 'Riwayat_Stok', [['Tanggal', 'Produk', 'Jenis', 'Perubahan', 'Sebelum', 'Sesudah', 'Supplier', 'Catatan'], ...(state.stockMovements || []).map((m) => [m.tanggal, m.nama_produk, m.jenis, Number(m.qty_perubahan) || 0, Number(m.stok_sebelum) || 0, Number(m.stok_sesudah) || 0, m.supplier_nama || '', m.catatan || ''])]),
      onCsv: () => U.downloadCsv(`Riwayat_Stok_${U.todayIso()}.csv`, [['Tanggal', 'Produk', 'Jenis', 'Perubahan', 'Sebelum', 'Sesudah', 'Supplier', 'Catatan'], ...(state.stockMovements || []).map((m) => [m.tanggal, m.nama_produk, m.jenis, m.qty_perubahan, m.stok_sebelum, m.stok_sesudah, m.supplier_nama || '', m.catatan || ''])]),
      onPdf: () => EX.printFormalPdf({
        title: 'Laporan Riwayat Mutasi Stok',
        store: state.store, brandLogoUrl: api.config.brandLogoUrl,
        headers: ['Tanggal', 'Produk', 'Jenis', { label: 'Perubahan', num: true }, { label: 'Akhir', num: true }, 'Catatan'],
        rows: (state.stockMovements || []).map((m) => [m.tanggal, m.nama_produk, m.jenis, m.qty_perubahan, m.stok_sesudah, m.catatan || '-'])
      })
    });

    EX.bindActionBarEvents('produk_terjual', {
      onTemplate: () => EX.downloadXlsx('Template_Produk_Terjual.xlsx', 'Terjual', [['Produk', 'Qty Terjual', 'Omzet (Rp)']]),
      onXlsx: () => EX.downloadXlsx(`Produk_Terjual_${U.todayIso()}.xlsx`, 'Terjual', [['Produk', 'Qty Terjual', 'Omzet (Rp)'], ...computeSoldRows(state.transactions).map((r) => [r.name, r.qty, r.revenue])]),
      onCsv: () => U.downloadCsv(`Produk_Terjual_${U.todayIso()}.csv`, [['Produk', 'Qty Terjual', 'Omzet (Rp)'], ...computeSoldRows(state.transactions).map((r) => [r.name, r.qty, r.revenue])]),
      onPdf: () => EX.printFormalPdf({
        title: 'Laporan Produk Terjual',
        store: state.store, brandLogoUrl: api.config.brandLogoUrl,
        headers: ['Produk', { label: 'Qty Terjual', num: true }, { label: 'Omzet', num: true }],
        rows: computeSoldRows(state.transactions).map((r) => [r.name, r.qty, U.formatRupiah(r.revenue)])
      })
    });

    EX.bindActionBarEvents('masa_berlaku', {
      onTemplate: () => EX.downloadXlsx('Template_Masa_Berlaku.xlsx', 'Expired', [['Produk', 'Tanggal Expired', 'Stok']]),
      onXlsx: () => EX.downloadXlsx(`Masa_Berlaku_${U.todayIso()}.xlsx`, 'Expired', [['Produk', 'Tanggal Expired', 'Stok', 'Sisa Hari'], ...state.products.map((p) => [p.nama_produk, p.expired_date || '-', Number(p.stok) || 0, daysUntil(p.expired_date) ?? ''])]),
      onCsv: () => U.downloadCsv(`Masa_Berlaku_${U.todayIso()}.csv`, [['Produk', 'Tanggal Expired', 'Stok', 'Sisa Hari'], ...state.products.map((p) => [p.nama_produk, p.expired_date || '-', p.stok, daysUntil(p.expired_date) ?? ''])]),
      onPdf: () => EX.printFormalPdf({
        title: 'Laporan Masa Berlaku Produk',
        store: state.store, brandLogoUrl: api.config.brandLogoUrl,
        headers: ['Produk', 'Tanggal Expired', { label: 'Stok', num: true }, { label: 'Sisa Hari', num: true }],
        rows: state.products.map((p) => [p.nama_produk, p.expired_date || '-', p.stok, daysUntil(p.expired_date) ?? '-'])
      })
    });
  }

  global.KasirGudang = {
    daysUntil,
    expiryBadge,
    computeWarehouseStats,
    computeSoldRows,
    renderProdukHubHtml,
    renderWarehouseHtml,
    renderExpiryHtml,
    bindProdukHubEvents
  };
})(window);
