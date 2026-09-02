/*!
 * qrlite — minimal QR Code (model 2, byte mode) encoder, versions 1-25.
 * Bundled locally so the QR page works offline and needs no CDN.
 */
(function (root) {
  'use strict';

  // [version][ecLevel L,M,Q,H] -> [blockCount, totalCodewords, dataCodewords, ...second group]
  var RS_BLOCKS = [
    [[1,26,19],[1,26,16],[1,26,13],[1,26,9]], // v1
    [[1,44,34],[1,44,28],[1,44,22],[1,44,16]], // v2
    [[1,70,55],[1,70,44],[2,35,17],[2,35,13]], // v3
    [[1,100,80],[2,50,32],[2,50,24],[4,25,9]], // v4
    [[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12]], // v5
    [[2,86,68],[4,43,27],[4,43,19],[4,43,15]], // v6
    [[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14]], // v7
    [[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15]], // v8
    [[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13]], // v9
    [[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16]], // v10
    [[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13]], // v11
    [[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15]], // v12
    [[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12]], // v13
    [[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13]], // v14
    [[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13]], // v15
    [[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16]], // v16
    [[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15]], // v17
    [[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15]], // v18
    [[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14]], // v19
    [[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16]], // v20
    [[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17]], // v21
    [[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13]], // v22
    [[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16]], // v23
    [[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17]], // v24
    [[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16]] // v25
  ];

  var ALIGN_POS = [
    [],
    [6,18],
    [6,22],
    [6,26],
    [6,30],
    [6,34],
    [6,22,38],
    [6,24,42],
    [6,26,46],
    [6,28,50],
    [6,30,54],
    [6,32,58],
    [6,34,62],
    [6,26,46,66],
    [6,26,48,70],
    [6,26,50,74],
    [6,30,54,78],
    [6,30,56,82],
    [6,30,58,86],
    [6,34,62,90],
    [6,28,50,72,94],
    [6,26,50,74,98],
    [6,30,54,78,102],
    [6,28,54,80,106],
    [6,32,58,84,110]
  ];

  var EC_INDEX = { L: 0, M: 1, Q: 2, H: 3 };
  var EC_FORMAT = { L: 1, M: 0, Q: 3, H: 2 };

  var EXP = new Uint8Array(512);
  var LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = [];
      for (var k = 0; k <= poly.length; k++) next.push(0);
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLength) {
    var gen = rsGenerator(ecLength);
    var res = [];
    for (var k = 0; k < ecLength; k++) res.push(0);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ res.shift();
      res.push(0);
      for (var j = 0; j < ecLength; j++) res[j] ^= gfMul(gen[j + 1], factor);
    }
    return res;
  }

  function toUtf8Bytes(text) {
    var out = [];
    var encoded = encodeURIComponent(text);
    for (var i = 0; i < encoded.length; i++) {
      if (encoded[i] === '%') {
        out.push(parseInt(encoded.substr(i + 1, 2), 16));
        i += 2;
      } else {
        out.push(encoded.charCodeAt(i));
      }
    }
    return out;
  }

  function blockSpec(version, ecl) {
    var spec = RS_BLOCKS[version - 1][EC_INDEX[ecl]];
    var groups = [];
    for (var i = 0; i < spec.length; i += 3) {
      groups.push({ count: spec[i], total: spec[i + 1], data: spec[i + 2] });
    }
    return groups;
  }

  function dataCapacity(version, ecl) {
    return blockSpec(version, ecl).reduce(function (sum, g) {
      return sum + g.count * g.data;
    }, 0);
  }

  function pickVersion(byteLength, ecl) {
    for (var v = 1; v <= RS_BLOCKS.length; v++) {
      var countBits = v < 10 ? 8 : 16;
      var needed = 4 + countBits + byteLength * 8;
      if (needed <= dataCapacity(v, ecl) * 8) return v;
    }
    throw new Error('Text too long for a version 1-25 QR code');
  }

  function buildCodewords(bytes, version, ecl) {
    var capacity = dataCapacity(version, ecl);
    var bits = [];
    function push(value, length) {
      for (var i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    }

    push(4, 4);
    push(bytes.length, version < 10 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);

    var terminator = Math.min(4, capacity * 8 - bits.length);
    push(0, terminator);
    push(0, (8 - (bits.length % 8)) % 8);

    var data = [];
    for (var b = 0; b < bits.length; b += 8) {
      var byte = 0;
      for (var k = 0; k < 8; k++) byte = (byte << 1) | bits[b + k];
      data.push(byte);
    }
    var pads = [0xec, 0x11];
    for (var p = 0; data.length < capacity; p++) data.push(pads[p % 2]);

    var blocks = [];
    var offset = 0;
    var ecLength = 0;
    blockSpec(version, ecl).forEach(function (group) {
      for (var n = 0; n < group.count; n++) {
        var chunk = data.slice(offset, offset + group.data);
        offset += group.data;
        ecLength = group.total - group.data;
        blocks.push({ data: chunk, ec: rsRemainder(chunk, ecLength) });
      }
    });

    var result = [];
    var maxData = blocks.reduce(function (m, blk) {
      return Math.max(m, blk.data.length);
    }, 0);
    for (var d = 0; d < maxData; d++) {
      blocks.forEach(function (blk) {
        if (d < blk.data.length) result.push(blk.data[d]);
      });
    }
    for (var e = 0; e < ecLength; e++) {
      blocks.forEach(function (blk) {
        result.push(blk.ec[e]);
      });
    }
    return result;
  }

  function maskBit(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
      case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
      default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    }
  }

  function Grid(version, ecl) {
    this.version = version;
    this.ecl = ecl;
    this.size = version * 4 + 17;
    this.modules = [];
    this.reserved = [];
    for (var y = 0; y < this.size; y++) {
      var row = [];
      var res = [];
      for (var x = 0; x < this.size; x++) {
        row.push(false);
        res.push(false);
      }
      this.modules.push(row);
      this.reserved.push(res);
    }
  }

  Grid.prototype.setFunction = function (x, y, dark) {
    this.modules[y][x] = dark;
    this.reserved[y][x] = true;
  };

  Grid.prototype.drawFinder = function (cx, cy) {
    for (var dy = -4; dy <= 4; dy++) {
      for (var dx = -4; dx <= 4; dx++) {
        var x = cx + dx;
        var y = cy + dy;
        if (x < 0 || x >= this.size || y < 0 || y >= this.size) continue;
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        this.setFunction(x, y, dist !== 2 && dist !== 4);
      }
    }
  };

  Grid.prototype.drawAlignment = function (cx, cy) {
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        this.setFunction(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  };

  Grid.prototype.drawFunctionPatterns = function () {
    var i;
    for (i = 0; i < this.size; i++) {
      this.setFunction(6, i, i % 2 === 0);
      this.setFunction(i, 6, i % 2 === 0);
    }

    this.drawFinder(3, 3);
    this.drawFinder(this.size - 4, 3);
    this.drawFinder(3, this.size - 4);

    var pos = ALIGN_POS[this.version - 1];
    for (i = 0; i < pos.length; i++) {
      for (var j = 0; j < pos.length; j++) {
        var skip =
          (i === 0 && j === 0) ||
          (i === 0 && j === pos.length - 1) ||
          (i === pos.length - 1 && j === 0);
        if (!skip) this.drawAlignment(pos[i], pos[j]);
      }
    }

    this.drawFormat(0);
    this.drawVersion();
  };

  Grid.prototype.drawFormat = function (mask) {
    var data = (EC_FORMAT[this.ecl] << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;

    function bit(n) {
      return ((bits >>> n) & 1) === 1;
    }

    for (i = 0; i <= 5; i++) this.setFunction(8, i, bit(i));
    this.setFunction(8, 7, bit(6));
    this.setFunction(8, 8, bit(7));
    this.setFunction(7, 8, bit(8));
    for (i = 9; i < 15; i++) this.setFunction(14 - i, 8, bit(i));

    for (i = 0; i < 8; i++) this.setFunction(this.size - 1 - i, 8, bit(i));
    for (i = 8; i < 15; i++) this.setFunction(8, this.size - 15 + i, bit(i));
    this.setFunction(8, this.size - 8, true);
  };

  Grid.prototype.drawVersion = function () {
    if (this.version < 7) return;
    var rem = this.version;
    for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    var bits = (this.version << 12) | rem;
    for (i = 0; i < 18; i++) {
      var dark = ((bits >>> i) & 1) === 1;
      var a = this.size - 11 + (i % 3);
      var b = Math.floor(i / 3);
      this.setFunction(a, b, dark);
      this.setFunction(b, a, dark);
    }
  };

  Grid.prototype.drawCodewords = function (codewords) {
    var i = 0;
    for (var right = this.size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < this.size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? this.size - 1 - vert : vert;
          if (!this.reserved[y][x] && i < codewords.length * 8) {
            this.modules[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
            i++;
          }
        }
      }
    }
  };

  Grid.prototype.applyMask = function (mask) {
    for (var y = 0; y < this.size; y++) {
      for (var x = 0; x < this.size; x++) {
        if (!this.reserved[y][x] && maskBit(mask, x, y)) {
          this.modules[y][x] = !this.modules[y][x];
        }
      }
    }
  };

  Grid.prototype.penalty = function () {
    var size = this.size;
    var score = 0;
    var x;
    var y;

    // Rule 1: runs of five or more same-coloured modules in a line.
    for (y = 0; y < size; y++) {
      for (var dir = 0; dir < 2; dir++) {
        var run = 1;
        for (var i = 1; i < size; i++) {
          var current = dir === 0 ? this.modules[y][i] : this.modules[i][y];
          var previous = dir === 0 ? this.modules[y][i - 1] : this.modules[i - 1][y];
          if (current === previous) {
            run++;
            if (run === 5) score += 3;
            else if (run > 5) score += 1;
          } else {
            run = 1;
          }
        }
      }
    }

    // Rule 2: 2x2 blocks of one colour.
    for (y = 0; y < size - 1; y++) {
      for (x = 0; x < size - 1; x++) {
        var c = this.modules[y][x];
        if (c === this.modules[y][x + 1] && c === this.modules[y + 1][x] && c === this.modules[y + 1][x + 1]) {
          score += 3;
        }
      }
    }

    // Rule 3: finder-like 1:1:3:1:1 patterns with four light modules beside them.
    var patternA = [true, false, true, true, true, false, true, false, false, false, false];
    var patternB = [false, false, false, false, true, false, true, true, true, false, true];
    for (y = 0; y < size; y++) {
      for (x = 0; x <= size - 11; x++) {
        var matchRowA = true;
        var matchRowB = true;
        var matchColA = true;
        var matchColB = true;
        for (var k = 0; k < 11; k++) {
          if (this.modules[y][x + k] !== patternA[k]) matchRowA = false;
          if (this.modules[y][x + k] !== patternB[k]) matchRowB = false;
          if (this.modules[x + k][y] !== patternA[k]) matchColA = false;
          if (this.modules[x + k][y] !== patternB[k]) matchColB = false;
        }
        if (matchRowA) score += 40;
        if (matchRowB) score += 40;
        if (matchColA) score += 40;
        if (matchColB) score += 40;
      }
    }

    // Rule 4: deviation from an even balance of dark and light modules.
    var dark = 0;
    for (y = 0; y < size; y++) {
      for (x = 0; x < size; x++) {
        if (this.modules[y][x]) dark++;
      }
    }
    var percent = (dark * 100) / (size * size);
    score += Math.floor(Math.abs(percent - 50) / 5) * 10;
    return score;
  };

  function build(text, options) {
    var opts = options || {};
    var ecl = opts.ecl || 'M';
    if (!(ecl in EC_INDEX)) throw new Error('Unknown error correction level: ' + ecl);

    var bytes = toUtf8Bytes(text);
    var version = opts.version || pickVersion(bytes.length, ecl);
    var codewords = buildCodewords(bytes, version, ecl);

    var best = null;
    var masks = typeof opts.mask === 'number' ? [opts.mask] : [0, 1, 2, 3, 4, 5, 6, 7];
    for (var m = 0; m < masks.length; m++) {
      var grid = new Grid(version, ecl);
      grid.drawFunctionPatterns();
      grid.drawCodewords(codewords);
      grid.applyMask(masks[m]);
      grid.drawFormat(masks[m]);
      var score = grid.penalty();
      if (!best || score < best.score) best = { grid: grid, score: score, mask: masks[m] };
    }

    return { size: best.grid.size, modules: best.grid.modules, version: version, mask: best.mask, ecl: ecl };
  }

  function toCanvas(canvas, text, options) {
    var opts = options || {};
    var scale = opts.scale || 8;
    var margin = opts.margin === undefined ? 4 : opts.margin;
    var code = build(text, opts);
    var dimension = (code.size + margin * 2) * scale;

    canvas.width = dimension;
    canvas.height = dimension;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = opts.light || '#ffffff';
    ctx.fillRect(0, 0, dimension, dimension);
    ctx.fillStyle = opts.dark || '#000000';
    for (var y = 0; y < code.size; y++) {
      for (var x = 0; x < code.size; x++) {
        if (code.modules[y][x]) {
          ctx.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
        }
      }
    }
    return code;
  }

  root.QRLite = { build: build, toCanvas: toCanvas };
})(typeof window !== 'undefined' ? window : this);
