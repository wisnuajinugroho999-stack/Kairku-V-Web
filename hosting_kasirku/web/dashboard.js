/**
 * Kasir KU Web — Dashboard Lengkap (Paritas Persis dengan DashboardScreen.kt Android)
 * Berisi:
 *  - Kartu Total Saldo Utama & Saldo Hari Ini (gradient biru, Tunai/Non-Tunai, Sembunyikan Saldo, Sync, Rincian Role)
 *  - Baris Aksi 1 baris: Kas Masuk | Tutup Kasir | Kas Keluar
 *  - Menu Akses Cepat (grid 2x2, highlight teal->sky UTAMA pada POS, badge & subjudul live)
 *  - Grafik Tren Penjualan (7 Hari / 6 Bulan): Batang Penjualan & Keluar + Garis Tren Hijau Halus + Interaktif Tap
 *  - Modal Rekapitulasi Saldo per Role (TOTAL / TUNAI / NON_TUNAI)
 */
(function (global) {
  'use strict';

  const U = global.KasirUtil;
  const esc = U.esc;

  const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function isCompletedStatus(st) {
    const s = String(st || '').trim().toLowerCase();
    return s === 'selesai' || s === 'lunas';
  }

  function isCashInType(jenis) {
    return String(jenis || '').toUpperCase().includes('MASUK');
  }

  function isCashOutType(jenis) {
    return String(jenis || '').toUpperCase().includes('KELUAR');
  }

  function isTunaiMethod(method) {
    return String(method || '').trim().toLowerCase().startsWith('tunai');
  }

  function parseSplits(trx) {
    const det = U.parseDetailJson(trx.detail_item_json);
    const list = det && (det.splitPayments || det.split_payments);
    if (!Array.isArray(list)) return [];
    return list
      .map((p) => ({
        method: String(p.method || p.metode || '').trim(),
        amount: Math.max(0, Math.round(Number(p.amount ?? p.nominal ?? 0) || 0))
      }))
      .filter((p) => p.amount > 0);
  }

  // Paritas persis ReportViewModel.computeSummary
  function computeSummary(transactions, cashFlows) {
    const completed = (transactions || []).filter((t) => isCompletedStatus(t.status));
    let tunaiPenjualan = 0;
    let nonTunaiPenjualan = 0;
    let pemasukanPenjualan = 0;

    for (const trx of completed) {
      const total = Math.round(Number(trx.total_harga) || 0);
      pemasukanPenjualan += total;
      const splits = parseSplits(trx);
      if (splits.length > 0) {
        for (const sp of splits) {
          if (isTunaiMethod(sp.method)) tunaiPenjualan += sp.amount;
          else nonTunaiPenjualan += sp.amount;
        }
      } else if (isTunaiMethod(trx.metode_bayar)) {
        tunaiPenjualan += total;
      } else {
        nonTunaiPenjualan += total;
      }
    }

    let tunaiMasuk = 0, nonTunaiMasuk = 0, tunaiKeluar = 0, nonTunaiKeluar = 0;
    for (const cf of (cashFlows || [])) {
      const nom = Math.round(Number(cf.nominal) || 0);
      const tunai = isTunaiMethod(cf.metode);
      if (isCashInType(cf.jenis_transaksi)) {
        if (tunai) tunaiMasuk += nom; else nonTunaiMasuk += nom;
      } else if (isCashOutType(cf.jenis_transaksi)) {
        if (tunai) tunaiKeluar += nom; else nonTunaiKeluar += nom;
      }
    }

    const saldoTunai = tunaiPenjualan + tunaiMasuk - tunaiKeluar;
    const saldoNonTunai = nonTunaiPenjualan + nonTunaiMasuk - nonTunaiKeluar;
    return {
      totalSaldo: saldoTunai + saldoNonTunai,
      saldoTunai,
      saldoNonTunai,
      pemasukanPenjualan,
      totalMasukLain: tunaiMasuk + nonTunaiMasuk,
      totalKeluar: tunaiKeluar + nonTunaiKeluar,
      totalTransaksiSelesai: completed.length
    };
  }

  // Paritas persis DashboardScreen.kt computeRoleBreakdowns
  function computeRoleBreakdowns(users, transactions, cashFlows) {
    const byKey = new Map();
    const roleByName = new Map();
    let kasirIdx = 1;

    (users || []).forEach((u) => {
      const r = String(u.role || '').toLowerCase();
      const isOwner = r === 'owner' || r === 'admin';
      const roleTag = isOwner ? 'Owner' : `Karyawan ${kasirIdx++}`;
      const name = String(u.nama || u.username || 'User').trim();
      const key = name.toLowerCase();
      roleByName.set(key, roleTag);
      byKey.set(key, {
        displayName: name,
        roleLabel: roleTag,
        salesTunai: 0, salesNonTunai: 0,
        cashInTunai: 0, cashInNonTunai: 0,
        cashOutTunai: 0, cashOutNonTunai: 0,
        trxCount: 0
      });
    });

    const getOrCreate = (actor) => {
      const clean = String(actor || '').trim() || 'Karyawan';
      const key = clean.toLowerCase();
      if (!byKey.has(key)) {
        const guessed = key.includes('owner') ? 'Owner' : (roleByName.get(key) || 'Karyawan');
        byKey.set(key, {
          displayName: clean, roleLabel: guessed,
          salesTunai: 0, salesNonTunai: 0,
          cashInTunai: 0, cashInNonTunai: 0,
          cashOutTunai: 0, cashOutNonTunai: 0,
          trxCount: 0
        });
      }
      return byKey.get(key);
    };

    (transactions || []).filter((t) => isCompletedStatus(t.status)).forEach((trx) => {
      const acc = getOrCreate(trx.kasir);
      acc.trxCount += 1;
      const splits = parseSplits(trx);
      if (splits.length > 0) {
        for (const sp of splits) {
          if (isTunaiMethod(sp.method)) acc.salesTunai += sp.amount;
          else acc.salesNonTunai += sp.amount;
        }
      } else if (isTunaiMethod(trx.metode_bayar)) {
        acc.salesTunai += Math.round(Number(trx.total_harga) || 0);
      } else {
        acc.salesNonTunai += Math.round(Number(trx.total_harga) || 0);
      }
    });

    (cashFlows || []).forEach((cf) => {
      const acc = getOrCreate(cf.input_oleh);
      const nom = Math.round(Number(cf.nominal) || 0);
      const masuk = isCashInType(cf.jenis_transaksi);
      const tunai = isTunaiMethod(cf.metode);
      if (masuk && tunai) acc.cashInTunai += nom;
      else if (masuk && !tunai) acc.cashInNonTunai += nom;
      else if (!masuk && tunai) acc.cashOutTunai += nom;
      else acc.cashOutNonTunai += nom;
    });

    return Array.from(byKey.values()).map((it) => {
      const netTunai = it.salesTunai + it.cashInTunai - it.cashOutTunai;
      const netNonTunai = it.salesNonTunai + it.cashInNonTunai - it.cashOutNonTunai;
      return Object.assign({}, it, { netTunai, netNonTunai, netTotal: netTunai + netNonTunai });
    }).sort((a, b) => {
      const ao = a.roleLabel === 'Owner' ? 1 : 0;
      const bo = b.roleLabel === 'Owner' ? 1 : 0;
      if (bo !== ao) return bo - ao;
      return b.netTotal - a.netTotal;
    });
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  // Paritas persis DashboardScreen.kt buildTrendPoints
  function buildTrendPoints(transactions, cashFlows, mode) {
    const completed = (transactions || []).filter((t) => isCompletedStatus(t.status));
    const expenses = (cashFlows || []).filter((c) => isCashOutType(c.jenis_transaksi));
    const now = new Date();
    const out = [];

    if (mode === 'MONTHLY_6') {
      const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      for (let i = 0; i < 6; i++) {
        const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
        const key = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
        const label = MONTHS_ID[d.getMonth()];
        const salesAmount = completed
          .filter((t) => String(t.tanggal || '').slice(0, 7) === key)
          .reduce((s, t) => s + (Math.round(Number(t.total_harga) || 0)), 0);
        const expenseAmount = expenses
          .filter((c) => String(c.tanggal || '').slice(0, 7) === key)
          .reduce((s, c) => s + (Math.round(Number(c.nominal) || 0)), 0);
        out.push({ key, label, salesAmount, expenseAmount });
      }
    } else {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      for (let i = 0; i < 7; i++) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        const key = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
        const label = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
        const salesAmount = completed
          .filter((t) => String(t.tanggal || '').slice(0, 10) === key)
          .reduce((s, t) => s + (Math.round(Number(t.total_harga) || 0)), 0);
        const expenseAmount = expenses
          .filter((c) => String(c.tanggal || '').slice(0, 10) === key)
          .reduce((s, c) => s + (Math.round(Number(c.nominal) || 0)), 0);
        out.push({ key, label, salesAmount, expenseAmount });
      }
    }
    return out;
  }

  function formatMask(show, val) {
    return show ? U.formatRupiah(val) : 'Rp ••••';
  }

  function renderInlineCashBox(tunaiText, nonTunaiText, scope) {
    return `
      <div class="dk-cashbox">
        <button type="button" class="dk-cashrow" data-role-breakdown="TUNAI" data-scope="${scope}" title="Rekap Tunai per Role">
          <span class="dk-cashlbl">💵 Tunai</span>
          <span class="dk-cashval">${esc(tunaiText)}</span>
        </button>
        <div class="dk-cashdiv"></div>
        <button type="button" class="dk-cashrow" data-role-breakdown="NON_TUNAI" data-scope="${scope}" title="Rekap Non-Tunai per Role">
          <span class="dk-cashlbl">💳 Non-Tunai</span>
          <span class="dk-cashval">${esc(nonTunaiText)}</span>
        </button>
      </div>
    `;
  }

  function renderSaldoCardHtml(state, summary, todaySummary) {
    const show = state.dashShowSaldo !== false;
    const totalVal = show ? U.formatRupiah(summary.totalSaldo) : 'Rp •••••••';
    const todayVal = show ? U.formatRupiah(todaySummary.totalSaldo) : 'Rp •••••••';

    return `
      <div class="dk-saldo-card" id="dk-saldo-card" role="button" tabindex="0" aria-label="Total Saldo Utama, klik untuk Rincian Role">
        <div class="dk-saldo-head">
          <div class="dk-saldo-title-row">
            <span class="dk-saldo-ico">👛</span>
            <span class="dk-saldo-title">Total Saldo Utama</span>
          </div>
          <div class="dk-saldo-actions">
            <button type="button" class="dk-pill-btn" data-role-breakdown="TOTAL">👆 Rincian Role</button>
            <button type="button" class="dk-ico-btn" id="dk-toggle-privacy" title="${show ? 'Sembunyikan Saldo' : 'Tampilkan Saldo'}" aria-label="${show ? 'Sembunyikan Saldo' : 'Tampilkan Saldo'}">
              ${show ? '👁️' : '🙈'}
            </button>
            <button type="button" class="dk-ico-btn" id="dash-sync-btn" title="Sinkronkan Database" aria-label="Sinkronkan Database">↻</button>
          </div>
        </div>

        <div class="dk-saldo-main-row">
          <div class="dk-saldo-amount ${totalVal.length > 14 ? 'compact' : ''}">${esc(totalVal)}</div>
          ${renderInlineCashBox(formatMask(show, summary.saldoTunai), formatMask(show, summary.saldoNonTunai), 'total')}
        </div>

        <div class="dk-saldo-divider"></div>

        <div class="dk-saldo-today-lbl">📅 Saldo Hari Ini</div>
        <div class="dk-saldo-main-row">
          <div class="dk-saldo-amount ${todayVal.length > 14 ? 'compact' : ''}">${esc(todayVal)}</div>
          ${renderInlineCashBox(formatMask(show, todaySummary.saldoTunai), formatMask(show, todaySummary.saldoNonTunai), 'today')}
        </div>
      </div>
    `;
  }

  function renderActionRowHtml() {
    return `
      <div class="dk-action-row">
        <button type="button" class="dk-act-btn dk-act-in" id="dk-cash-in-btn">
          <span>↓</span><span>Kas Masuk</span>
        </button>
        <button type="button" class="dk-act-btn dk-act-close" id="dk-tutup-kasir-btn">
          <span>🔒</span><span>Tutup Kasir</span>
        </button>
        <button type="button" class="dk-act-btn dk-act-out" id="dk-cash-out-btn">
          <span>↑</span><span>Kas Keluar</span>
        </button>
      </div>
    `;
  }

  function buildQuickSpec(key, ctx) {
    const { state, summary, activeOrders } = ctx;
    const pendingPos = (state.transactions || []).filter((t) => {
      const s = String(t.status || '').toLowerCase();
      return s === 'pending' || s === 'hutang';
    }).length;
    const pendingCount = pendingPos + activeOrders;
    const criticalStock = (state.products || []).filter((p) => {
      const s = Number(p.stok) || 0;
      return s >= 0 && s <= 5;
    }).length;
    const totalUnit = (state.products || []).reduce((s, p) => {
      const st = Number(p.stok) || 0;
      return st >= 0 && st < 999999 ? s + st : s;
    }, 0);
    const activeDisc = (state.productDiscounts || []).filter((d) => d.active && Number(d.discount_value) > 0).length;
    const cashierCount = (state.users || []).filter((u) => !['owner', 'admin'].includes(String(u.role || '').toLowerCase())).length;

    const specs = {
      pos: { title: 'Transaksi (POS)', sub: 'Kasir cepat & bayar', icon: '🛒', bg: 'rgba(255,255,255,0.22)', fg: '#FFFFFF', badge: null, highlight: true },
      products: { title: 'Produk', sub: `${U.formatNumber(state.products.length)} produk tersimpan`, icon: '📦', bg: 'var(--success-bg)', fg: 'var(--success)', badge: null },
      orders: { title: 'Pesanan', sub: pendingCount > 0 ? `${U.formatNumber(pendingCount)} perlu dicek` : 'Online, open bill & hutang', icon: '🧾', bg: 'var(--warning-bg)', fg: 'var(--warning)', badge: pendingCount > 0 ? String(pendingCount) : null },
      history: { title: 'Riwayat', sub: `${U.formatNumber(summary.totalTransaksiSelesai)} transaksi selesai`, icon: '🕒', bg: '#E0E7FF', fg: '#4338CA', badge: null },
      gudang: { title: 'Gudang', sub: `${U.formatNumber(totalUnit)} unit stok`, icon: '🏭', bg: 'var(--teal-bg)', fg: 'var(--teal)', badge: criticalStock > 0 ? String(criticalStock) : null },
      diskon: { title: 'Diskon', sub: 'Promo & diskon barang', icon: '🏷️', bg: 'var(--danger-bg)', fg: 'var(--danger)', badge: activeDisc > 0 ? String(activeDisc) : null },
      customers: { title: 'Pelanggan', sub: `${U.formatNumber(state.customers.length)} pelanggan`, icon: '👥', bg: '#F3E8FF', fg: '#7E22CE', badge: null },
      employees: { title: 'Karyawan', sub: `${U.formatNumber(cashierCount)} akun kasir`, icon: '🧑‍💼', bg: 'var(--primary-container)', fg: 'var(--primary)', badge: null },
      reports: { title: 'Laporan', sub: 'Laba rugi, ongkir & kas', icon: '📊', bg: '#DCFCE7', fg: '#15803D', badge: null },
      tambahan: { title: 'Tambahan', sub: 'QR, Menu Web, Voucher, Retur', icon: '🧩', bg: '#FEF3C7', fg: '#B45309', badge: null },
      settings: { title: 'Pengaturan', sub: 'Profil toko, pajak & tema', icon: '⚙️', bg: '#FCE7F3', fg: '#BE185D', badge: null }
    };
    return specs[key] || { title: key, sub: 'Buka menu', icon: '⚡', bg: 'var(--primary-container)', fg: 'var(--primary)', badge: null };
  }

  function renderQuickAccessHtml(ctx) {
    const saved = global.KasirTambahan ? global.KasirTambahan.getSavedQuickKeys() : ['pos', 'orders', 'products', 'reports'];
    const keys = (Array.isArray(saved) && saved.length > 0 ? saved : ['pos', 'orders', 'products', 'reports']).slice(0, 6);

    return `
      <div class="dk-qa-wrap">
        <div class="dk-qa-head">
          <div class="dk-qa-title">Menu Akses Cepat</div>
          <div class="row" style="gap:8px">
            <span class="text-muted">${keys.length} Menu</span>
            <button type="button" class="dk-link-btn" data-go="quick_access">Atur</button>
          </div>
        </div>
        <div class="dk-qa-grid">
          ${keys.map((key) => {
            const sp = buildQuickSpec(key, ctx);
            return `
              <button type="button" class="dk-qa-tile ${sp.highlight ? 'is-pos' : ''}" data-go="${esc(key)}">
                <div class="dk-qa-top">
                  <div class="dk-qa-ico" style="background:${sp.bg};color:${sp.fg}">${sp.icon}</div>
                  ${sp.badge ? `<span class="dk-qa-badge">${esc(sp.badge)}</span>`
                    : sp.highlight ? `<span class="dk-qa-main-pill">UTAMA</span>` : ''}
                </div>
                <div class="dk-qa-name">${esc(sp.title)}</div>
                <div class="dk-qa-sub">${esc(sp.sub)}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderTrendChartHtml(state) {
    const mode = state.dashChartMode === 'MONTHLY_6' ? 'MONTHLY_6' : 'DAILY_7';
    const points = buildTrendPoints(state.transactions, state.cashFlows, mode);
    const maxAmount = Math.max(1, ...points.map((p) => Math.max(p.salesAmount, p.expenseAmount)));
    let selIdx = Number.isInteger(state.dashChartSelIdx) ? state.dashChartSelIdx : (points.length - 1);
    if (selIdx < 0 || selIdx >= points.length) selIdx = Math.max(0, points.length - 1);
    const selPt = points[selIdx];

    const totalSalesPeriod = points.reduce((s, p) => s + p.salesAmount, 0);
    const totalExpensePeriod = points.reduce((s, p) => s + p.expenseAmount, 0);

    // SVG coordinate space (responsive viewBox!)
    const W = 640, H = 190, leftPad = 14, rightPad = 14, topPad = 18, bottomPad = 12;
    const chartW = W - leftPad - rightPad;
    const chartH = H - topPad - bottomPad;
    const slotW = points.length > 0 ? chartW / points.length : chartW;
    const barW = Math.min(34, Math.max(14, slotW * 0.30));

    const gridLines = [0, 1, 2, 3].map((g) => {
      const y = (topPad + chartH * (g / 3)).toFixed(1);
      return `<line x1="${leftPad}" y1="${y}" x2="${W - rightPad}" y2="${y}" class="dk-chart-grid" stroke-dasharray="6 5" stroke-width="1"/>`;
    }).join('');

    const salesPts = [];
    const barsSvg = points.map((pt, idx) => {
      const cx = leftPad + slotW * idx + slotW / 2;
      const salesRatio = Math.min(1, Math.max(0, pt.salesAmount / maxAmount));
      const expRatio = Math.min(1, Math.max(0, pt.expenseAmount / maxAmount));
      const salesH = Math.max(pt.salesAmount > 0 ? 6 : 2.5, chartH * salesRatio);
      const expH = pt.expenseAmount > 0 ? Math.max(6, chartH * expRatio) : 0;
      const salesY = topPad + chartH - salesH;
      const expY = topPad + chartH - expH;
      const salesX = expH > 0 ? cx - barW - 2 : cx - barW / 2;
      const isSel = idx === selIdx;

      salesPts.push({ x: cx, y: salesY, active: isSel });

      return `
        <g class="dk-chart-slot" data-chart-idx="${idx}" style="cursor:pointer">
          <rect x="${(cx - slotW / 2).toFixed(1)}" y="0" width="${slotW.toFixed(1)}" height="${H}" fill="transparent"/>
          ${isSel ? `<rect x="${(cx - slotW * 0.42).toFixed(1)}" y="${(topPad - 6).toFixed(1)}" width="${(slotW * 0.84).toFixed(1)}" height="${(chartH + 12).toFixed(1)}" rx="10" class="dk-chart-sel-bg"/>` : ''}
          <rect x="${salesX.toFixed(1)}" y="${salesY.toFixed(1)}" width="${barW.toFixed(1)}" height="${salesH.toFixed(1)}" rx="6" fill="url(#dkSalesGrad)"/>
          ${expH > 0 ? `<rect x="${(cx + 2).toFixed(1)}" y="${expY.toFixed(1)}" width="${(barW * 0.78).toFixed(1)}" height="${expH.toFixed(1)}" rx="5" fill="rgba(220,38,38,0.85)"/>` : ''}
        </g>
      `;
    }).join('');

    // Smooth cubic bezier line across sales bar tops
    let pathD = '';
    if (salesPts.length >= 2) {
      pathD = `M ${salesPts[0].x.toFixed(1)} ${salesPts[0].y.toFixed(1)}`;
      for (let i = 1; i < salesPts.length; i++) {
        const prev = salesPts[i - 1];
        const curr = salesPts[i];
        const midX = ((prev.x + curr.x) / 2).toFixed(1);
        pathD += ` C ${midX} ${prev.y.toFixed(1)}, ${midX} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      }
    }
    const lineSvg = pathD ? `<path d="${pathD}" fill="none" stroke="#16A34A" stroke-width="2.6" stroke-linecap="round" style="pointer-events:none"/>` : '';
    const dotsSvg = salesPts.map((pt) => `
      <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${pt.active ? 6 : 4.2}" fill="#FFFFFF" style="pointer-events:none"/>
      <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${pt.active ? 4 : 2.8}" fill="${pt.active ? '#1E40AF' : '#16A34A'}" style="pointer-events:none"/>
    `).join('');

    return `
      <div class="dk-chart-card">
        <div class="dk-chart-head">
          <div class="dk-chart-title-group">
            <div class="dk-chart-ico">📊</div>
            <div>
              <div class="dk-chart-title">Grafik Tren Penjualan</div>
              <div class="dk-chart-sub">${mode === 'DAILY_7' ? '7 Hari Terakhir' : '6 Bulan Terakhir'}</div>
            </div>
          </div>
          <div class="dk-chart-chips">
            <button type="button" class="chip ${mode === 'DAILY_7' ? 'active' : ''}" data-chart-mode="DAILY_7">7 Hari</button>
            <button type="button" class="chip ${mode === 'MONTHLY_6' ? 'active' : ''}" data-chart-mode="MONTHLY_6">6 Bulan</button>
          </div>
        </div>

        ${selPt ? `
          <div class="dk-chart-selected">
            <span class="dk-sel-period">Periode ${esc(selPt.label)}</span>
            <div class="dk-sel-metrics">
              <span class="text-primary fw-700">Masuk: ${esc(U.formatRupiah(selPt.salesAmount))}</span>
              <span class="text-danger fw-700">Keluar: ${esc(U.formatRupiah(selPt.expenseAmount))}</span>
            </div>
          </div>
        ` : ''}

        <div class="dk-chart-svg-wrap">
          <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" class="dk-chart-svg" role="img" aria-label="Grafik Tren Penjualan dan Pengeluaran">
            <defs>
              <linearGradient id="dkSalesGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#1D4ED8"/>
                <stop offset="100%" stop-color="#1D4ED8" stop-opacity="0.72"/>
              </linearGradient>
            </defs>
            ${gridLines}
            ${barsSvg}
            ${lineSvg}
            ${dotsSvg}
          </svg>
        </div>

        <div class="dk-chart-xlabels">
          ${points.map((pt, idx) => `
            <button type="button" class="dk-xlabel ${idx === selIdx ? 'active' : ''}" data-chart-idx="${idx}">${esc(pt.label)}</button>
          `).join('')}
        </div>

        <div class="dk-chart-divider"></div>
        <div class="dk-chart-legend">
          <div class="dk-legend-item"><span class="dk-dot" style="background:#1D4ED8"></span><span>Penjualan (${esc(U.formatRupiah(totalSalesPeriod))})</span></div>
          <div class="dk-legend-item"><span class="dk-dot" style="background:#DC2626"></span><span>Keluar (${esc(U.formatRupiah(totalExpensePeriod))})</span></div>
          <div class="dk-legend-item"><span class="dk-dot" style="background:#16A34A"></span><span>Garis Tren</span></div>
        </div>
      </div>
    `;
  }

  function renderDashboardHtml(ctx) {
    const { state, activeOrders } = ctx;
    const today = U.todayIso();
    const summary = computeSummary(state.transactions, state.cashFlows);
    const todaySummary = computeSummary(
      (state.transactions || []).filter((t) => String(t.tanggal || '').slice(0, 10) === today),
      (state.cashFlows || []).filter((c) => String(c.tanggal || '').slice(0, 10) === today)
    );
    const lowStock = (state.products || []).filter((p) => {
      const s = Number(p.stok) || 0;
      return s >= 0 && s <= 5;
    });

    const fullCtx = Object.assign({}, ctx, { summary, todaySummary });

    return `
      ${activeOrders > 0 ? `
        <div class="alert-banner">
          <span>🔔 Ada <strong>${activeOrders}</strong> pesanan online aktif menunggu tindakan.</span>
          <button type="button" class="btn btn-warning btn-sm" data-go="orders">Buka Pesanan Online</button>
        </div>
      ` : ''}
      ${lowStock.length > 0 ? `
        <div class="alert-banner danger">
          <span>⚠️ <strong>${lowStock.length}</strong> produk memiliki stok menipis (&le; 5).</span>
          <button type="button" class="btn btn-danger btn-sm" data-go="gudang">Cek Stok Gudang</button>
        </div>
      ` : ''}

      <div class="dk-top-grid">
        <div class="dk-left-col">
          ${renderSaldoCardHtml(state, summary, todaySummary)}
          ${renderActionRowHtml()}
        </div>
        <div class="dk-right-col">
          ${renderQuickAccessHtml(fullCtx)}
        </div>
      </div>

      ${renderTrendChartHtml(state)}

      <div class="card mt-3">
        <div class="card-header">
          <div>
            <h2 class="card-title">Transaksi Terbaru</h2>
            <p class="card-sub">8 transaksi terakhir dari database pusat</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-go="history">Lihat Semua</button>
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
                    <td><span class="badge ${isCompletedStatus(t.status) ? 'badge-success' : 'badge-warning'}">${esc(t.status || 'Selesai')}</span></td>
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

  function openRoleBreakdownModal(ctx, type) {
    const { state, openModal, closeModal } = ctx;
    const titles = {
      TOTAL: 'Rekap Total Saldo per Role',
      TUNAI: 'Rekap Uang Tunai (Cash) per Role',
      NON_TUNAI: 'Rekap Non-Tunai (QRIS/TF) per Role'
    };
    const rows = computeRoleBreakdowns(state.users, state.transactions, state.cashFlows);
    const grandTotal = rows.reduce((s, r) => s + (type === 'TUNAI' ? r.netTunai : type === 'NON_TUNAI' ? r.netNonTunai : r.netTotal), 0);

    const bodyHtml = `
      <div class="card mb-3" style="background:var(--primary-container);border-color:transparent;box-shadow:none">
        <div class="row-between">
          <span class="fw-700" style="color:var(--on-primary-container)">Total Keseluruhan</span>
          <strong style="font-size:20px;color:var(--on-primary-container)">${esc(U.formatRupiah(grandTotal))}</strong>
        </div>
      </div>
      ${rows.length === 0 ? `<div class="empty-state">Belum ada transaksi atau catatan arus kas per role.</div>` : `
        <div class="stack">
          ${rows.map((r) => {
            const nom = type === 'TUNAI' ? r.netTunai : type === 'NON_TUNAI' ? r.netNonTunai : r.netTotal;
            return `
              <div class="card" style="padding:12px 14px;background:var(--bg);box-shadow:none">
                <div class="row-between">
                  <div class="row" style="gap:10px">
                    <div class="dk-role-avatar">👤</div>
                    <div>
                      <div class="fw-700">${esc(r.displayName)}</div>
                      <div class="text-muted">${esc(r.roleLabel)} • ${U.formatNumber(r.trxCount)} transaksi selesai</div>
                    </div>
                  </div>
                  <strong style="font-size:15px" class="${nom >= 0 ? 'text-primary' : 'text-danger'}">${esc(U.formatRupiah(nom))}</strong>
                </div>
                ${type === 'TOTAL' ? `
                  <div class="row-between mt-2" style="padding-top:8px;border-top:1px solid var(--border);font-size:12px">
                    <span class="text-success fw-700">Tunai: ${esc(U.formatRupiah(r.netTunai))}</span>
                    <span class="text-primary fw-700">Non-Tunai: ${esc(U.formatRupiah(r.netNonTunai))}</span>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `}
    `;

    openModal(titles[type] || titles.TOTAL, bodyHtml, `<button type="button" class="btn btn-outline" id="rb-close-btn">Tutup</button>`, true);
    const closeBtn = document.getElementById('rb-close-btn');
    if (closeBtn) closeBtn.onclick = closeModal;
  }

  function bindDashboardEvents(ctx) {
    const { state, render, syncAllData, openCashFlowModal, openTutupKasirModal } = ctx;

    const privBtn = document.getElementById('dk-toggle-privacy');
    if (privBtn) privBtn.onclick = (e) => {
      e.stopPropagation();
      state.dashShowSaldo = state.dashShowSaldo === false;
      render();
    };

    const syncBtn = document.getElementById('dash-sync-btn');
    if (syncBtn) syncBtn.onclick = (e) => {
      e.stopPropagation();
      syncAllData({ showToast: true });
    };

    document.querySelectorAll('[data-role-breakdown]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        openRoleBreakdownModal(ctx, btn.getAttribute('data-role-breakdown') || 'TOTAL');
      };
    });

    const saldoCard = document.getElementById('dk-saldo-card');
    if (saldoCard) {
      saldoCard.onclick = () => openRoleBreakdownModal(ctx, 'TOTAL');
    }

    const ciBtn = document.getElementById('dk-cash-in-btn');
    if (ciBtn && openCashFlowModal) ciBtn.onclick = () => openCashFlowModal('MASUK');
    const tkBtn = document.getElementById('dk-tutup-kasir-btn');
    if (tkBtn && openTutupKasirModal) tkBtn.onclick = () => openTutupKasirModal();
    const coBtn = document.getElementById('dk-cash-out-btn');
    if (coBtn && openCashFlowModal) coBtn.onclick = () => openCashFlowModal('KELUAR');

    document.querySelectorAll('[data-chart-mode]').forEach((btn) => {
      btn.onclick = () => {
        state.dashChartMode = btn.getAttribute('data-chart-mode');
        state.dashChartSelIdx = state.dashChartMode === 'MONTHLY_6' ? 5 : 6;
        render();
      };
    });

    document.querySelectorAll('[data-chart-idx]').forEach((el) => {
      el.onclick = () => {
        const idx = Number(el.getAttribute('data-chart-idx'));
        if (Number.isInteger(idx)) {
          state.dashChartSelIdx = idx;
          render();
        }
      };
    });
  }

  global.KasirDashboard = {
    computeSummary,
    computeRoleBreakdowns,
    buildTrendPoints,
    renderDashboardHtml,
    bindDashboardEvents,
    openRoleBreakdownModal
  };
})(window);
