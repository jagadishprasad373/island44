/*!
 * qrcode.js — minimal, dependency-free QR Code encoder (byte mode, versions 1-40, ECC L/M/Q/H).
 * Implements ISO/IEC 18004. Exposes a single global: QRCode.encode(text, eccLevel) -> matrix.
 *
 * Usage:
 *   var qr = QRCode.encode("https://example.com", "M");
 *   qr.size            // number of modules per side
 *   qr.isDark(x, y)    // true when the module at (x, y) is black
 */
(function (global) {
  'use strict';

  // Number of error correction codewords per block, indexed [ecc][version].
  var ECC_CODEWORDS_PER_BLOCK = {
    L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  };

  // Number of error correction blocks, indexed [ecc][version].
  var NUM_BLOCKS = {
    L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  };

  var ECC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  function toUtf8Bytes(str) {
    var out = [];
    var encoded = encodeURIComponent(str);
    for (var i = 0; i < encoded.length; i++) {
      if (encoded.charAt(i) === '%') {
        out.push(parseInt(encoded.substr(i + 1, 2), 16));
        i += 2;
      } else {
        out.push(encoded.charCodeAt(i));
      }
    }
    return out;
  }

  // Total number of data + error correction modules available in a version.
  function rawDataModules(version) {
    var result = (16 * version + 128) * version + 64;
    if (version >= 2) {
      var numAlign = Math.floor(version / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (version >= 7) result -= 36;
    }
    return result;
  }

  // Number of 8-bit data codewords (excluding error correction) for a version + ECC level.
  function dataCodewords(version, ecc) {
    return Math.floor(rawDataModules(version) / 8) -
      ECC_CODEWORDS_PER_BLOCK[ecc][version] * NUM_BLOCKS[ecc][version];
  }

  function alignmentPatternPositions(version) {
    if (version === 1) return [];
    var numAlign = Math.floor(version / 7) + 2;
    var step = (version === 32) ? 26
      : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
    var result = [6];
    for (var pos = version * 4 + 10; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
    return result;
  }

  /* ---- Galois field GF(256) arithmetic, primitive polynomial 0x11D ---- */

  function gfMultiply(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xFF;
  }

  function rsDivisor(degree) {
    var result = [];
    for (var i = 0; i < degree - 1; i++) result.push(0);
    result.push(1);
    var root = 1;
    for (var j = 0; j < degree; j++) {
      for (var k = 0; k < result.length; k++) {
        result[k] = gfMultiply(result[k], root);
        if (k + 1 < result.length) result[k] ^= result[k + 1];
      }
      root = gfMultiply(root, 0x02);
    }
    return result;
  }

  function rsRemainder(data, divisor) {
    var result = divisor.map(function () { return 0; });
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ result.shift();
      result.push(0);
      for (var j = 0; j < divisor.length; j++) result[j] ^= gfMultiply(divisor[j], factor);
    }
    return result;
  }

  /* ---- Bit stream ---- */

  function BitBuffer() { this.bits = []; }
  BitBuffer.prototype.append = function (value, length) {
    for (var i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
  };

  /* ---- Matrix helpers ---- */

  function makeMatrix(size, value) {
    var m = [];
    for (var y = 0; y < size; y++) {
      var row = [];
      for (var x = 0; x < size; x++) row.push(value);
      m.push(row);
    }
    return m;
  }

  function QR(version, ecc, modules, isFunction) {
    this.version = version;
    this.ecc = ecc;
    this.size = modules.length;
    this.modules = modules;
    this.isFunction = isFunction;
    this.mask = -1;
  }

  QR.prototype.isDark = function (x, y) {
    return !!this.modules[y][x];
  };

  QR.prototype.toArray = function () {
    return this.modules.map(function (row) { return row.slice(); });
  };

  function setFunctionModule(qr, x, y, isDark) {
    qr.modules[y][x] = isDark ? 1 : 0;
    qr.isFunction[y][x] = true;
  }

  function drawFinderPattern(qr, cx, cy) {
    for (var dy = -4; dy <= 4; dy++) {
      for (var dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        var x = cx + dx, y = cy + dy;
        if (x >= 0 && x < qr.size && y >= 0 && y < qr.size) {
          setFunctionModule(qr, x, y, dist !== 2 && dist !== 4);
        }
      }
    }
  }

  function drawAlignmentPattern(qr, cx, cy) {
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        setFunctionModule(qr, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }

  function drawFormatBits(qr, mask) {
    var data = (ECC_FORMAT_BITS[qr.ecc] << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;

    for (var j = 0; j <= 5; j++) setFunctionModule(qr, 8, j, (bits >>> j) & 1);
    setFunctionModule(qr, 8, 7, (bits >>> 6) & 1);
    setFunctionModule(qr, 8, 8, (bits >>> 7) & 1);
    setFunctionModule(qr, 7, 8, (bits >>> 8) & 1);
    for (var k = 9; k < 15; k++) setFunctionModule(qr, 14 - k, 8, (bits >>> k) & 1);

    for (var m = 0; m < 8; m++) setFunctionModule(qr, qr.size - 1 - m, 8, (bits >>> m) & 1);
    for (var n = 8; n < 15; n++) setFunctionModule(qr, 8, qr.size - 15 + n, (bits >>> n) & 1);
    setFunctionModule(qr, 8, qr.size - 8, 1); // Always-dark module
  }

  function drawVersionBits(qr) {
    if (qr.version < 7) return;
    var rem = qr.version;
    for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    var bits = (qr.version << 12) | rem;
    for (var j = 0; j < 18; j++) {
      var bit = (bits >>> j) & 1;
      var a = qr.size - 11 + (j % 3);
      var b = Math.floor(j / 3);
      setFunctionModule(qr, a, b, bit);
      setFunctionModule(qr, b, a, bit);
    }
  }

  function drawFunctionPatterns(qr) {
    var i;
    // Timing patterns
    for (i = 0; i < qr.size; i++) {
      setFunctionModule(qr, 6, i, i % 2 === 0);
      setFunctionModule(qr, i, 6, i % 2 === 0);
    }
    // Finder patterns (with separators)
    drawFinderPattern(qr, 3, 3);
    drawFinderPattern(qr, qr.size - 4, 3);
    drawFinderPattern(qr, 3, qr.size - 4);
    // Alignment patterns
    var pos = alignmentPatternPositions(qr.version);
    for (i = 0; i < pos.length; i++) {
      for (var j = 0; j < pos.length; j++) {
        var skipCorner = (i === 0 && j === 0) ||
          (i === 0 && j === pos.length - 1) ||
          (i === pos.length - 1 && j === 0);
        if (!skipCorner) drawAlignmentPattern(qr, pos[i], pos[j]);
      }
    }
    drawFormatBits(qr, 0); // Placeholder; rewritten once the mask is chosen.
    drawVersionBits(qr);
  }

  function addEccAndInterleave(data, version, ecc) {
    var numBlocks = NUM_BLOCKS[ecc][version];
    var blockEccLen = ECC_CODEWORDS_PER_BLOCK[ecc][version];
    var rawCodewords = Math.floor(rawDataModules(version) / 8);
    var numShortBlocks = numBlocks - rawCodewords % numBlocks;
    var shortBlockLen = Math.floor(rawCodewords / numBlocks);

    // Split the data into blocks and append error correction to each. Every block is
    // stored at the long-block length; short blocks leave a hole at index
    // (shortBlockLen - blockEccLen) that the interleaving step below skips.
    var blocks = [];
    var divisor = rsDivisor(blockEccLen);
    for (var i = 0, k = 0; i < numBlocks; i++) {
      var dataLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
      var dat = data.slice(k, k + dataLen);
      k += dataLen;
      var block = dat.slice();
      while (block.length < shortBlockLen + 1) block.push(0);
      var eccBytes = rsRemainder(dat, divisor);
      for (var e = 0; e < blockEccLen; e++) block[block.length - blockEccLen + e] = eccBytes[e];
      blocks.push(block);
    }

    // Interleave the blocks column by column.
    var result = [];
    for (var col = 0; col < shortBlockLen + 1; col++) {
      for (var b = 0; b < numBlocks; b++) {
        if (col !== shortBlockLen - blockEccLen || b >= numShortBlocks) result.push(blocks[b][col]);
      }
    }
    return result;
  }

  function drawCodewords(qr, codewords) {
    var i = 0; // Bit index into the codeword stream
    for (var right = qr.size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // Skip the vertical timing pattern column
      for (var vert = 0; vert < qr.size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? qr.size - 1 - vert : vert;
          if (!qr.isFunction[y][x] && i < codewords.length * 8) {
            qr.modules[y][x] = (codewords[i >>> 3] >>> (7 - (i & 7))) & 1;
            i++;
          }
        }
      }
    }
  }

  function maskBit(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return (x * y) % 2 + (x * y) % 3 === 0;
      case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
      case 7: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
    }
    return false;
  }

  function applyMask(qr, mask) {
    for (var y = 0; y < qr.size; y++) {
      for (var x = 0; x < qr.size; x++) {
        if (!qr.isFunction[y][x] && maskBit(mask, x, y)) qr.modules[y][x] ^= 1;
      }
    }
  }

  function finderPenalty(runHistory, size) {
    var n = runHistory[1];
    var core = n > 0 && runHistory[2] === n && runHistory[3] === n * 3 &&
      runHistory[4] === n && runHistory[5] === n;
    return (core && runHistory[0] >= n * 4 && runHistory[6] >= n ? 40 : 0) +
      (core && runHistory[6] >= n * 4 && runHistory[0] >= n ? 40 : 0);
  }

  function penaltyScore(qr) {
    var size = qr.size, score = 0, x, y, i;

    function addRun(runLength, history) {
      history.pop();
      history.unshift(runLength);
    }

    // Rules 1 and 3, evaluated per row and per column.
    for (y = 0; y < size; y++) {
      var runColor = 0, runLength = 0, history = [0, 0, 0, 0, 0, 0, 0], runStart = true;
      for (x = 0; x < size; x++) {
        if (qr.modules[y][x] === runColor && !runStart) {
          runLength++;
          if (runLength === 5) score += 3;
          else if (runLength > 5) score += 1;
        } else {
          if (!runStart) {
            addRun(runLength, history);
            if (runColor === 0) score += finderPenalty(history, size) ;
          } else {
            history.pop(); history.unshift(0);
          }
          runColor = qr.modules[y][x];
          runLength = 1;
          runStart = false;
        }
      }
      addRun(runLength, history);
      if (runColor === 1) { history.pop(); history.unshift(0); }
      score += finderPenalty(history, size);
    }
    for (x = 0; x < size; x++) {
      var cColor = 0, cLength = 0, cHistory = [0, 0, 0, 0, 0, 0, 0], cStart = true;
      for (y = 0; y < size; y++) {
        if (qr.modules[y][x] === cColor && !cStart) {
          cLength++;
          if (cLength === 5) score += 3;
          else if (cLength > 5) score += 1;
        } else {
          if (!cStart) {
            addRun(cLength, cHistory);
            if (cColor === 0) score += finderPenalty(cHistory, size);
          } else {
            cHistory.pop(); cHistory.unshift(0);
          }
          cColor = qr.modules[y][x];
          cLength = 1;
          cStart = false;
        }
      }
      addRun(cLength, cHistory);
      if (cColor === 1) { cHistory.pop(); cHistory.unshift(0); }
      score += finderPenalty(cHistory, size);
    }

    // Rule 2: 2x2 blocks of the same colour.
    for (y = 0; y < size - 1; y++) {
      for (x = 0; x < size - 1; x++) {
        var c = qr.modules[y][x];
        if (c === qr.modules[y][x + 1] && c === qr.modules[y + 1][x] && c === qr.modules[y + 1][x + 1]) {
          score += 3;
        }
      }
    }

    // Rule 4: proportion of dark modules.
    var dark = 0;
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) dark += qr.modules[y][x];
    var total = size * size;
    var k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    score += k * 10;
    return score;
  }

  /**
   * Encodes text as a QR Code.
   * @param {string} text - content to encode (UTF-8).
   * @param {string} [eccLevel] - "L", "M", "Q" or "H" (default "M").
   * @returns {{size:number, version:number, ecc:string, mask:number, isDark:function, toArray:function}}
   */
  function encode(text, eccLevel) {
    var ecc = (eccLevel || 'M').toUpperCase();
    if (!ECC_CODEWORDS_PER_BLOCK[ecc]) throw new Error('Unsupported error correction level: ' + eccLevel);

    var bytes = toUtf8Bytes(String(text));

    // Pick the smallest version that fits the payload.
    var version = 0;
    for (var v = 1; v <= 40; v++) {
      var capacityBits = dataCodewords(v, ecc) * 8;
      var countBits = v < 10 ? 8 : 16;
      if (4 + countBits + bytes.length * 8 <= capacityBits) { version = v; break; }
    }
    if (version === 0) throw new Error('Data too long for a QR Code at level ' + ecc);

    var bb = new BitBuffer();
    bb.append(0x4, 4); // Byte mode
    bb.append(bytes.length, version < 10 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) bb.append(bytes[i], 8);

    var capacity = dataCodewords(version, ecc) * 8;
    bb.append(0, Math.min(4, capacity - bb.bits.length)); // Terminator
    bb.append(0, (8 - bb.bits.length % 8) % 8);          // Byte alignment
    for (var pad = 0xEC; bb.bits.length < capacity; pad ^= 0xEC ^ 0x11) bb.append(pad, 8);

    var dataCw = [];
    for (var b = 0; b < bb.bits.length; b += 8) {
      var byteVal = 0;
      for (var j = 0; j < 8; j++) byteVal = (byteVal << 1) | bb.bits[b + j];
      dataCw.push(byteVal);
    }

    var allCw = addEccAndInterleave(dataCw, version, ecc);

    var size = version * 4 + 17;
    var qr = new QR(version, ecc, makeMatrix(size, 0), makeMatrix(size, false));
    drawFunctionPatterns(qr);
    drawCodewords(qr, allCw);

    // Choose the mask with the lowest penalty score.
    var bestMask = 0, minPenalty = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(qr, m);
      drawFormatBits(qr, m);
      var p = penaltyScore(qr);
      if (p < minPenalty) { minPenalty = p; bestMask = m; }
      applyMask(qr, m); // Undo (XOR is its own inverse)
    }
    applyMask(qr, bestMask);
    drawFormatBits(qr, bestMask);
    qr.mask = bestMask;
    return qr;
  }

  var QRCode = { encode: encode };

  if (typeof module === 'object' && module.exports) module.exports = QRCode;
  else global.QRCode = QRCode;
})(typeof window !== 'undefined' ? window : this);
