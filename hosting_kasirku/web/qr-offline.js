/**
 * Kasir KU Offline QR Code Generator (Pure JS, ISO/IEC 18004, Byte Mode UTF-8, ECC Level M)
 * Zero external CDN/API dependencies. Works 100% offline for QR Meja, Take Away & Label Produk.
 * Supports Versions 1–10 (up to 213 UTF-8 bytes at ECC Level M).
 */
(function (global) {
  'use strict';

  // ---- GF(256) Arithmetic (primitive polynomial 0x11d) ----
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const msg = new Uint8Array(data.length + ecLen);
    msg.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = msg[i];
      if (coef !== 0) {
        for (let j = 1; j < gen.length; j++) {
          msg[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return msg.slice(data.length);
  }

  // ---- QR Version Tables for ECC Level M (Versions 1..10) ----
  // [ecPerBlock, group1Blocks, group1DataCw, group2Blocks, group2DataCw]
  const VERSION_M = [
    null,
    [10, 1, 16, 0, 0],   // V1  21x21, 16 data cw (14 bytes max)
    [16, 1, 28, 0, 0],   // V2  25x25, 28 data cw (26 bytes)
    [26, 1, 44, 0, 0],   // V3  29x29, 44 data cw (42 bytes)
    [18, 2, 32, 0, 0],   // V4  33x33, 64 data cw (62 bytes)
    [24, 2, 43, 0, 0],   // V5  37x37, 86 data cw (84 bytes)
    [16, 4, 27, 0, 0],   // V6  41x41, 108 data cw (106 bytes)
    [18, 4, 31, 0, 0],   // V7  45x45, 124 data cw (122 bytes)
    [22, 2, 38, 2, 39],  // V8  49x49, 154 data cw (152 bytes)
    [22, 3, 36, 2, 37],  // V9  53x53, 182 data cw (180 bytes)
    [26, 4, 43, 1, 44]   // V10 57x57, 216 data cw (213 bytes)
  ];

  // Alignment pattern centers per version (V1..V10)
  const ALIGN_POS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50]
  ];

  // Format info bits for ECC Level M (00) and masks 0..7 (pre-masked with 0x5412 per ISO/IEC 18004)
  const FORMAT_M = [
    0x5412, 0x5125, 0x5e7c, 0x5b4b,
    0x45f9, 0x40ce, 0x4f97, 0x4aa0
  ];

  // Version info bits for V7..V10 (BCH(18,6))
  const VERSION_INFO = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3
  };

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(String(str || '')));
    }
    const out = [];
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
      else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
    }
    return out;
  }

  function pickVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const cfg = VERSION_M[v];
      const totalDataCw = cfg[1] * cfg[2] + cfg[3] * cfg[4];
      const lenBits = v <= 9 ? 8 : 16;
      const capBits = totalDataCw * 8 - 4 - lenBits;
      if (byteLen * 8 <= capBits) return v;
    }
    return 0;
  }

  function buildCodewords(bytes, version) {
    const cfg = VERSION_M[version];
    const ecPerBlock = cfg[0];
    const g1Blocks = cfg[1], g1Data = cfg[2];
    const g2Blocks = cfg[3], g2Data = cfg[4];
    const totalDataCw = g1Blocks * g1Data + g2Blocks * g2Data;

    const bits = [];
    const pushBits = (val, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Byte mode indicator = 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    // Terminator (up to 4 zeros)
    const maxBits = totalDataCw * 8;
    for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCw.push(b);
    }
    // Pad bytes 0xEC, 0x11 alternating
    let padToggle = 0;
    while (dataCw.length < totalDataCw) {
      dataCw.push(padToggle === 0 ? 0xec : 0x11);
      padToggle ^= 1;
    }

    // Split into blocks & compute RS EC
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < g1Blocks; b++) {
      const blk = dataCw.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(Array.from(rsEncode(new Uint8Array(blk), ecPerBlock)));
    }
    for (let b = 0; b < g2Blocks; b++) {
      const blk = dataCw.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(Array.from(rsEncode(new Uint8Array(blk), ecPerBlock)));
    }

    // Interleave data codewords then EC codewords
    const finalCw = [];
    const maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) finalCw.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalCw.push(ecBlocks[b][i]);
      }
    }
    return finalCw;
  }

  function createMatrix(size) {
    const m = new Array(size);
    const fn = new Array(size);
    for (let r = 0; r < size; r++) {
      m[r] = new Uint8Array(size);
      fn[r] = new Uint8Array(size);
    }
    return { m, fn, size };
  }

  function setFn(mat, r, c, val) {
    if (r < 0 || c < 0 || r >= mat.size || c >= mat.size) return;
    mat.m[r][c] = val ? 1 : 0;
    mat.fn[r][c] = 1;
  }

  function drawFinder(mat, top, left) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr, c = left + dc;
        if (r < 0 || c < 0 || r >= mat.size || c >= mat.size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark = inOuter && (
          dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        );
        setFn(mat, r, c, isDark);
      }
    }
  }

  function drawAlignment(mat, cr, cc) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const isDark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        setFn(mat, cr + dr, cc + dc, isDark);
      }
    }
  }

  function drawFormatInfo(mat, mask) {
    const bits = FORMAT_M[mask];
    const sz = mat.size;
    for (let i = 0; i <= 5; i++) setFn(mat, 8, i, (bits >>> (14 - i)) & 1);
    setFn(mat, 8, 7, (bits >>> 8) & 1);
    setFn(mat, 8, 8, (bits >>> 7) & 1);
    setFn(mat, 7, 8, (bits >>> 6) & 1);
    for (let i = 0; i <= 5; i++) setFn(mat, 5 - i, 8, (bits >>> (5 - i)) & 1);

    for (let i = 0; i <= 6; i++) setFn(mat, sz - 1 - i, 8, (bits >>> (14 - i)) & 1);
    for (let i = 0; i <= 7; i++) setFn(mat, 8, sz - 8 + i, (bits >>> (7 - i)) & 1);
  }

  function drawVersionInfo(mat, version) {
    if (version < 7) return;
    const bits = VERSION_INFO[version];
    if (!bits) return;
    const sz = mat.size;
    for (let i = 0; i < 18; i++) {
      const bit = (bits >>> i) & 1;
      const r = Math.floor(i / 3);
      const c = sz - 11 + (i % 3);
      setFn(mat, r, c, bit);
      setFn(mat, c, r, bit);
    }
  }

  function maskFn(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
      case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
      case 7: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
      default: return false;
    }
  }

  function penaltyScore(mat) {
    const sz = mat.size;
    const m = mat.m;
    let score = 0;

    // Rule 1: runs of 5+ same color
    for (let r = 0; r < sz; r++) {
      let run = 1;
      for (let c = 1; c < sz; c++) {
        if (m[r][c] === m[r][c - 1]) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
        else run = 1;
      }
    }
    for (let c = 0; c < sz; c++) {
      let run = 1;
      for (let r = 1; r < sz; r++) {
        if (m[r][c] === m[r - 1][c]) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
        else run = 1;
      }
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < sz - 1; r++) {
      for (let c = 0; c < sz - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
      }
    }
    // Rule 4: dark ratio balance
    let dark = 0;
    for (let r = 0; r < sz; r++) for (let c = 0; c < sz; c++) dark += m[r][c];
    const pct = (dark * 100) / (sz * sz);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function encodeMatrix(text) {
    const raw = utf8Bytes(text);
    const bytes = raw.length > 213 ? raw.slice(0, 213) : raw;
    const version = pickVersion(bytes.length) || 10;
    const size = version * 4 + 17;
    const cw = buildCodewords(bytes, version);

    const buildWithMask = (mask) => {
      const mat = createMatrix(size);
      drawFinder(mat, 0, 0);
      drawFinder(mat, 0, size - 7);
      drawFinder(mat, size - 7, 0);

      // Timing patterns
      for (let i = 8; i < size - 8; i++) {
        const v = (i % 2) === 0 ? 1 : 0;
        if (!mat.fn[6][i]) setFn(mat, 6, i, v);
        if (!mat.fn[i][6]) setFn(mat, i, 6, v);
      }

      // Alignment patterns
      const pos = ALIGN_POS[version];
      for (let i = 0; i < pos.length; i++) {
        for (let j = 0; j < pos.length; j++) {
          const r = pos[i], c = pos[j];
          if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
          drawAlignment(mat, r, c);
        }
      }

      // Dark module & reserve format/version areas
      setFn(mat, 4 * version + 9, 8, 1);
      for (let i = 0; i < 9; i++) {
        if (!mat.fn[8][i]) setFn(mat, 8, i, 0);
        if (!mat.fn[i][8]) setFn(mat, i, 8, 0);
      }
      for (let i = 0; i < 8; i++) {
        if (!mat.fn[8][size - 1 - i]) setFn(mat, 8, size - 1 - i, 0);
        if (!mat.fn[size - 1 - i][8]) setFn(mat, size - 1 - i, 8, 0);
      }
      drawVersionInfo(mat, version);

      // Place data + EC bits in zigzag columns
      let bitIdx = 0;
      const totalBits = cw.length * 8;
      let upward = true;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let step = 0; step < size; step++) {
          const r = upward ? (size - 1 - step) : step;
          for (let dx = 0; dx < 2; dx++) {
            const c = right - dx;
            if (mat.fn[r][c]) continue;
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (cw[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            if (maskFn(mask, r, c)) bit ^= 1;
            mat.m[r][c] = bit;
          }
        }
        upward = !upward;
      }

      drawFormatInfo(mat, mask);
      return mat;
    };

    let bestMat = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = buildWithMask(mask);
      const sc = penaltyScore(candidate);
      if (sc < bestScore) {
        bestScore = sc;
        bestMat = candidate;
      }
    }
    return bestMat;
  }

  function toSvg(text, size) {
    const px = Math.max(80, Number(size) || 180);
    const mat = encodeMatrix(text);
    const quiet = 3;
    const dim = mat.size + quiet * 2;
    let d = '';
    for (let r = 0; r < mat.size; r++) {
      for (let c = 0; c < mat.size; c++) {
        if (mat.m[r][c]) {
          d += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#FFFFFF"/><path d="${d}" fill="#0F172A"/></svg>`;
  }

  function toDataUrl(text, size) {
    const svg = toSvg(text, size);
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  global.KasirQR = {
    encodeMatrix,
    toSvg,
    toDataUrl
  };
})(window);
