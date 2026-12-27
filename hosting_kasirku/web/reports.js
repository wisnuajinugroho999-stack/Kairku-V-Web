/**
 * Kasir KU Web — Modul Laporan Hub (dipisahkan dari app.js)
 * Mendukung partial render Laporan Ongkir (#ong-body-wrap) saat mengetik pencarian.
 */
(function () {
  'use strict';

  const U = window.KasirUtil;
  const EX = window.KasirExport;
  const esc = U.esc;

  const REPORT_TABS = [
    { key: 'ongkir', label: 'Laporan Khusus Ongkir' },
    { key: 'penjualan', label: 'Transaksi Penjualan' },
    { key: 'bulanan', label: 'Omzet Per Bulan' },
    { key: 'terlaris', label: 'Produk Terlaris' },
    { key: 'terbesar', label: 'Penjualan Terbesar' },
    { key: 'terjual', label: 'Produk Terjual' },
    { key: 'pelanggan', label: 'Transaksi Pelanggan' },
    { key: 'gudang', label: 'Gudang' },
    { key: 'riwayat_stok', label: 'Riwayat Stok' },
    { key: 'masa_berlaku', label: 'Masa Berlaku Produk' },
    { key: 'arus_kas', label: 'Arus Kas' },
    { key: 'tutup_kasir', label: 'Tutup Kasir' },
    { key: 'total', label: 'Laporan Total' }
  ];

  function buildOngkirRows(state) {
    const seenOnline = new Set();
    const out = [];
    for (const trx of state.transactions) {
      const st = String(trx.status || '').toLowerCase();
      if (st === 'digabung' || st === 'dibatalkan' || st === 'batal') continue;
      const det = U.parseDetailJson(trx.detail_item_json);
      const fee = Math.max(0, Number(det.shippingFee) || 0);
      const courier = String(det.courierName || '').trim();
      if (fee <= 0 && !courier) continue;
      const idStr = String(trx.id_transaksi || '');
      if (idStr.startsWith('ONL_')) seenOnline.add(idStr.slice(4));
      out.push({
        key: 'TRX_' + idStr,
        refCode: '#' + idStr.slice(-8),
        source: idStr.startsWith('ONL_') ? 'Web Online' : 'POS',
        date: trx.tanggal || '',
        customer: det.customer || 'Pelanggan Umum',
        courier: courier || 'Kurir',
        shippingFee: fee,
        orderTotal: Number(trx.total_harga) || 0
      });
    }
    for (const o of state.orders) {
      if (Number(o.is_deleted)) continue;
      const st = String(o.order_status || '').toUpperCase();
      if (st === 'DIBATALKAN' || st === 'DITOLAK') continue;
      if (seenOnline.has(o.id)) continue;
      const fee = Math.max(0, Number(o.shipping_fee) || 0);
      const courier = String(o.courier_name || '').trim();
      if (fee <= 0 && !courier) continue;
      out.push({
        key: 'Q_' + o.id,
        refCode: '#' + (o.queue_code || String(o.id || '').slice(-6)),
        source: 'Pesanan Online',
        date: o.queue_date || '',
        customer: [o.customer_name || 'Pelanggan Online', o.table_code ? `Meja ${o.table_code}` : ''].filter(Boolean).join(' • '),
        courier: courier || 'Kurir',
        shippingFee: fee,
        orderTotal: Number(o.grand_total) || 0
      });
    }
    return out.sort((a, b) => (b.date + '|' + b.key).localeCompare(a.date + '|' + a.key));
  }

  function getOngkirFiltered(state) {
    const allRows = buildOngkirRows(state);
    const start = state.ongkirStartDate <= state.ongkirEndDate ? state.ongkirStartDate : state.ongkirEndDate;
    const end = state.ongkirStartDate <= state.ongkirEndDate ? state.ongkirEndDate : state.ongkirStartDate;
    const q = state.ongkirCourierQuery.trim().toLowerCase();
    return allRows.filter((r) => {
      const dOk = state.ongkirDateMode === 'Tanggal' ? r.date === state.ongkirSingleDate
        : state.ongkirDateMode === 'Rentang' ? (r.date >= start && r.date <= end)
        : true;
      const cOk = state.ongkirCourierChip === 'Semua Kurir' || r.courier.toLowerCase() === state.ongkirCourierChip.toLowerCase();
      const qOk = !q || r.courier.toLowerCase().includes(q) || r.customer.toLowerCase().includes(q) || r.refCode.toLowerCase().includes(q);
      return dOk && cOk && qOk;
    });
  }

  function renderOngkirBodyHtml(state) {
    const filtered = getOngkirFiltered(state);
    const totalFee = filtered.reduce((s, r) => s + r.shippingFee, 0);
    const avgFee = filtered.length ? Math.round(totalFee / filtered.length) : 0;
    const byCourier = {};
    filtered.forEach((r) => {
      if (!byCourier[r.courier]) byCourier[r.courier] = { courier: r.courier, count: 0, total: 0 };
      byCourier[r.courier].count += 1;
      byCourier[r.courier].total += r.shippingFee;
    });
    const courierSummary = Object.values(byCourier).sort((a, b) => b.total - a.total);

    return `
      <div class="kpi-grid">
        <div class="kpi-card kpi-primary"><span class="kpi-label">Total Ongkir</span><span class="kpi-value">${esc(U.formatRupiah(totalFee))}</span><span class="kpi-sub">${filtered.length} pengiriman</span></div>
        <div class="kpi-card kpi-success"><span class="kpi-label">Rata-rata Ongkir</span><span class="kpi-value">${esc(U.formatRupiah(avgFee))}</span><span class="kpi-sub">Per order kirim</span></div>
        <div class="kpi-card kpi-teal"><span class="kpi-label">Jumlah Pengiriman</span><span class="kpi-value">${filtered.length} Order</span><span class="kpi-sub">POS &amp; Web Online</span></div>
        <div class="kpi-card kpi-warning"><span class="kpi-label">Kurir Aktif</span><span class="kpi-value">${courierSummary.length} Kurir</span><span class="kpi-sub">${esc(courierSummary[0] ? courierSummary[0].courier : '-')}</span></div>
      </div>

      <div class="card mb-3">
        <div class="card-header"><h3 class="card-title">Rekap Ongkir per Kurir</h3></div>
        ${courierSummary.length === 0 ? `<div class="empty-state">Belum ada data ongkir sesuai filter.</div>` : `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Nama Kurir</th><th class="num">Kirim</th><th class="num">Total Ongkir</th></tr></thead>
              <tbody>
                ${courierSummary.map((r) => `<tr><td><strong>${esc(r.courier)}</strong></td><td class="num">${r.count}</td><td class="num text-primary fw-700">${esc(U.formatRupiah(r.total))}</td></tr>`).join('')}
                <tr class="tfoot-row"><td>TOTAL</td><td class="num">${filtered.length}</td><td class="num">${esc(U.formatRupiah(totalFee))}</td></tr>
              </tbody>
            </table>
          </div>
        `}
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Rincian Pengiriman &amp; Ongkir (${filtered.length} Baris)</h3></div>
        ${filtered.length === 0 ? `<div class="empty-state">Tambahkan ongkir melalui tombol <strong>+ Ongkir</strong> di keranjang POS atau menu Pesanan Online.</div>` : `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Kode</th><th>Sumber</th><th>Tanggal</th><th>Pelanggan</th><th>Kurir</th><th class="num">Total Order</th><th class="num">Ongkir</th></tr></thead>
              <tbody>
                ${filtered.map((r) => `<tr>
                  <td><strong>${esc(r.refCode)}</strong></td>
                  <td><span class="badge badge-neutral">${esc(r.source)}</span></td>
                  <td>${esc(r.date)}</td>
                  <td>${esc(r.customer)}</td>
                  <td class="text-primary fw-700">${esc(r.courier)}</td>
                  <td class="num">${esc(U.formatRupiah(r.orderTotal))}</td>
                  <td class="num text-success fw-700">${esc(U.formatRupiah(r.shippingFee))}</td>
                </tr>`).join('')}
                <tr class="tfoot-row"><td colspan="6">TOTAL ONGKIR</td><td class="num">${esc(U.formatRupiah(totalFee))}</td></tr>
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }

  function updateOngkirPartial(ctx) {
    const wrap = document.getElementById('ong-body-wrap');
    if (!wrap) { ctx.render(); return; }
    wrap.innerHTML = renderOngkirBodyHtml(ctx.state);
  }

  function renderOngkirReportHtml(state) {
    const allRows = buildOngkirRows(state);
    const couriers = ['Semua Kurir'].concat([...new Set(allRows.map((r) => r.courier))].sort());

    return `
      <div class="card mb-3">
        <div class="row-between" style="gap:10px">
          <button class="btn btn-outline-primary" style="flex:1 1 240px" id="ong-toggle-filter">
            ${state.ongkirShowFilters ? '▲ Sembunyikan Filter Ongkir' : '▼ Filter Ongkir (Tanggal, Rentang, Kurir)'}
          </button>
          ${EX ? EX.renderActionBarHtml('ongkir', { allowImport: false }) : ''}
        </div>

        ${state.ongkirShowFilters ? `
          <div class="mt-3 stack">
            <div class="chip-row">
              ${['Semua', 'Tanggal', 'Rentang'].map((m) =>
                `<button class="chip ${state.ongkirDateMode === m ? 'active' : ''}" data-ong-mode="${m}">${m}</button>`
              ).join('')}
            </div>
            ${state.ongkirDateMode === 'Tanggal' ? `
              <div class="field"><label>Pilih Tanggal</label><input class="input" type="date" id="ong-single-date" value="${esc(state.ongkirSingleDate)}"></div>
            ` : state.ongkirDateMode === 'Rentang' ? `
              <div class="form-grid-2">
                <div class="field"><label>Dari Tanggal</label><input class="input" type="date" id="ong-start-date" value="${esc(state.ongkirStartDate)}"></div>
                <div class="field"><label>Sampai Tanggal</label><input class="input" type="date" id="ong-end-date" value="${esc(state.ongkirEndDate)}"></div>
              </div>
            ` : ''}
            <div class="field">
              <label>Cari Kurir / Pelanggan / Kode</label>
              <input class="input" type="search" id="ong-query-in" value="${esc(state.ongkirCourierQuery)}" placeholder="Contoh: GoSend, JNE...">
            </div>
            ${couriers.length > 1 ? `
              <div class="chip-row">
                ${couriers.map((c) => `<button class="chip ${state.ongkirCourierChip === c ? 'active' : ''}" data-ong-courier="${esc(c)}">${esc(c)}</button>`).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>

      <div id="ong-body-wrap">${renderOngkirBodyHtml(state)}</div>
    `;
  }

  function renderGenericReportHtml(ctx, tab) {
    const { state, buildGudangCtx } = ctx;
    const validTrx = state.transactions.filter((t) => !['dibatalkan', 'batal', 'digabung'].includes(String(t.status || '').toLowerCase()));
    const actionBar = (key) => EX ? `<div class="card mb-3">${EX.renderActionBarHtml(key, { allowImport: false })}</div>` : '';

    if (tab === 'gudang' && window.KasirGudang) {
      return window.KasirGudang.renderWarehouseHtml(buildGudangCtx());
    }
    if (tab === 'masa_berlaku' && window.KasirGudang) {
      return window.KasirGudang.renderExpiryHtml(buildGudangCtx());
    }
    if (tab === 'penjualan' || tab === 'terbesar') {
      const rows = tab === 'terbesar' ? [...validTrx].sort((a, b) => Number(b.total_harga) - Number(a.total_harga)) : validTrx;
      const total = rows.reduce((s, t) => s + (Number(t.total_harga) || 0), 0);
      return `${actionBar('rep_' + tab)}<div class="card"><div class="card-header"><h3 class="card-title">${tab === 'terbesar' ? 'Penjualan Terbesar' : 'Transaksi Penjualan'} (${rows.length})</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Kode</th><th>Tanggal</th><th>Pelanggan</th><th>Metode</th><th class="num">Total</th></tr></thead><tbody>
        ${rows.map((t) => {
          const d = U.parseDetailJson(t.detail_item_json);
          return `<tr><td><strong>#${esc(String(t.id_transaksi || '').slice(-8))}</strong></td><td>${esc(t.tanggal)} ${esc(t.waktu || '')}</td><td>${esc(d.customer || 'Umum')}</td><td>${esc(t.metode_bayar || '-')}</td><td class="num fw-700">${esc(U.formatRupiah(t.total_harga))}</td></tr>`;
        }).join('')}
        <tr class="tfoot-row"><td colspan="4">TOTAL</td><td class="num">${esc(U.formatRupiah(total))}</td></tr>
        </tbody></table></div></div>`;
    }
    if (tab === 'bulanan') {
      const map = {};
      validTrx.forEach((t) => {
        const ym = String(t.tanggal || '').slice(0, 7) || 'Lainnya';
        if (!map[ym]) map[ym] = { ym, count: 0, total: 0 };
        map[ym].count += 1; map[ym].total += Number(t.total_harga) || 0;
      });
      const rows = Object.values(map).sort((a, b) => b.ym.localeCompare(a.ym));
      return `${actionBar('rep_bulanan')}<div class="card"><div class="card-header"><h3 class="card-title">Omzet Per Bulan</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Bulan</th><th class="num">Transaksi</th><th class="num">Total Omzet</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td><strong>${esc(r.ym)}</strong></td><td class="num">${r.count}</td><td class="num text-primary fw-700">${esc(U.formatRupiah(r.total))}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    }
    if (tab === 'terlaris' || tab === 'terjual') {
      const map = {};
      validTrx.forEach((t) => {
        const d = U.parseDetailJson(t.detail_item_json);
        (d.items || []).forEach((it) => {
          const name = it.namaProduk || it.item_name || 'Produk';
          if (!map[name]) map[name] = { name, qty: 0, total: 0 };
          const qty = Number(it.qty) || 1;
          map[name].qty += qty;
          map[name].total += qty * (Number(it.hargaJual || it.unit_price) || 0);
        });
      });
      const rows = Object.values(map).sort((a, b) => tab === 'terlaris' ? b.qty - a.qty : b.total - a.total);
      return `${actionBar('rep_' + tab)}<div class="card"><div class="card-header"><h3 class="card-title">${tab === 'terlaris' ? 'Produk Terlaris' : 'Produk Terjual'}</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Produk</th><th class="num">Qty Terjual</th><th class="num">Nilai Penjualan</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td><strong>${esc(r.name)}</strong></td><td class="num">${r.qty}</td><td class="num text-success fw-700">${esc(U.formatRupiah(r.total))}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    }
    if (tab === 'pelanggan') {
      const rows = [...state.customers].sort((a, b) => (Number(b.total_belanja) || 0) - (Number(a.total_belanja) || 0));
      return `${actionBar('rep_pelanggan')}<div class="card"><div class="card-header"><h3 class="card-title">Transaksi Pelanggan</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Pelanggan</th><th>No. WA</th><th class="num">Transaksi</th><th class="num">Total Belanja</th><th class="num">Hutang</th></tr></thead><tbody>
        ${rows.map((c) => `<tr><td><strong>${esc(c.nama)}</strong></td><td>${esc(c.no_telepon || '-')}</td><td class="num">${c.total_transaksi || 0}</td><td class="num">${esc(U.formatRupiah(c.total_belanja))}</td><td class="num text-danger">${esc(U.formatRupiah(c.total_hutang))}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    }
    if (tab === 'riwayat_stok' || tab === 'gudang') {
      return `${actionBar('rep_riwayat_stok')}<div class="card"><div class="card-header"><h3 class="card-title">Riwayat Mutasi Stok (${state.stockMovements.length})</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Produk</th><th>Jenis</th><th>Supplier</th><th class="num">Perubahan</th><th class="num">Stok Akhir</th><th>Catatan</th></tr></thead><tbody>
        ${state.stockMovements.map((m) => `<tr><td>${esc(m.tanggal)} ${esc(m.waktu || '')}</td><td><strong>${esc(m.nama_produk)}</strong></td><td><span class="badge ${Number(m.qty_perubahan) >= 0 ? 'badge-success' : 'badge-danger'}">${esc(m.jenis)}</span></td><td>${esc(m.supplier_nama || '-')}</td><td class="num fw-700">${Number(m.qty_perubahan) >= 0 ? '+' : ''}${m.qty_perubahan}</td><td class="num">${m.stok_sesudah}</td><td>${esc(m.catatan || '-')}</td></tr>`).join('') || '<tr><td colspan="7" class="empty-state">Belum ada riwayat pergerakan stok.</td></tr>'}
        </tbody></table></div></div>`;
    }
    if (tab === 'arus_kas') {
      const cashIn = state.cashFlows.filter((c) => String(c.jenis_transaksi).toUpperCase().includes('MASUK')).reduce((s, c) => s + (Number(c.nominal) || 0), 0);
      const cashOut = state.cashFlows.filter((c) => String(c.jenis_transaksi).toUpperCase().includes('KELUAR')).reduce((s, c) => s + (Number(c.nominal) || 0), 0);
      return `
        <div class="kpi-grid">
          <div class="kpi-card kpi-success"><span class="kpi-label">Total Kas Masuk</span><span class="kpi-value">${esc(U.formatRupiah(cashIn))}</span></div>
          <div class="kpi-card kpi-danger"><span class="kpi-label">Total Kas Keluar</span><span class="kpi-value">${esc(U.formatRupiah(cashOut))}</span></div>
          <div class="kpi-card kpi-primary"><span class="kpi-label">Saldo Bersih Kas</span><span class="kpi-value">${esc(U.formatRupiah(cashIn - cashOut))}</span></div>
          <div class="kpi-card kpi-teal"><span class="kpi-label">Jumlah Catatan</span><span class="kpi-value">${state.cashFlows.length}</span></div>
        </div>
        <div class="toolbar">
          <button type="button" class="btn btn-success" id="cf-add-in">+ Kas Masuk</button>
          <button type="button" class="btn btn-danger" id="cf-add-out">− Kas Keluar</button>
        </div>
        ${actionBar('rep_arus_kas')}
        <div class="card"><div class="card-header"><h3 class="card-title">Arus Kas (${state.cashFlows.length})</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Jenis</th><th>Metode</th><th>Keterangan</th><th class="num">Nominal</th><th>Aksi</th></tr></thead><tbody>
        ${state.cashFlows.map((f) => {
          const isIn = String(f.jenis_transaksi || '').toUpperCase().includes('MASUK');
          return `<tr>
            <td>${esc(f.tanggal)} ${esc(f.waktu || '')}</td>
            <td><span class="badge ${isIn ? 'badge-success' : 'badge-danger'}">${esc(f.jenis_transaksi)}</span></td>
            <td>${esc(f.metode || 'Tunai')}</td>
            <td>${esc(f.keterangan || '-')}</td>
            <td class="num fw-700 ${isIn ? 'text-success' : 'text-danger'}">${isIn ? '+' : '−'}${esc(U.formatRupiah(f.nominal))}</td>
            <td><button type="button" class="btn btn-outline-danger btn-sm" data-cf-del="${esc(f.id_kas)}">Hapus</button></td>
          </tr>`;
        }).join('') || '<tr><td colspan="6" class="empty-state">Belum ada data arus kas.</td></tr>'}
        </tbody></table></div></div>`;
    }
    if (tab === 'tutup_kasir') {
      return `
        <div class="toolbar">
          <button type="button" class="btn btn-primary" id="tk-add-btn">🔒 Tutup Kasir / Rekap Shift Baru</button>
        </div>
        ${actionBar('rep_tutup_kasir')}
        <div class="card"><div class="card-header"><h3 class="card-title">Riwayat Tutup Kasir (${state.tutupKasir.length})</h3></div>
        <div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Kasir</th><th class="num">Modal Awal</th><th class="num">Penjualan Tunai</th><th class="num">Kas Seharusnya</th><th class="num">Kas Fisik</th><th class="num">Selisih</th><th>Catatan</th></tr></thead><tbody>
        ${state.tutupKasir.map((r) => `<tr>
          <td>${esc(r.tanggal)} ${esc(r.waktu || '')}</td>
          <td>${esc(r.kasir)}</td>
          <td class="num">${esc(U.formatRupiah(r.modal_awal))}</td>
          <td class="num">${esc(U.formatRupiah(r.penjualan_tunai))}</td>
          <td class="num">${esc(U.formatRupiah(r.kas_seharusnya))}</td>
          <td class="num">${esc(U.formatRupiah(r.kas_fisik))}</td>
          <td class="num fw-700 ${Number(r.selisih) < 0 ? 'text-danger' : 'text-success'}">${esc(U.formatRupiah(r.selisih))}</td>
          <td>${esc(r.catatan || '-')}</td>
        </tr>`).join('') || '<tr><td colspan="8" class="empty-state">Belum ada riwayat tutup kasir.</td></tr>'}
        </tbody></table></div></div>`;
    }
    const totalSales = validTrx.reduce((s, t) => s + (Number(t.total_harga) || 0), 0);
    const totalOngkir = buildOngkirRows(state).reduce((s, r) => s + r.shippingFee, 0);
    const cashIn = state.cashFlows.filter((c) => String(c.jenis_transaksi).toUpperCase().includes('MASUK')).reduce((s, c) => s + (Number(c.nominal) || 0), 0);
    const cashOut = state.cashFlows.filter((c) => String(c.jenis_transaksi).toUpperCase().includes('KELUAR')).reduce((s, c) => s + (Number(c.nominal) || 0), 0);
    return `
      ${actionBar('rep_total')}
      <div class="kpi-grid">
        <div class="kpi-card kpi-primary"><span class="kpi-label">Total Penjualan</span><span class="kpi-value">${esc(U.formatRupiah(totalSales))}</span><span class="kpi-sub">${validTrx.length} transaksi</span></div>
        <div class="kpi-card kpi-warning"><span class="kpi-label">Total Ongkir</span><span class="kpi-value">${esc(U.formatRupiah(totalOngkir))}</span><span class="kpi-sub">POS + Online</span></div>
        <div class="kpi-card kpi-success"><span class="kpi-label">Kas Masuk</span><span class="kpi-value">${esc(U.formatRupiah(cashIn))}</span></div>
        <div class="kpi-card kpi-danger"><span class="kpi-label">Kas Keluar</span><span class="kpi-value">${esc(U.formatRupiah(cashOut))}</span></div>
      </div>
    `;
  }

  function openCashFlowModal(ctx, kind) {
    const { state, api, toast, openModal, closeModal, render, syncAllData } = ctx;
    const isIn = kind === 'MASUK';
    openModal(
      isIn ? 'Catat Kas Masuk' : 'Catat Kas Keluar',
      `
        <div class="field"><label for="cf-nom">Nominal (Rp) *</label><input class="input" id="cf-nom" type="number" min="1" placeholder="Contoh: 50000"></div>
        <div class="field">
          <label for="cf-method">Metode</label>
          <select class="select" id="cf-method">
            <option value="Tunai">Tunai</option>
            <option value="Transfer Bank">Transfer Bank</option>
            <option value="QRIS">QRIS</option>
            <option value="E-Wallet">E-Wallet</option>
          </select>
        </div>
        <div class="field"><label for="cf-note">Keterangan *</label><input class="input" id="cf-note" placeholder="${isIn ? 'Contoh: Modal tambahan / setoran' : 'Contoh: Beli es batu / listrik / operasional'}"></div>
      `,
      `<button type="button" class="btn btn-outline" id="cf-cancel">Batal</button><button type="button" class="btn ${isIn ? 'btn-success' : 'btn-danger'}" id="cf-save">Simpan ${isIn ? 'Kas Masuk' : 'Kas Keluar'}</button>`
    );
    document.getElementById('cf-cancel').onclick = closeModal;
    document.getElementById('cf-save').onclick = async () => {
      const nom = Math.max(0, Math.round(Number(document.getElementById('cf-nom').value) || 0));
      const note = document.getElementById('cf-note').value.trim();
      if (nom <= 0 || !note) { toast('Isi nominal & keterangan.', 'error'); return; }
      const row = {
        id_kas: U.genId('KAS'),
        tanggal: U.todayIso(),
        waktu: U.nowTime(),
        jenis_transaksi: isIn ? 'Masuk' : 'Keluar',
        metode: document.getElementById('cf-method').value,
        nominal: nom,
        keterangan: note,
        input_oleh: (state.user && (state.user.nama || state.user.username)) || 'User',
        updated_at_ms: Date.now()
      };
      try {
        await api.syncUpsert('cash_flows', [row]);
        closeModal();
        toast(`${row.jenis_transaksi} disimpan.`, 'success');
        await syncAllData({ silent: true });
        render();
      } catch (err) { toast(err.message, 'error'); }
    };
  }

  function openTutupKasirModal(ctx) {
    const { state, api, toast, openModal, closeModal, render, syncAllData } = ctx;
    const today = U.todayIso();
    const todayTrx = state.transactions.filter((t) =>
      t.tanggal === today && ['selesai', 'lunas'].includes(String(t.status || '').toLowerCase())
    );
    const salesCash = todayTrx.filter((t) => String(t.metode_bayar || '').toLowerCase().includes('tunai')).reduce((s, t) => s + (Number(t.total_harga) || 0), 0);
    const salesNonCash = todayTrx.filter((t) => !String(t.metode_bayar || '').toLowerCase().includes('tunai')).reduce((s, t) => s + (Number(t.total_harga) || 0), 0);
    const cashInToday = state.cashFlows.filter((c) => c.tanggal === today && String(c.jenis_transaksi).toUpperCase().includes('MASUK') && String(c.metode || 'Tunai').toLowerCase().includes('tunai')).reduce((s, c) => s + (Number(c.nominal) || 0), 0);
    const cashOutToday = state.cashFlows.filter((c) => c.tanggal === today && String(c.jenis_transaksi).toUpperCase().includes('KELUAR') && String(c.metode || 'Tunai').toLowerCase().includes('tunai')).reduce((s, c) => s + (Number(c.nominal) || 0), 0);

    openModal(
      'Tutup Kasir / Rekap Shift',
      `
        <div class="card mb-3" style="background:var(--surface-var);box-shadow:none">
          <div class="sum-line"><span>Transaksi Hari Ini (${esc(today)})</span><strong>${todayTrx.length}</strong></div>
          <div class="sum-line"><span>Penjualan Tunai</span><strong>${esc(U.formatRupiah(salesCash))}</strong></div>
          <div class="sum-line"><span>Penjualan Non-Tunai</span><strong>${esc(U.formatRupiah(salesNonCash))}</strong></div>
          <div class="sum-line"><span>Kas Masuk Tunai</span><strong class="text-success">+${esc(U.formatRupiah(cashInToday))}</strong></div>
          <div class="sum-line"><span>Kas Keluar Tunai</span><strong class="text-danger">−${esc(U.formatRupiah(cashOutToday))}</strong></div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label for="tk-modal">Modal Awal Kas (Rp)</label><input class="input" id="tk-modal" type="number" min="0" value="0"></div>
          <div class="field"><label for="tk-fisik">Kas Fisik di Laci (Rp)</label><input class="input" id="tk-fisik" type="number" min="0" value="${salesCash + cashInToday - cashOutToday}"></div>
        </div>
        <div class="card mb-3" style="padding:10px 14px;box-shadow:none">
          <div class="sum-line"><span>Kas Seharusnya</span><strong id="tk-exp-lbl">${esc(U.formatRupiah(salesCash + cashInToday - cashOutToday))}</strong></div>
          <div class="sum-line total"><span>Selisih (Fisik − Seharusnya)</span><span id="tk-diff-lbl">Rp 0</span></div>
        </div>
        <div class="field"><label for="tk-note">Catatan Shift (Opsional)</label><input class="input" id="tk-note" placeholder="Contoh: Shift pagi aman"></div>
      `,
      `<button type="button" class="btn btn-outline" id="tk-cancel">Batal</button><button type="button" class="btn btn-primary" id="tk-save">Simpan Tutup Kasir</button>`
    );

    const mIn = document.getElementById('tk-modal');
    const fIn = document.getElementById('tk-fisik');
    const eLbl = document.getElementById('tk-exp-lbl');
    const dLbl = document.getElementById('tk-diff-lbl');
    const recalc = () => {
      const m = Math.max(0, Math.round(Number(mIn.value) || 0));
      const f = Math.max(0, Math.round(Number(fIn.value) || 0));
      const expected = m + salesCash + cashInToday - cashOutToday;
      const diff = f - expected;
      eLbl.textContent = U.formatRupiah(expected);
      dLbl.textContent = (diff > 0 ? '+' : '') + U.formatRupiah(diff);
      dLbl.className = diff < 0 ? 'text-danger' : 'text-success';
    };
    mIn.oninput = recalc;
    fIn.oninput = recalc;
    recalc();
    document.getElementById('tk-cancel').onclick = closeModal;
    document.getElementById('tk-save').onclick = async () => {
      const modalAwal = Math.max(0, Math.round(Number(mIn.value) || 0));
      const kasFisik = Math.max(0, Math.round(Number(fIn.value) || 0));
      const kasSeharusnya = modalAwal + salesCash + cashInToday - cashOutToday;
      const row = {
        id: U.genId('TK'),
        tanggal: today,
        waktu: U.nowTime(),
        kasir: (state.user && (state.user.nama || state.user.username)) || 'Kasir',
        modal_awal: modalAwal,
        penjualan_tunai: salesCash,
        penjualan_non_tunai: salesNonCash,
        kas_masuk_tunai: cashInToday,
        kas_keluar_tunai: cashOutToday,
        kas_seharusnya: kasSeharusnya,
        kas_fisik: kasFisik,
        selisih: kasFisik - kasSeharusnya,
        total_transaksi: todayTrx.length,
        catatan: document.getElementById('tk-note').value.trim(),
        created_at_ms: Date.now()
      };
      try {
        await api.syncUpsert('tutup_kasir', [row]);
        closeModal();
        toast('Rekap Tutup Kasir berhasil disimpan.', 'success');
        await syncAllData({ silent: true });
        render();
      } catch (err) { toast(err.message, 'error'); }
    };
  }

  function renderReportsHtml(ctx) {
    const { state } = ctx;
    return `
      <div class="chip-row mb-3">
        ${REPORT_TABS.map((rt) => `
          <button class="chip ${state.reportTab === rt.key ? 'active' : ''}" data-rep-tab="${rt.key}">${esc(rt.label)}</button>
        `).join('')}
      </div>
      ${state.reportTab === 'ongkir' ? renderOngkirReportHtml(state) : renderGenericReportHtml(ctx, state.reportTab)}
    `;
  }

  function bindReportsEvents(ctx) {
    const { state, api, toast, render, syncAllData, confirmDialog, bindDebouncedSearch, buildGudangCtx } = ctx;
    document.querySelectorAll('[data-rep-tab]').forEach((c) => {
      c.onclick = () => { state.reportTab = c.getAttribute('data-rep-tab'); render(); };
    });
    const rt = state.reportTab;
    if ((rt === 'gudang' || rt === 'masa_berlaku') && window.KasirGudang) {
      window.KasirGudang.bindProdukHubEvents(buildGudangCtx());
    }
    if (rt === 'ongkir') {
      const tf = document.getElementById('ong-toggle-filter');
      if (tf) tf.onclick = () => { state.ongkirShowFilters = !state.ongkirShowFilters; render(); };
      document.querySelectorAll('[data-ong-mode]').forEach((c) => {
        c.onclick = () => { state.ongkirDateMode = c.getAttribute('data-ong-mode'); render(); };
      });
      document.querySelectorAll('[data-ong-courier]').forEach((c) => {
        c.onclick = () => {
          state.ongkirCourierChip = c.getAttribute('data-ong-courier');
          document.querySelectorAll('[data-ong-courier]').forEach((el) => el.classList.toggle('active', el === c));
          updateOngkirPartial(ctx);
        };
      });
      const sd = document.getElementById('ong-single-date');
      if (sd) sd.onchange = (e) => { state.ongkirSingleDate = e.target.value; updateOngkirPartial(ctx); };
      const stD = document.getElementById('ong-start-date');
      if (stD) stD.onchange = (e) => { state.ongkirStartDate = e.target.value; updateOngkirPartial(ctx); };
      const enD = document.getElementById('ong-end-date');
      if (enD) enD.onchange = (e) => { state.ongkirEndDate = e.target.value; updateOngkirPartial(ctx); };
      bindDebouncedSearch('ong-query-in', (val) => {
        state.ongkirCourierQuery = val;
        updateOngkirPartial(ctx);
      }, 140);
      if (EX) {
        const buildTable = () => {
          const rows = getOngkirFiltered(state);
          const tot = rows.reduce((s, r) => s + r.shippingFee, 0);
          const matrix = [['Kode', 'Sumber', 'Tanggal', 'Pelanggan', 'Kurir', 'Total Order (Rp)', 'Ongkir (Rp)']];
          rows.forEach((r) => matrix.push([r.refCode, r.source, r.date, r.customer, r.courier, r.orderTotal, r.shippingFee]));
          matrix.push(['TOTAL', '', '', '', '', '', tot]);
          return { rows, tot, matrix };
        };
        EX.bindActionBarEvents('ongkir', {
          onTemplate: () => { EX.downloadXlsx('Template_Laporan_Ongkir.xlsx', 'Ongkir', [['Kode', 'Sumber', 'Tanggal', 'Pelanggan', 'Kurir', 'Total Order (Rp)', 'Ongkir (Rp)']]); toast('Template Excel Ongkir diunduh.', 'success'); },
          onXlsx: () => { const t = buildTable(); EX.downloadXlsx(`Laporan_Ongkir_${U.todayIso()}.xlsx`, 'Ongkir', t.matrix); toast('Laporan Khusus Ongkir (.xlsx) diunduh.', 'success'); },
          onCsv: () => { const t = buildTable(); U.downloadCsv(`Laporan_Ongkir_${U.todayIso()}.csv`, t.matrix); toast('Laporan Khusus Ongkir (.csv) diunduh.', 'success'); },
          onPdf: () => {
            const t = buildTable();
            const avg = t.rows.length ? Math.round(t.tot / t.rows.length) : 0;
            EX.printFormalPdf({
              title: 'Laporan Khusus Ongkir',
              subtitle: `Filter: ${state.ongkirDateMode} • Kurir: ${state.ongkirCourierChip}`,
              store: state.store, brandLogoUrl: api.config.brandLogoUrl,
              kpis: [{ label: 'Total Ongkir', value: U.formatRupiah(t.tot) }, { label: 'Pengiriman', value: `${t.rows.length} order` }, { label: 'Rata-rata Ongkir', value: U.formatRupiah(avg) }],
              headers: ['Kode', 'Sumber', 'Tanggal', 'Pelanggan', 'Kurir', { label: 'Total Order', num: true }, { label: 'Ongkir', num: true }],
              rows: t.rows.map((r) => [r.refCode, r.source, r.date, r.customer, r.courier, U.formatRupiah(r.orderTotal), U.formatRupiah(r.shippingFee)]),
              footerRow: ['TOTAL', '', '', '', '', '', U.formatRupiah(t.tot)]
            });
          }
        });
      }
      return;
    }

    if (rt === 'arus_kas') {
      const ciBtn = document.getElementById('cf-add-in');
      if (ciBtn) ciBtn.onclick = () => openCashFlowModal(ctx, 'MASUK');
      const coBtn = document.getElementById('cf-add-out');
      if (coBtn) coBtn.onclick = () => openCashFlowModal(ctx, 'KELUAR');
      document.querySelectorAll('[data-cf-del]').forEach((b) => {
        b.onclick = async () => {
          const ok = await confirmDialog({
            title: 'Hapus Arus Kas',
            message: 'Hapus catatan arus kas ini?',
            confirmText: 'Hapus',
            danger: true
          });
          if (!ok) return;
          try { await api.syncDelete('cash_flows', [b.getAttribute('data-cf-del')]); toast('Arus kas dihapus.', 'success'); await syncAllData({ silent: true }); render(); }
          catch (err) { toast(err.message, 'error'); }
        };
      });
    }
    if (rt === 'tutup_kasir') {
      const tkBtn = document.getElementById('tk-add-btn');
      if (tkBtn) tkBtn.onclick = () => openTutupKasirModal(ctx);
    }
    if (EX && rt !== 'gudang' && rt !== 'masa_berlaku') {
      const validTrx = state.transactions.filter((t) => !['dibatalkan', 'batal', 'digabung'].includes(String(t.status || '').toLowerCase()));
      const buildGeneric = () => {
        if (rt === 'penjualan' || rt === 'terbesar') {
          const rows = rt === 'terbesar' ? [...validTrx].sort((a, b) => Number(b.total_harga) - Number(a.total_harga)) : validTrx;
          const tot = rows.reduce((s, t) => s + (Number(t.total_harga) || 0), 0);
          return { title: rt === 'terbesar' ? 'Laporan Penjualan Terbesar' : 'Laporan Transaksi Penjualan', headers: ['Kode', 'Tanggal', 'Pelanggan', 'Metode', { label: 'Total', num: true }], rows: rows.map((t) => { const d = U.parseDetailJson(t.detail_item_json); return ['#' + String(t.id_transaksi || '').slice(-8), `${t.tanggal} ${t.waktu || ''}`, d.customer || 'Umum', t.metode_bayar || '-', Number(t.total_harga) || 0]; }), pdfRows: rows.map((t) => { const d = U.parseDetailJson(t.detail_item_json); return ['#' + String(t.id_transaksi || '').slice(-8), `${t.tanggal} ${t.waktu || ''}`, d.customer || 'Umum', t.metode_bayar || '-', U.formatRupiah(t.total_harga)]; }), foot: ['TOTAL', '', '', '', U.formatRupiah(tot)] };
        }
        if (rt === 'bulanan') {
          const m = {}; validTrx.forEach((t) => { const ym = String(t.tanggal || '').slice(0, 7) || 'Lainnya'; if (!m[ym]) m[ym] = { ym, count: 0, total: 0 }; m[ym].count++; m[ym].total += Number(t.total_harga) || 0; });
          const arr = Object.values(m).sort((a, b) => b.ym.localeCompare(a.ym));
          return { title: 'Laporan Omzet Per Bulan', headers: ['Bulan', { label: 'Transaksi', num: true }, { label: 'Omzet', num: true }], rows: arr.map((r) => [r.ym, r.count, r.total]), pdfRows: arr.map((r) => [r.ym, r.count, U.formatRupiah(r.total)]) };
        }
        if (rt === 'terlaris' || rt === 'terjual') {
          const m = {}; validTrx.forEach((t) => { (U.parseDetailJson(t.detail_item_json).items || []).forEach((it) => { const n = it.namaProduk || it.item_name || 'Produk'; if (!m[n]) m[n] = { n, qty: 0, tot: 0 }; const q = Number(it.qty) || 1; m[n].qty += q; m[n].tot += q * (Number(it.hargaJual || it.unit_price) || 0); }); });
          const arr = Object.values(m).sort((a, b) => rt === 'terlaris' ? b.qty - a.qty : b.tot - a.tot);
          return { title: rt === 'terlaris' ? 'Laporan Produk Terlaris' : 'Laporan Produk Terjual', headers: ['Produk', { label: 'Qty', num: true }, { label: 'Omzet', num: true }], rows: arr.map((r) => [r.n, r.qty, r.tot]), pdfRows: arr.map((r) => [r.n, r.qty, U.formatRupiah(r.tot)]) };
        }
        if (rt === 'pelanggan') {
          const arr = [...state.customers].sort((a, b) => (Number(b.total_belanja) || 0) - (Number(a.total_belanja) || 0));
          return { title: 'Laporan Transaksi Pelanggan', headers: ['Pelanggan', 'No. WA', { label: 'Transaksi', num: true }, { label: 'Total Belanja', num: true }, { label: 'Hutang', num: true }], rows: arr.map((c) => [c.nama, c.no_telepon || '-', Number(c.total_transaksi) || 0, Number(c.total_belanja) || 0, Number(c.total_hutang) || 0]), pdfRows: arr.map((c) => [c.nama, c.no_telepon || '-', Number(c.total_transaksi) || 0, U.formatRupiah(c.total_belanja), U.formatRupiah(c.total_hutang)]) };
        }
        if (rt === 'riwayat_stok') {
          return { title: 'Laporan Riwayat Stok', headers: ['Tanggal', 'Produk', 'Jenis', 'Supplier', { label: 'Perubahan', num: true }, { label: 'Stok Akhir', num: true }], rows: state.stockMovements.map((m) => [m.tanggal, m.nama_produk, m.jenis, m.supplier_nama || '-', Number(m.qty_perubahan) || 0, Number(m.stok_sesudah) || 0]), pdfRows: state.stockMovements.map((m) => [m.tanggal, m.nama_produk, m.jenis, m.supplier_nama || '-', m.qty_perubahan, m.stok_sesudah]) };
        }
        if (rt === 'arus_kas') {
          return { title: 'Laporan Arus Kas', headers: ['Tanggal', 'Jenis', 'Metode', 'Keterangan', { label: 'Nominal', num: true }], rows: state.cashFlows.map((f) => [f.tanggal, f.jenis_transaksi, f.metode || 'Tunai', f.keterangan || '-', Number(f.nominal) || 0]), pdfRows: state.cashFlows.map((f) => [f.tanggal, f.jenis_transaksi, f.metode || 'Tunai', f.keterangan || '-', U.formatRupiah(f.nominal)]) };
        }
        if (rt === 'tutup_kasir') {
          return { title: 'Laporan Tutup Kasir', headers: ['Tanggal', 'Kasir', { label: 'Modal Awal', num: true }, { label: 'Kas Seharusnya', num: true }, { label: 'Kas Fisik', num: true }, { label: 'Selisih', num: true }], rows: state.tutupKasir.map((r) => [r.tanggal, r.kasir, Number(r.modal_awal) || 0, Number(r.kas_seharusnya) || 0, Number(r.kas_fisik) || 0, Number(r.selisih) || 0]), pdfRows: state.tutupKasir.map((r) => [r.tanggal, r.kasir, U.formatRupiah(r.modal_awal), U.formatRupiah(r.kas_seharusnya), U.formatRupiah(r.kas_fisik), U.formatRupiah(r.selisih)]) };
        }
        const totalSales = validTrx.reduce((s, t) => s + (Number(t.total_harga) || 0), 0);
        const totalOngkir = buildOngkirRows(state).reduce((s, r) => s + r.shippingFee, 0);
        const cashIn = state.cashFlows.filter((c) => String(c.jenis_transaksi).toUpperCase().includes('MASUK')).reduce((s, c) => s + (Number(c.nominal) || 0), 0);
        const cashOut = state.cashFlows.filter((c) => String(c.jenis_transaksi).toUpperCase().includes('KELUAR')).reduce((s, c) => s + (Number(c.nominal) || 0), 0);
        return { title: 'Laporan Total Ringkasan', headers: ['Komponen', { label: 'Nilai', num: true }], rows: [['Total Penjualan', totalSales], ['Total Ongkir', totalOngkir], ['Kas Masuk', cashIn], ['Kas Keluar', cashOut]], pdfRows: [['Total Penjualan', U.formatRupiah(totalSales)], ['Total Ongkir', U.formatRupiah(totalOngkir)], ['Kas Masuk', U.formatRupiah(cashIn)], ['Kas Keluar', U.formatRupiah(cashOut)]] };
      };
      EX.bindActionBarEvents('rep_' + rt, {
        onTemplate: () => { const g = buildGeneric(); EX.downloadXlsx(`Template_${rt}.xlsx`, rt, [g.headers.map((h) => typeof h === 'string' ? h : h.label)]); toast(`Template ${rt}.xlsx diunduh.`, 'success'); },
        onXlsx: () => { const g = buildGeneric(); EX.downloadXlsx(`Laporan_${rt}_${U.todayIso()}.xlsx`, rt, [g.headers.map((h) => typeof h === 'string' ? h : h.label), ...g.rows]); toast(`Ekspor ${rt}.xlsx berhasil.`, 'success'); },
        onCsv: () => { const g = buildGeneric(); U.downloadCsv(`Laporan_${rt}_${U.todayIso()}.csv`, [g.headers.map((h) => typeof h === 'string' ? h : h.label), ...g.rows]); toast(`Ekspor ${rt}.csv berhasil.`, 'success'); },
        onPdf: () => { const g = buildGeneric(); EX.printFormalPdf({ title: g.title, store: state.store, brandLogoUrl: api.config.brandLogoUrl, headers: g.headers, rows: g.pdfRows, footerRow: g.foot || null }); }
      });
    }
  }

  window.KasirReports = {
    REPORT_TABS,
    buildOngkirRows,
    getOngkirFiltered,
    renderOngkirBodyHtml,
    updateOngkirPartial,
    renderOngkirReportHtml,
    renderGenericReportHtml,
    openCashFlowModal,
    openTutupKasirModal,
    renderReportsHtml,
    bindReportsEvents
  };
})();
