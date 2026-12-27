/**
 * Kasir KU Web — Modul POS / Transaksi (dipisahkan dari app.js)
 * Mendukung partial render grid produk (#pos-grid-wrap) saat mengetik / scan barcode.
 */
(function () {
  'use strict';

  const U = window.KasirUtil;
  const esc = U.esc;

  function isOutOfStock(p) {
    const s = Number(p && p.stok);
    return Number.isFinite(s) && s >= 0 && s < 999999 && s <= 0;
  }

  function getFilteredPosProducts(state) {
    const inStockProducts = state.products.filter((p) => !isOutOfStock(p));
    const q = state.posSearch.trim().toLowerCase();
    return inStockProducts.filter((p) => {
      const catOk = state.posCategory === 'Semua' || (p.kategori || 'Umum') === state.posCategory;
      const qOk = !q || String(p.nama_produk || '').toLowerCase().includes(q) || String(p.kode_barcode || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
  }

  function renderCartInnerHtml(ctx) {
    const { state, calcCartTotals } = ctx;
    const totals = calcCartTotals();
    return `
      <div class="row-between">
        <div>
          <strong style="font-size:15px">Keranjang (${totals.itemCount})</strong>
          ${state.linkedOrderCode ? `<div class="badge badge-teal mt-2">Order #${esc(state.linkedOrderCode)}</div>` : ''}
        </div>
        ${state.cart.length > 0 ? `<button class="btn btn-outline-danger btn-sm" id="cart-clear-btn">Kosongkan</button>` : ''}
      </div>

      <div class="cart-items">
        ${state.cart.length === 0 ? `
          <div class="empty-state" style="padding:24px 8px">
            <strong>Keranjang kosong</strong>Ketuk produk di sebelah kiri untuk menambahkan.
          </div>
        ` : state.cart.map((it) => `
          <div class="cart-row">
            <div class="cart-row-top">
              <div>
                <div class="cart-row-name">${esc(it.namaProduk)}</div>
                <div class="cart-row-price">${esc(U.formatRupiah(it.hargaJual))} / ${esc(it.satuan || 'pcs')}</div>
              </div>
              <strong class="text-primary">${esc(U.formatRupiah(it.hargaJual * it.qty))}</strong>
            </div>
            <div class="cart-qty-row">
              <div class="qty-stepper">
                <button class="qty-btn" data-qty-dec="${esc(it.productId)}" aria-label="Kurangi">−</button>
                <span class="qty-val">${it.qty}</span>
                <button class="qty-btn" data-qty-inc="${esc(it.productId)}" aria-label="Tambah">+</button>
              </div>
              <button class="btn btn-outline-danger btn-sm" data-qty-rm="${esc(it.productId)}">Hapus</button>
            </div>
          </div>
        `).join('')}
      </div>

      <button class="btn btn-outline-primary" style="width:100%" id="cart-ongkir-btn">
        🚚 ${state.shippingFee > 0 || state.shippingCourier
          ? `Ongkir: ${esc(state.shippingCourier || 'Kurir')} (${esc(U.formatRupiah(state.shippingFee))})`
          : '+ Ongkir (Kurir & Nominal)'}
      </button>

      <div class="cart-summary">
        <div class="sum-line"><span>Subtotal</span><span>${esc(U.formatRupiah(totals.subtotal))}</span></div>
        ${totals.serviceFee > 0 ? `<div class="sum-line"><span>${esc(state.store.service_fee_name || 'Biaya Layanan')}</span><span>${esc(U.formatRupiah(totals.serviceFee))}</span></div>` : ''}
        ${totals.taxAmount > 0 ? `<div class="sum-line"><span>${esc(state.store.tax_name || 'Pajak')} (${totals.taxPercent}%)</span><span>${esc(U.formatRupiah(totals.taxAmount))}</span></div>` : ''}
        ${totals.ongkir > 0 ? `<div class="sum-line"><span>Ongkir (${esc(state.shippingCourier || 'Kurir')})</span><span>${esc(U.formatRupiah(totals.ongkir))}</span></div>` : ''}
        <div class="sum-line total"><span>Total Bayar</span><span>${esc(U.formatRupiah(totals.grandTotal))}</span></div>
      </div>

      <button class="btn btn-primary" style="width:100%" id="cart-checkout-btn" ${state.cart.length === 0 ? 'disabled' : ''}>
        Bayar / Checkout (${esc(U.formatRupiah(totals.grandTotal))})
      </button>
    `;
  }

  function renderPosGridInnerHtml(ctx, filtered) {
    const { renderProductThumbHtml } = ctx;
    if (filtered.length === 0) {
      return `
        <div class="card empty-state">
          <strong>Produk tidak ditemukan</strong>Coba kata kunci lain atau tambahkan produk di menu Produk.
        </div>
      `;
    }
    return `
      <div class="pos-grid">
        ${filtered.map((p) => {
          const stok = Number(p.stok) || 0;
          const low = stok >= 0 && stok <= 5;
          return `
            <button class="product-card" type="button" data-add-prod="${esc(p.id)}">
              ${renderProductThumbHtml(p.foto_url, p.nama_produk, false)}
              <div class="product-name">${esc(p.nama_produk || 'Produk')}</div>
              <div class="row-between" style="width:100%">
                <span class="product-price">${esc(U.formatRupiah(p.harga_jual))}</span>
                <span class="product-stock ${low ? 'low' : ''}">Stok ${stok}</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function bindPosProductCards(ctx) {
    const { state, addToCart } = ctx;
    document.querySelectorAll('[data-add-prod]').forEach((card) => {
      card.onclick = () => {
        const p = state.products.find((x) => x.id === card.getAttribute('data-add-prod'));
        if (p && !isOutOfStock(p)) addToCart(p);
      };
    });
  }

  function updatePosGridPartial(ctx) {
    const { state, render } = ctx;
    const wrap = document.getElementById('pos-grid-wrap');
    if (!wrap) { render(); return; }
    wrap.innerHTML = renderPosGridInnerHtml(ctx, getFilteredPosProducts(state));
    const clr = document.getElementById('pos-clear-search');
    if (clr) clr.disabled = !state.posSearch;
    bindPosProductCards(ctx);
  }

  function renderPosHtml(ctx) {
    const { state, calcCartTotals } = ctx;
    const inStockProducts = state.products.filter((p) => !isOutOfStock(p));
    const categories = ['Semua'].concat([...new Set(inStockProducts.map((p) => p.kategori || 'Umum').filter(Boolean))].sort());
    const filtered = getFilteredPosProducts(state);
    const totals = calcCartTotals();

    return `
      <div class="pos-layout">
        <div>
          <div class="pos-toolbar">
            <div class="pos-search-row">
              <input class="input" id="pos-search-input" type="search" value="${esc(state.posSearch)}" placeholder="Cari produk atau scan barcode lalu Enter...">
              <button class="btn btn-outline" id="pos-clear-search" type="button" ${!state.posSearch ? 'disabled' : ''}>Reset</button>
            </div>
            <div class="chip-row">
              ${categories.map((cat) => `
                <button class="chip ${state.posCategory === cat ? 'active' : ''}" data-pos-cat="${esc(cat)}">${esc(cat)}</button>
              `).join('')}
            </div>
          </div>

          <div id="pos-grid-wrap">${renderPosGridInnerHtml(ctx, filtered)}</div>
        </div>

        <aside class="cart-pane" aria-label="Keranjang Belanja">
          ${renderCartInnerHtml(ctx)}
        </aside>
      </div>

      <button class="mobile-cart-bar ${state.cart.length > 0 ? 'visible' : ''}" id="mobile-cart-bar-btn" type="button">
        <span>🛒 ${totals.itemCount} item${state.shippingFee > 0 ? ' + Ongkir' : ''}</span>
        <strong>${esc(U.formatRupiah(totals.grandTotal))} ›</strong>
      </button>
    `;
  }

  function openOngkirModal(ctx) {
    const { state, api, toast, openModal, closeModal, render, pollOrdersOnly, QUICK_COURIERS } = ctx;
    openModal(
      'Tambah / Ubah Ongkir',
      `
        <div class="field">
          <label for="ongkir-courier-in">Nama Kurir / Pengiriman</label>
          <input class="input" id="ongkir-courier-in" type="text" value="${esc(state.shippingCourier)}" placeholder="Contoh: GoSend, JNE, Kurir Toko">
        </div>
        <div class="chip-row mb-3">
          ${QUICK_COURIERS.map((c) => `<button type="button" class="chip" data-pick-courier="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <div class="field">
          <label for="ongkir-fee-in">Nominal Ongkir (Rp)</label>
          <input class="input" id="ongkir-fee-in" type="number" min="0" step="500" value="${state.shippingFee || ''}" placeholder="Contoh: 15000">
        </div>
        ${state.linkedOrderId ? `<p class="text-muted">Ongkir ini juga akan langsung disinkronkan ke pesanan online <strong>#${esc(state.linkedOrderCode)}</strong> di server.</p>` : ''}
      `,
      `
        ${state.shippingFee > 0 || state.shippingCourier ? `<button class="btn btn-outline-danger" id="ongkir-remove-btn">Hapus Ongkir</button>` : ''}
        <button class="btn btn-outline" id="ongkir-cancel-btn">Batal</button>
        <button class="btn btn-primary" id="ongkir-save-btn">Simpan Ongkir</button>
      `
    );

    document.querySelectorAll('[data-pick-courier]').forEach((el) => {
      el.onclick = () => {
        document.getElementById('ongkir-courier-in').value = el.getAttribute('data-pick-courier');
      };
    });
    document.getElementById('ongkir-cancel-btn').onclick = closeModal;
    const rmBtn = document.getElementById('ongkir-remove-btn');
    if (rmBtn) {
      rmBtn.onclick = async () => {
        state.shippingCourier = '';
        state.shippingFee = 0;
        if (state.linkedOrderId) {
          try { await api.orderUpdateShipping(state.linkedOrderId, '', 0); } catch (err) { toast(err.message, 'warning'); }
        }
        closeModal();
        toast('Ongkir dihapus.', 'success');
        render();
      };
    }
    document.getElementById('ongkir-save-btn').onclick = async () => {
      const courier = document.getElementById('ongkir-courier-in').value.trim();
      const fee = Math.max(0, Math.round(Number(document.getElementById('ongkir-fee-in').value) || 0));
      state.shippingCourier = courier;
      state.shippingFee = fee;
      if (state.linkedOrderId) {
        try {
          await api.orderUpdateShipping(state.linkedOrderId, courier, fee);
          await pollOrdersOnly();
        } catch (err) {
          toast('Ongkir keranjang tersimpan; sinkron order gagal: ' + err.message, 'warning');
        }
      }
      closeModal();
      toast('Ongkir berhasil disimpan.', 'success');
      render();
    };
  }

  function openMobileCartModal(ctx) {
    ctx.openModal('Keranjang Belanja', `<div class="stack">${renderCartInnerHtml(ctx)}</div>`, '', false);
    bindCartEvents(ctx);
  }

  function openCheckoutModal(ctx) {
    const { state, api, toast, openModal, closeModal, render, syncAllData, calcCartTotals, clearCart, openReceiptModal } = ctx;
    if (state.cart.length === 0) return;
    const totals = calcCartTotals();
    const custOpts = state.customers.map((c) =>
      `<option value="${esc(c.id)}" ${state.cartCustomerId === c.id ? 'selected' : ''}>${esc(c.nama)} ${c.no_telepon ? `(${esc(c.no_telepon)})` : ''}</option>`
    ).join('');

    openModal(
      'Checkout Pembayaran',
      `
        <div class="card mb-3" style="background:var(--surface-var);box-shadow:none">
          <div class="sum-line"><span>Subtotal</span><span>${esc(U.formatRupiah(totals.subtotal))}</span></div>
          ${totals.serviceFee > 0 ? `<div class="sum-line"><span>${esc(state.store.service_fee_name || 'Biaya Layanan')}</span><span>${esc(U.formatRupiah(totals.serviceFee))}</span></div>` : ''}
          ${totals.taxAmount > 0 ? `<div class="sum-line"><span>${esc(state.store.tax_name || 'Pajak')}</span><span>${esc(U.formatRupiah(totals.taxAmount))}</span></div>` : ''}
          ${totals.ongkir > 0 ? `<div class="sum-line"><span>Ongkir (${esc(state.shippingCourier || 'Kurir')})</span><span>${esc(U.formatRupiah(totals.ongkir))}</span></div>` : ''}
          <div class="sum-line total"><span>Total Tagihan</span><span class="text-primary">${esc(U.formatRupiah(totals.grandTotal))}</span></div>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label for="co-mode">Mode Transaksi</label>
            <select class="select" id="co-mode">
              <option value="BAYAR_LANGSUNG">Bayar Langsung (Selesai)</option>
              <option value="BUAT_PESANAN">Simpan Pesanan (Belum Lunas)</option>
              <option value="HUTANG">Hutang / Tempo</option>
            </select>
          </div>
          <div class="field">
            <label for="co-method">Metode Pembayaran</label>
            <select class="select" id="co-method">
              <option value="Tunai">Tunai</option>
              <option value="QRIS">QRIS</option>
              <option value="Transfer Bank">Transfer Bank</option>
              <option value="E-Wallet">E-Wallet</option>
              <option value="Debit / Kredit">Debit / Kredit</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label for="co-customer">Pelanggan (Opsional)</label>
          <select class="select" id="co-customer">
            <option value="">-- Pelanggan Umum --</option>
            ${custOpts}
          </select>
        </div>

        <div class="field">
          <label for="co-note">Catatan / Meja (Opsional)</label>
          <input class="input" id="co-note" type="text" value="${esc(state.cartNote)}" placeholder="Misal: Meja 04 / tanpa sambal">
        </div>

        <div class="field" id="co-cash-wrap">
          <label for="co-paid">Nominal Diterima (Rp)</label>
          <input class="input" id="co-paid" type="number" min="0" value="${totals.grandTotal}">
          <div class="chip-row mt-2">
            ${[totals.grandTotal, 20000, 50000, 100000, 200000].filter((v, i, a) => a.indexOf(v) === i).map((nom) =>
              `<button type="button" class="chip" data-quick-cash="${nom}">${esc(U.formatRupiah(nom))}</button>`
            ).join('')}
          </div>
          <div class="mt-2 fw-700" id="co-change-label">Kembalian: Rp 0</div>
        </div>
      `,
      `
        <button class="btn btn-outline" id="co-cancel-btn">Batal</button>
        <button class="btn btn-success" id="co-submit-btn">Simpan Transaksi</button>
      `
    );

    const paidInput = document.getElementById('co-paid');
    const changeLbl = document.getElementById('co-change-label');
    const methodSel = document.getElementById('co-method');
    const modeSel = document.getElementById('co-mode');
    const cashWrap = document.getElementById('co-cash-wrap');

    const updateChange = () => {
      const paid = Number(paidInput.value) || 0;
      const diff = paid - totals.grandTotal;
      changeLbl.textContent = diff >= 0
        ? `Kembalian: ${U.formatRupiah(diff)}`
        : `Kurang: ${U.formatRupiah(Math.abs(diff))}`;
      changeLbl.className = 'mt-2 fw-700 ' + (diff >= 0 ? 'text-success' : 'text-danger');
    };
    paidInput.oninput = updateChange;
    updateChange();

    const syncModeUi = () => {
      const isDirect = modeSel.value === 'BAYAR_LANGSUNG';
      cashWrap.classList.toggle('hidden', !isDirect || methodSel.value !== 'Tunai');
    };
    methodSel.onchange = syncModeUi;
    modeSel.onchange = syncModeUi;

    document.querySelectorAll('[data-quick-cash]').forEach((b) => {
      b.onclick = () => { paidInput.value = b.getAttribute('data-quick-cash'); updateChange(); };
    });
    document.getElementById('co-cancel-btn').onclick = closeModal;

    document.getElementById('co-submit-btn').onclick = async (e) => {
      const btn = e.currentTarget;
      const mode = modeSel.value;
      const method = methodSel.value;
      const custId = document.getElementById('co-customer').value;
      const cust = state.customers.find((c) => c.id === custId);
      const note = document.getElementById('co-note').value.trim();

      let paid = totals.grandTotal;
      let change = 0;
      let status = 'Selesai';
      if (mode === 'BAYAR_LANGSUNG' && method === 'Tunai') {
        paid = Number(paidInput.value) || 0;
        if (paid < totals.grandTotal) {
          toast('Nominal bayar kurang dari total tagihan.', 'error');
          return;
        }
        change = paid - totals.grandTotal;
      } else if (mode === 'BUAT_PESANAN') {
        status = 'Pending';
        paid = 0;
      } else if (mode === 'HUTANG') {
        status = 'Hutang';
        paid = 0;
      }

      const trxId = state.linkedOrderId ? `ONL_${state.linkedOrderId}` : U.genId('TRX');
      const detailObj = {
        items: state.cart,
        customer: cust ? cust.nama : '',
        customerPhone: cust ? (cust.no_telepon || '') : '',
        customerNote: note,
        splitServiceFee: totals.serviceFee,
        splitTaxAmount: totals.taxAmount,
        splitTaxPercent: totals.taxPercent,
        courierName: state.shippingCourier,
        shippingFee: totals.ongkir,
        kasirRole: (state.user && state.user.role) || 'Kasir'
      };
      const trxRow = {
        id_transaksi: trxId,
        tanggal: U.todayIso(),
        waktu: U.nowTime(),
        kasir: (state.user && (state.user.nama || state.user.username)) || 'Kasir',
        metode_pesanan: state.linkedOrderId ? 'Web Online' : 'POS Web',
        metode_bayar: method,
        total_harga: totals.grandTotal,
        bayar: paid,
        kembalian: change,
        status,
        detail_item_json: JSON.stringify(detailObj),
        customer_id: custId || null,
        updated_at_ms: Date.now()
      };

      btn.disabled = true;
      btn.textContent = 'Menyimpan...';
      try {
        await api.syncUpsert('transactions', [trxRow]);
        if (!state.linkedOrderId) {
          const updatedProducts = [];
          for (const it of state.cart) {
            const p = state.products.find((pr) => pr.id === it.productId);
            if (p && Number(p.stok) >= 0 && Number(p.stok) < 999999) {
              const nextStok = Math.max(0, (Number(p.stok) || 0) - it.qty);
              updatedProducts.push(Object.assign({}, p, { stok: nextStok, updated_at_ms: Date.now() }));
            }
          }
          if (updatedProducts.length > 0) {
            await api.syncUpsert('products', updatedProducts);
          }
        } else {
          try {
            await api.orderUpdateStatus(state.linkedOrderId, 'SELESAI', 'Diselesaikan via Kasir KU Web');
          } catch (_) { /* ignore if already finished */ }
        }

        clearCart();
        closeModal();
        toast('Transaksi berhasil disimpan ke database!', 'success');
        await syncAllData({ silent: true });
        openReceiptModal(trxRow);
      } catch (err) {
        toast('Gagal menyimpan transaksi: ' + err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Simpan Transaksi';
      }
    };
  }

  function bindCartEvents(ctx) {
    const { state, clearCart, updateCartQty, render } = ctx;
    const clearBtn = document.getElementById('cart-clear-btn');
    if (clearBtn) clearBtn.onclick = clearCart;
    const ongkirBtn = document.getElementById('cart-ongkir-btn');
    if (ongkirBtn) ongkirBtn.onclick = () => openOngkirModal(ctx);
    const coBtn = document.getElementById('cart-checkout-btn');
    if (coBtn) coBtn.onclick = () => openCheckoutModal(ctx);
    document.querySelectorAll('[data-qty-inc]').forEach((b) => {
      b.onclick = () => { updateCartQty(b.getAttribute('data-qty-inc'), 1); if (document.getElementById('active-modal-overlay')) openMobileCartModal(ctx); };
    });
    document.querySelectorAll('[data-qty-dec]').forEach((b) => {
      b.onclick = () => { updateCartQty(b.getAttribute('data-qty-dec'), -1); if (document.getElementById('active-modal-overlay')) openMobileCartModal(ctx); };
    });
    document.querySelectorAll('[data-qty-rm]').forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute('data-qty-rm');
        state.cart = state.cart.filter((it) => it.productId !== id);
        render();
        if (document.getElementById('active-modal-overlay')) openMobileCartModal(ctx);
      };
    });
  }

  function bindPosEvents(ctx) {
    const { state, toast, addToCart, render, bindDebouncedSearch, clearSearchTimer } = ctx;
    const sIn = document.getElementById('pos-search-input');
    if (sIn) {
      bindDebouncedSearch('pos-search-input', (val) => {
        state.posSearch = val;
        updatePosGridPartial(ctx);
      }, 120);
      sIn.onkeydown = (e) => {
        if (e.key === 'Enter') {
          if (clearSearchTimer) clearSearchTimer('pos-search-input');
          const code = sIn.value.trim().toLowerCase();
          const exact = state.products.find((p) => !isOutOfStock(p) && (String(p.kode_barcode || '').toLowerCase() === code || String(p.id || '').toLowerCase() === code));
          if (exact) { state.posSearch = ''; addToCart(exact); }
          else toast('Produk tidak ditemukan atau stok habis.', 'warning');
        }
      };
    }
    const clr = document.getElementById('pos-clear-search');
    if (clr) clr.onclick = () => {
      state.posSearch = '';
      const si = document.getElementById('pos-search-input');
      if (si) { si.value = ''; si.focus(); }
      updatePosGridPartial(ctx);
    };
    document.querySelectorAll('[data-pos-cat]').forEach((c) => {
      c.onclick = () => { state.posCategory = c.getAttribute('data-pos-cat'); render(); };
    });
    bindPosProductCards(ctx);
    const mBar = document.getElementById('mobile-cart-bar-btn');
    if (mBar) mBar.onclick = () => openMobileCartModal(ctx);
    bindCartEvents(ctx);
  }

  window.KasirPOS = {
    isOutOfStock,
    renderCartInnerHtml,
    renderPosHtml,
    updatePosGridPartial,
    openOngkirModal,
    openMobileCartModal,
    openCheckoutModal,
    bindCartEvents,
    bindPosEvents
  };
})();
