/**
 * Kasir KU Web — Ekspor Excel (.xlsx asli tanpa library), CSV, Impor (.xlsx/.csv) & PDF Formal
 * Paritas dengan ExcelManager.kt, ReportExcelCodec.kt, ReportExcelActionBar.kt & PdfExporter.kt.
 */
(function (global) {
  'use strict';

  const U = global.KasirUtil;
  const esc = U.esc;

  // ---- CRC32 & Minimal Uncompressed ZIP Writer (Pure JS, Offline-Ready OOXML .xlsx) ----
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
  function u32(v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }

  function buildZipBlob(files, mime) {
    const enc = new TextEncoder();
    const locals = [];
    const centrals = [];
    let offset = 0;

    for (const f of files) {
      const nameBytes = enc.encode(f.name);
      const dataBytes = (f.content instanceof Uint8Array) ? f.content : enc.encode(String(f.content));
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const localHeader = new Uint8Array([
        0x50, 0x4B, 0x03, 0x04, ...u16(20), ...u16(0), ...u16(0),
        ...u16(0), ...u16(0), ...u32(crc), ...u32(size), ...u32(size),
        ...u16(nameBytes.length), ...u16(0)
      ]);
      locals.push(localHeader, nameBytes, dataBytes);

      const centralHeader = new Uint8Array([
        0x50, 0x4B, 0x01, 0x02, ...u16(20), ...u16(20), ...u16(0), ...u16(0),
        ...u16(0), ...u16(0), ...u32(crc), ...u32(size), ...u32(size),
        ...u16(nameBytes.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
        ...u32(0), ...u32(offset)
      ]);
      centrals.push(centralHeader, nameBytes);
      offset += localHeader.length + nameBytes.length + dataBytes.length;
    }

    const centralSize = centrals.reduce((s, a) => s + a.length, 0);
    const eocd = new Uint8Array([
      0x50, 0x4B, 0x05, 0x06, ...u16(0), ...u16(0),
      ...u16(files.length), ...u16(files.length),
      ...u32(centralSize), ...u32(offset), ...u16(0)
    ]);
    return new Blob([...locals, ...centrals, eocd], { type: mime || 'application/zip' });
  }

  function xmlEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  }

  function colLetter(idx) {
    let n = idx + 1;
    let out = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  function downloadXlsx(filename, sheetName, rows) {
    const safeSheet = String(sheetName || 'Laporan').replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31) || 'Laporan';
    const sheetRowsXml = (rows || []).map((row, rIdx) => {
      const rNum = rIdx + 1;
      const cells = (row || []).map((val, cIdx) => {
        const ref = `${colLetter(cIdx)}${rNum}`;
        if (val === null || val === undefined || val === '') {
          return `<c r="${ref}" t="inlineStr"><is><t></t></is></c>`;
        }
        if (typeof val === 'number' && Number.isFinite(val)) {
          return `<c r="${ref}"><v>${val}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(val)}</t></is></c>`;
      }).join('');
      return `<row r="${rNum}">${cells}</row>`;
    }).join('');

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;
    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
    const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${xmlEsc(safeSheet)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;
    const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;
    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRowsXml}</sheetData></worksheet>`;

    const blob = buildZipBlob([
      { name: '[Content_Types].xml', content: contentTypes },
      { name: '_rels/.rels', content: rootRels },
      { name: 'xl/workbook.xml', content: workbook },
      { name: 'xl/_rels/workbook.xml.rels', content: wbRels },
      { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
    ], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.xlsx') ? filename : (filename + '.xlsx');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  // ---- Dynamic SheetJS Loader for .xlsx Import ----
  let sheetJsPromise = null;
  function loadSheetJs() {
    if (global.XLSX) return Promise.resolve(global.XLSX);
    if (sheetJsPromise) return sheetJsPromise;
    sheetJsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
      s.async = true;
      s.onload = () => global.XLSX ? resolve(global.XLSX) : reject(new Error('Library Excel gagal dimuat.'));
      s.onerror = () => reject(new Error('Tidak dapat memuat pembaca Excel (.xlsx). Gunakan format .csv jika offline.'));
      document.head.appendChild(s);
    });
    return sheetJsPromise;
  }

  async function parseSpreadsheetFile(file) {
    const name = String((file && file.name) || '').toLowerCase();
    if (name.endsWith('.csv') || name.endsWith('.txt')) {
      return U.parseCsvText(await file.text());
    }
    if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
      const XLSX = await loadSheetJs();
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) return [];
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { header: 1, defval: '' });
      return rows
        .map((r) => (Array.isArray(r) ? r.map((c) => String(c == null ? '' : c).trim()) : []))
        .filter((r) => r.some((c) => c !== ''));
    }
    return U.parseCsvText(await file.text());
  }

  // ---- Formal A4 PDF Export (via Print-to-PDF with Kasir KU Logo & KPI) ----
  function printFormalPdf(opts) {
    const o = opts || {};
    const store = o.store || {};
    const logoUrl = U.safeImgUrl(store.logo_url) || o.brandLogoUrl || './web/assets/logo_kasir_ku.png';
    const kpis = Array.isArray(o.kpis) ? o.kpis : [];
    const headers = Array.isArray(o.headers) ? o.headers : [];
    const rows = Array.isArray(o.rows) ? o.rows : [];
    const footerRow = Array.isArray(o.footerRow) ? o.footerRow : null;
    const nowStr = `${U.todayIso()} ${U.nowTime()}`;

    const html = `
      <div class="pdf-doc">
        <div class="pdf-kop">
          <img src="${esc(logoUrl)}" alt="Logo" class="pdf-logo" onerror="this.style.display='none'">
          <div class="pdf-kop-text">
            <div class="pdf-store-name">${esc(store.nama_warung || 'Kasir KU')}</div>
            <div class="pdf-store-meta">${esc(store.alamat || '')}${store.no_telepon ? ' • Telp: ' + esc(store.no_telepon) : ''}</div>
          </div>
          <div class="pdf-doc-meta">
            <div class="pdf-doc-title">${esc(o.title || 'Laporan Kasir KU')}</div>
            <div class="pdf-store-meta">${esc(o.subtitle || '')}</div>
            <div class="pdf-store-meta">Dicetak: ${esc(nowStr)}</div>
          </div>
        </div>
        ${kpis.length > 0 ? `
          <div class="pdf-kpi-row">
            ${kpis.map((k) => `<div class="pdf-kpi"><div class="pdf-kpi-lbl">${esc(k.label)}</div><div class="pdf-kpi-val">${esc(k.value)}</div></div>`).join('')}
          </div>
        ` : ''}
        <table class="pdf-table">
          <thead>
            <tr>${headers.map((h) => `<th class="${h.num ? 'num' : ''}">${esc(typeof h === 'string' ? h : h.label)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${rows.length === 0 ? `<tr><td colspan="${Math.max(1, headers.length)}" style="text-align:center;padding:16px">Tidak ada data.</td></tr>` :
              rows.map((r) => `<tr>${r.map((cell, ci) => {
                const isNum = headers[ci] && typeof headers[ci] === 'object' && headers[ci].num;
                return `<td class="${isNum ? 'num' : ''}">${esc(cell)}</td>`;
              }).join('')}</tr>`).join('')}
            ${footerRow ? `<tr class="pdf-foot">${footerRow.map((cell, ci) => {
              const isNum = headers[ci] && typeof headers[ci] === 'object' && headers[ci].num;
              return `<td class="${isNum ? 'num' : ''}">${esc(cell)}</td>`;
            }).join('')}</tr>` : ''}
          </tbody>
        </table>
        <div class="pdf-sign-row">
          <div>Dokumen dihasilkan oleh Kasir KU Web</div>
          <div class="pdf-sign-box">Mengetahui,<br><br><br>______________________</div>
        </div>
      </div>
    `;
    const root = document.getElementById('print-root');
    if (root) {
      root.innerHTML = html;
      setTimeout(() => window.print(), 120);
    }
  }

  // ---- Reusable Export Action Bar (Paritas ReportExcelActionBar.kt) ----
  function renderActionBarHtml(key, options) {
    const opts = options || {};
    const allowImport = opts.allowImport !== false;
    return `
      <div class="export-action-bar" data-export-bar="${esc(key)}">
        <button type="button" class="btn btn-outline btn-sm" data-exp-tpl="${esc(key)}">📥 Template XLSX</button>
        <button type="button" class="btn btn-success btn-sm" data-exp-xlsx="${esc(key)}">📊 Ekspor XLSX</button>
        <button type="button" class="btn btn-outline-success btn-sm" data-exp-csv="${esc(key)}">📄 CSV</button>
        <button type="button" class="btn btn-outline-danger btn-sm" data-exp-pdf="${esc(key)}">📕 Ekspor PDF</button>
        ${allowImport ? `
          <label class="btn btn-outline-primary btn-sm" style="cursor:pointer">
            📤 Impor XLSX/CSV
            <input type="file" accept=".xlsx,.xls,.csv,text/csv" class="hidden" data-exp-imp="${esc(key)}">
          </label>
        ` : ''}
      </div>
    `;
  }

  function bindActionBarEvents(key, handlers) {
    const h = handlers || {};
    const tpl = document.querySelector(`[data-exp-tpl="${key}"]`);
    if (tpl && h.onTemplate) tpl.onclick = h.onTemplate;
    const xl = document.querySelector(`[data-exp-xlsx="${key}"]`);
    if (xl && h.onXlsx) xl.onclick = h.onXlsx;
    const csv = document.querySelector(`[data-exp-csv="${key}"]`);
    if (csv && h.onCsv) csv.onclick = h.onCsv;
    const pdf = document.querySelector(`[data-exp-pdf="${key}"]`);
    if (pdf && h.onPdf) pdf.onclick = h.onPdf;
    const imp = document.querySelector(`[data-exp-imp="${key}"]`);
    if (imp && h.onImport) {
      imp.onchange = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        await h.onImport(file);
        e.target.value = '';
      };
    }
  }

  // ---- Pure Canvas High-DPI Receipt PNG Generator (Offline-Ready) ----
  function wrapTextLines(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    if (words.length === 0) return [''];
    const lines = [];
    let cur = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = cur + ' ' + words[i];
      if (ctx.measureText(test).width <= maxWidth) cur = test;
      else { lines.push(cur); cur = words[i]; }
    }
    lines.push(cur);
    return lines;
  }

  function loadLogoImage(src, allowAnonymous) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      if (allowAnonymous) img.crossOrigin = 'anonymous';
      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(val);
      };
      const timer = setTimeout(() => finish(null), 3500);
      img.onload = () => finish(img.naturalWidth > 0 ? img : null);
      img.onerror = () => finish(null);
      img.src = src;
    });
  }

  async function downloadReceiptPng(data) {
    const d = data || {};
    const items = Array.isArray(d.items) ? d.items : [];
    const splits = Array.isArray(d.splits) ? d.splits : [];
    const hasItemizedSplit = Boolean(d.hasItemizedSplit && splits.length > 0);
    const bankLines = Array.isArray(d.bankLines) ? d.bankLines : [];
    const scale = 2;
    const W = Math.max(360, Math.min(520, Number(d.paperWidth) || 400));
    const padX = 22;
    const innerW = W - padX * 2;
    const primaryLogo = String(d.logoUrl || '').trim();
    const fallbackLogo = String(d.fallbackLogoUrl || '').trim();
    let logoImg = primaryLogo
      ? await loadLogoImage(primaryLogo, /^https?:\/\//i.test(primaryLogo))
      : null;
    if (!logoImg && fallbackLogo && fallbackLogo !== primaryLogo) {
      logoImg = await loadLogoImage(fallbackLogo, false);
    }
    const fmtRp = (v) => 'Rp ' + Math.round(Number(v) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    const tmp = document.createElement('canvas').getContext('2d');
    tmp.font = 'bold 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const storeLines = wrapTextLines(tmp, d.storeName || 'Kasir KU', innerW);
    tmp.font = '11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const subLines = d.headerSubtitle ? wrapTextLines(tmp, d.headerSubtitle, innerW) : [];
    const addrLines = d.storeAddr ? wrapTextLines(tmp, d.storeAddr, innerW) : [];
    const footerLines = d.footerNote ? wrapTextLines(tmp, d.footerNote, innerW) : [];
    const itemNameBlocks = items.map((it) => wrapTextLines(tmp, it.name || 'Item', innerW));
    const bankBlocks = bankLines.map((b) => wrapTextLines(tmp, '• ' + b, innerW));

    let H = 26;
    if (logoImg) H += 68;
    H += storeLines.length * 22 + subLines.length * 15 + addrLines.length * 15 + (d.storeTel ? 16 : 0) + 18;
    H += (d.metaRows ? d.metaRows.length : 0) * 17 + 20;
    if (hasItemizedSplit) {
      H += 22;
      splits.forEach((sp) => {
        const spItems = Array.isArray(sp.items) ? sp.items : [];
        H += 20 + spItems.length * 16 + ((Number(sp.discountShare) > 0 ? 16 : 0) + (Number(sp.serviceShare) > 0 ? 16 : 0) + (Number(sp.taxShare) > 0 ? 16 : 0) + (Number(sp.discountShare) > 0 || Number(sp.serviceShare) > 0 || Number(sp.taxShare) > 0 ? 16 : 0)) + 26;
      });
      H += 18;
    } else {
      itemNameBlocks.forEach((lines, idx) => {
        const it = items[idx];
        H += lines.length * 15 + 17 + (it.note ? 15 : 0) + (it.discountLine ? 16 : 0) + 5;
      });
      H += 16;
    }
    H += (d.summaryRows ? d.summaryRows.length : 0) * 17;
    H += 30;
    H += (d.paymentRows ? d.paymentRows.length : 0) * 17;
    if (!hasItemizedSplit && splits.length > 0) H += 26 + splits.length * 34;
    if (bankBlocks.length > 0) H += 28 + bankBlocks.reduce((s, b) => s + b.length * 15, 0);
    if (d.loyaltyText) H += 34;
    if (d.barcodeData && d.barcodeData.bars) H += 64;
    H += 22 + footerLines.length * 15 + (d.promoFooter ? 20 : 0) + 24;

    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = Math.max(260, H) * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

    let y = 22;
    if (logoImg) {
      const maxH = 54;
      const ratio = Math.min(maxH / Math.max(1, logoImg.height), 120 / Math.max(1, logoImg.width));
      const dw = logoImg.width * ratio;
      const dh = logoImg.height * ratio;
      ctx.drawImage(logoImg, (W - dw) / 2, y, dw, dh);
      y += dh + 10;
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    storeLines.forEach((ln) => { y += 18; ctx.fillText(ln, W / 2, y); y += 3; });

    ctx.fillStyle = '#475569';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    subLines.forEach((ln) => { y += 14; ctx.fillText(ln, W / 2, y); y += 1; });
    addrLines.forEach((ln) => { y += 14; ctx.fillText(ln, W / 2, y); y += 1; });
    if (d.storeTel) { y += 14; ctx.fillText('Telp: ' + d.storeTel, W / 2, y); y += 1; }

    const drawDash = () => {
      y += 9;
      ctx.save();
      ctx.strokeStyle = '#94A3B8';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(W - padX, y);
      ctx.stroke();
      ctx.restore();
      y += 8;
    };

    const drawPair = (l, r, bold, color, size) => {
      const sz = size || 11.5;
      y += sz + 4;
      ctx.font = `${bold ? 'bold ' : ''}${sz}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.fillStyle = color || '#0F172A';
      ctx.textAlign = 'left';
      ctx.fillText(String(l || ''), padX, y);
      ctx.textAlign = 'right';
      ctx.fillText(String(r || ''), W - padX, y);
    };

    drawDash();
    (d.metaRows || []).forEach((mr) => drawPair(mr[0], mr[1], false, '#334155', 11));
    drawDash();

    if (hasItemizedSplit) {
      y += 14;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1D4ED8';
      ctx.font = 'bold 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(`RINCIAN PER PEMESAN (${splits.length} Orang)`, padX, y);
      y += 6;
      const sm = d.splitMeta || {};
      splits.forEach((sp, idx) => {
        const tag = sm.paymentMode === 'SINGLE' ? '' : `[${sp.method || '-'}]`;
        drawPair(`${idx + 1}. ${sp.payerName || 'Pemesan'}`, tag, true, '#0F172A', 11.5);
        (Array.isArray(sp.items) ? sp.items : []).forEach((si) => {
          drawPair(`  ${si.displayQtyLabel || (si.qty + 'x')} ${si.namaProduk || 'Item'}`, fmtRp(si.subtotal || 0), false, '#334155', 11);
        });
        if (Number(sp.discountShare) > 0 || Number(sp.serviceShare) > 0 || Number(sp.taxShare) > 0) {
          drawPair('  Subtotal', fmtRp(sp.subtotalItems || 0), false, '#475569', 10.5);
          if (Number(sp.discountShare) > 0) drawPair('  Diskon', '-' + fmtRp(sp.discountShare), false, '#475569', 10.5);
          if (Number(sp.serviceShare) > 0) drawPair('  ' + (sm.serviceLabel || 'Layanan'), '+' + fmtRp(sp.serviceShare), false, '#475569', 10.5);
          if (Number(sp.taxShare) > 0) drawPair('  ' + (sm.taxLabel || 'Pajak'), '+' + fmtRp(sp.taxShare), false, '#475569', 10.5);
        }
        drawPair(`  Total ${sp.payerName || ''}`, fmtRp(sp.amount || 0), true, '#0F172A', 11);
        y += 6;
      });
    } else {
      items.forEach((it, idx) => {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        itemNameBlocks[idx].forEach((ln) => { y += 14; ctx.fillText(ln, padX, y); y += 1; });
        if (it.note) {
          y += 14;
          ctx.fillStyle = '#1D4ED8';
          ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.fillText('  ' + it.note, padX, y);
        }
        drawPair('  ' + (it.qtyLine || ''), it.totalText || '', false, '#475569', 11);
        if (it.discountLine) {
          drawPair('  ' + it.discountLine, it.discountAmt || '', false, '#16A34A', 10.5);
        }
        y += 4;
      });
    }

    drawDash();
    (d.summaryRows || []).forEach((sr) => drawPair(sr[0], sr[1], false, '#334155', 11));
    drawPair(d.totalLabel || 'TOTAL', d.totalText || 'Rp 0', true, '#0F172A', 14);
    y += 4;
    (d.paymentRows || []).forEach((pr) => drawPair(pr[0], pr[1], false, '#334155', 11));

    if (!hasItemizedSplit && splits.length > 0) {
      drawDash();
      y += 14;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1D4ED8';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(`Bayar Terpisah (${splits.length} Orang)`, padX, y);
      splits.forEach((sp) => {
        drawPair(`• ${sp.payerName} [${sp.method || '-'}]`, fmtRp(sp.amount || 0), false, '#0F172A', 10.5);
        drawPair(`  Bayar: ${fmtRp(sp.paid || 0)}`, `Kembali: ${fmtRp(sp.change || 0)}`, false, '#64748B', 10);
      });
    }

    if (bankBlocks.length > 0) {
      drawDash();
      y += 14;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText('Info Transfer Non-Tunai:', padX, y);
      ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#0F172A';
      bankBlocks.forEach((lines) => lines.forEach((ln) => { y += 14; ctx.fillText(ln, padX, y); }));
    }

    if (d.loyaltyText) {
      y += 10;
      ctx.fillStyle = '#DBEAFE';
      ctx.fillRect(padX, y, innerW, 24);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1D4ED8';
      ctx.font = 'bold 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(d.loyaltyText, W / 2, y + 16);
      y += 26;
    }

    if (d.barcodeData && Array.isArray(d.barcodeData.bars)) {
      y += 10;
      const b = d.barcodeData;
      const drawW = Math.min(innerW, 240);
      const bx0 = (W - drawW) / 2;
      const sx = drawW / Math.max(1, b.width);
      ctx.fillStyle = '#0F172A';
      b.bars.forEach(([x, bw]) => {
        ctx.fillRect(bx0 + x * sx, y, Math.max(1, bw * sx), 36);
      });
      y += 48;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748B';
      ctx.font = '9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(d.barcodeText || b.text || '', W / 2, y);
      y += 4;
    }

    drawDash();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#475569';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    footerLines.forEach((ln) => { y += 14; ctx.fillText(ln, W / 2, y); y += 1; });
    if (d.promoFooter) {
      y += 17;
      ctx.fillStyle = '#64748B';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(d.promoFooter, W / 2, y);
    }

    const filename = String(d.filename || 'Struk_KasirKU.png').replace(/[^a-zA-Z0-9._-]/g, '_');
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) { resolve(false); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename.endsWith('.png') ? filename : (filename + '.png');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        resolve(true);
      }, 'image/png');
    });
  }

  global.KasirExport = {
    downloadXlsx,
    parseSpreadsheetFile,
    printFormalPdf,
    downloadReceiptPng,
    renderActionBarHtml,
    bindActionBarEvents
  };
})(window);
