/**
 * Kasir KU Web — Modul Pesanan & Antrean Online (dipisahkan dari app.js)
 * Mendukung partial render daftar pesanan (#ord-list-wrap) saat mengetik pencarian.
 */
(function () {
  'use strict';

  const U = window.KasirUtil;
  const esc = U.esc;

  function getPendingPosTransactions(state) {
    return state.transactions.filter((t) => {
      const st = String(t.status || '').toLowerCase();
      return st === 'pending' || st === 'pesanan' || st === 'hutang';
    });
  }

  function renderPosOrdersListHtml(state) {
    const q = state.orderSearch.trim().toLowerCase();
    const posPending = getPendingPosTransactions(state);
    const filteredPos = posPending.filter((t) => {
      if (!q) return true;
      const det = U.parseDetailJson(t.detail_item_json);
      return String(t.id_transaksi || '').toLowerCase().includes(q) ||
        String(det.customer || '').toLowerCase().includes(q) ||
        String(det.customerNote || '').toLowerCase().includes(q);
    });

    if (filteredPos.length === 0) {
      return `
        <div class="card empty-state">
          <strong>Tidak ada pesanan POS / Hutang aktif</strong>Simpan transaksi sebagai Pending atau Hutang dari menu Kasir (POS).
        </div>
      `;
    }

    return `
      <div class="order-grid">
        ${filteredPos.map((t) => {
          const det = U.parseDetailJson(t.detail_item_json);
          const items = Array.isArray(det.items) ? det.items : [];
          const st = String(t.status || 'Pending');
          const isHutang = st.toLowerCase() === 'hutang';
          const isChecked = state.posOrderSelIds.has(t.id_transaksi);
          return `
            <div class="order-card">
              <div class="order-card-head">
                <div class="row" style="gap:8px;align-items:flex-start">
                  <input type="checkbox" data-pos-chk="${esc(t.id_transaksi)}" ${isChecked ? 'checked' : ''} style="width:20px;height:20px;margin-top:2px;accent-color:var(--primary)" aria-label="Pilih pesanan untuk digabung">
                  <div>
                    <div class="order-code">#${esc(String(t.id_transaksi || '').slice(-8))}</div>
                    <span class="badge ${isHutang ? 'badge-warning' : 'badge-primary'}">${esc(st)}</span>
                    <span class="badge badge-neutral">${esc(t.metode_bayar || 'Tunai')}</span>
                  </div>
                </div>
                <div style="text-align:right">
                  <strong class="text-primary" style="font-size:16px">${esc(U.formatRupiah(t.total_harga))}</strong>
                  <div class="text-muted">${esc(t.tanggal)} ${esc(t.waktu || '')}</div>
                </div>
              </div>
              <div class="order-identities">
                <span class="badge badge-primary">👤 ${esc(det.customer || 'Pelanggan Umum')}</span>
                ${det.customerNote ? `<span class="badge badge-teal">📝 ${esc(det.customerNote)}</span>` : ''}
              </div>
              <div class="order-items-box">
                ${items.length === 0 ? `<span class="text-muted">Tidak ada rincian item</span>` : items.map((it) => `
                  <div class="row-between">
                    <span><strong>${it.qty}x</strong> ${esc(it.namaProduk || it.item_name || 'Item')}</span>
                    <span>${esc(U.formatRupiah((Number(it.qty) || 1) * (Number(it.hargaJual || it.unit_price) || 0)))}</span>
                  </div>
                `).join('')}
              </div>
              <div class="order-actions">
                <button class="btn btn-soft-primary btn-sm" data-pos-edit="${esc(t.id_transaksi)}">🛒 Keranjang</button>
                <button class="btn btn-outline-primary btn-sm" data-pos-receipt="${esc(t.id_transaksi)}">🧾 Struk</button>
                <button class="btn btn-success btn-sm" data-pos-settle="${esc(t.id_transaksi)}">✅ ${isHutang ? 'Lunasi' : 'Bayar'}</button>
                <button class="btn btn-outline-danger btn-sm" data-pos-del="${esc(t.id_transaksi)}">Hapus</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderOnlineOrdersListHtml(state) {
    const q = state.orderSearch.trim().toLowerCase();
    const filtered = state.orders.filter((o) => {
      if (Number(o.is_deleted)) return false;
      const st = String(o.order_status || '').toUpperCase();
      if (st === 'SELESAI') return false;
      const stOk = state.orderStatusFilter === 'SEMUA'
        ? !['DITOLAK', 'DIBATALKAN'].includes(st)
        : state.orderStatusFilter === 'WAITING'
          ? ['MENUNGGU_VALIDASI', 'MENUNGGU_UPLOAD_BUKTI', 'MENUNGGU_VALIDASI_BAYAR'].includes(st)
          : state.orderStatusFilter === 'CLOSED'
            ? ['DITOLAK', 'DIBATALKAN'].includes(st)
            : st === state.orderStatusFilter;
      const qOk = !q ||
        String(o.queue_code || '').toLowerCase().includes(q) ||
        String(o.customer_name || '').toLowerCase().includes(q) ||
        String(o.table_code || '').toLowerCase().includes(q) ||
        String(o.customer_whatsapp || '').toLowerCase().includes(q);
      return stOk && qOk;
    });

    if (filtered.length === 0) {
      return `
        <div class="card empty-state">
          <strong>Tidak ada pesanan online aktif</strong>Pesanan yang sudah selesai otomatis dipindahkan ke menu <strong>Riwayat Penjualan</strong>.
        </div>
      `;
    }

    return `
      <div class="order-grid">
        ${filtered.map((o) => {
          const st = String(o.order_status || '').toUpperCase();
          const badgeCls = (st === 'DITOLAK' || st === 'DIBATALKAN') ? 'badge-danger'
            : (st === 'MENUNGGU_VALIDASI_BAYAR' || st === 'MENUNGGU_UPLOAD_BUKTI') ? 'badge-warning'
            : st === 'DIPROSES' || st === 'SIAP_DIAMBIL' ? 'badge-teal'
            : 'badge-primary';
          const cust = String(o.customer_name || '').trim() || 'Pelanggan Online';
          const table = String(o.table_code || '').trim();
          const tableLabel = table ? `Meja ${table}` : (o.service_mode === 'DINE_IN' ? 'Dine-In' : 'Take Away');
          const items = Array.isArray(o.items) ? o.items : [];
          const shippingFee = Number(o.shipping_fee) || 0;
          const courier = String(o.courier_name || '').trim();
          const canFinish = U.isActionableOrderStatus(st);
          const isNonCash = ['QRIS', 'BANK_TRANSFER'].includes(String(o.payment_method || '').toUpperCase());

          return `
            <div class="order-card">
              <div class="order-card-head">
                <div>
                  <div class="order-code">#${esc(o.queue_code || String(o.id || '').slice(-6))}</div>
                  <span class="badge ${badgeCls}">${esc(U.formatOrderStatusLabel(st, o.service_mode))}</span>
                  <span class="badge badge-neutral">${esc(o.payment_method || 'TUNAI')}</span>
                </div>
                <div style="text-align:right">
                  <strong class="text-primary" style="font-size:16px">${esc(U.formatRupiah(o.grand_total))}</strong>
                  <div class="text-muted">${esc(o.queue_date || '')}</div>
                </div>
              </div>

              <div class="order-identities">
                <span class="badge badge-primary">👤 ${esc(cust)}</span>
                <span class="badge badge-teal">🪑 ${esc(tableLabel)}</span>
                ${o.customer_whatsapp ? `<span class="badge badge-neutral">📱 ${esc(o.customer_whatsapp)}</span>` : ''}
                ${(shippingFee > 0 || courier) ? `<span class="badge badge-warning">🚚 ${esc(courier || 'Kurir')}: ${esc(U.formatRupiah(shippingFee))}</span>` : ''}
              </div>

              <div class="order-items-box">
                ${items.length === 0 ? `<span class="text-muted">Tidak ada rincian item</span>` : items.map((it) => `
                  <div class="row-between">
                    <span><strong>${it.qty}x</strong> ${esc(it.item_name)}${it.variant_label ? ` <em>(${esc(it.variant_label)})</em>` : ''}</span>
                    <span>${esc(U.formatRupiah(it.line_total))}</span>
                  </div>
                `).join('')}
              </div>

              <div class="order-actions">
                <button class="btn btn-soft-primary btn-sm" data-ord-cart="${esc(o.id)}">🛒 Keranjang</button>
                <button class="btn btn-outline btn-sm" data-ord-ship="${esc(o.id)}">🚚 Ongkir</button>
                ${st === 'MENUNGGU_VALIDASI_BAYAR' ? `<button class="btn btn-warning btn-sm" data-ord-proof="${esc(o.id)}">🔍 Bukti Bayar</button>` : ''}
                ${st === 'MENUNGGU_VALIDASI' && isNonCash ? `<button class="btn btn-teal btn-sm" data-ord-status="${esc(o.id)}" data-target="MENUNGGU_UPLOAD_BUKTI">Terima &amp; Minta Bukti</button>` : ''}
                ${st === 'MENUNGGU_VALIDASI' && !isNonCash ? `<button class="btn btn-teal btn-sm" data-ord-status="${esc(o.id)}" data-target="DIPROSES">Terima &amp; Proses</button>` : ''}
                ${st === 'DIPROSES' ? `<button class="btn btn-teal btn-sm" data-ord-status="${esc(o.id)}" data-target="SIAP_DIAMBIL">${String(o.service_mode || '').toUpperCase() === 'TAKE_AWAY' ? 'Siap Diambil' : 'Siap'}</button>` : ''}
                ${canFinish ? `<button class="btn btn-success btn-sm" data-ord-finish="${esc(o.id)}">✅ Selesai</button>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderOrdersListPartialHtml(state) {
    return state.ordersMainTab === 'pos'
      ? renderPosOrdersListHtml(state)
      : renderOnlineOrdersListHtml(state);
  }

  function renderOrdersHtml(ctx) {
    const { state, activeOnlineOrdersCount } = ctx;
    const posPending = getPendingPosTransactions(state);
    const activeOnlineCount = activeOnlineOrdersCount();

    const mainTabBar = `
      <div class="chip-row mb-3">
        <button class="chip ${state.ordersMainTab === 'pos' ? 'active' : ''}" data-ord-maintab="pos">
          POS &amp; Hutang (${posPending.length})
        </button>
        <button class="chip ${state.ordersMainTab === 'online' ? 'active' : ''}" data-ord-maintab="online">
          Antrean Online (${activeOnlineCount})
        </button>
      </div>
    `;

    if (state.ordersMainTab === 'pos') {
      const selCount = state.posOrderSelIds.size;
      return `
        ${mainTabBar}
        <div class="toolbar">
          <input class="input grow" type="search" id="ord-search-in" value="${esc(state.orderSearch)}" placeholder="Cari transaksi pending / hutang, pelanggan, atau meja...">
          ${selCount >= 2 ? `<button class="btn btn-warning" id="pos-merge-btn">Gabungkan (${selCount})</button>` : ''}
          <button class="btn btn-outline" id="ord-refresh-btn">↻ Sinkron</button>
        </div>
        <div id="ord-list-wrap">${renderPosOrdersListHtml(state)}</div>
      `;
    }

    const tabs = [
      { key: 'SEMUA', label: 'Aktif' },
      { key: 'WAITING', label: 'Konfirmasi & Bayar' },
      { key: 'DIPROSES', label: 'Diproses' },
      { key: 'SIAP_DIAMBIL', label: 'Siap' },
      { key: 'CLOSED', label: 'Ditolak/Batal' }
    ];

    return `
      ${mainTabBar}
      <div class="toolbar">
        <input class="input" style="max-width:170px" type="date" id="ord-date-in" value="${esc(state.ordersDate)}">
        <input class="input grow" type="search" id="ord-search-in" value="${esc(state.orderSearch)}" placeholder="Cari kode antrean, nama pelanggan, meja, atau WA...">
        <button class="btn btn-outline" id="ord-refresh-btn">↻ Refresh Live</button>
      </div>
      <div class="chip-row mb-3">
        ${tabs.map((tb) => `
          <button class="chip ${state.orderStatusFilter === tb.key ? 'active' : ''}" data-ord-st="${tb.key}">
            ${esc(tb.label)}
          </button>
        `).join('')}
      </div>
      <div id="ord-list-wrap">${renderOnlineOrdersListHtml(state)}</div>
    `;
  }

  function openRejectProofModal(ctx, order) {
    const { api, toast, openModal, closeModal, pollOrdersOnly } = ctx;
    openModal(
      `Tolak Bukti Pembayaran #${order.queue_code || order.id.slice(-6)}`,
      `
        <div class="field">
          <label for="prf-reject-reason">Alasan Penolakan *</label>
          <textarea class="input" id="prf-reject-reason" rows="3" placeholder="Contoh: Nominal tidak sesuai atau gambar buram"></textarea>
        </div>
      `,
      `
        <button class="btn btn-outline" id="prf-rj-back">Kembali</button>
        <button class="btn btn-danger" id="prf-rj-submit">Konfirmasi Tolak</button>
      `
    );
    document.getElementById('prf-rj-back').onclick = () => openProofModal(ctx, order);
    document.getElementById('prf-rj-submit').onclick = async () => {
      const reason = (document.getElementById('prf-reject-reason').value || '').trim();
      if (!reason) { toast('Isi alasan penolakan terlebih dahulu.', 'warning'); return; }
      try {
        await api.orderVerifyPayment(order.id, 'REJECT', reason);
        closeModal();
        toast('Bukti pembayaran ditolak.', 'warning');
        await pollOrdersOnly();
      } catch (err) { toast(err.message, 'error'); }
    };
  }

  async function openProofModal(ctx, order) {
    const { state, api, toast, openModal, closeModal, pollOrdersOnly } = ctx;
    openModal(
      `Bukti Pembayaran #${order.queue_code || order.id.slice(-6)}`,
      `<div class="empty-state">Memuat bukti bayar dari penyimpanan privat...</div>`,
      `
        <button class="btn btn-outline" id="prf-close">Tutup</button>
        <button class="btn btn-danger" id="prf-reject">Tolak</button>
        <button class="btn btn-success" id="prf-approve">Setujui &amp; Proses</button>
      `
    );
    document.getElementById('prf-close').onclick = closeModal;
    document.getElementById('prf-approve').onclick = async () => {
      try {
        await api.orderVerifyPayment(order.id, 'APPROVE', '');
        closeModal();
        toast('Pembayaran disetujui. Pesanan diproses.', 'success');
        await pollOrdersOnly();
      } catch (err) { toast(err.message, 'error'); }
    };
    document.getElementById('prf-reject').onclick = () => openRejectProofModal(ctx, order);
    try {
      const blob = await api.orderPaymentProofBlob(order.id);
      if (state.proofBlobUrl) {
        try { URL.revokeObjectURL(state.proofBlobUrl); } catch (_) { /* ignore */ }
      }
      const url = URL.createObjectURL(blob);
      state.proofBlobUrl = url;
      const body = document.querySelector('#active-modal-overlay .modal-body');
      if (body) {
        body.innerHTML = `<img src="${url}" alt="Bukti Bayar" style="max-width:100%;border-radius:12px;display:block;margin:0 auto">`;
      } else {
        try { URL.revokeObjectURL(url); } catch (_) { /* ignore */ }
        state.proofBlobUrl = '';
      }
    } catch (err) {
      const body = document.querySelector('#active-modal-overlay .modal-body');
      if (body) body.innerHTML = `<div class="empty-state text-danger">Gagal memuat bukti bayar: ${esc(err.message)}</div>`;
    }
  }

  function openOrderShippingModal(ctx, order) {
    const { api, toast, openModal, closeModal, pollOrdersOnly, QUICK_COURIERS } = ctx;
    openModal(
      `Ongkir Pesanan #${order.queue_code || order.id.slice(-6)}`,
      `
        <div class="field">
          <label for="ord-ship-courier">Nama Kurir</label>
          <input class="input" id="ord-ship-courier" value="${esc(order.courier_name || '')}" placeholder="GoSend / JNE / Kurir Toko">
        </div>
        <div class="chip-row mb-3">
          ${QUICK_COURIERS.map((c) => `<button type="button" class="chip" data-os-pick="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <div class="field">
          <label for="ord-ship-fee">Nominal Ongkir (Rp)</label>
          <input class="input" id="ord-ship-fee" type="number" min="0" value="${Number(order.shipping_fee) || 0}">
        </div>
      `,
      `
        <button class="btn btn-outline" id="os-cancel">Batal</button>
        <button class="btn btn-primary" id="os-save">Simpan ke Server</button>
      `
    );
    document.querySelectorAll('[data-os-pick]').forEach((b) => {
      b.onclick = () => { document.getElementById('ord-ship-courier').value = b.getAttribute('data-os-pick'); };
    });
    document.getElementById('os-cancel').onclick = closeModal;
    document.getElementById('os-save').onclick = async () => {
      const c = document.getElementById('ord-ship-courier').value.trim();
      const f = Math.max(0, Math.round(Number(document.getElementById('ord-ship-fee').value) || 0));
      try {
        await api.orderUpdateShipping(order.id, c, f);
        closeModal();
        toast('Ongkir pesanan diperbarui.', 'success');
        await pollOrdersOnly();
      } catch (err) { toast(err.message, 'error'); }
    };
  }

  function bindOrdersListEvents(ctx) {
    const {
      state, api, toast, render, confirmDialog,
      openReceiptModal, loadOnlineOrderIntoCart,
      pollOrdersOnly, buildTrxFromOnlineOrder, renderSidebarBadgeOnly
    } = ctx;

    if (state.ordersMainTab === 'pos') {
      document.querySelectorAll('[data-pos-chk]').forEach((chk) => {
        chk.onchange = () => {
          const id = chk.getAttribute('data-pos-chk');
          if (chk.checked) state.posOrderSelIds.add(id); else state.posOrderSelIds.delete(id);
          render();
        };
      });
      document.querySelectorAll('[data-pos-edit]').forEach((b) => {
        b.onclick = () => {
          const t = state.transactions.find((x) => x.id_transaksi === b.getAttribute('data-pos-edit'));
          if (!t) return;
          const d = U.parseDetailJson(t.detail_item_json);
          state.cart = (d.items || []).map((it) => ({
            productId: it.productId || it.product_id || U.genId('item'),
            kodeBarcode: it.kodeBarcode || '',
            namaProduk: it.namaProduk || it.item_name || 'Item',
            hargaJual: Math.round(Number(it.hargaJual || it.unit_price) || 0),
            qty: Math.max(1, Number(it.qty) || 1),
            satuan: it.satuan || 'pcs',
            fotoUrl: it.fotoUrl || ''
          }));
          state.shippingCourier = String(d.courierName || '').trim();
          state.shippingFee = Math.max(0, Number(d.shippingFee) || 0);
          state.cartNote = String(d.customerNote || '').trim();
          state.page = 'pos';
          toast('Pesanan dimuat ke keranjang.', 'success');
          render();
        };
      });
      document.querySelectorAll('[data-pos-receipt]').forEach((b) => {
        b.onclick = () => {
          const t = state.transactions.find((x) => x.id_transaksi === b.getAttribute('data-pos-receipt'));
          if (t) openReceiptModal(t);
        };
      });
      document.querySelectorAll('[data-pos-settle]').forEach((b) => {
        b.onclick = async () => {
          const t = state.transactions.find((x) => x.id_transaksi === b.getAttribute('data-pos-settle'));
          if (!t) return;
          const tot = Math.round(Number(t.total_harga) || 0);
          const updated = Object.assign({}, t, {
            status: 'Selesai',
            bayar: tot,
            kembalian: 0,
            updated_at_ms: Date.now()
          });
          try {
            await api.syncUpsert('transactions', [updated]);
            state.transactions = state.transactions.map((x) => x.id_transaksi === t.id_transaksi ? updated : x);
            toast('Pembayaran berhasil dilunasi!', 'success');
            render();
            openReceiptModal(updated, {
              title: 'Pembayaran Lunas — Preview Struk',
              subtitle: 'Transaksi sudah dipindahkan ke Riwayat Penjualan.',
              closeLabel: 'Tidak Print'
            });
          } catch (err) { toast(err.message, 'error'); }
        };
      });
      document.querySelectorAll('[data-pos-del]').forEach((b) => {
        b.onclick = async () => {
          const id = b.getAttribute('data-pos-del');
          const ok = await confirmDialog({
            title: 'Hapus Pesanan Pending',
            message: 'Hapus pesanan pending/hutang ini dari riwayat?',
            confirmText: 'Hapus',
            danger: true
          });
          if (!ok) return;
          try {
            await api.syncDelete('transactions', [id]);
            state.transactions = state.transactions.filter((x) => x.id_transaksi !== id);
            state.posOrderSelIds.delete(id);
            toast('Pesanan dihapus.', 'success');
            render();
          } catch (err) { toast(err.message, 'error'); }
        };
      });
      return;
    }

    document.querySelectorAll('[data-ord-cart]').forEach((b) => {
      b.onclick = () => { const o = state.orders.find((x) => x.id === b.getAttribute('data-ord-cart')); loadOnlineOrderIntoCart(o); };
    });
    document.querySelectorAll('[data-ord-ship]').forEach((b) => {
      b.onclick = () => { const o = state.orders.find((x) => x.id === b.getAttribute('data-ord-ship')); if (o) openOrderShippingModal(ctx, o); };
    });
    document.querySelectorAll('[data-ord-proof]').forEach((b) => {
      b.onclick = () => { const o = state.orders.find((x) => x.id === b.getAttribute('data-ord-proof')); if (o) openProofModal(ctx, o); };
    });
    document.querySelectorAll('[data-ord-status]').forEach((b) => {
      b.onclick = async () => {
        const id = b.getAttribute('data-ord-status');
        const target = b.getAttribute('data-target');
        try { await api.orderUpdateStatus(id, target, ''); toast('Status pesanan diperbarui.', 'success'); await pollOrdersOnly(); }
        catch (err) { toast(err.message, 'error'); }
      };
    });
    document.querySelectorAll('[data-ord-finish]').forEach((b) => {
      b.onclick = async () => {
        const id = b.getAttribute('data-ord-finish');
        const ord = state.orders.find((x) => x.id === id);
        if (!ord) return;
        b.disabled = true;
        try {
          await api.orderUpdateStatus(id, 'SELESAI', 'Pesanan selesai');
          const trxRow = buildTrxFromOnlineOrder(ord);
          await api.syncUpsert('transactions', [trxRow]);

          const waNorm = U.normalizePhone628(ord.customer_whatsapp || '');
          if (waNorm && !state.customers.some((c) => U.normalizePhone628(c.no_telepon) === waNorm)) {
            const newCust = {
              id: U.genId('CUST'),
              nama: String(ord.customer_name || '').trim() || 'Pelanggan Online',
              no_telepon: waNorm,
              alamat: '',
              catatan: 'Pelanggan Pesanan Online',
              total_transaksi: 1,
              total_belanja: Number(ord.grand_total) || 0,
              total_hutang: 0,
              loyalty_points: 0,
              credit_balance: 0,
              tier_override: '',
              updated_at_ms: Date.now()
            };
            try {
              await api.syncUpsert('customers', [newCust]);
              state.customers.push(newCust);
            } catch (_) { /* ignore non-critical customer auto-save error */ }
          }

          state.orders = state.orders.map((x) => x.id === id ? Object.assign({}, x, { order_status: 'SELESAI' }) : x);
          const existingIdx = state.transactions.findIndex((t) => t.id_transaksi === trxRow.id_transaksi);
          if (existingIdx >= 0) state.transactions[existingIdx] = trxRow;
          else state.transactions.unshift(trxRow);

          renderSidebarBadgeOnly();
          render();
          toast('Pesanan selesai & masuk ke Riwayat Penjualan.', 'success');
          openReceiptModal(trxRow, {
            title: 'Pesanan Selesai — Preview Struk',
            subtitle: 'Pesanan telah dipindahkan ke Riwayat Penjualan. Mau cetak struk atau unduh gambar untuk pelanggan?',
            closeLabel: 'Tidak Print'
          });
          pollOrdersOnly();
        } catch (err) {
          b.disabled = false;
          toast(err.message, 'error');
        }
      };
    });
  }

  function updateOrdersListPartial(ctx) {
    const wrap = document.getElementById('ord-list-wrap');
    if (!wrap) { ctx.render(); return; }
    wrap.innerHTML = renderOrdersListPartialHtml(ctx.state);
    bindOrdersListEvents(ctx);
  }

  function bindOrdersEvents(ctx) {
    const { state, api, toast, render, syncAllData, pollOrdersOnly, confirmDialog, bindDebouncedSearch } = ctx;
    document.querySelectorAll('[data-ord-maintab]').forEach((b) => {
      b.onclick = () => { state.ordersMainTab = b.getAttribute('data-ord-maintab'); render(); };
    });
    bindDebouncedSearch('ord-search-in', (val) => {
      state.orderSearch = val;
      updateOrdersListPartial(ctx);
    }, 140);

    if (state.ordersMainTab === 'pos') {
      const ref = document.getElementById('ord-refresh-btn');
      if (ref) ref.onclick = () => syncAllData({ showToast: true });
      const mergeBtn = document.getElementById('pos-merge-btn');
      if (mergeBtn) {
        mergeBtn.onclick = async () => {
          const ids = Array.from(state.posOrderSelIds);
          const selected = state.transactions.filter((t) => ids.includes(t.id_transaksi));
          if (selected.length < 2) return;
          const ok = await confirmDialog({
            title: 'Gabungkan Transaksi',
            message: `Gabungkan ${selected.length} transaksi menjadi 1 pesanan baru?`,
            confirmText: 'Gabungkan'
          });
          if (!ok) return;
          const mergedItems = [];
          let mergedOngkir = 0;
          let mergedCourier = '';
          const mergedNames = [];
          for (const s of selected) {
            const d = U.parseDetailJson(s.detail_item_json);
            (d.items || []).forEach((it) => mergedItems.push(it));
            if (Number(d.shippingFee) > 0) mergedOngkir += Number(d.shippingFee);
            if (d.courierName && !mergedCourier) mergedCourier = d.courierName;
            if (d.customer) mergedNames.push(d.customer);
          }
          const totalHarga = selected.reduce((sum, s) => sum + (Number(s.total_harga) || 0), 0);
          const newTrx = {
            id_transaksi: U.genId('TRX'),
            tanggal: U.todayIso(),
            waktu: U.nowTime(),
            kasir: (state.user && (state.user.nama || state.user.username)) || 'Kasir',
            metode_pesanan: 'Gabungan POS',
            metode_bayar: 'Tunai',
            total_harga: totalHarga,
            bayar: 0,
            kembalian: 0,
            status: 'Pending',
            detail_item_json: JSON.stringify({
              items: mergedItems,
              customer: [...new Set(mergedNames)].join(' + '),
              customerNote: `Gabungan ${selected.length} pesanan`,
              courierName: mergedCourier,
              shippingFee: mergedOngkir
            }),
            updated_at_ms: Date.now()
          };
          const oldRows = selected.map((s) => Object.assign({}, s, { status: 'Digabung', updated_at_ms: Date.now() }));
          try {
            await api.syncUpsert('transactions', [newTrx, ...oldRows]);
            state.posOrderSelIds.clear();
            toast('Pesanan berhasil digabung!', 'success');
            await syncAllData({ silent: true });
            render();
          } catch (err) { toast(err.message, 'error'); }
        };
      }
    } else {
      const dateIn = document.getElementById('ord-date-in');
      if (dateIn) dateIn.onchange = async (e) => { state.ordersDate = e.target.value; await pollOrdersOnly(); };
      const ref = document.getElementById('ord-refresh-btn');
      if (ref) ref.onclick = async () => { await pollOrdersOnly(); toast('Daftar pesanan diperbarui.', 'success'); };
      document.querySelectorAll('[data-ord-st]').forEach((c) => {
        c.onclick = () => { state.orderStatusFilter = c.getAttribute('data-ord-st'); render(); };
      });
    }

    bindOrdersListEvents(ctx);
  }

  window.KasirOrders = {
    getPendingPosTransactions,
    renderOrdersListPartialHtml,
    updateOrdersListPartial,
    renderOrdersHtml,
    openRejectProofModal,
    openProofModal,
    openOrderShippingModal,
    bindOrdersListEvents,
    bindOrdersEvents
  };
})();
