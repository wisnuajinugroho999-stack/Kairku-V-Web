/**
 * Kasir KU Web — Modul Struk Thermal & Digital (Paritas ReceiptPreviewComponents.kt & WhatsAppManager.kt)
 * Mendukung ukuran kertas 58mm/80mm, toggle header/footer, split bill per pemesan,
 * diskon produk/member/voucher/poin, saldo kredit, ongkir, info rekening non-tunai,
 * badge loyalty, barcode Code39 transaksi offline, WhatsApp Teks & Gambar PNG.
 */
(function (global) {
  'use strict';

  const EXTRA_KEY = 'kasirku_receipt_extra_v1';
  const RECEIPT_PROMO_FOOTER = 'create by aplikasi Kasir KU';
  const LOCAL_PREFS_KEY = 'kasirku_store_local_prefs_v1';

  const DEFAULT_EXTRA = {
    headerSubtitle: '',
    tampilModeLayanan: true,
    tampilNoWaPelanggan: false,
    tampilCatatanItem: true,
    tampilInfoLoyalty: true,
    tampilInfoNonTunai: false,
    tampilQrTransaksi: false,
    tampilFooterPromo: true,
    feedLinesMinimal: 1
  };

  function getReceiptExtraSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(EXTRA_KEY) || '{}');
      return {
        headerSubtitle: String(raw.headerSubtitle || ''),
        tampilModeLayanan: raw.tampilModeLayanan !== false,
        tampilNoWaPelanggan: Boolean(raw.tampilNoWaPelanggan),
        tampilCatatanItem: raw.tampilCatatanItem !== false,
        tampilInfoLoyalty: raw.tampilInfoLoyalty !== false,
        tampilInfoNonTunai: Boolean(raw.tampilInfoNonTunai),
        tampilQrTransaksi: Boolean(raw.tampilQrTransaksi),
        tampilFooterPromo: raw.tampilFooterPromo !== false,
        feedLinesMinimal: Math.max(0, Math.min(3, Number.isFinite(Number(raw.feedLinesMinimal)) ? Number(raw.feedLinesMinimal) : 1))
      };
    } catch (_) {
      return Object.assign({}, DEFAULT_EXTRA);
    }
  }

  function saveReceiptExtraSettings(next) {
    const clean = {
      headerSubtitle: String((next && next.headerSubtitle) || '').trim(),
      tampilModeLayanan: !next || next.tampilModeLayanan !== false,
      tampilNoWaPelanggan: Boolean(next && next.tampilNoWaPelanggan),
      tampilCatatanItem: !next || next.tampilCatatanItem !== false,
      tampilInfoLoyalty: !next || next.tampilInfoLoyalty !== false,
      tampilInfoNonTunai: Boolean(next && next.tampilInfoNonTunai),
      tampilQrTransaksi: Boolean(next && next.tampilQrTransaksi),
      tampilFooterPromo: !next || next.tampilFooterPromo !== false,
      feedLinesMinimal: Math.max(0, Math.min(3, Math.round(Number(next && next.feedLinesMinimal) || 0)))
    };
    try { localStorage.setItem(EXTRA_KEY, JSON.stringify(clean)); } catch (_) { /* ignore */ }
    return clean;
  }

  function getLocalStorePrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_PREFS_KEY) || '{}');
      return {
        tampil_logo: raw.tampil_logo !== false,
        wa_store_number: String(raw.wa_store_number || ''),
        wa_prefer_business: Boolean(raw.wa_prefer_business)
      };
    } catch (_) {
      return { tampil_logo: true, wa_store_number: '', wa_prefer_business: false };
    }
  }

  function saveLocalStorePrefs(partial) {
    const merged = Object.assign(getLocalStorePrefs(), partial || {});
    try { localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(merged)); } catch (_) { /* ignore */ }
    return merged;
  }

  // ---- Offline Code39 Barcode SVG (Zero external network call, privacy-safe) ----
  const CODE39_MAP = {
    '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn', '4': 'nnnwwnnnw',
    '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw', '8': 'wnnwnnwnn', '9': 'nnwwnnwnn',
    'A': 'wnnnnwnnw', 'B': 'nnwnnwnnw', 'C': 'wnwnnwnnn', 'D': 'nnnnwwnnw', 'E': 'wnnnwwnnn',
    'F': 'nnwnwwnnn', 'G': 'nnnnnwwnw', 'H': 'wnnnnwwnn', 'I': 'nnwnnwwnn', 'J': 'nnnnwwwnn',
    'K': 'wnnnnnnww', 'L': 'nnwnnnnww', 'M': 'wnwnnnnwn', 'N': 'nnnnwnnww', 'O': 'wnnnwnnwn',
    'P': 'nnwnwnnwn', 'Q': 'nnnnnnwww', 'R': 'wnnnnnwwn', 'S': 'nnwnnnwwn', 'T': 'nnnnwnwwn',
    'U': 'wwnnnnnnw', 'V': 'nwwnnnnnw', 'W': 'wwwnnnnnn', 'X': 'nwnnwnnnw', 'Y': 'wwnnwnnnn',
    'Z': 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '$': 'nwnwnwnnn',
    '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '*': 'nwnnwnwnn'
  };

  function sanitizeBarcodeValue(val) {
    return String(val || '')
      .toUpperCase()
      .replace(/[^0-9A-Z\-. $/+%]/g, '')
      .slice(-16) || 'TRX0000';
  }

  function buildCode39Bars(rawText) {
    const clean = sanitizeBarcodeValue(rawText);
    const wrapped = `*${clean}*`;
    const narrow = 1.4;
    const wide = 3.2;
    const gap = 1.4;
    const bars = [];
    let x = 0;
    for (let i = 0; i < wrapped.length; i++) {
      const pattern = CODE39_MAP[wrapped[i]] || CODE39_MAP['-'];
      for (let j = 0; j < 9; j++) {
        const w = pattern[j] === 'w' ? wide : narrow;
        if (j % 2 === 0) bars.push([x, w]);
        x += w;
      }
      x += gap;
    }
    return { bars, width: Math.max(80, x - gap), text: clean };
  }

  function renderCode39Svg(rawText, height) {
    const h = Number(height) || 38;
    const b = buildCode39Bars(rawText);
    const rects = b.bars.map(([x, w]) => `<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${h}" fill="#0F172A"/>`).join('');
    return `<svg viewBox="0 0 ${b.width.toFixed(1)} ${h}" width="100%" height="${h}" style="max-width:220px;display:block;margin:0 auto" role="img" aria-label="Barcode Transaksi ${b.text}">${rects}</svg>`;
  }

  function fmtPercent(val) {
    const num = Number(val) || 0;
    return (Math.round(num * 100) / 100).toString().replace('.', ',') + '%';
  }

  function resolveRoleLabel(trx) {
    const k = String((trx && trx.kasir) || '').toLowerCase();
    if (k.includes('admin') || k.includes('owner') || k.includes('pemilik')) return 'Admin';
    return 'Kasir';
  }

  function parseReceiptModel(trx, ctx) {
    const U = global.KasirUtil;
    const api = ctx.api || global.KasirApi;
    const store = Object.assign({}, ctx.store || {}, {});
    const localPrefs = getLocalStorePrefs();
    const extra = getReceiptExtraSettings();

    const tampilLogo = store.tampil_logo !== undefined ? Boolean(store.tampil_logo) : localPrefs.tampil_logo;
    const tampilAlamat = store.tampil_alamat !== false;
    const tampilTelp = store.tampil_telp !== false;
    const is80mm = String(store.kertas_ukuran || '58mm').toLowerCase().includes('80');

    const det = U.parseDetailJson(trx.detail_item_json);
    const items = Array.isArray(det.items) ? det.items : [];
    const splits = Array.isArray(det.splitPayments) ? det.splitPayments : [];
    const splitMeta = det.splitMeta && typeof det.splitMeta === 'object'
      ? det.splitMeta
      : {
          paymentMode: det.splitPaymentMode || 'MULTI',
          serviceFee: Number(det.splitServiceFee || det.serviceFee || 0),
          serviceLabel: det.splitServiceLabel || store.service_fee_name || 'Biaya Layanan',
          taxAmount: Number(det.splitTaxAmount || det.taxAmount || 0),
          taxLabel: det.splitTaxLabel || store.tax_name || 'Pajak',
          taxPercent: Number(det.splitTaxPercent || store.tax_percent || 0)
        };

    const hasItemizedSplit = splits.some((sp) =>
      (Array.isArray(sp.items) && sp.items.length > 0) ||
      Number(sp.discountShare) > 0 ||
      Number(sp.serviceShare) > 0 ||
      Number(sp.taxShare) > 0
    );

    const parsedItems = items.map((it) => {
      const qty = Math.max(1, Number(it.qty) || 1);
      const hargaJual = Number(it.hargaJual != null ? it.hargaJual : it.unit_price) || 0;
      const hargaAsli = Number(it.hargaAsli != null ? it.hargaAsli : hargaJual) || hargaJual;
      const diskonPerUnit = Math.max(0, Number(it.diskonPerUnit) || 0);
      const diskonSubtotal = Number(it.diskonSubtotal != null ? it.diskonSubtotal : diskonPerUnit * qty) || 0;
      const subtotal = Number(it.subtotal != null ? it.subtotal : hargaJual * qty) || 0;
      return {
        namaProduk: String(it.namaProduk || it.item_name || 'Item'),
        satuan: String(it.satuan || 'pcs'),
        qty,
        hargaJual,
        hargaAsli,
        diskonPerUnit,
        diskonSubtotal,
        subtotal,
        catatanKhusus: String(it.catatanKhusus || it.item_note || '').trim()
      };
    });

    const itemDiscSum = parsedItems.reduce((s, it) => s + it.diskonSubtotal, 0);
    const totalDiskon = Math.max(0, Number(det.totalDiskon != null ? det.totalDiskon : det.discountTotal) || 0, itemDiscSum);
    const voucherCode = String(det.voucherCode || '').trim();
    const voucherDisc = Math.max(0, Number(det.voucherDiscount) || 0);
    const tierName = String(det.memberTierName || '').trim();
    const tierDisc = Math.max(0, Number(det.memberTierDiscount) || 0);
    const ptsRedeemed = Math.max(0, Number(det.pointsRedeemed) || 0);
    const ptsDisc = Math.max(0, Number(det.pointsDiscount) || 0);
    const creditUsed = Math.max(0, Number(det.creditUsed) || 0);
    const ptsEarned = Math.max(0, Number(det.pointsEarned) || 0);
    const ongkir = Math.max(0, Number(det.shippingFee) || 0);
    const courier = String(det.courierName || '').trim();
    const specialLabel = String(det.specialPriceLabel || '').trim();
    const customer = String(det.customer || '').replace(/\s+/g, ' ').trim();
    const customerPhone = String(det.customerPhone || '').trim();
    const customerNote = String(det.customerNote || '').replace(/\s+/g, ' ').trim();

    const activeBanks = (Array.isArray(ctx.paymentMethods) ? ctx.paymentMethods : [])
      .filter((pm) => String(pm.method_type || '').toUpperCase() === 'BANK_TRANSFER' && (pm.is_active === 1 || pm.is_active === true || pm.is_active === '1'))
      .map((pm) => `${pm.bank_name || pm.label || 'Bank'} ${pm.account_number || ''} a.n. ${pm.account_holder || '-'}`.trim());

    const svcFee = Math.max(0, Number(splitMeta.serviceFee) || 0);
    const taxAmt = Math.max(0, Number(splitMeta.taxAmount) || 0);
    const taxPct = Math.max(0, Number(splitMeta.taxPercent) || 0);
    const totalHarga = Math.max(0, Number(trx.total_harga) || 0);
    const subtotalBeforeAdj = Math.max(0, totalHarga + creditUsed + totalDiskon - svcFee - taxAmt - ongkir);

    const logoUrl = tampilLogo
      ? (U.safeImgUrl(store.logo_url) || './web/assets/logo_kasir_ku.png')
      : '';

    const shortId = String(trx.id_transaksi || '').slice(-14);

    return {
      store,
      extra,
      is80mm,
      tampilLogo,
      tampilAlamat,
      tampilTelp,
      logoUrl,
      storeName: String(store.nama_warung || 'KASIR KU'),
      storeAddr: String(store.alamat || '').trim(),
      storeTel: String(store.no_telepon || '').trim(),
      footerNote: String(store.catatan_struk || 'Terima kasih telah berbelanja!').trim(),
      shortId,
      fullId: String(trx.id_transaksi || shortId),
      tanggal: String(trx.tanggal || ''),
      waktu: String(trx.waktu || ''),
      kasirLabel: resolveRoleLabel(trx),
      kasirName: String(trx.kasir || '-'),
      customer,
      customerPhone,
      customerNote,
      serviceLabelMeta: (specialLabel || trx.metode_pesanan) ? (trx.metode_pesanan || `Harga Khusus (${specialLabel})`) : '',
      status: String(trx.status || 'Selesai'),
      metodeBayar: String(trx.metode_bayar || 'Tunai'),
      totalHarga,
      bayar: Number(trx.bayar) || 0,
      kembalian: Number(trx.kembalian) || 0,
      items: parsedItems,
      splits,
      splitMeta: {
        paymentMode: String(splitMeta.paymentMode || 'MULTI'),
        serviceFee: svcFee,
        serviceLabel: String(splitMeta.serviceLabel || store.service_fee_name || 'Biaya Layanan'),
        taxAmount: taxAmt,
        taxLabel: String(splitMeta.taxLabel || store.tax_name || 'Pajak'),
        taxPercent: taxPct
      },
      hasItemizedSplit,
      itemDiscSum,
      totalDiskon,
      promoDisc: tierDisc + voucherDisc + ptsDisc,
      voucherCode,
      voucherDisc,
      tierName,
      tierDisc,
      ptsRedeemed,
      ptsDisc,
      creditUsed,
      ptsEarned,
      ongkir,
      courier,
      subtotalBeforeAdj,
      activeBanks
    };
  }

  function buildReceiptHtml(trx, ctx) {
    const U = global.KasirUtil;
    const esc = U.esc;
    const m = parseReceiptModel(trx, ctx);
    const widthClass = m.is80mm ? 'is-80mm' : 'is-58mm';
    const feedPx = m.extra.feedLinesMinimal * 12;

    const metaRows = [
      ['No. Trx', m.shortId],
      ['Tanggal', `${m.tanggal} ${m.waktu}`.trim()],
      [m.kasirLabel, m.kasirName]
    ];
    if (m.customer) metaRows.push(['Pelanggan', m.customer]);
    if (m.extra.tampilNoWaPelanggan && m.customerPhone) metaRows.push(['No. WA', m.customerPhone]);
    if (m.customerNote) metaRows.push(['Ket.', m.customerNote]);
    if (m.extra.tampilModeLayanan && m.serviceLabelMeta) metaRows.push(['Layanan', m.serviceLabelMeta]);
    metaRows.push(['Status', m.status]);

    let bodyHtml = '';
    if (m.hasItemizedSplit) {
      const itemsSubTotal = m.splits.reduce((s, sp) => s + (Number(sp.subtotalItems) || 0), 0);
      bodyHtml = `
        <div class="receipt-section-title">RINCIAN PER PEMESAN (${U.formatNumber(m.splits.length)} Orang)</div>
        ${m.splits.map((sp, idx) => {
          const spItems = Array.isArray(sp.items) ? sp.items : [];
          const methodTag = m.splitMeta.paymentMode === 'SINGLE' ? '' : `[${esc(sp.method || '-')}]`;
          return `
            <div class="receipt-split-card">
              <div class="receipt-row receipt-bold"><span>${idx + 1}. ${esc(sp.payerName || 'Pemesan')}</span><span>${methodTag}</span></div>
              ${spItems.map((si) => `<div class="receipt-row"><span>&nbsp;&nbsp;${esc(si.displayQtyLabel || (si.qty + 'x'))} ${esc(si.namaProduk || 'Item')}</span><span>${esc(U.formatRupiah(si.subtotal || 0))}</span></div>`).join('')}
              ${(Number(sp.discountShare) > 0 || Number(sp.serviceShare) > 0 || Number(sp.taxShare) > 0) ? `
                <div class="receipt-row"><span>&nbsp;&nbsp;Subtotal</span><span>${esc(U.formatRupiah(sp.subtotalItems || 0))}</span></div>
                ${Number(sp.discountShare) > 0 ? `<div class="receipt-row"><span>&nbsp;&nbsp;Diskon</span><span>-${esc(U.formatRupiah(sp.discountShare))}</span></div>` : ''}
                ${Number(sp.serviceShare) > 0 ? `<div class="receipt-row"><span>&nbsp;&nbsp;${esc(m.splitMeta.serviceLabel)}</span><span>+${esc(U.formatRupiah(sp.serviceShare))}</span></div>` : ''}
                ${Number(sp.taxShare) > 0 ? `<div class="receipt-row"><span>&nbsp;&nbsp;${esc(m.splitMeta.taxLabel)}</span><span>+${esc(U.formatRupiah(sp.taxShare))}</span></div>` : ''}
              ` : ''}
              <div class="receipt-row receipt-bold"><span>&nbsp;&nbsp;Total ${esc(sp.payerName || '')}</span><span>${esc(U.formatRupiah(sp.amount || 0))}</span></div>
            </div>
          `;
        }).join('')}
        <div class="receipt-hr"></div>
        ${(m.totalDiskon > 0 || m.splitMeta.serviceFee > 0 || m.splitMeta.taxAmount > 0 || m.ongkir > 0) ? `
          <div class="receipt-row"><span>Subtotal Item</span><span>${esc(U.formatRupiah(itemsSubTotal))}</span></div>
          ${m.totalDiskon > 0 ? `<div class="receipt-row"><span>Total Diskon</span><span>-${esc(U.formatRupiah(m.totalDiskon))}</span></div>` : ''}
          ${m.splitMeta.serviceFee > 0 ? `<div class="receipt-row"><span>${esc(m.splitMeta.serviceLabel)}</span><span>+${esc(U.formatRupiah(m.splitMeta.serviceFee))}</span></div>` : ''}
          ${m.splitMeta.taxAmount > 0 ? `<div class="receipt-row"><span>${esc(m.splitMeta.taxLabel)} (${esc(fmtPercent(m.splitMeta.taxPercent))})</span><span>+${esc(U.formatRupiah(m.splitMeta.taxAmount))}</span></div>` : ''}
          ${m.ongkir > 0 ? `<div class="receipt-row"><span>Ongkir (${esc(m.courier || 'Kurir')})</span><span>+${esc(U.formatRupiah(m.ongkir))}</span></div>` : ''}
        ` : ''}
        <div class="receipt-row receipt-bold receipt-total"><span>GRAND TOTAL</span><span>${esc(U.formatRupiah(m.totalHarga))}</span></div>
        <div class="receipt-sub-heading">RINCIAN PEMBAYARAN</div>
        ${m.splitMeta.paymentMode === 'SINGLE' ? `
          <div class="receipt-row"><span>Metode (${esc(m.metodeBayar)})</span><span>${esc(U.formatRupiah(m.bayar))}</span></div>
          <div class="receipt-row"><span>Kembalian</span><span>${esc(U.formatRupiah(m.kembalian))}</span></div>
        ` : `
          ${m.splits.map((sp) => {
            const detPay = Number(sp.change) > 0
              ? `${U.formatRupiah(sp.paid || 0)} (Kmb ${U.formatRupiah(sp.change)})`
              : U.formatRupiah(sp.paid || 0);
            return `<div class="receipt-row"><span>• ${esc(sp.payerName)} [${esc(sp.method || '-')}]</span><span>${esc(detPay)}</span></div>`;
          }).join('')}
          <div class="receipt-row receipt-bold"><span>Total Dibayar</span><span>${esc(U.formatRupiah(m.bayar))}</span></div>
          <div class="receipt-row"><span>Total Kembali</span><span>${esc(U.formatRupiah(m.kembalian))}</span></div>
        `}
      `;
    } else {
      const showSummary = m.totalDiskon > 0 || m.splitMeta.serviceFee > 0 || m.splitMeta.taxAmount > 0 || m.creditUsed > 0 || m.ongkir > 0;
      bodyHtml = `
        ${m.items.map((it) => `
          <div class="receipt-item">
            <div class="receipt-item-name">${esc(it.namaProduk)}</div>
            ${(m.extra.tampilCatatanItem && it.catatanKhusus && it.catatanKhusus !== 'Produk Custom') ? `<div class="receipt-item-note">&nbsp;&nbsp;Catatan: ${esc(it.catatanKhusus)}</div>` : ''}
            ${(it.diskonPerUnit > 0 && it.hargaAsli > it.hargaJual) ? `
              <div class="receipt-row"><span>&nbsp;&nbsp;${esc(U.formatNumber(it.qty))} ${esc(it.satuan)} x ${esc(U.formatRupiah(it.hargaAsli))}</span><span>${esc(U.formatRupiah(it.hargaAsli * it.qty))}</span></div>
              <div class="receipt-row"><span>&nbsp;&nbsp;Diskon (-${esc(U.formatRupiah(it.diskonPerUnit))}/ut)</span><span>-${esc(U.formatRupiah(it.diskonSubtotal))}</span></div>
            ` : `
              <div class="receipt-row"><span>&nbsp;&nbsp;${esc(U.formatNumber(it.qty))} ${esc(it.satuan)} x ${esc(U.formatRupiah(it.hargaJual))}</span><span>${esc(U.formatRupiah(it.subtotal))}</span></div>
            `}
          </div>
        `).join('')}
        <div class="receipt-hr"></div>
        ${showSummary ? `
          <div class="receipt-row"><span>Subtotal</span><span>${esc(U.formatRupiah(m.subtotalBeforeAdj))}</span></div>
          ${m.promoDisc === 0 ? (
            m.totalDiskon > 0 ? `<div class="receipt-row"><span>Total Diskon</span><span>-${esc(U.formatRupiah(m.totalDiskon))}</span></div>` : ''
          ) : `
            ${m.itemDiscSum > 0 ? `<div class="receipt-row"><span>Diskon Produk</span><span>-${esc(U.formatRupiah(m.itemDiscSum))}</span></div>` : ''}
            ${m.tierDisc > 0 ? `<div class="receipt-row"><span>Diskon ${esc(m.tierName || 'Member')}</span><span>-${esc(U.formatRupiah(m.tierDisc))}</span></div>` : ''}
            ${m.voucherDisc > 0 ? `<div class="receipt-row"><span>Voucher (${esc(m.voucherCode)})</span><span>-${esc(U.formatRupiah(m.voucherDisc))}</span></div>` : ''}
            ${m.ptsDisc > 0 ? `<div class="receipt-row"><span>Tukar ${esc(U.formatNumber(m.ptsRedeemed))} Poin</span><span>-${esc(U.formatRupiah(m.ptsDisc))}</span></div>` : ''}
          `}
          ${m.splitMeta.serviceFee > 0 ? `<div class="receipt-row"><span>${esc(m.splitMeta.serviceLabel)}</span><span>+${esc(U.formatRupiah(m.splitMeta.serviceFee))}</span></div>` : ''}
          ${m.splitMeta.taxAmount > 0 ? `<div class="receipt-row"><span>${esc(m.splitMeta.taxLabel)} (${esc(fmtPercent(m.splitMeta.taxPercent))})</span><span>+${esc(U.formatRupiah(m.splitMeta.taxAmount))}</span></div>` : ''}
          ${m.ongkir > 0 ? `<div class="receipt-row"><span>Ongkir (${esc(m.courier || 'Kurir')})</span><span>+${esc(U.formatRupiah(m.ongkir))}</span></div>` : ''}
          ${m.creditUsed > 0 ? `<div class="receipt-row"><span>Saldo Kredit</span><span>-${esc(U.formatRupiah(m.creditUsed))}</span></div>` : ''}
        ` : ''}
        <div class="receipt-row receipt-bold receipt-total"><span>TOTAL</span><span>${esc(U.formatRupiah(m.totalHarga))}</span></div>
        <div class="receipt-row"><span>Bayar (${esc(m.metodeBayar)})</span><span>${esc(U.formatRupiah(m.bayar))}</span></div>
        <div class="receipt-row"><span>Kembalian</span><span>${esc(U.formatRupiah(m.kembalian))}</span></div>
        ${m.splits.length > 0 ? `
          <div class="receipt-hr"></div>
          <div class="receipt-section-title">Bayar Terpisah (${U.formatNumber(m.splits.length)} Orang)</div>
          ${m.splits.map((sp) => {
            const title = sp.note ? `${sp.payerName} (${sp.note})` : sp.payerName;
            return `
              <div class="receipt-row"><span>• ${esc(title)} [${esc(sp.method || '-')}]</span><span>${esc(U.formatRupiah(sp.amount || 0))}</span></div>
              <div class="receipt-row receipt-muted"><span>&nbsp;&nbsp;Bayar: ${esc(U.formatRupiah(sp.paid || 0))}</span><span>Kembali: ${esc(U.formatRupiah(sp.change || 0))}</span></div>
            `;
          }).join('')}
        ` : ''}
      `;
    }

    const showBanks = m.extra.tampilInfoNonTunai &&
      (m.metodeBayar.toLowerCase().includes('non-tunai') || m.metodeBayar.toLowerCase().includes('transfer')) &&
      m.activeBanks.length > 0;

    const showLoyalty = m.extra.tampilInfoLoyalty && (m.ptsEarned > 0 || m.tierName);

    return `
      <div class="receipt-box ${widthClass}" style="padding-bottom:${16 + feedPx}px">
        ${m.tampilLogo && m.logoUrl ? `<img src="${esc(m.logoUrl)}" alt="Logo Toko" class="receipt-logo-img" onerror="this.style.display='none'">` : ''}
        <div class="receipt-center receipt-bold receipt-store-name">${esc(m.storeName)}</div>
        ${m.extra.headerSubtitle ? `<div class="receipt-center receipt-muted">${esc(m.extra.headerSubtitle)}</div>` : ''}
        ${m.tampilAlamat && m.storeAddr ? `<div class="receipt-center receipt-muted">${esc(m.storeAddr)}</div>` : ''}
        ${m.tampilTelp && m.storeTel ? `<div class="receipt-center receipt-muted">Telp: ${esc(m.storeTel)}</div>` : ''}
        <div class="receipt-hr"></div>
        ${metaRows.map(([k, v]) => `<div class="receipt-row"><span>${esc(k)}</span><span class="receipt-val">${esc(v)}</span></div>`).join('')}
        <div class="receipt-hr"></div>
        ${bodyHtml}
        ${showBanks ? `
          <div class="receipt-hr"></div>
          <div class="receipt-sub-heading">Info Transfer Non-Tunai:</div>
          ${m.activeBanks.map((line) => `<div class="receipt-bank-line">• ${esc(line)}</div>`).join('')}
        ` : ''}
        ${showLoyalty ? `
          <div class="receipt-loyalty-pill">
            ${esc([m.tierName ? `Member ${m.tierName}` : '', m.ptsEarned > 0 ? `+${U.formatNumber(m.ptsEarned)} Poin Loyalty` : ''].filter(Boolean).join(' • '))}
          </div>
        ` : ''}
        ${m.extra.tampilQrTransaksi ? `
          <div class="receipt-barcode-wrap">
            ${renderCode39Svg(m.shortId, 38)}
            <div class="receipt-center receipt-muted" style="font-size:9.5px;margin-top:3px">${esc(m.shortId)}</div>
          </div>
        ` : ''}
        <div class="receipt-hr"></div>
        ${m.footerNote ? `<div class="receipt-center receipt-muted">${esc(m.footerNote)}</div>` : ''}
        ${m.extra.tampilFooterPromo ? `<div class="receipt-center receipt-promo">${esc(RECEIPT_PROMO_FOOTER)}</div>` : ''}
      </div>
    `;
  }

  // Exact parity with WhatsAppManager.buildReceiptText
  function buildReceiptText(trx, ctx) {
    const U = global.KasirUtil;
    const m = parseReceiptModel(trx, ctx);
    const lines = [];
    lines.push(`*${m.storeName}*`);
    if (m.extra.headerSubtitle) lines.push(m.extra.headerSubtitle);
    if (m.tampilAlamat && m.storeAddr) lines.push(m.storeAddr);
    if (m.tampilTelp && m.storeTel) lines.push(`Telp: ${m.storeTel}`);
    lines.push('--------------------------------');
    lines.push(`No. Trx : ${m.shortId}`);
    lines.push(`Tanggal : ${m.tanggal} ${m.waktu}`.trim());
    lines.push(`${m.kasirLabel.padEnd(7)} : ${m.kasirName}`);
    if (m.customer) lines.push(`Pelanggan: ${m.customer}`);
    if (m.extra.tampilNoWaPelanggan && m.customerPhone) lines.push(`No. WA  : ${m.customerPhone}`);
    if (m.customerNote) lines.push(`Ket     : ${m.customerNote}`);
    if (m.extra.tampilModeLayanan && m.serviceLabelMeta) lines.push(`Layanan : ${m.serviceLabelMeta}`);
    lines.push(`Status  : ${m.status}`);
    lines.push('--------------------------------');

    if (m.hasItemizedSplit) {
      lines.push(`*RINCIAN PER PEMESAN (${U.formatNumber(m.splits.length)} Org):*`);
      m.splits.forEach((sp, idx) => {
        const suffix = m.splitMeta.paymentMode === 'SINGLE' ? '' : ` [${sp.method || '-'}]`;
        lines.push(`*${idx + 1}. ${sp.payerName}${suffix}*`);
        (Array.isArray(sp.items) ? sp.items : []).forEach((si) => {
          lines.push(`  • ${si.displayQtyLabel || (si.qty + 'x')} ${si.namaProduk}: ${U.formatRupiah(si.subtotal || 0)}`);
        });
        if (Number(sp.discountShare) > 0 || Number(sp.serviceShare) > 0 || Number(sp.taxShare) > 0) {
          lines.push(`  Subtotal: ${U.formatRupiah(sp.subtotalItems || 0)}`);
          if (Number(sp.discountShare) > 0) lines.push(`  Diskon  : -${U.formatRupiah(sp.discountShare)}`);
          if (Number(sp.serviceShare) > 0) lines.push(`  ${m.splitMeta.serviceLabel} : +${U.formatRupiah(sp.serviceShare)}`);
          if (Number(sp.taxShare) > 0) lines.push(`  ${m.splitMeta.taxLabel}   : +${U.formatRupiah(sp.taxShare)}`);
        }
        lines.push(`  *Total ${sp.payerName}: ${U.formatRupiah(sp.amount || 0)}*`);
      });
      lines.push('--------------------------------');
      lines.push(`*GRAND TOTAL : ${U.formatRupiah(m.totalHarga)}*`);
      if (m.splitMeta.paymentMode === 'SINGLE') {
        lines.push(`• ${m.metodeBayar}: ${U.formatRupiah(m.bayar)}`);
        lines.push(`• Kembalian: ${U.formatRupiah(m.kembalian)}`);
      } else {
        m.splits.forEach((sp) => {
          const chg = Number(sp.change) > 0 ? ` (Kembali ${U.formatRupiah(sp.change)})` : '';
          lines.push(`• ${sp.payerName} [${sp.method}]: ${U.formatRupiah(sp.paid || 0)}${chg}`);
        });
        lines.push(`Total Dibayar : ${U.formatRupiah(m.bayar)}`);
        lines.push(`Total Kembali : ${U.formatRupiah(m.kembalian)}`);
      }
    } else {
      m.items.forEach((it) => {
        lines.push(`• ${it.namaProduk}`);
        if (m.extra.tampilCatatanItem && it.catatanKhusus && it.catatanKhusus !== 'Produk Custom') {
          lines.push(`  _Catatan: ${it.catatanKhusus}_`);
        }
        if (it.diskonPerUnit > 0 && it.hargaAsli > it.hargaJual) {
          lines.push(`  ${U.formatNumber(it.qty)} ${it.satuan} x ${U.formatRupiah(it.hargaAsli)} = ${U.formatRupiah(it.hargaAsli * it.qty)}`);
          lines.push(`  Diskon (-${U.formatRupiah(it.diskonPerUnit)}/ut) = -${U.formatRupiah(it.diskonSubtotal)}`);
          lines.push(`  Subtotal = *${U.formatRupiah(it.subtotal)}*`);
        } else {
          lines.push(`  ${U.formatNumber(it.qty)} ${it.satuan} x ${U.formatRupiah(it.hargaJual)} = *${U.formatRupiah(it.subtotal)}*`);
        }
      });
      lines.push('--------------------------------');
      if (m.totalDiskon > 0 || m.splitMeta.serviceFee > 0 || m.splitMeta.taxAmount > 0 || m.creditUsed > 0 || m.ongkir > 0) {
        lines.push(`Subtotal      : ${U.formatRupiah(m.subtotalBeforeAdj)}`);
        if (m.promoDisc === 0) {
          if (m.totalDiskon > 0) lines.push(`Total Diskon  : -${U.formatRupiah(m.totalDiskon)}`);
        } else {
          if (m.itemDiscSum > 0) lines.push(`Diskon Produk : -${U.formatRupiah(m.itemDiscSum)}`);
          if (m.tierDisc > 0) lines.push(`Diskon ${m.tierName || 'Member'}: -${U.formatRupiah(m.tierDisc)}`);
          if (m.voucherDisc > 0) lines.push(`Voucher (${m.voucherCode}): -${U.formatRupiah(m.voucherDisc)}`);
          if (m.ptsDisc > 0) lines.push(`Tukar ${U.formatNumber(m.ptsRedeemed)} Poin: -${U.formatRupiah(m.ptsDisc)}`);
        }
        if (m.splitMeta.serviceFee > 0) lines.push(`${m.splitMeta.serviceLabel} : +${U.formatRupiah(m.splitMeta.serviceFee)}`);
        if (m.splitMeta.taxAmount > 0) lines.push(`${m.splitMeta.taxLabel} (${fmtPercent(m.splitMeta.taxPercent)}): +${U.formatRupiah(m.splitMeta.taxAmount)}`);
        if (m.ongkir > 0) lines.push(`Ongkir (${m.courier || 'Kurir'}): +${U.formatRupiah(m.ongkir)}`);
        if (m.creditUsed > 0) lines.push(`Saldo Kredit  : -${U.formatRupiah(m.creditUsed)}`);
      }
      lines.push(`*TOTAL   : ${U.formatRupiah(m.totalHarga)}*`);
      lines.push(`Bayar (${m.metodeBayar}): ${U.formatRupiah(m.bayar)}`);
      lines.push(`Kembali : ${U.formatRupiah(m.kembalian)}`);
      if (m.splits.length > 0) {
        lines.push('--------------------------------');
        lines.push(`*Bayar Terpisah (${U.formatNumber(m.splits.length)} Org):*`);
        m.splits.forEach((sp) => {
          const notePart = sp.note ? ` (${sp.note})` : '';
          lines.push(`• ${sp.payerName}${notePart} [${sp.method}]: *${U.formatRupiah(sp.amount || 0)}*`);
          lines.push(`  Bayar ${U.formatRupiah(sp.paid || 0)} • Kembali ${U.formatRupiah(sp.change || 0)}`);
        });
      }
    }

    if (m.extra.tampilInfoNonTunai && m.activeBanks.length > 0 && (m.metodeBayar.toLowerCase().includes('non-tunai') || m.metodeBayar.toLowerCase().includes('transfer'))) {
      lines.push('--------------------------------');
      lines.push('Info Transfer Non-Tunai:');
      m.activeBanks.forEach((b) => lines.push(`• ${b}`));
    }
    if (m.extra.tampilInfoLoyalty && (m.ptsEarned > 0 || m.tierName)) {
      lines.push('--------------------------------');
      lines.push([m.tierName ? `Member: ${m.tierName}` : '', m.ptsEarned > 0 ? `+${U.formatNumber(m.ptsEarned)} Poin Loyalty` : ''].filter(Boolean).join(' • '));
    }
    lines.push('--------------------------------');
    if (m.footerNote) lines.push(`_${m.footerNote}_`);
    if (m.extra.tampilFooterPromo) lines.push(RECEIPT_PROMO_FOOTER);
    return lines.join('\n').trim();
  }

  function buildReceiptPngPayload(trx, ctx) {
    const U = global.KasirUtil;
    const m = parseReceiptModel(trx, ctx);
    const metaRows = [
      ['No. Trx', m.shortId],
      ['Tanggal', `${m.tanggal} ${m.waktu}`.trim()],
      [m.kasirLabel, m.kasirName]
    ];
    if (m.customer) metaRows.push(['Pelanggan', m.customer]);
    if (m.extra.tampilNoWaPelanggan && m.customerPhone) metaRows.push(['No. WA', m.customerPhone]);
    if (m.customerNote) metaRows.push(['Ket.', m.customerNote]);
    if (m.extra.tampilModeLayanan && m.serviceLabelMeta) metaRows.push(['Layanan', m.serviceLabelMeta]);
    metaRows.push(['Status', m.status]);

    const summaryRows = [];
    if (m.totalDiskon > 0 || m.splitMeta.serviceFee > 0 || m.splitMeta.taxAmount > 0 || m.creditUsed > 0 || m.ongkir > 0) {
      summaryRows.push(['Subtotal', U.formatRupiah(m.subtotalBeforeAdj)]);
      if (m.promoDisc === 0) {
        if (m.totalDiskon > 0) summaryRows.push(['Total Diskon', '-' + U.formatRupiah(m.totalDiskon)]);
      } else {
        if (m.itemDiscSum > 0) summaryRows.push(['Diskon Produk', '-' + U.formatRupiah(m.itemDiscSum)]);
        if (m.tierDisc > 0) summaryRows.push([`Diskon ${m.tierName || 'Member'}`, '-' + U.formatRupiah(m.tierDisc)]);
        if (m.voucherDisc > 0) summaryRows.push([`Voucher (${m.voucherCode})`, '-' + U.formatRupiah(m.voucherDisc)]);
        if (m.ptsDisc > 0) summaryRows.push([`Tukar ${U.formatNumber(m.ptsRedeemed)} Poin`, '-' + U.formatRupiah(m.ptsDisc)]);
      }
      if (m.splitMeta.serviceFee > 0) summaryRows.push([m.splitMeta.serviceLabel, '+' + U.formatRupiah(m.splitMeta.serviceFee)]);
      if (m.splitMeta.taxAmount > 0) summaryRows.push([`${m.splitMeta.taxLabel} (${fmtPercent(m.splitMeta.taxPercent)})`, '+' + U.formatRupiah(m.splitMeta.taxAmount)]);
      if (m.ongkir > 0) summaryRows.push([`Ongkir (${m.courier || 'Kurir'})`, '+' + U.formatRupiah(m.ongkir)]);
      if (m.creditUsed > 0) summaryRows.push(['Saldo Kredit', '-' + U.formatRupiah(m.creditUsed)]);
    }

    const loyaltyText = (m.extra.tampilInfoLoyalty && (m.ptsEarned > 0 || m.tierName))
      ? [m.tierName ? `Member ${m.tierName}` : '', m.ptsEarned > 0 ? `+${U.formatNumber(m.ptsEarned)} Poin Loyalty` : ''].filter(Boolean).join(' • ')
      : '';

    const bankLines = (m.extra.tampilInfoNonTunai && (m.metodeBayar.toLowerCase().includes('non-tunai') || m.metodeBayar.toLowerCase().includes('transfer')))
      ? m.activeBanks
      : [];

    return {
      filename: `Struk_${m.shortId}.png`,
      paperWidth: m.is80mm ? 460 : 380,
      logoUrl: m.tampilLogo ? m.logoUrl : '',
      fallbackLogoUrl: m.tampilLogo ? './web/assets/logo_kasir_ku.png' : '',
      storeName: m.storeName,
      headerSubtitle: m.extra.headerSubtitle,
      storeAddr: m.tampilAlamat ? m.storeAddr : '',
      storeTel: m.tampilTelp ? m.storeTel : '',
      footerNote: m.footerNote,
      promoFooter: m.extra.tampilFooterPromo ? RECEIPT_PROMO_FOOTER : '',
      loyaltyText,
      bankLines,
      barcodeText: m.extra.tampilQrTransaksi ? m.shortId : '',
      barcodeData: m.extra.tampilQrTransaksi ? buildCode39Bars(m.shortId) : null,
      metaRows,
      items: m.items.map((it) => ({
        name: it.namaProduk,
        note: (m.extra.tampilCatatanItem && it.catatanKhusus && it.catatanKhusus !== 'Produk Custom') ? `Catatan: ${it.catatanKhusus}` : '',
        qtyLine: (it.diskonPerUnit > 0 && it.hargaAsli > it.hargaJual)
          ? `${U.formatNumber(it.qty)} ${it.satuan} x ${U.formatRupiah(it.hargaAsli)}`
          : `${U.formatNumber(it.qty)} ${it.satuan} x ${U.formatRupiah(it.hargaJual)}`,
        discountLine: (it.diskonPerUnit > 0 && it.hargaAsli > it.hargaJual)
          ? `Diskon (-${U.formatRupiah(it.diskonPerUnit)}/ut)`
          : '',
        discountAmt: (it.diskonPerUnit > 0 && it.hargaAsli > it.hargaJual)
          ? `-${U.formatRupiah(it.diskonSubtotal)}`
          : '',
        totalText: (it.diskonPerUnit > 0 && it.hargaAsli > it.hargaJual)
          ? U.formatRupiah(it.hargaAsli * it.qty)
          : U.formatRupiah(it.subtotal)
      })),
      splits: m.splits,
      splitMeta: m.splitMeta,
      hasItemizedSplit: m.hasItemizedSplit,
      summaryRows,
      totalLabel: m.hasItemizedSplit ? 'GRAND TOTAL' : 'TOTAL',
      totalText: U.formatRupiah(m.totalHarga),
      paymentRows: [
        [`Bayar (${m.metodeBayar})`, U.formatRupiah(m.bayar)],
        ['Kembalian', U.formatRupiah(m.kembalian)]
      ]
    };
  }

  function buildSampleTransaction(store) {
    const U = global.KasirUtil;
    const svc = store && store.service_fee_enabled ? Math.max(0, Number(store.service_fee_value) || 0) : 0;
    const sub = 45000;
    const svcAmt = store && store.service_fee_enabled
      ? (String(store.service_fee_type || 'NOMINAL').toUpperCase() === 'PERCENT' ? Math.round(sub * svc / 100) : svc)
      : 0;
    const taxPct = store && store.tax_enabled ? Math.max(0, Number(store.tax_percent) || 0) : 0;
    const taxAmt = taxPct > 0 ? Math.round((sub + svcAmt) * taxPct / 100) : 0;
    const total = sub + svcAmt + taxAmt;
    return {
      id_transaksi: 'TRX_CONTOH_000123',
      tanggal: U.todayIso(),
      waktu: U.nowTime(),
      kasir: 'Admin',
      metode_pesanan: 'Take Away',
      metode_bayar: 'Tunai',
      total_harga: total,
      bayar: Math.ceil(total / 10000) * 10000,
      kembalian: (Math.ceil(total / 10000) * 10000) - total,
      status: 'Selesai',
      detail_item_json: JSON.stringify({
        customer: 'Pelanggan Contoh',
        customerPhone: '081234567890',
        customerNote: 'Tes cetak struk thermal',
        items: [
          { namaProduk: 'Kopi Susu Gula Aren', satuan: 'cup', qty: 2, hargaJual: 15000, hargaAsli: 18000, diskonPerUnit: 3000, diskonSubtotal: 6000, subtotal: 30000, catatanKhusus: 'Less sugar' },
          { namaProduk: 'Roti Bakar Cokelat', satuan: 'porsi', qty: 1, hargaJual: 15000, subtotal: 15000 }
        ],
        totalDiskon: 6000,
        memberTierName: 'Silver',
        pointsEarned: 45,
        splitServiceFee: svcAmt,
        splitServiceLabel: (store && store.service_fee_name) || 'Biaya Layanan',
        splitTaxAmount: taxAmt,
        splitTaxLabel: (store && store.tax_name) || 'Pajak',
        splitTaxPercent: taxPct
      })
    };
  }

  function openReceiptModal(trx, ctx, opts) {
    const o = opts || {};
    const U = global.KasirUtil;
    const esc = U.esc;
    const EX = global.KasirExport;
    const paperLabel = String((ctx.store && ctx.store.kertas_ukuran) || '58mm');
    const det = U.parseDetailJson(trx.detail_item_json);
    const defaultWa = String(det.customerPhone || '').trim();
    const html = buildReceiptHtml(trx, ctx);
    const intro = o.subtitle ? `<div class="alert-banner" style="background:var(--success-bg);border-color:var(--success);color:var(--success-text);margin-bottom:12px"><span>${esc(o.subtitle)}</span></div>` : '';

    const body = `
      ${intro}
      <div class="row-between mb-2">
        <span class="text-muted">Pratinjau Struk Thermal</span>
        <span class="badge badge-primary">Kertas ${esc(paperLabel)}</span>
      </div>
      <div class="receipt-preview-stage">${html}</div>
      <div class="receipt-wa-card mt-3">
        <div class="receipt-wa-title">Kirim Struk via WhatsApp</div>
        <div class="field" style="margin-bottom:8px">
          <label for="rcp-wa-phone">Nomor WA Pelanggan (Opsional)</label>
          <input class="input" id="rcp-wa-phone" inputmode="tel" placeholder="081234567890" value="${esc(defaultWa)}">
        </div>
        <div class="row" style="gap:8px">
          <button class="btn btn-success" style="flex:1" id="rcp-wa-text-btn">WA Teks</button>
          <button class="btn btn-outline-success" style="flex:1" id="rcp-wa-img-btn">WA Gambar</button>
        </div>
        <div class="text-muted mt-2" id="rcp-wa-status"></div>
      </div>
    `;

    ctx.openModal(
      o.title || 'Preview Struk Transaksi',
      body,
      `
        <button class="btn btn-outline" id="rcp-close-btn">${esc(o.closeLabel || 'Tutup')}</button>
        <button class="btn btn-outline-primary" id="rcp-dl-img-btn">Unduh PNG</button>
        <button class="btn btn-primary" id="rcp-print-btn">Cetak Struk</button>
      `
    );

    const setStatus = (msg) => {
      const el = document.getElementById('rcp-wa-status');
      if (el) el.textContent = msg;
    };

    document.getElementById('rcp-close-btn').onclick = ctx.closeModal;
    document.getElementById('rcp-wa-text-btn').onclick = () => {
      const rawPhone = (document.getElementById('rcp-wa-phone') || {}).value || '';
      const norm = U.normalizePhone628(rawPhone);
      const text = buildReceiptText(trx, ctx);
      const url = norm
        ? `https://wa.me/${norm}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank', 'noopener');
      setStatus(norm ? `Membuka WhatsApp ke ${norm}...` : 'Membuka WhatsApp untuk pilih kontak...');
    };

    document.getElementById('rcp-wa-img-btn').onclick = async () => {
      if (!EX || !EX.downloadReceiptPng) {
        ctx.toast('Generator gambar struk belum siap.', 'warning'); return;
      }
      const btn = document.getElementById('rcp-wa-img-btn');
      btn.disabled = true; btn.textContent = 'Membuat PNG...';
      try {
        await EX.downloadReceiptPng(buildReceiptPngPayload(trx, ctx));
        const rawPhone = (document.getElementById('rcp-wa-phone') || {}).value || '';
        const norm = U.normalizePhone628(rawPhone);
        setStatus('Gambar struk PNG berhasil diunduh. Lampirkan file PNG tersebut di chat WhatsApp pelanggan.');
        if (norm) {
          window.open(`https://wa.me/${norm}`, '_blank', 'noopener');
        }
      } catch (err) {
        ctx.toast('Gagal membuat gambar struk: ' + err.message, 'error');
      } finally {
        btn.disabled = false; btn.textContent = 'WA Gambar';
      }
    };

    document.getElementById('rcp-dl-img-btn').onclick = async () => {
      if (!EX || !EX.downloadReceiptPng) {
        ctx.toast('Fitur unduh gambar belum siap.', 'warning'); return;
      }
      const btn = document.getElementById('rcp-dl-img-btn');
      btn.disabled = true; btn.textContent = 'Menyiapkan PNG...';
      try {
        await EX.downloadReceiptPng(buildReceiptPngPayload(trx, ctx));
        ctx.toast('Gambar struk (.png) berhasil diunduh.', 'success');
      } catch (err) {
        ctx.toast('Gagal membuat gambar struk: ' + err.message, 'error');
      } finally {
        btn.disabled = false; btn.textContent = 'Unduh PNG';
      }
    };

    document.getElementById('rcp-print-btn').onclick = () => {
      const printRoot = document.getElementById('print-root');
      if (printRoot) {
        printRoot.innerHTML = html;
        document.body.classList.add('printing-receipt');
        setTimeout(() => {
          window.print();
          setTimeout(() => document.body.classList.remove('printing-receipt'), 400);
        }, 50);
      }
    };
  }

  global.KasirReceipt = {
    RECEIPT_PROMO_FOOTER,
    getReceiptExtraSettings,
    saveReceiptExtraSettings,
    getLocalStorePrefs,
    saveLocalStorePrefs,
    buildCode39Bars,
    renderCode39Svg,
    buildReceiptHtml,
    buildReceiptText,
    buildReceiptPngPayload,
    buildSampleTransaction,
    openReceiptModal
  };
})(window);
