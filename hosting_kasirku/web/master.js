/**
 * Kasir KU Web — Modul Master Data (Produk, Riwayat, Pelanggan, Karyawan)
 * Dipisahkan dari app.js dengan partial render pada pencarian:
 * #prod-list-wrap, #hist-list-wrap, #cust-list-wrap
 */
(function () {
  'use strict';

  const U = window.KasirUtil;
  const EX = window.KasirExport;
  const esc = U.esc;

  // =========================================================================
  // PRODUK
  // =========================================================================
  function renderProductsListHtml(ctx) {
    const { state, renderProductThumbHtml } = ctx;
    const q = state.prodSearch.trim().toLowerCase();
    const filtered = state.products.filter((p) => {
      const catOk = state.prodCategory === 'Semua' || (p.kategori || 'Umum') === state.prodCategory;
      const qOk = !q || String(p.nama_produk || '').toLowerCase().includes(q) || String(p.kode_barcode || '').toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (filtered.length === 0) {
      return `<div class="card empty-state"><strong>Belum ada produk</strong>Tambahkan produk baru atau impor dari Template Excel / CSV (sudah termasuk kolom <code>foto_url</code>).</div>`;
    }
    return `
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Produk</th><th>Barcode</th><th>Kategori</th><th class="num">Harga Beli</th><th class="num">Harga Jual</th><th class="num">Stok</th><th>Aksi</th></tr>
          </thead>
          <tbody>
            ${filtered.map((p) => `
              <tr>
                <td>
                  <div class="row" style="flex-wrap:nowrap">
                    ${renderProductThumbHtml(p.foto_url, p.nama_produk, true)}
                    <div>
                      <strong>${esc(p.nama_produk)}</strong>
                      <div class="text-muted">${esc(p.satuan || 'pcs')}</div>
                    </div>
                  </div>
                </td>
                <td>${esc(p.kode_barcode || '-')}</td>
                <td><span class="badge badge-neutral">${esc(p.kategori || 'Umum')}</span></td>
                <td class="num">${esc(U.formatRupiah(p.harga_beli))}</td>
                <td class="num"><strong class="text-primary">${esc(U.formatRupiah(p.harga_jual))}</strong></td>
                <td class="num"><span class="badge ${Number(p.stok) <= 5 ? 'badge-danger' : 'badge-success'}">${Number(p.stok) || 0}</span></td>
                <td>
                  <div class="row" style="flex-wrap:nowrap">
                    <button class="btn btn-outline btn-sm" data-prod-edit="${esc(p.id)}">Edit</button>
                    <button class="btn btn-outline-danger btn-sm" data-prod-del="${esc(p.id)}">Hapus</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderProductsHtml(ctx) {
    const { state } = ctx;
    const categories = ['Semua'].concat([...new Set(state.products.map((p) => p.kategori || 'Umum').filter(Boolean))].sort());
    return `
      <div class="toolbar">
        <input class="input grow" id="prod-search-in" type="search" value="${esc(state.prodSearch)}" placeholder="Cari produk atau barcode...">
        <button class="btn btn-primary" id="prod-add-btn">+ Tambah Produk</button>
      </div>
      <div class="card mb-3">
        ${EX ? EX.renderActionBarHtml('produk', { allowImport: true }) : ''}
      </div>
      <div class="chip-row mb-3">
        ${categories.map((cat) => `<button class="chip ${state.prodCategory === cat ? 'active' : ''}" data-prod-cat="${esc(cat)}">${esc(cat)}</button>`).join('')}
      </div>
      <div id="prod-list-wrap">${renderProductsListHtml(ctx)}</div>
    `;
  }

  function openProductModal(ctx, existing) {
    const { api, toast, openModal, closeModal, render, syncAllData } = ctx;
    const p = existing || {};
    openModal(
      existing ? 'Edit Produk' : 'Tambah Produk Baru',
      `
        <div class="form-grid-2">
          <div class="field">
            <label for="pm-name">Nama Produk *</label>
            <input class="input" id="pm-name" value="${esc(p.nama_produk || '')}" required>
          </div>
          <div class="field">
            <label for="pm-barcode">Kode Barcode</label>
            <input class="input" id="pm-barcode" value="${esc(p.kode_barcode || '')}">
          </div>
          <div class="field">
            <label for="pm-cat">Kategori</label>
            <input class="input" id="pm-cat" value="${esc(p.kategori || 'Umum')}">
          </div>
          <div class="field">
            <label for="pm-unit">Satuan</label>
            <input class="input" id="pm-unit" value="${esc(p.satuan || 'pcs')}">
          </div>
          <div class="field">
            <label for="pm-buy">Harga Beli (Rp)</label>
            <input class="input" id="pm-buy" type="number" min="0" value="${Number(p.harga_beli) || 0}">
          </div>
          <div class="field">
            <label for="pm-sell">Harga Jual (Rp) *</label>
            <input class="input" id="pm-sell" type="number" min="0" value="${Number(p.harga_jual) || 0}">
          </div>
          <div class="field">
            <label for="pm-stok">Stok</label>
            <input class="input" id="pm-stok" type="number" min="0" value="${Number(p.stok) || 0}">
          </div>
          <div class="field">
            <label for="pm-exp">Tanggal Kadaluarsa</label>
            <input class="input" id="pm-exp" type="date" value="${esc(p.expired_date || '')}">
          </div>
        </div>
        <div class="field">
          <label for="pm-foto">URL Gambar Produk (foto_url)</label>
          <input class="input" id="pm-foto" value="${esc(p.foto_url || '')}" placeholder="https://... atau unggah file di bawah">
        </div>
        <div class="row">
          <label class="btn btn-outline btn-sm" style="cursor:pointer">
            📤 Unggah Foto
            <input type="file" accept="image/jpeg,image/png,image/webp" id="pm-upload" class="hidden">
          </label>
          <span class="text-muted" id="pm-upload-status">JPG, PNG, atau WEBP maks 5 MB</span>
        </div>
      `,
      `
        <button class="btn btn-outline" id="pm-cancel">Batal</button>
        <button class="btn btn-primary" id="pm-save">Simpan Produk</button>
      `,
      true
    );

    document.getElementById('pm-cancel').onclick = closeModal;
    document.getElementById('pm-upload').onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const st = document.getElementById('pm-upload-status');
      st.textContent = 'Mengunggah foto...';
      try {
        const res = await api.uploadImage(file, 'products');
        const url = res.url || res.public_url || '';
        document.getElementById('pm-foto').value = url;
        st.textContent = 'Foto berhasil diunggah!';
      } catch (err) {
        st.textContent = 'Gagal unggah: ' + err.message;
      }
    };
    document.getElementById('pm-save').onclick = async () => {
      const nama = document.getElementById('pm-name').value.trim();
      if (!nama) { toast('Nama produk wajib diisi.', 'error'); return; }
      const row = {
        id: existing ? existing.id : U.genId('PRD'),
        kode_barcode: document.getElementById('pm-barcode').value.trim(),
        nama_produk: nama,
        kategori: document.getElementById('pm-cat').value.trim() || 'Umum',
        harga_beli: Math.max(0, Math.round(Number(document.getElementById('pm-buy').value) || 0)),
        harga_jual: Math.max(0, Math.round(Number(document.getElementById('pm-sell').value) || 0)),
        stok: Math.max(0, Math.round(Number(document.getElementById('pm-stok').value) || 0)),
        satuan: document.getElementById('pm-unit').value.trim() || 'pcs',
        foto_url: document.getElementById('pm-foto').value.trim(),
        expired_date: document.getElementById('pm-exp').value.trim(),
        updated_at_ms: Date.now()
      };
      try {
        await api.syncUpsert('products', [row]);
        closeModal();
        toast(existing ? 'Produk diperbarui.' : 'Produk ditambahkan.', 'success');
        await syncAllData({ silent: true });
        render();
      } catch (err) { toast(err.message, 'error'); }
    };
  }

  function bindProductsListEvents(ctx) {
    const { state, api, toast, render, syncAllData, confirmDialog } = ctx;
    document.querySelectorAll('[data-prod-edit]').forEach((b) => {
      b.onclick = () => openProductModal(ctx, state.products.find((p) => p.id === b.getAttribute('data-prod-edit')));
    });
    document.querySelectorAll('[data-prod-del]').forEach((b) => {
      b.onclick = async () => {
        const id = b.getAttribute('data-prod-del');
        const ok = await confirmDialog({
          title: 'Hapus Produk',
          message: 'Hapus produk ini dari database toko?',
          confirmText: 'Hapus Produk',
          danger: true
        });
        if (!ok) return;
        try { await api.syncDelete('products', [id]); toast('Produk dihapus.', 'success'); await syncAllData({ silent: true }); render(); }
        catch (err) { toast(err.message, 'error'); }
      };
    });
  }

  function updateProductsListPartial(ctx) {
    const wrap = document.getElementById('prod-list-wrap');
    if (!wrap) { ctx.render(); return; }
    wrap.innerHTML = renderProductsListHtml(ctx);
    bindProductsListEvents(ctx);
  }

  function bindProductsToolbarEvents(ctx) {
    const { state, api, toast, render, syncAllData, bindDebouncedSearch } = ctx;
    bindDebouncedSearch('prod-search-in', (val) => {
      state.prodSearch = val;
      updateProductsListPartial(ctx);
    }, 140);
    document.querySelectorAll('[data-prod-cat]').forEach((c) => {
      c.onclick = () => { state.prodCategory = c.getAttribute('data-prod-cat'); render(); };
    });
    const addBtn = document.getElementById('prod-add-btn');
    if (addBtn) addBtn.onclick = () => openProductModal(ctx, null);

    const tplRows = [
      ['id', 'kode_barcode', 'nama_produk', 'kategori', 'harga_beli', 'harga_jual', 'stok', 'satuan', 'foto_url', 'expired_date'],
      ['', '899100200300', 'Kopi Susu Gula Aren', 'Minuman', 10000, 18000, 50, 'cup', 'https://contoh.com/kopi.jpg', '2027-12-31']
    ];
    const exportRows = () => [
      ['id', 'kode_barcode', 'nama_produk', 'kategori', 'harga_beli', 'harga_jual', 'stok', 'satuan', 'foto_url', 'expired_date'],
      ...state.products.map((p) => [p.id, p.kode_barcode || '', p.nama_produk || '', p.kategori || '', Number(p.harga_beli) || 0, Number(p.harga_jual) || 0, Number(p.stok) || 0, p.satuan || 'pcs', p.foto_url || '', p.expired_date || ''])
    ];
    if (EX) {
      EX.bindActionBarEvents('produk', {
        onTemplate: () => { EX.downloadXlsx('Template_Produk_KasirKU.xlsx', 'Produk', tplRows); toast('Template Excel produk (.xlsx dengan foto_url) diunduh.', 'success'); },
        onXlsx: () => { EX.downloadXlsx(`Produk_KasirKU_${U.todayIso()}.xlsx`, 'Produk', exportRows()); toast('Ekspor Excel produk (.xlsx) berhasil.', 'success'); },
        onCsv: () => { U.downloadCsv(`Produk_KasirKU_${U.todayIso()}.csv`, exportRows()); toast('Ekspor CSV produk berhasil.', 'success'); },
        onPdf: () => {
          const st = window.KasirGudang ? window.KasirGudang.computeWarehouseStats(state.products) : { totalSku: state.products.length, totalUnit: 0, assetVal: 0 };
          EX.printFormalPdf({
            title: 'Daftar Katalog Produk',
            subtitle: `Total ${state.products.length} SKU`,
            store: state.store, brandLogoUrl: api.config.brandLogoUrl,
            kpis: [
              { label: 'Total SKU', value: `${st.totalSku}` },
              { label: 'Total Unit', value: `${U.formatNumber(st.totalUnit)}` },
              { label: 'Valuasi Modal', value: U.formatRupiah(st.assetVal) }
            ],
            headers: ['Barcode', 'Nama Produk', 'Kategori', { label: 'Harga Beli', num: true }, { label: 'Harga Jual', num: true }, { label: 'Stok', num: true }],
            rows: state.products.map((p) => [p.kode_barcode || '-', p.nama_produk, p.kategori || 'Umum', U.formatRupiah(p.harga_beli), U.formatRupiah(p.harga_jual), `${p.stok} ${p.satuan || 'pcs'}`])
          });
        },
        onImport: async (file) => {
          try {
            const parsed = await EX.parseSpreadsheetFile(file);
            if (parsed.length < 2) { toast('File Excel/CSV kosong atau tidak valid.', 'error'); return; }
            const headers = parsed[0].map((h) => h.toLowerCase().trim());
            const idx = (name) => headers.indexOf(name);
            const rowsToUpsert = [];
            for (let i = 1; i < parsed.length; i++) {
              const r = parsed[i];
              const nama = r[idx('nama_produk')] || '';
              if (!nama) continue;
              const fotoIdx = idx('foto_url') >= 0 ? idx('foto_url') : idx('gambar_url');
              rowsToUpsert.push({
                id: (idx('id') >= 0 && r[idx('id')]) ? r[idx('id')] : U.genId('PRD'),
                kode_barcode: idx('kode_barcode') >= 0 ? (r[idx('kode_barcode')] || '') : '',
                nama_produk: nama,
                kategori: idx('kategori') >= 0 ? (r[idx('kategori')] || 'Umum') : 'Umum',
                harga_beli: idx('harga_beli') >= 0 ? Math.max(0, Math.round(Number(r[idx('harga_beli')]) || 0)) : 0,
                harga_jual: idx('harga_jual') >= 0 ? Math.max(0, Math.round(Number(r[idx('harga_jual')]) || 0)) : 0,
                stok: idx('stok') >= 0 ? Math.max(0, Math.round(Number(r[idx('stok')]) || 0)) : 0,
                satuan: idx('satuan') >= 0 ? (r[idx('satuan')] || 'pcs') : 'pcs',
                foto_url: fotoIdx >= 0 ? (r[fotoIdx] || '') : '',
                expired_date: idx('expired_date') >= 0 ? (r[idx('expired_date')] || '') : '',
                updated_at_ms: Date.now()
              });
            }
            if (rowsToUpsert.length === 0) { toast('Tidak ada baris produk valid.', 'warning'); return; }
            await api.syncUpsert('products', rowsToUpsert);
            toast(`${rowsToUpsert.length} produk berhasil diimpor.`, 'success');
            await syncAllData({ silent: true });
            render();
          } catch (err) { toast(err.message, 'error'); }
        }
      });
    }
    bindProductsListEvents(ctx);
  }

  // =========================================================================
  // RIWAYAT PENJUALAN
  // =========================================================================
  function renderHistoryListHtml(state) {
    const q = state.histSearch.trim().toLowerCase();
    const filtered = state.transactions.filter((t) => {
      const stOk = state.histStatus === 'Semua' || String(t.status || '').toLowerCase() === state.histStatus.toLowerCase();
      const det = U.parseDetailJson(t.detail_item_json);
      const qOk = !q ||
        String(t.id_transaksi || '').toLowerCase().includes(q) ||
        String(det.customer || '').toLowerCase().includes(q) ||
        String(det.courierName || '').toLowerCase().includes(q);
      return stOk && qOk;
    });

    if (filtered.length === 0) {
      return `<div class="card empty-state"><strong>Belum ada riwayat transaksi</strong></div>`;
    }
    return `
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Tanggal</th><th>Pelanggan</th><th>Metode</th><th>Ongkir</th><th>Status</th><th class="num">Total</th><th>Aksi</th></tr></thead>
          <tbody>
            ${filtered.map((t) => {
              const det = U.parseDetailJson(t.detail_item_json);
              const fee = Number(det.shippingFee) || 0;
              return `<tr>
                <td><strong>#${esc(String(t.id_transaksi || '').slice(-8))}</strong></td>
                <td>${esc(t.tanggal)} ${esc(t.waktu || '')}</td>
                <td>${esc(det.customer || 'Pelanggan Umum')}</td>
                <td>${esc(t.metode_bayar || '-')}</td>
                <td>${fee > 0 ? `<span class="badge badge-warning">${esc(det.courierName || 'Kurir')} ${esc(U.formatRupiah(fee))}</span>` : '-'}</td>
                <td><span class="badge badge-success">${esc(t.status || 'Selesai')}</span></td>
                <td class="num"><strong>${esc(U.formatRupiah(t.total_harga))}</strong></td>
                <td><button class="btn btn-outline btn-sm" data-trx-view="${esc(t.id_transaksi)}">Struk</button></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderHistoryHtml(ctx) {
    const { state } = ctx;
    return `
      <div class="toolbar">
        <input class="input grow" id="hist-search-in" type="search" value="${esc(state.histSearch)}" placeholder="Cari ID transaksi, pelanggan, atau kurir...">
        <select class="select" style="max-width:170px" id="hist-status-sel">
          ${['Semua', 'Selesai', 'Pending', 'Pesanan', 'Hutang', 'Digabung', 'Dibatalkan'].map((s) =>
            `<option value="${s}" ${state.histStatus === s ? 'selected' : ''}>${s}</option>`
          ).join('')}
        </select>
      </div>
      <div class="card mb-3">
        ${EX ? EX.renderActionBarHtml('riwayat', { allowImport: false }) : ''}
      </div>
      <div id="hist-list-wrap">${renderHistoryListHtml(state)}</div>
    `;
  }

  function bindHistoryListEvents(ctx) {
    const { state, openReceiptModal } = ctx;
    document.querySelectorAll('[data-trx-view]').forEach((b) => {
      b.onclick = () => {
        const trx = state.transactions.find((t) => t.id_transaksi === b.getAttribute('data-trx-view'));
        if (trx) openReceiptModal(trx);
      };
    });
  }

  function updateHistoryListPartial(ctx) {
    const wrap = document.getElementById('hist-list-wrap');
    if (!wrap) { ctx.render(); return; }
    wrap.innerHTML = renderHistoryListHtml(ctx.state);
    bindHistoryListEvents(ctx);
  }

  function bindHistoryEvents(ctx) {
    const { state, api, toast, bindDebouncedSearch } = ctx;
    bindDebouncedSearch('hist-search-in', (val) => {
      state.histSearch = val;
      updateHistoryListPartial(ctx);
    }, 140);
    const stSel = document.getElementById('hist-status-sel');
    if (stSel) stSel.onchange = (e) => { state.histStatus = e.target.value; updateHistoryListPartial(ctx); };
    bindHistoryListEvents(ctx);
    if (EX) {
      const histRows = () => [
        ['ID Transaksi', 'Tanggal', 'Waktu', 'Kasir', 'Pelanggan', 'Metode', 'Kurir', 'Ongkir (Rp)', 'Status', 'Total (Rp)'],
        ...state.transactions.map((t) => {
          const d = U.parseDetailJson(t.detail_item_json);
          return [t.id_transaksi, t.tanggal, t.waktu || '', t.kasir || '', d.customer || 'Pelanggan Umum', t.metode_bayar || '', d.courierName || '', Number(d.shippingFee) || 0, t.status || 'Selesai', Number(t.total_harga) || 0];
        })
      ];
      EX.bindActionBarEvents('riwayat', {
        onTemplate: () => { EX.downloadXlsx('Template_Riwayat_Penjualan.xlsx', 'Riwayat', [histRows()[0]]); toast('Template Excel riwayat diunduh.', 'success'); },
        onXlsx: () => { EX.downloadXlsx(`Riwayat_Penjualan_${U.todayIso()}.xlsx`, 'Riwayat', histRows()); toast('Ekspor Excel riwayat berhasil.', 'success'); },
        onCsv: () => { U.downloadCsv(`Riwayat_Penjualan_${U.todayIso()}.csv`, histRows()); toast('Ekspor CSV riwayat berhasil.', 'success'); },
        onPdf: () => {
          const tot = state.transactions.reduce((s, t) => s + (Number(t.total_harga) || 0), 0);
          EX.printFormalPdf({
            title: 'Riwayat Penjualan',
            subtitle: `${state.transactions.length} transaksi`,
            store: state.store, brandLogoUrl: api.config.brandLogoUrl,
            kpis: [{ label: 'Jumlah Transaksi', value: `${state.transactions.length}` }, { label: 'Total Nilai', value: U.formatRupiah(tot) }],
            headers: ['ID', 'Tanggal', 'Pelanggan', 'Metode', 'Status', { label: 'Total', num: true }],
            rows: state.transactions.map((t) => {
              const d = U.parseDetailJson(t.detail_item_json);
              return ['#' + String(t.id_transaksi || '').slice(-8), `${t.tanggal} ${t.waktu || ''}`, d.customer || 'Umum', t.metode_bayar || '-', t.status || 'Selesai', U.formatRupiah(t.total_harga)];
            }),
            footerRow: ['TOTAL', '', '', '', '', U.formatRupiah(tot)]
          });
        }
      });
    }
  }

  // =========================================================================
  // PELANGGAN (Toggle Ceklis DEFAULT TERSEMBUNYI + Blokir WA)
  // =========================================================================
  function renderCustomersListHtml(state) {
    const blockedSet = new Set(state.blockedWa.map((b) => U.normalizePhone628(b.phone_normalized)));
    const q = state.custSearch.trim().toLowerCase();
    const filtered = state.customers.filter((c) =>
      !q || String(c.nama || '').toLowerCase().includes(q) || String(c.no_telepon || '').toLowerCase().includes(q)
    );

    const bulkBanner = (state.custShowCheckboxes && state.custSelectedIds.size > 0) ? `
      <div class="alert-banner danger">
        <span><strong>${state.custSelectedIds.size}</strong> pelanggan dipilih.</span>
        <button class="btn btn-danger btn-sm" id="cust-bulk-del-btn">Hapus Terpilih</button>
      </div>
    ` : '';

    if (filtered.length === 0) {
      return `${bulkBanner}<div class="card empty-state"><strong>Belum ada pelanggan</strong></div>`;
    }
    return `
      ${bulkBanner}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              ${state.custShowCheckboxes ? `<th style="width:44px"><input type="checkbox" id="cust-check-all"></th>` : ''}
              <th>Nama Pelanggan</th>
              <th>No. WhatsApp</th>
              <th class="num">Total Belanja</th>
              <th class="num">Hutang</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((c) => {
              const norm = U.normalizePhone628(c.no_telepon);
              const isBlocked = norm && blockedSet.has(norm);
              return `<tr>
                ${state.custShowCheckboxes ? `<td><input type="checkbox" data-cust-chk="${esc(c.id)}" ${state.custSelectedIds.has(c.id) ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--primary)"></td>` : ''}
                <td>
                  <strong>${esc(c.nama)}</strong>
                  ${isBlocked ? ` <span class="badge badge-danger">WA Diblokir</span>` : ''}
                  ${c.alamat ? `<div class="text-muted">${esc(c.alamat)}</div>` : ''}
                </td>
                <td>${esc(c.no_telepon || '-')}</td>
                <td class="num">${esc(U.formatRupiah(c.total_belanja))}</td>
                <td class="num ${Number(c.total_hutang) > 0 ? 'text-danger fw-700' : ''}">${esc(U.formatRupiah(c.total_hutang))}</td>
                <td>
                  <div class="row" style="flex-wrap:nowrap">
                    <button class="btn btn-outline btn-sm" data-cust-edit="${esc(c.id)}">Edit</button>
                    ${c.no_telepon ? `
                      <button class="btn ${isBlocked ? 'btn-outline-success' : 'btn-outline-danger'} btn-sm"
                        data-cust-toggle-block="${esc(c.id)}">
                        ${isBlocked ? 'Buka Blokir' : 'Blokir WA'}
                      </button>
                    ` : ''}
                  </div>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderCustomersHtml(ctx) {
    const { state } = ctx;
    return `
      <div class="toolbar">
        <input class="input grow" id="cust-search-in" type="search" value="${esc(state.custSearch)}" placeholder="Cari nama atau nomor WhatsApp pelanggan...">
        <button class="btn btn-outline" id="cust-toggle-check-btn">
          ${state.custShowCheckboxes ? '☑ Sembunyikan Ceklis' : '☐ Tampilkan Ceklis'}
        </button>
        <button class="btn btn-outline-danger" id="cust-blocked-wa-btn">
          🚫 Blokir WA (${state.blockedWa.length})
        </button>
        <button class="btn btn-primary" id="cust-add-btn">+ Tambah Pelanggan</button>
      </div>
      <div class="card mb-3">
        ${EX ? EX.renderActionBarHtml('pelanggan', { allowImport: true }) : ''}
      </div>
      <div id="cust-list-wrap">${renderCustomersListHtml(state)}</div>
    `;
  }

  function openCustomerModal(ctx, existing) {
    const { api, toast, openModal, closeModal, render, syncAllData } = ctx;
    const c = existing || {};
    openModal(
      existing ? 'Edit Pelanggan' : 'Tambah Pelanggan',
      `
        <div class="field"><label for="cm-name">Nama *</label><input class="input" id="cm-name" value="${esc(c.nama || '')}"></div>
        <div class="field"><label for="cm-phone">No. WhatsApp</label><input class="input" id="cm-phone" value="${esc(c.no_telepon || '')}" placeholder="081234567890"></div>
        <div class="field"><label for="cm-addr">Alamat</label><input class="input" id="cm-addr" value="${esc(c.alamat || '')}"></div>
        <div class="field"><label for="cm-note">Catatan</label><textarea class="textarea" id="cm-note">${esc(c.catatan || '')}</textarea></div>
      `,
      `
        <button class="btn btn-outline" id="cm-cancel">Batal</button>
        <button class="btn btn-primary" id="cm-save">Simpan</button>
      `
    );
    document.getElementById('cm-cancel').onclick = closeModal;
    document.getElementById('cm-save').onclick = async () => {
      const nama = document.getElementById('cm-name').value.trim();
      if (!nama) { toast('Nama pelanggan wajib diisi.', 'error'); return; }
      const row = Object.assign({}, c, {
        id: existing ? existing.id : U.genId('CUS'),
        nama,
        no_telepon: document.getElementById('cm-phone').value.trim(),
        alamat: document.getElementById('cm-addr').value.trim(),
        catatan: document.getElementById('cm-note').value.trim(),
        total_transaksi: Number(c.total_transaksi) || 0,
        total_belanja: Number(c.total_belanja) || 0,
        total_hutang: Number(c.total_hutang) || 0,
        loyalty_points: Number(c.loyalty_points) || 0,
        credit_balance: Number(c.credit_balance) || 0,
        tier_override: c.tier_override || '',
        updated_at_ms: Date.now()
      });
      try {
        await api.syncUpsert('customers', [row]);
        closeModal();
        toast('Data pelanggan disimpan.', 'success');
        await syncAllData({ silent: true });
        render();
      } catch (err) { toast(err.message, 'error'); }
    };
  }

  function openBlockedWaModal(ctx) {
    const { state, api, toast, openModal, closeModal, render, isAdmin } = ctx;
    openModal(
      'Blokir WA Pelanggan (Online Order)',
      `
        <p class="text-muted mb-3">Nomor WA yang diblokir tidak dapat membuat pesanan online di halaman menu web maupun API publik.</p>
        <div class="form-grid-2">
          <div class="field"><label for="bw-phone">Nomor WA *</label><input class="input" id="bw-phone" placeholder="0812... atau 628..."></div>
          <div class="field"><label for="bw-name">Nama (Opsional)</label><input class="input" id="bw-name" placeholder="Nama pelanggan"></div>
        </div>
        <div class="field"><label for="bw-reason">Alasan Blokir</label><input class="input" id="bw-reason" placeholder="Contoh: Pesanan fiktif berulang"></div>
        <button class="btn btn-danger mb-3" style="width:100%" id="bw-add-btn">🚫 Tambahkan ke Daftar Blokir</button>

        <div class="stack">
          ${state.blockedWa.length === 0 ? `<div class="empty-state" style="padding:16px">Belum ada nomor WA yang diblokir.</div>` :
            state.blockedWa.map((b) => `
              <div class="card" style="padding:10px 12px;box-shadow:none">
                <div class="row-between">
                  <div>
                    <strong>${esc(b.phone_normalized)}</strong> ${b.customer_name ? `• ${esc(b.customer_name)}` : ''}
                    <div class="text-muted">${esc(b.reason || 'Tanpa catatan')}</div>
                  </div>
                  ${isAdmin() ? `<button class="btn btn-outline-success btn-sm" data-bw-del="${esc(b.phone_normalized)}">Buka Blokir</button>` : ''}
                </div>
              </div>
            `).join('')}
        </div>
      `,
      `<button class="btn btn-outline" id="bw-close">Tutup</button>`,
      true
    );
    document.getElementById('bw-close').onclick = closeModal;
    document.getElementById('bw-add-btn').onclick = async () => {
      const phone = document.getElementById('bw-phone').value.trim();
      const name = document.getElementById('bw-name').value.trim();
      const reason = document.getElementById('bw-reason').value.trim();
      if (!phone) { toast('Nomor WhatsApp wajib diisi.', 'error'); return; }
      try {
        await api.blockedWaAdd(phone, name, reason);
        const res = await api.blockedWaGet();
        state.blockedWa = res.blocked_numbers || [];
        toast('Nomor WA diblokir & disinkronkan.', 'success');
        openBlockedWaModal(ctx);
        render();
      } catch (err) { toast(err.message, 'error'); }
    };
    document.querySelectorAll('[data-bw-del]').forEach((btn) => {
      btn.onclick = async () => {
        const phone = btn.getAttribute('data-bw-del');
        try {
          await api.blockedWaDelete(phone);
          state.blockedWa = state.blockedWa.filter((b) => b.phone_normalized !== phone);
          toast('Blokir WA dibuka.', 'success');
          openBlockedWaModal(ctx);
          render();
        } catch (err) { toast(err.message, 'error'); }
      };
    });
  }

  function bindCustomersListEvents(ctx) {
    const { state, api, toast, render, syncAllData, confirmDialog } = ctx;
    const chkAll = document.getElementById('cust-check-all');
    if (chkAll) {
      chkAll.onchange = (e) => {
        state.custSelectedIds.clear();
        if (e.target.checked) state.customers.forEach((c) => state.custSelectedIds.add(c.id));
        updateCustomersListPartial(ctx);
      };
    }
    document.querySelectorAll('[data-cust-chk]').forEach((cb) => {
      cb.onchange = (e) => {
        const id = cb.getAttribute('data-cust-chk');
        if (e.target.checked) state.custSelectedIds.add(id); else state.custSelectedIds.delete(id);
        updateCustomersListPartial(ctx);
      };
    });
    const bulkBtn = document.getElementById('cust-bulk-del-btn');
    if (bulkBtn) {
      bulkBtn.onclick = async () => {
        const ids = [...state.custSelectedIds];
        const ok = await confirmDialog({
          title: 'Hapus Pelanggan Terpilih',
          message: `Hapus ${ids.length} pelanggan terpilih dari database?`,
          confirmText: 'Hapus Semua',
          danger: true
        });
        if (!ok) return;
        try { await api.syncDelete('customers', ids); state.custSelectedIds.clear(); toast('Pelanggan terpilih dihapus.', 'success'); await syncAllData({ silent: true }); render(); }
        catch (err) { toast(err.message, 'error'); }
      };
    }
    document.querySelectorAll('[data-cust-edit]').forEach((b) => {
      b.onclick = () => openCustomerModal(ctx, state.customers.find((c) => c.id === b.getAttribute('data-cust-edit')));
    });
    document.querySelectorAll('[data-cust-toggle-block]').forEach((b) => {
      b.onclick = async () => {
        const c = state.customers.find((x) => x.id === b.getAttribute('data-cust-toggle-block'));
        if (!c || !c.no_telepon) return;
        const norm = U.normalizePhone628(c.no_telepon);
        const already = state.blockedWa.some((x) => U.normalizePhone628(x.phone_normalized) === norm);
        try {
          if (already) {
            await api.blockedWaDelete(norm);
            state.blockedWa = state.blockedWa.filter((x) => U.normalizePhone628(x.phone_normalized) !== norm);
            toast('Blokir WA pelanggan dibuka.', 'success');
          } else {
            await api.blockedWaAdd(c.no_telepon, c.nama, 'Diblokir dari menu Pelanggan');
            const res = await api.blockedWaGet();
            state.blockedWa = res.blocked_numbers || [];
            toast('WA pelanggan diblokir dari pemesanan online.', 'warning');
          }
          render();
        } catch (err) { toast(err.message, 'error'); }
      };
    });
  }

  function updateCustomersListPartial(ctx) {
    const wrap = document.getElementById('cust-list-wrap');
    if (!wrap) { ctx.render(); return; }
    wrap.innerHTML = renderCustomersListHtml(ctx.state);
    bindCustomersListEvents(ctx);
  }

  function bindCustomersEvents(ctx) {
    const { state, api, toast, render, syncAllData, bindDebouncedSearch } = ctx;
    bindDebouncedSearch('cust-search-in', (val) => {
      state.custSearch = val;
      updateCustomersListPartial(ctx);
    }, 140);
    const togBtn = document.getElementById('cust-toggle-check-btn');
    if (togBtn) {
      togBtn.onclick = () => {
        state.custShowCheckboxes = !state.custShowCheckboxes;
        if (!state.custShowCheckboxes) state.custSelectedIds.clear();
        render();
      };
    }
    const blkBtn = document.getElementById('cust-blocked-wa-btn');
    if (blkBtn) blkBtn.onclick = () => openBlockedWaModal(ctx);
    const addBtn = document.getElementById('cust-add-btn');
    if (addBtn) addBtn.onclick = () => openCustomerModal(ctx, null);
    if (EX) {
      const custTpl = [['id', 'nama', 'no_telepon', 'alamat', 'catatan'], ['', 'Budi Santoso', '081234567890', 'Jl. Merdeka No. 1', 'Member tetap']];
      const custRows = () => [
        ['id', 'nama', 'no_telepon', 'alamat', 'catatan', 'total_transaksi', 'total_belanja', 'total_hutang'],
        ...state.customers.map((c) => [c.id, c.nama, c.no_telepon || '', c.alamat || '', c.catatan || '', Number(c.total_transaksi) || 0, Number(c.total_belanja) || 0, Number(c.total_hutang) || 0])
      ];
      EX.bindActionBarEvents('pelanggan', {
        onTemplate: () => { EX.downloadXlsx('Template_Pelanggan_KasirKU.xlsx', 'Pelanggan', custTpl); toast('Template Excel pelanggan diunduh.', 'success'); },
        onXlsx: () => { EX.downloadXlsx(`Pelanggan_KasirKU_${U.todayIso()}.xlsx`, 'Pelanggan', custRows()); toast('Ekspor Excel pelanggan berhasil.', 'success'); },
        onCsv: () => { U.downloadCsv(`Pelanggan_KasirKU_${U.todayIso()}.csv`, custRows()); toast('Ekspor CSV pelanggan berhasil.', 'success'); },
        onPdf: () => {
          const totBelanja = state.customers.reduce((s, c) => s + (Number(c.total_belanja) || 0), 0);
          const totHutang = state.customers.reduce((s, c) => s + (Number(c.total_hutang) || 0), 0);
          EX.printFormalPdf({
            title: 'Daftar Pelanggan',
            subtitle: `${state.customers.length} pelanggan terdaftar`,
            store: state.store, brandLogoUrl: api.config.brandLogoUrl,
            kpis: [{ label: 'Pelanggan', value: `${state.customers.length}` }, { label: 'Total Belanja', value: U.formatRupiah(totBelanja) }, { label: 'Total Hutang', value: U.formatRupiah(totHutang) }],
            headers: ['Nama', 'No. WA', 'Alamat', { label: 'Belanja', num: true }, { label: 'Hutang', num: true }],
            rows: state.customers.map((c) => [c.nama, c.no_telepon || '-', c.alamat || '-', U.formatRupiah(c.total_belanja), U.formatRupiah(c.total_hutang)])
          });
        },
        onImport: async (file) => {
          try {
            const parsed = await EX.parseSpreadsheetFile(file);
            if (parsed.length < 2) { toast('File Excel/CSV pelanggan tidak valid.', 'error'); return; }
            const headers = parsed[0].map((h) => h.toLowerCase().trim());
            const idx = (n) => headers.indexOf(n);
            const rows = [];
            for (let i = 1; i < parsed.length; i++) {
              const r = parsed[i];
              const nama = r[idx('nama')] || '';
              if (!nama) continue;
              rows.push({
                id: (idx('id') >= 0 && r[idx('id')]) ? r[idx('id')] : U.genId('CUS'),
                nama,
                no_telepon: idx('no_telepon') >= 0 ? (r[idx('no_telepon')] || '') : '',
                alamat: idx('alamat') >= 0 ? (r[idx('alamat')] || '') : '',
                catatan: idx('catatan') >= 0 ? (r[idx('catatan')] || '') : '',
                total_transaksi: 0, total_belanja: 0, total_hutang: 0, loyalty_points: 0, credit_balance: 0, tier_override: '',
                updated_at_ms: Date.now()
              });
            }
            if (rows.length === 0) { toast('Tidak ada baris pelanggan valid.', 'warning'); return; }
            await api.syncUpsert('customers', rows);
            toast(`${rows.length} pelanggan berhasil diimpor.`, 'success');
            await syncAllData({ silent: true });
            render();
          } catch (err) { toast(err.message, 'error'); }
        }
      });
    }
    bindCustomersListEvents(ctx);
  }

  // =========================================================================
  // KARYAWAN (ADMIN)
  // =========================================================================
  function renderEmployeesHtml(ctx) {
    const { state } = ctx;
    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Daftar Karyawan &amp; Kasir</h2>
            <p class="card-sub">Data tersinkron dengan tabel users pada database pusat</p>
          </div>
          <button class="btn btn-primary btn-sm" id="emp-add-btn">+ Tambah Kasir</button>
        </div>
        ${state.users.length === 0 ? `<div class="empty-state">Tidak ada data karyawan.</div>` : `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Nama</th><th>Username / Email</th><th>Peran</th><th>No. HP</th><th>Token Kasir</th><th>Status</th></tr></thead>
              <tbody>
                ${state.users.map((u) => `<tr>
                  <td><strong>${esc(u.nama || '-')}</strong></td>
                  <td>${esc(u.email || u.username || '-')}</td>
                  <td><span class="badge ${String(u.role).toLowerCase() === 'admin' ? 'badge-primary' : 'badge-neutral'}">${esc(u.role || 'Kasir')}</span></td>
                  <td>${esc(u.no_telepon || '-')}</td>
                  <td><code>${esc(u.token_kasir || '-')}</code></td>
                  <td><span class="badge ${String(u.status_akun).toUpperCase() === 'BLOCKED' ? 'badge-danger' : 'badge-success'}">${esc(u.status_akun || 'ACTIVE')}</span></td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }

  function genSecureCashierToken() {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return 'KSR' + String(100000 + (arr[0] % 900000));
    }
    return 'KSR' + String(Date.now()).slice(-6);
  }

  function openAddCashierModal(ctx) {
    const { api, toast, openModal, closeModal, render, syncAllData } = ctx;
    openModal(
      'Tambah Kasir Baru',
      `
        <div class="field"><label for="em-name">Nama Kasir *</label><input class="input" id="em-name"></div>
        <div class="field"><label for="em-user">Username *</label><input class="input" id="em-user"></div>
        <div class="field"><label for="em-phone">No. HP</label><input class="input" id="em-phone" placeholder="0812..."></div>
        <div class="field"><label for="em-token">Token Kasir *</label><input class="input" id="em-token" value="${esc(genSecureCashierToken())}"></div>
        <div class="field"><label for="em-pass">Kata Sandi *</label><input class="input" id="em-pass" type="password" placeholder="Min 6 karakter"></div>
      `,
      `<button class="btn btn-outline" id="em-cancel">Batal</button><button class="btn btn-primary" id="em-save">Simpan Kasir</button>`
    );
    document.getElementById('em-cancel').onclick = closeModal;
    document.getElementById('em-save').onclick = async () => {
      const nama = document.getElementById('em-name').value.trim();
      const username = document.getElementById('em-user').value.trim();
      const pass = document.getElementById('em-pass').value;
      const token = document.getElementById('em-token').value.trim();
      if (!nama || !username || pass.length < 6 || !token) {
        toast('Lengkapi semua kolom wajib (sandi min 6 karakter).', 'error'); return;
      }
      const row = {
        id: U.genId('USR'),
        nama,
        username,
        password: pass,
        role: 'Kasir',
        email: '',
        foto_url: '',
        no_telepon: document.getElementById('em-phone').value.trim(),
        phone_normalized: U.normalizePhone628(document.getElementById('em-phone').value),
        token_kasir: token,
        status_akun: 'ACTIVE',
        active_device_phone: '',
        updated_at_ms: Date.now()
      };
      try {
        await api.syncUpsert('users', [row]);
        closeModal();
        toast('Kasir berhasil ditambahkan.', 'success');
        await syncAllData({ silent: true });
        render();
      } catch (err) { toast(err.message, 'error'); }
    };
  }

  function bindEmployeesEvents(ctx) {
    const addEmp = document.getElementById('emp-add-btn');
    if (addEmp) addEmp.onclick = () => openAddCashierModal(ctx);
  }

  window.KasirMaster = {
    renderProductsListHtml,
    updateProductsListPartial,
    renderProductsHtml,
    openProductModal,
    bindProductsToolbarEvents,
    bindProductsListEvents,
    renderHistoryListHtml,
    updateHistoryListPartial,
    renderHistoryHtml,
    bindHistoryEvents,
    bindHistoryListEvents,
    renderCustomersListHtml,
    updateCustomersListPartial,
    renderCustomersHtml,
    openCustomerModal,
    openBlockedWaModal,
    bindCustomersEvents,
    bindCustomersListEvents,
    renderEmployeesHtml,
    openAddCashierModal,
    bindEmployeesEvents
  };
})();
