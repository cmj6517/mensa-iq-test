/* ============================================================================
   IQ LAB — 멘사 스타일 추리 테스트 · 절차적 문제 생성 엔진
   - 매 응시마다 파라미터·규칙·보기 순서가 달라지는 알고리즘 기반 출제
   - 정답 유일성 / 보기 중복 없음 검증 포함
   ========================================================================== */
(function (global) {
  'use strict';

  /* ---------------------------------------------------------------- 난수 */
  var _seed = (Date.now() ^ Math.floor(Math.random() * 4294967295)) >>> 0;
  function setSeed(s) { _seed = (s >>> 0) || 1; }
  function rnd() {
    _seed = (_seed + 0x6D2B79F5) >>> 0;
    var t = _seed;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function sample(arr, n) { return shuffle(arr).slice(0, n); }

  /* -------------------------------------------------------------- 도메인 */
  var DOMAINS = [
    { key: 'matrix',  name: '도형 행렬 추론',      short: '행렬 추론', color: '#4f46e5' },
    { key: 'spatial', name: '공간 지각 · 도형 변환', short: '공간 지각', color: '#0ea5e9' },
    { key: 'number',  name: '수열 · 숫자 추론',     short: '수열 추론', color: '#10b981' },
    { key: 'logic',   name: '기호 · 연역 논리',     short: '연역 논리', color: '#f59e0b' },
    { key: 'analogy', name: '구조 · 관계 유추',     short: '관계 유추', color: '#ec4899' }
  ];
  var DOMAIN_BY_KEY = {};
  DOMAINS.forEach(function (d) { DOMAIN_BY_KEY[d.key] = d; });

  /* ------------------------------------------------------------ 도형 부품 */
  var COLORS = ['#1d4ed8', '#c2410c', '#15803d', '#7c3aed'];
  var COLOR_KO = { '#1d4ed8': '파랑', '#c2410c': '주황', '#15803d': '초록', '#7c3aed': '보라' };
  var SHAPE_KO = {
    circle: '원', triangle: '삼각형', square: '사각형', diamond: '마름모',
    pentagon: '오각형', hexagon: '육각형', star: '별', arrow: '화살표',
    cross: '십자', halfdisc: '반원'
  };
  var ROT_SHAPES = ['triangle', 'star', 'arrow', 'halfdisc', 'pentagon'];
  var FILL_KO = { empty: '빈 모양', half: '반투명', solid: '꽉 찬' };
  var SIZE_KO = { s: '작은 크기', m: '중간 크기', l: '큰 크기' };

  function polygonPts(n, r, rotDeg) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var a = (-90 + rotDeg + i * 360 / n) * Math.PI / 180;
      out.push((Math.cos(a) * r).toFixed(2) + ',' + (Math.sin(a) * r).toFixed(2));
    }
    return out.join(' ');
  }
  function starPts(r) {
    var out = [];
    for (var i = 0; i < 10; i++) {
      var a = (-90 + i * 36) * Math.PI / 180;
      var rr = i % 2 === 0 ? r : r * 0.43;
      out.push((Math.cos(a) * rr).toFixed(2) + ',' + (Math.sin(a) * rr).toFixed(2));
    }
    return out.join(' ');
  }
  function shapeEl(kind, r) {
    var w = r * 0.42;
    switch (kind) {
      case 'circle':   return '<circle cx="0" cy="0" r="' + r.toFixed(2) + '"/>';
      case 'triangle': return '<polygon points="' + polygonPts(3, r, 0) + '"/>';
      case 'square':   return '<polygon points="' + polygonPts(4, r, 45) + '"/>';
      case 'diamond':  return '<polygon points="' + polygonPts(4, r, 0) + '"/>';
      case 'pentagon': return '<polygon points="' + polygonPts(5, r, 0) + '"/>';
      case 'hexagon':  return '<polygon points="' + polygonPts(6, r, 30) + '"/>';
      case 'star':     return '<polygon points="' + starPts(r) + '"/>';
      case 'arrow':
        return '<path d="M0 ' + (-r).toFixed(2) + ' L' + (r * 0.8).toFixed(2) + ' ' + (r * 0.75).toFixed(2) +
               ' L0 ' + (r * 0.3).toFixed(2) + ' L' + (-r * 0.8).toFixed(2) + ' ' + (r * 0.75).toFixed(2) + ' Z"/>';
      case 'cross':
        return '<path d="M' + (-w).toFixed(2) + ' ' + (-r).toFixed(2) + ' L' + w.toFixed(2) + ' ' + (-r).toFixed(2) +
               ' L' + w.toFixed(2) + ' ' + (-w).toFixed(2) + ' L' + r.toFixed(2) + ' ' + (-w).toFixed(2) +
               ' L' + r.toFixed(2) + ' ' + w.toFixed(2) + ' L' + w.toFixed(2) + ' ' + w.toFixed(2) +
               ' L' + w.toFixed(2) + ' ' + r.toFixed(2) + ' L' + (-w).toFixed(2) + ' ' + r.toFixed(2) +
               ' L' + (-w).toFixed(2) + ' ' + w.toFixed(2) + ' L' + (-r).toFixed(2) + ' ' + w.toFixed(2) +
               ' L' + (-r).toFixed(2) + ' ' + (-w).toFixed(2) + ' L' + (-w).toFixed(2) + ' ' + (-w).toFixed(2) + ' Z"/>';
      case 'halfdisc':
      default:
        return '<path d="M' + (-r).toFixed(2) + ' 0 A' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 0 1 ' + r.toFixed(2) + ' 0 Z"/>';
    }
  }

  var LAYOUTS = {
    1: [[0, 0, 1.3]],
    2: [[-13, 0, 0.94], [13, 0, 0.94]],
    3: [[-19, 1, 0.72], [0, -2, 0.72], [19, 1, 0.72]]
  };

  function specSignature(s) {
    return ['shape', 'count', 'fill', 'size', 'color', 'rot'].map(function (k) { return s[k]; }).join('|');
  }
  function specLabel(s) {
    return SHAPE_KO[s.shape] + ' ' + s.count + '개 · ' + FILL_KO[s.fill] + ' · ' + SIZE_KO[s.size] +
      ' · ' + (COLOR_KO[s.color] || '') + (s.rot ? ' · ' + s.rot + '도 회전' : '');
  }
  /* 한국어 조사 처리 (받침 유무) */
  function hasJong(word) {
    if (!word) return true;
    var ch = word.charCodeAt(word.length - 1);
    if (ch < 0xAC00 || ch > 0xD7A3) return true;
    return (ch - 0xAC00) % 28 !== 0;
  }
  function J(word, withB, withoutB) { return word + (hasJong(word) ? withB : withoutB); }
  function cellFigure(s) {
    var big = s.size === 'l' ? 1.14 : s.size === 's' ? 0.82 : 1;
    var op = s.fill === 'solid' ? 1 : s.fill === 'half' ? 0.42 : 0;
    var base = 13 * big;
    var body = LAYOUTS[s.count].map(function (p) {
      return '<g transform="translate(' + p[0] + ' ' + p[1] + ') rotate(' + (s.rot || 0) + ')">' +
        '<g fill="' + s.color + '" fill-opacity="' + op + '" stroke-linejoin="round" stroke="' + s.color + '" stroke-width="1.7">' +
        shapeEl(s.shape, base * p[2]) + '</g></g>';
    }).join('');
    return '<svg class="fig" viewBox="-37 -37 74 74" role="img" aria-label="' + specLabel(s) + '">' + body + '</svg>';
  }

  /* ------------------------------------------------------------ 격자 도형 */
  function figNorm(fig) {
    var rs = fig.cells.map(function (c) { return c[0]; });
    var cs = fig.cells.map(function (c) { return c[1]; });
    var mr = Math.min.apply(null, rs), mc = Math.min.apply(null, cs);
    var cells = fig.cells.map(function (c) { return [c[0] - mr, c[1] - mc]; })
      .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var marker = fig.marker ? [fig.marker[0] - mr, fig.marker[1] - mc] : null;
    var h = 0, w = 0;
    cells.forEach(function (c) { if (c[0] + 1 > h) h = c[0] + 1; if (c[1] + 1 > w) w = c[1] + 1; });
    return { cells: cells, marker: marker, h: h, w: w };
  }
  function figSig(fig) {
    var f = figNorm(fig);
    return f.cells.map(function (c) { return c.join('.'); }).join(';') + '|' + (f.marker ? f.marker.join('.') : '-');
  }
  function tfRotate(fig, times) {
    var cells = fig.cells.map(function (c) { return c.slice(); });
    var marker = fig.marker ? fig.marker.slice() : null;
    for (var t = 0; t < times; t++) {
      var maxR = Math.max.apply(null, cells.map(function (c) { return c[0]; }));
      cells = cells.map(function (c) { return [c[1], maxR - c[0]]; });
      if (marker) marker = [marker[1], maxR - marker[0]];
    }
    return { cells: cells, marker: marker };
  }
  function tfMirrorX(fig) {
    var maxC = Math.max.apply(null, fig.cells.map(function (c) { return c[1]; }));
    return {
      cells: fig.cells.map(function (c) { return [c[0], maxC - c[1]]; }),
      marker: fig.marker ? [fig.marker[0], maxC - fig.marker[1]] : null
    };
  }
  function tfMirrorY(fig) {
    var maxR = Math.max.apply(null, fig.cells.map(function (c) { return c[0]; }));
    return {
      cells: fig.cells.map(function (c) { return [maxR - c[0], c[1]]; }),
      marker: fig.marker ? [maxR - fig.marker[0], fig.marker[1]] : null
    };
  }
  function tfXor(a, b) {
    var A = {}, B = {}, out = [];
    a.cells.forEach(function (c) { A[c.join(',')] = 1; });
    b.cells.forEach(function (c) { B[c.join(',')] = 1; });
    Object.keys(A).forEach(function (k) { if (!B[k]) out.push(k.split(',').map(Number)); });
    Object.keys(B).forEach(function (k) { if (!A[k]) out.push(k.split(',').map(Number)); });
    return { cells: out, marker: null };
  }
  function tfAnd(a, b) {
    var A = {}, out = [];
    a.cells.forEach(function (c) { A[c.join(',')] = 1; });
    b.cells.forEach(function (c) { if (A[c.join(',')]) out.push(c.slice()); });
    return { cells: out, marker: null };
  }
  function tfOr(a, b) {
    var S = {}, out = [];
    a.cells.concat(b.cells).forEach(function (c) {
      var k = c.join(',');
      if (!S[k]) { S[k] = 1; out.push(c.slice()); }
    });
    return { cells: out, marker: null };
  }

  function gridFigure(fig, label) {
    var f = figNorm(fig);
    var n = Math.max(f.h, f.w, 1);
    var box = 108, pad = 10;
    var cs = (box - pad * 2) / n;
    var ox = (box - f.w * cs) / 2, oy = (box - f.h * cs) / 2;
    var out = '';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        out += '<rect x="' + (ox + c * cs + 1.5) + '" y="' + (oy + r * cs + 1.5) + '" width="' + (cs - 3) +
          '" height="' + (cs - 3) + '" rx="3" fill="#eef2f7"/>';
      }
    }
    f.cells.forEach(function (cc) {
      var isM = f.marker && f.marker[0] === cc[0] && f.marker[1] === cc[1];
      out += '<rect x="' + (ox + cc[1] * cs + 1.5) + '" y="' + (oy + cc[0] * cs + 1.5) + '" width="' + (cs - 3) +
        '" height="' + (cs - 3) + '" rx="3" fill="' + (isM ? '#4f46e5' : '#334155') + '"/>';
      if (isM) {
        out += '<circle cx="' + (ox + cc[1] * cs + cs / 2) + '" cy="' + (oy + cc[0] * cs + cs / 2) +
          '" r="' + (cs * 0.13) + '" fill="#fff"/>';
      }
    });
    return '<svg class="fig" viewBox="0 0 ' + box + ' ' + box + '" role="img" aria-label="' + (label || '격자 도형') + '">' + out + '</svg>';
  }

  function randPolyomino(n, k) {
    var cells = {};
    var r0 = ri(0, n - 1), c0 = ri(0, n - 1);
    cells[r0 + ',' + c0] = 1;
    var keys = function () { return Object.keys(cells).map(function (s) { return s.split(',').map(Number); }); };
    var guard = 0;
    while (Object.keys(cells).length < k && guard++ < 300) {
      var from = pick(keys());
      var d = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      var nr = from[0] + d[0], nc = from[1] + d[1];
      if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
      cells[nr + ',' + nc] = 1;
    }
    var list = keys();
    var marker = pick(list);
    return { cells: list, marker: marker };
  }

  /* ------------------------------------------------------------ 문제 객체 */
  function makeQ(domain, stem, visual, options, explanation, extra) {
    var idx = -1;
    options.forEach(function (o, i) { if (o.correct) idx = i; });
    var q = {
      domain: domain,
      stem: stem,
      visual: visual || '',
      options: options,
      answerIndex: idx,
      explanation: explanation
    };
    if (extra) Object.keys(extra).forEach(function (k) { q[k] = extra[k]; });
    return q;
  }
  function opt(html, label, correct, sig) {
    return { html: html, label: label, correct: !!correct, sig: sig };
  }

  /* ========================================================================
     1) 도형 행렬 추론
     ====================================================================== */
  var ATTR_META = {
    shape: { label: '도형', name: function (v) { return SHAPE_KO[v]; } },
    color: { label: '색', name: function (v) { return COLOR_KO[v] || v; } },
    count: { label: '개수', name: function (v) { return v + '개'; } },
    fill: { label: '채움', name: function (v) { return FILL_KO[v]; } },
    size: { label: '크기', name: function (v) { return SIZE_KO[v]; } },
    rot: { label: '회전', name: function (v) { return v + '도'; } }
  };

  function genMatrix() {
    var useRot = rnd() < 0.28;
    var axisX, axisY, valsX, valsY;
    if (useRot) {
      axisX = 'color';
      axisY = 'rot';
    } else {
      axisX = pick(['shape', 'color']);
      axisY = pick(['count', 'fill', 'size']);
    }
    if (axisX === 'shape') valsX = sample(['circle', 'triangle', 'square', 'diamond', 'pentagon', 'hexagon', 'star'], 3);
    else valsX = sample(COLORS, 3);

    if (axisY === 'count') valsY = [1, 2, 3];
    else if (axisY === 'fill') valsY = ['empty', 'half', 'solid'];
    else if (axisY === 'size') valsY = ['s', 'm', 'l'];
    else valsY = [0, 90, 180];

    var base = {
      shape: axisX === 'shape' ? valsX[0]
        : (axisY === 'rot' ? pick(ROT_SHAPES) : pick(['circle', 'triangle', 'square', 'diamond', 'star', 'hexagon'])),
      count: axisY === 'count' ? valsY[0] : pick([1, 1, 2, 3]),
      fill: axisY === 'fill' ? valsY[0] : pick(['empty', 'half', 'solid']),
      size: axisY === 'size' ? valsY[0] : pick(['m', 'm', 's', 'l']),
      color: axisX === 'color' ? valsX[0] : pick(COLORS),
      rot: axisY === 'rot' ? valsY[0] : 0
    };
    if (axisY === 'rot' && ROT_SHAPES.indexOf(base.shape) < 0) base.shape = pick(ROT_SHAPES);

    var grid = [];
    for (var r = 0; r < 3; r++) {
      var row = [];
      for (var c = 0; c < 3; c++) {
        var s = {};
        Object.keys(base).forEach(function (k) { s[k] = base[k]; });
        s[axisX] = valsX[c];
        s[axisY] = valsY[r];
        row.push(s);
      }
      grid.push(row);
    }

    var hr = ri(0, 2), hc = ri(0, 2);
    var answerSpec = grid[hr][hc];
    var answerSig = specSignature(answerSpec);

    // 오답 보기 후보: 축 하나만 틀림 / 둘 다 틀림 / 다른 칸 그대로
    var pool = [];
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < 3; j++) {
        if (i === hr && j === hc) continue;
        var cand = {};
        Object.keys(base).forEach(function (k) { cand[k] = base[k]; });
        cand[axisX] = valsX[j];
        cand[axisY] = valsY[i];
        pool.push(cand);
      }
    }
    // 축 하나만 바꾼 오답
    valsX.forEach(function (vx) {
      if (vx === valsX[hc]) return;
      var c1 = {}; Object.keys(base).forEach(function (k) { c1[k] = base[k]; });
      c1[axisX] = vx; c1[axisY] = valsY[hr]; pool.push(c1);
    });
    valsY.forEach(function (vy) {
      if (vy === valsY[hr]) return;
      var c2 = {}; Object.keys(base).forEach(function (k) { c2[k] = base[k]; });
      c2[axisX] = valsX[hc]; c2[axisY] = vy; pool.push(c2);
    });
    pool = shuffle(pool);

    var chosen = [], seen = {};
    seen[answerSig] = 1;
    for (var p = 0; p < pool.length && chosen.length < 3; p++) {
      var sig = specSignature(pool[p]);
      if (seen[sig]) continue;
      seen[sig] = 1;
      chosen.push(pool[p]);
    }
    if (chosen.length < 3) return null;

    var options = [opt(cellFigure(answerSpec), '정답', true, answerSig)];
    chosen.forEach(function (sp) {
      options.push(opt(cellFigure(sp), specLabel(sp), false, specSignature(sp)));
    });
    options = shuffle(options);

    var cellsHtml = '';
    for (var rr = 0; rr < 3; rr++) {
      for (var cc = 0; cc < 3; cc++) {
        var hidden = rr === hr && cc === hc;
        cellsHtml += '<div class="mx-cell' + (hidden ? ' mx-hidden' : '') + '">' +
          (hidden ? '<span class="mx-q">?</span>' : cellFigure(grid[rr][cc])) + '</div>';
      }
    }
    var visual = '<div class="mx-grid">' + cellsHtml + '</div>';

    var expl = '<p><b>규칙 두 가지가 겹쳐 있습니다.</b></p>' +
      '<ul>' +
      '<li>열(가로) — ' + ATTR_META[axisX].label + ': ' + valsX.map(function (v) { return ATTR_META[axisX].name(v); }).join(' · ') + '</li>' +
      '<li>행(세로) — ' + ATTR_META[axisY].label + ': ' + valsY.map(function (v) { return ATTR_META[axisY].name(v); }).join(' · ') + '</li>' +
      '</ul>' +
      '<p>빈칸은 <b>' + (hc + 1) + '번째 열 / ' + (hr + 1) + '번째 행</b>입니다. ' +
      '같은 열의 다른 칸들이 모두 같은 ' + ATTR_META[axisX].label + '을 쓰고, 같은 행의 칸들이 같은 ' + ATTR_META[axisY].label + '을 쓰므로 ' +
      '정답은 <b>' + specLabel(answerSpec) + '</b>입니다.</p>';

    return makeQ('matrix', '3×3 행렬은 가로·세로로 각각 다른 규칙을 따릅니다. 물음표에 들어갈 도형을 고르세요.',
      visual, options, expl, { expected: specLabel(answerSpec) });
  }

  /* ========================================================================
     2) 공간 지각 · 도형 변환
     ====================================================================== */
  function genSpatial() {
    var variant = pick(['rotate', 'rotate', 'mirror', 'xor']);

    if (variant === 'xor') {
      for (var t = 0; t < 30; t++) {
        var na = ri(3, 4);
        var A = randPolyomino(na, ri(3, 5));
        var B = randPolyomino(na, ri(3, 5));
        A.marker = null; B.marker = null;
        var xor = tfXor(A, B), and = tfAnd(A, B), or = tfOr(A, B);
        if (!xor.cells.length) continue;
        if (figSig(xor) === figSig(or)) continue;
        if (and.cells.length && figSig(and) === figSig(xor)) continue;
        var opts = [opt(gridFigure(xor, '보기'), '도형 보기', true, figSig(xor))];
        var cands = [or, and, A, B].filter(function (f) {
          if (!f.cells.length) return false;
          var s = figSig(f);
          return s !== figSig(xor) && !opts.some(function (o) { return o.sig === s; });
        });
        cands.forEach(function (f) { opts.push(opt(gridFigure(f, '보기'), '도형 보기', false, figSig(f))); });
        if (opts.length < 4) continue;
        opts = opts.slice(0, 4);
        opts = shuffle(opts);
        var someSig = {};
        var dup = false;
        opts.forEach(function (o) { if (someSig[o.sig]) dup = true; someSig[o.sig] = 1; });
        if (dup) continue;
        var vis = '<div class="pair-figs">' +
          '<div class="pair-item"><span class="pair-label">ㄱ</span>' + gridFigure(A, 'ㄱ') + '</div>' +
          '<div class="pair-plus">+</div>' +
          '<div class="pair-item"><span class="pair-label">ㄴ</span>' + gridFigure(B, 'ㄴ') + '</div>' +
          '</div>';
        var expl = '<p>ㄱ과 ㄴ을 같은 위치끼리 겹쳐 놓고, <b>양쪽 모두에 있는 칸은 지우고 한쪽에만 있는 칸만</b> 남깁니다(배타적 논리합).</p>' +
          '<p>정답은 칸 <b>' + xor.cells.length + '개</b>입니다. 두 도형을 합친 개수(ㄱ ' + A.cells.length + '칸 + ㄴ ' + B.cells.length + '칸 = ' + (A.cells.length + B.cells.length) + '칸)에서 ' +
          '겹친 칸 ' + (2 * and.cells.length) + '칸을 빼면 됩니다. 남는 칸 수를 세면 오답을 빠르게 지울 수 있습니다.</p>';
        return makeQ('spatial', '두 격자 도형을 포개어 <b>한쪽에만 있는 칸</b>만 남긴 모양은?', vis, opts, expl);
      }
      return null;
    }

    for (var tr = 0; tr < 40; tr++) {
      var n = pick([3, 3, 4]);
      var A2 = randPolyomino(n, ri(4, 6));
      var isRot = variant === 'rotate';
      var times = isRot ? pick([1, 1, 1, 2, 3]) : 1;
      var ans = isRot ? tfRotate(A2, times) : tfMirrorX(A2);
      if (figSig(ans) === figSig(A2)) continue;

      var opts2 = [opt(gridFigure(ans, '보기'), '도형 보기', true, figSig(ans))];
      var distrPool = isRot
        ? [A2, tfRotate(A2, 2), tfRotate(A2, 3), tfMirrorX(A2), tfMirrorY(A2)]
        : [A2, tfRotate(A2, 1), tfRotate(A2, 2), tfRotate(A2, 3), tfMirrorY(A2)];
      distrPool.forEach(function (f) {
        if (opts2.length >= 4) return;
        var s = figSig(f);
        if (opts2.some(function (o) { return o.sig === s; })) return;
        opts2.push(opt(gridFigure(f, '보기'), '도형 보기', false, s));
      });
      if (opts2.length < 4) continue;
      opts2 = shuffle(opts2);

      var degTxt = times === 1 ? '90°' : times === 2 ? '180°' : '270°';
      var stem = isRot
        ? '왼쪽 도형을 <b>시계 방향으로 ' + degTxt + ' 회전</b>한 것은?'
        : '왼쪽 도형을 <b>좌우로 뒤집은</b>(거울에 비춘) 것은?';
      var vis2 = '<div class="single-fig">' + gridFigure(A2, '원본 도형') +
        '<span class="fig-caption">원본 · 보라색 칸이 기준점</span></div>';
      var expl2;
      if (isRot) {
        expl2 = '<p><b>보라색 기준점</b>을 먼저 옮겨 보세요. 시계 방향 ' + degTxt + ' 회전에서는 기준점의 위쪽 이웃 칸이 오른쪽으로, 왼쪽 이웃 칸이 위로 이동합니다. ' +
          (times === 1 ? '즉 기준점이 위 → 오른쪽, 왼쪽 → 위로 자리를 바꿉니다.'
            : times === 2 ? '즉 위·아래와 왼쪽·오른쪽이 모두 뒤집힙니다(중심 대칭).'
            : '90° 회전을 세 번 한 것과 같습니다(반시계 90°).') + '</p>' +
          '<ul><li>90° — 위 → 오른쪽, 왼쪽 → 위</li>' +
          '<li>180° — 기준점이 대각선 반대편(중심 대칭)으로</li>' +
          '<li>270° — 위 → 왼쪽, 오른쪽 → 위</li></ul>' +
          '<p>회전과 거울상(뒤집기)은 다릅니다. 뒤집힌 모양은 회전으로 만들 수 없으므로 오답입니다.</p>';
      } else {
        expl2 = '<p>좌우 반전은 <b>세로축을 기준으로 접었을 때</b>의 모양입니다. 기준점의 세로 위치(행)는 그대로 두고 가로 위치(열)만 반대로 바뀝니다.</p>' +
          '<p>회전한 모양(90°·180°·270°)은 위아래 위치까지 바뀌므로 정답이 될 수 없습니다.</p>';
      }
      return makeQ('spatial', stem, vis2, opts2, expl2);
    }
    return null;
  }

  /* ========================================================================
     3) 수열 · 숫자 추론
     ====================================================================== */
  function numOptions(answer, wrongs, n) {
    n = n || 4;
    var opts = [answer];
    wrongs.forEach(function (w) {
      if (opts.length >= n) return;
      if (!isFinite(w) || w % 1 !== 0 || w < 0) return;
      if (opts.indexOf(w) >= 0) return;
      opts.push(w);
    });
    var guard = 0;
    while (opts.length < n && guard++ < 80) {
      var d = ri(1, 7) * (rnd() < 0.5 ? -1 : 1);
      var v = answer + d;
      if (v >= 0 && opts.indexOf(v) < 0) opts.push(v);
    }
    return shuffle(opts).map(function (v) {
      return opt('<span class="opt-num">' + v + '</span>', String(v), v === answer, 'n:' + v);
    });
  }
  function seqVisual(items) {
    return '<div class="seq-row">' + items.map(function (it) {
      return it.q ? '<span class="seq-box seq-q">?</span>' : '<span class="seq-box">' + it.v + '</span>';
    }).join('') + '</div>';
  }
  function gridVisual(vals, hideIdx) {
    return '<div class="num-grid">' + vals.map(function (v, i) {
      return '<div class="num-grid-cell' + (i === hideIdx ? ' num-hidden' : '') + '">' +
        (i === hideIdx ? '?' : v) + '</div>';
    }).join('') + '</div>';
  }

  var NUM_TPL = [
    function () { // 등차
      var a = ri(2, 14), d = ri(2, 9), len = 5;
      var terms = [];
      for (var i = 0; i < len; i++) terms.push(a + i * d);
      var hide = ri(2, len - 1);
      var items = terms.map(function (v, i) { return i === hide ? { q: true } : { v: v }; });
      var ans = terms[hide];
      return {
        stem: '다음 수열에서 물음표에 들어갈 수를 고르세요.',
        visual: seqVisual(items),
        answer: ans,
        wrongs: [ans + d, ans - d, ans + 2 * d, ans - 1, ans + 1],
        expl: '<p><b>등차수열</b>입니다. 이웃한 두 수의 차이를 확인하면 ' +
          terms[1] + ' − ' + terms[0] + ' = <b>' + d + '</b>로 일정합니다.</p>' +
          '<p>물음표 앞의 ' + terms[hide - 1] + '에 ' + d + '를 더하면 <b>' + ans + '</b>입니다.</p>'
      };
    },
    function () { // 등비
      var a = ri(1, 4), r = pick([2, 3]), len = r === 2 ? 5 : 4;
      var terms = [];
      for (var i = 0; i < len; i++) terms.push(a * Math.pow(r, i));
      var hide = len - 1;
      var items = terms.map(function (v, i) { return i === hide ? { q: true } : { v: v }; });
      var ans = terms[hide];
      return {
        stem: '다음 수열에서 물음표에 들어갈 수를 고르세요.',
        visual: seqVisual(items),
        answer: ans,
        wrongs: [ans + r, terms[hide - 1] + (terms[hide - 2] ? terms[hide - 1] - terms[hide - 2] : r), ans / r + r, ans - r, ans * 2],
        expl: '<p><b>등비수열</b>입니다. 앞 항에 <b>' + r + '</b>을 곱하면 다음 항이 됩니다 (' +
          terms[0] + ' × ' + r + ' = ' + terms[1] + ').</p>' +
          '<p>' + terms[hide - 1] + ' × ' + r + ' = <b>' + ans + '</b>입니다.</p>'
      };
    },
    function () { // 계차수열
      var a = ri(1, 9), d1 = ri(2, 6), k = ri(2, 5), len = 5;
      var terms = [a];
      for (var i = 1; i < len; i++) terms.push(terms[i - 1] + d1 + (i - 1) * k);
      var hide = len - 1;
      var items = terms.map(function (v, i) { return i === hide ? { q: true } : { v: v }; });
      var ans = terms[hide];
      var diffs = [];
      for (var j = 1; j < len; j++) diffs.push(terms[j] - terms[j - 1]);
      return {
        stem: '다음 수열에서 물음표에 들어갈 수를 고르세요.',
        visual: seqVisual(items),
        answer: ans,
        wrongs: [ans + d1, ans - k, ans + d1 + 2 * k + 1, ans - d1, ans + 1],
        expl: '<p>이웃한 수의 차이를 나열하면 <b>' + diffs.join(', ') + '</b>로, 차이가 ' + k + '씩 커집니다(계차수열).</p>' +
          '<p>다음 차이는 ' + (diffs[diffs.length - 1] + k) + '이므로 ' + terms[hide - 1] + ' + ' +
          (diffs[diffs.length - 1] + k) + ' = <b>' + ans + '</b>입니다.</p>'
      };
    },
    function () { // 두 수열 교대
      var a = ri(2, 9), d1 = ri(2, 6), b = ri(3, 12), d2 = ri(3, 8), len = 6;
      var terms = [];
      for (var i = 0; i < len; i++) {
        terms.push(i % 2 === 0 ? a + (i / 2) * d1 : b + ((i - 1) / 2) * d2);
      }
      var hide = len - 1;
      var items = terms.map(function (v, i) { return i === hide ? { q: true } : { v: v }; });
      var ans = terms[hide];
      return {
        stem: '다음 수열에서 물음표에 들어갈 수를 고르세요.',
        visual: seqVisual(items),
        answer: ans,
        wrongs: [ans + d1, ans - d2 + d1, ans + 2, ans - d2, ans + d2 + 1],
        expl: '<p>한 줄로 보면 규칙이 보이지 않지만, <b>홀수 번째와 짝수 번째를 나눠</b> 보면 각각 등차수열입니다.</p>' +
          '<ul><li>홀수 번째: ' + [0, 2, 4].map(function (i) { return terms[i]; }).join(' → ') + ' (차이 ' + d1 + ')</li>' +
          '<li>짝수 번째: ' + [1, 3, 5].filter(function (i) { return i < len; }).map(function (i) { return terms[i]; }).join(' → ') + ' (차이 ' + d2 + ')</li></ul>' +
          '<p>물음표는 짝수 번째 자리이므로 ' + d2 + '씩 커지는 규칙을 적용해 <b>' + ans + '</b>입니다.</p>'
      };
    },
    function () { // 피보나치형
      var a = ri(1, 5), b = ri(2, 7), len = 5;
      var terms = [a, b];
      for (var i = 2; i < len; i++) terms.push(terms[i - 1] + terms[i - 2]);
      var hide = len - 1;
      var items = terms.map(function (v, i) { return i === hide ? { q: true } : { v: v }; });
      var ans = terms[hide];
      return {
        stem: '다음 수열에서 물음표에 들어갈 수를 고르세요.',
        visual: seqVisual(items),
        answer: ans,
        wrongs: [ans + a, ans - a, ans + 1, terms[hide - 1] + terms[hide - 1], ans - 2],
        expl: '<p>앞의 두 수를 더하면 다음 수가 됩니다(피보나치형). ' + terms[0] + ' + ' + terms[1] + ' = ' + terms[2] + '에서 확인됩니다.</p>' +
          '<p>' + terms[hide - 1] + ' + ' + terms[hide - 2] + ' = <b>' + ans + '</b>입니다.</p>'
      };
    },
    function () { // 곱하고 더하기
      var a = ri(1, 4), k = pick([2, 3]), c = ri(1, 6), len = 4;
      var terms = [a];
      for (var i = 1; i < len; i++) terms.push(terms[i - 1] * k + c);
      var hide = len - 1;
      var items = terms.map(function (v, i) { return i === hide ? { q: true } : { v: v }; });
      var ans = terms[hide];
      return {
        stem: '다음 수열에서 물음표에 들어갈 수를 고르세요.',
        visual: seqVisual(items),
        answer: ans,
        wrongs: [terms[hide - 1] * k, terms[hide - 1] * k + c + k, ans + k, ans - c, terms[hide - 1] + k + c],
        expl: '<p>규칙은 <b>× ' + k + ' 그리고 + ' + c + '</b>입니다. ' + terms[0] + ' × ' + k + ' + ' + c + ' = ' + terms[1] +
          '입니다.</p>' +
          '<p>' + terms[hide - 1] + ' × ' + k + ' + ' + c + ' = <b>' + ans + '</b>입니다. (곱셈만 하고 더하기를 빠뜨린 값은 오답입니다.)</p>'
      };
    },
    function () { // 제곱수 변형
      var c = ri(0, 3), len = 5;
      var terms = [];
      for (var i = 1; i <= len; i++) terms.push(i * i + c);
      var hide = len - 1;
      var items = terms.map(function (v, i) { return i === hide ? { q: true } : { v: v }; });
      var ans = terms[hide];
      return {
        stem: '다음 수열에서 물음표에 들어갈 수를 고르세요.',
        visual: seqVisual(items),
        answer: ans,
        wrongs: [ans + 1, ans - 1, ans + 2, terms[hide - 1] + 2 * len, ans - c],
        expl: '<p>각 항은 <b>자연수의 제곱' + (c ? ' + ' + c : '') + '</b>입니다: 1²' + (c ? '+' + c : '') + ' = ' + terms[0] + ', 2²' +
          (c ? '+' + c : '') + ' = ' + terms[1] + ' …</p>' +
          '<p>물음표는 ' + len + '번째 항이므로 ' + len + '²' + (c ? ' + ' + c : '') + ' = <b>' + ans + '</b>입니다.</p>'
      };
    },
    function () { // 2×2 격자 · 행 곱 규칙
      var a = ri(2, 7), k = ri(2, 4), c = ri(2, 7);
      var vals = [a, a * k, c, c * k];
      var hide = 3;
      var ans = vals[3];
      return {
        stem: '2×2 격자에서 각 행은 같은 규칙을 따릅니다. 물음표에 들어갈 수는?',
        visual: gridVisual(vals, hide),
        answer: ans,
        wrongs: [c + k, a * k + c, c * k + k, ans - k, c + a],
        expl: '<p>첫째 행에서 ' + a + ' → ' + (a * k) + '이므로 <b>× ' + k + '</b> 규칙입니다.</p>' +
          '<p>둘째 행도 같으므로 ' + c + ' × ' + k + ' = <b>' + ans + '</b>입니다.</p>'
      };
    },
    function () { // 2×2 격자 · 행 합 일정
      var a = ri(4, 12), b = ri(3, 11), c = ri(3, 11);
      var ans = a + b - c;
      if (ans < 1 || ans === a || ans === b || ans === c) return null;
      var vals = [a, b, c, ans];
      return {
        stem: '2×2 격자에서 각 행의 두 수를 더하면 항상 같은 값이 됩니다. 물음표에 들어갈 수는?',
        visual: gridVisual(vals, 3),
        answer: ans,
        wrongs: [a + b, a + b + c, a - b + c, ans + c, a * b - c],
        expl: '<p>첫째 행의 합은 ' + a + ' + ' + b + ' = <b>' + (a + b) + '</b>입니다.</p>' +
          '<p>둘째 행도 합이 ' + (a + b) + '이어야 하므로 ' + c + ' + ? = ' + (a + b) + ' → ? = <b>' + ans + '</b>입니다.</p>'
      };
    }
  ];

  function genNumber() {
    for (var t = 0; t < 30; t++) {
      var tpl = pick(NUM_TPL)();
      if (!tpl) continue;
      var options = numOptions(tpl.answer, tpl.wrongs, 4);
      if (options.length < 4) continue;
      return makeQ('number', tpl.stem, tpl.visual, options, tpl.expl);
    }
    return null;
  }

  /* ========================================================================
     4) 기호 · 연역 논리
     ====================================================================== */
  var IMPL_POOL = [
    { p: '재고 부족', q: '배송 지연' },
    { p: '가격 상승', q: '수요 감소' },
    { p: '폭우', q: '도로 침수' },
    { p: '시험 난이도 상승', q: '합격률 하락' },
    { p: '연료 부족', q: '발전 중단' },
    { p: '회의 지연', q: '점심시간 단축' },
    { p: '필터 막힘', q: '수압 저하' },
    { p: '집중력 저하', q: '실수 증가' },
    { p: '마감 임박', q: '야근 증가' },
    { p: '도로 공사', q: '차량 정체' }
  ];
  var NAMES = ['가온', '나래', '다솜', '라온', '마루', '보라', '서준', '하린', '지우', '도윤', '이든', '새봄'];
  var CATS = [
    ['고양이', '포유류', '동물'],
    ['장미', '꽃', '식물'],
    ['참새', '새', '동물'],
    ['은행', '금융기관', '기관'],
    ['커피', '음료', '기호식품'],
    ['소나무', '침엽수', '나무'],
    ['연필', '필기구', '문구류'],
    ['버스', '차량', '교통수단']
  ];

  function genLogic() {
    var kind = pick(['cond', 'cond', 'order', 'symbol', 'syllo']);
    var i, j;

    if (kind === 'cond') {
      var rule = pick(IMPL_POOL);
      var P = rule.p, Q = rule.q;
      var P_IF = P + '이면', Q_IF = Q + '이면';
      var P_IS = P + '이다', Q_IS = Q + '이다';
      var P_NOT = J(P, '이 아니다', '가 아니다'), Q_NOT = J(Q, '이 아니다', '가 아니다');
      var P_NOT_IF = P_NOT.replace(/아니다$/, '아니면');
      var Q_NOT_IF = Q_NOT.replace(/아니다$/, '아니면');
      var converse = Q_IF + ' ' + P_IS;
      var mode = pick(['mp', 'mt']);
      var stem, options, expl;
      if (mode === 'mp') {
        stem = '<p>다음 두 사실이 모두 참입니다.</p><ul><li>“' + P_IF + ' ' + Q_IS + '.”</li><li>“' + P_IS + '.”</li></ul>' +
          '<p>이때 <b>반드시 참</b>인 것은?</p>';
        options = [
          opt('<span class="opt-text">' + Q_IS + '</span>', Q_IS, true, 'c1'),
          opt('<span class="opt-text">' + P_NOT + '</span>', P_NOT, false, 'c2'),
          opt('<span class="opt-text">' + converse + '</span>', converse, false, 'c3'),
          opt('<span class="opt-text">' + Q_NOT + '</span>', Q_NOT, false, 'c4')
        ];
        expl = '<p>“' + P_IF + ' ' + Q_IS + '”가 참이고 “' + P_IS + '”도 참이므로 <b>' + Q_IS + '</b>가 반드시 따라옵니다(전건 긍정).</p>' +
          '<p>“' + converse + '”는 <b>역</b>이라 원래 명제가 참이어도 참이라고 말할 수 없습니다. “' + Q_NOT + '”는 주어진 사실과 어긋납니다.</p>';
      } else {
        stem = '<p>다음 두 사실이 모두 참입니다.</p><ul><li>“' + P_IF + ' ' + Q_IS + '.”</li><li>“' + Q_NOT + '.”</li></ul>' +
          '<p>이때 <b>반드시 참</b>인 것은?</p>';
        options = [
          opt('<span class="opt-text">' + P_NOT + '</span>', P_NOT, true, 'c1'),
          opt('<span class="opt-text">' + P_IS + '</span>', P_IS, false, 'c2'),
          opt('<span class="opt-text">' + Q_IS + '</span>', Q_IS, false, 'c3'),
          opt('<span class="opt-text">' + converse + '</span>', converse, false, 'c4')
        ];
        expl = '<p>“' + P_IF + ' ' + Q_IS + '”의 <b>대우</b>는 “' + Q_NOT_IF + ' ' + P_NOT + '”이고, 대우는 원래 명제와 항상 같은 진리값을 가집니다.</p>' +
          '<p>“' + Q_NOT + '”가 이미 주어진 사실이므로 대우에 따라 <b>' + P_NOT + '</b>가 반드시 참입니다(후건 부정).</p>';
      }
      return makeQ('logic', stem, '', shuffle(options), expl);
    }

    if (kind === 'order') {
      var people = sample(NAMES, 4);
      // people[0] > people[1] > people[2] > people[3]  (나이가 많다)
      var stmts = [];
      var given = [[0, 1], [1, 2], [2, 3]];
      given.forEach(function (g) {
        stmts.push(J(people[g[0]], '은', '는') + ' ' + people[g[1]] + '보다 나이가 많습니다.');
      });
      var trueClaim = J(people[0], '은', '는') + ' ' + people[2] + '보다 나이가 많습니다.';
      var wrongs3 = [
        J(people[2], '은', '는') + ' ' + people[0] + '보다 나이가 많습니다.',
        J(people[3], '은', '는') + ' ' + people[0] + '보다 나이가 많습니다.',
        J(people[1], '은', '는') + ' ' + people[0] + '보다 나이가 많습니다.'
      ];
      var ordOptions = [opt('<span class="opt-text">' + trueClaim + '</span>', trueClaim, true, 'o1')];
      shuffle(wrongs3).forEach(function (w, k) {
        ordOptions.push(opt('<span class="opt-text">' + w + '</span>', w, false, 'o' + (k + 2)));
      });
      var stem2 = '<p>네 사람의 나이에 대해 다음이 모두 참입니다.</p><ol class="given">' +
        stmts.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>' +
        '<p>이때 <b>반드시 참</b>인 것은?</p>';
      var expl2 = '<p>조건을 사슬로 이으면 <b>' + people[0] + ' &gt; ' + people[1] + ' &gt; ' + people[2] + ' &gt; ' + people[3] + '</b>입니다.</p>' +
        '<p>따라서 “' + trueClaim + '”가 반드시 참입니다. 나머지 보기는 이 순서와 반대되거나 어긋납니다.</p>';
      return makeQ('logic', stem2, '', shuffle(ordOptions), expl2);
    }

    if (kind === 'symbol') {
      var p = ri(2, 4), q = ri(2, 4), r2 = ri(1, 5);
      var sym = pick(['★', '▲', '◆', '●']);
      var a1 = ri(2, 9), b1 = ri(2, 9);
      var x = p * a1 + q * b1 - r2;
      var stem3 = '<p>새로운 연산을 다음과 같이 정의합니다.</p>' +
        '<p class="formula">a ' + sym + ' b = ' + p + 'a + ' + q + 'b − ' + r2 + '</p>' +
        '<p>이때 <b>' + a1 + ' ' + sym + ' ' + b1 + '</b>의 값은?</p>';
      var wrongList = [
        p * a1 + q * b1 + r2,
        p * (a1 + b1) - r2,
        p * a1 + q * b1,
        p * b1 + q * a1 - r2,
        p * a1 - q * b1 - r2
      ];
      var symOpts = numOptions(x, wrongList, 4);
      var expl3 = '<p>정의식에 그대로 대입합니다. <b>' + p + '×' + a1 + ' + ' + q + '×' + b1 + ' − ' + r2 + '</b></p>' +
        '<p>= ' + (p * a1) + ' + ' + (q * b1) + ' − ' + r2 + ' = <b>' + x + '</b>입니다. 마지막 ' + r2 + ' 빼기를 빠뜨리는 계산(' + (p * a1 + q * b1) + ')이 대표적인 오답입니다.</p>';
      return makeQ('logic', stem3, '', symOpts, expl3);
    }

    // 삼단논법
    var cat = pick(CATS);
    var stem4 = '<p>다음 두 명제가 모두 참입니다.</p><ul><li>모든 ' + J(cat[0], '은', '는') + ' ' + cat[1] + '이다.</li>' +
      '<li>모든 ' + J(cat[1], '은', '는') + ' ' + cat[2] + '이다.</li></ul><p>이때 <b>반드시 참</b>인 것은?</p>';
    var cOpts = [
      opt('<span class="opt-text">모든 ' + J(cat[0], '은', '는') + ' ' + cat[2] + '이다.</span>', '정답', true, 's1'),
      opt('<span class="opt-text">모든 ' + J(cat[2], '은', '는') + ' ' + cat[0] + '이다.</span>', '오답1', false, 's2'),
      opt('<span class="opt-text">모든 ' + J(cat[1], '은', '는') + ' ' + cat[0] + '이다.</span>', '오답2', false, 's3'),
      opt('<span class="opt-text">어떤 ' + J(cat[0], '은', '는') + ' ' + J(cat[2], '이 아니다', '가 아니다') + '.</span>', '오답3', false, 's4')
    ];
    var expl4 = '<p>포함 관계는 이어집니다: ' + cat[0] + ' ⊂ ' + cat[1] + ' ⊂ ' + cat[2] + '.</p>' +
      '<p>따라서 <b>모든 ' + J(cat[0], '은', '는') + ' ' + cat[2] + '이다</b>가 반드시 참입니다. ' +
      '반대 방향(' + cat[2] + ' → ' + cat[0] + ')이나 가운데 범주에서의 역방향은 보장되지 않습니다.</p>';
    return makeQ('logic', stem4, '', shuffle(cOpts), expl4);
  }

  /* ========================================================================
     5) 구조 · 관계 유추  (A : B = C : ?)
     ====================================================================== */
  var NEXT_SHAPE = {
    circle: 'triangle', triangle: 'square', square: 'diamond', diamond: 'pentagon',
    pentagon: 'hexagon', hexagon: 'star', star: 'cross', cross: 'arrow', arrow: 'circle', halfdisc: 'circle'
  };
  var TRANS = {
    rot: function (s) { return Object.assign({}, s, { rot: (s.rot + 90) % 360 }); },
    fill: function (s) {
      var nx = s.fill === 'empty' ? 'half' : s.fill === 'half' ? 'solid' : 'empty';
      return Object.assign({}, s, { fill: nx });
    },
    count: function (s) { return Object.assign({}, s, { count: s.count % 3 + 1 }); },
    size: function (s) { return Object.assign({}, s, { size: s.size === 's' ? 'm' : s.size === 'm' ? 'l' : 's' }); },
    color: function (s) {
      var i = COLORS.indexOf(s.color);
      return Object.assign({}, s, { color: COLORS[(i + 1) % COLORS.length] });
    },
    shape: function (s) { return Object.assign({}, s, { shape: NEXT_SHAPE[s.shape] || 'circle' }); }
  };
  var TRANS_KO = {
    rot: '회전(+90도)', fill: '채움 단계', count: '개수(+1)', size: '크기', color: '색', shape: '도형'
  };

  function diffDesc(a, b) {
    var out = [];
    if (a.shape !== b.shape) out.push('도형: ' + SHAPE_KO[a.shape] + ' → ' + SHAPE_KO[b.shape]);
    if (a.count !== b.count) out.push('개수: ' + a.count + '개 → ' + b.count + '개');
    if (a.fill !== b.fill) out.push('채움: ' + FILL_KO[a.fill] + ' → ' + FILL_KO[b.fill]);
    if (a.size !== b.size) out.push('크기: ' + SIZE_KO[a.size] + ' → ' + SIZE_KO[b.size]);
    if (a.color !== b.color) out.push('색: ' + (COLOR_KO[a.color] || a.color) + ' → ' + (COLOR_KO[b.color] || b.color));
    if ((a.rot || 0) !== (b.rot || 0)) out.push('회전: ' + (a.rot || 0) + '도 → ' + (b.rot || 0) + '도');
    return out;
  }

  function baseSpec(shapePool, allowRot) {
    return {
      shape: pick(shapePool),
      count: ri(1, 3),
      fill: pick(['empty', 'half', 'solid']),
      size: pick(['s', 'm', 'l']),
      color: pick(COLORS),
      rot: allowRot ? pick([0, 0, 90, 180]) : 0
    };
  }

  function genAnalogy() {
    for (var attempt = 0; attempt < 60; attempt++) {
      var useRot = rnd() < 0.45;
      var shapePool = useRot ? ROT_SHAPES : ['circle', 'triangle', 'square', 'diamond', 'pentagon', 'hexagon', 'star', 'cross', 'arrow'];
      var keys = ['fill', 'count', 'size', 'color', 'shape'];
      if (useRot) keys.push('rot');
      var t1 = pick(keys);
      var t2 = pick(keys.filter(function (k) { return k !== t1; }));
      var single = rnd() < 0.45;
      var T = function (s) { return single ? TRANS[t1](s) : TRANS[t2](TRANS[t1](s)); };

      var A = baseSpec(shapePool, useRot);
      var B = T(A);
      if (specSignature(A) === specSignature(B)) continue;

      var C = baseSpec(shapePool, useRot);
      if (specSignature(C) === specSignature(A)) continue;
      var ANS = T(C);
      if (specSignature(ANS) === specSignature(C)) continue;

      // 모호성 검사: A→B를 만족하는 다른 단순 변환이 C에서 다른 결과를 내면 재생성
      var ambiguous = false;
      for (var ki = 0; ki < keys.length; ki++) {
        var k = keys[ki];
        if (specSignature(TRANS[k](A)) === specSignature(B) &&
            specSignature(TRANS[k](C)) !== specSignature(ANS)) ambiguous = true;
      }
      if (ambiguous) continue;

      var ansSig = specSignature(ANS);
      var candidates = [C, TRANS[t2](C), TRANS[t1](C), T(TRANS[t1](C)), TRANS.count(C), TRANS.fill(C)];
      var opts = [opt(cellFigure(ANS), specLabel(ANS), true, ansSig)];
      var seen = {};
      seen[ansSig] = 1;
      candidates.forEach(function (s) {
        if (opts.length >= 4) return;
        var sg = specSignature(s);
        if (seen[sg]) return;
        seen[sg] = 1;
        opts.push(opt(cellFigure(s), specLabel(s), false, sg));
      });
      if (opts.length < 4) continue;
      opts = shuffle(opts);

      var dA = diffDesc(A, B);
      var visual = '<div class="analogy">' +
        '<div class="ana-item"><span class="ana-tag">A</span>' + cellFigure(A) + '</div>' +
        '<div class="ana-sep">:</div>' +
        '<div class="ana-item"><span class="ana-tag">B</span>' + cellFigure(B) + '</div>' +
        '<div class="ana-eq">=</div>' +
        '<div class="ana-item"><span class="ana-tag">C</span>' + cellFigure(C) + '</div>' +
        '<div class="ana-sep">:</div>' +
        '<div class="ana-item ana-unknown"><span class="ana-tag">?</span><span class="mx-q">?</span></div>' +
        '</div>';

      var expl = '<p><b>A → B에서 바뀐 것만 정리하면</b></p><ul>' +
        dA.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' +
        '<p>바뀌지 않은 속성은 그대로 두고, 같은 변화를 C에 적용합니다. 정답은 <b>' + specLabel(ANS) + '</b>입니다.</p>' +
        '<p>보기 중에는 C를 그대로 둔 것, 변화의 일부만 적용한 것, 두 번 적용한 것이 섞여 있습니다.</p>';

      return makeQ('analogy', 'A에서 B로의 변화를 C에 똑같이 적용하면 물음표에는 무엇이 들어갈까요?', visual, opts, expl);
    }
    return null;
  }

  /* ============================================================ 생성/검증 */
  var GEN = {
    matrix: genMatrix,
    spatial: genSpatial,
    number: genNumber,
    logic: genLogic,
    analogy: genAnalogy
  };

  function validate(q) {
    var errs = [];
    if (!q) return ['null'];
    if (!q.stem) errs.push('stem');
    if (!Array.isArray(q.options) || q.options.length < 4) errs.push('options');
    var sigs = (q.options || []).map(function (o) { return o.sig || ('t:' + o.label); });
    if (sigs.length && new Set(sigs).size !== sigs.length) errs.push('dup');
    var cs = (q.options || []).filter(function (o) { return o.correct; }).length;
    if (cs !== 1) errs.push('correct:' + cs);
    if (!q.explanation) errs.push('explanation');
    if (q.answerIndex < 0) errs.push('answerIndex');
    return errs;
  }

  function generate(key) {
    for (var i = 0; i < 60; i++) {
      var q = GEN[key]();
      if (q && validate(q).length === 0) return q;
    }
    throw new Error('question generation failed: ' + key);
  }

  function generateQuiz(mode) {
    var per = mode === 'quick' ? 2 : 3;
    var byDomain = {};
    DOMAINS.forEach(function (d) {
      byDomain[d.key] = [];
      for (var i = 0; i < per; i++) byDomain[d.key].push(generate(d.key));
    });
    var out = [];
    for (var r = 0; r < per; r++) {
      DOMAINS.forEach(function (d) { out.push(byDomain[d.key][r]); });
    }
    return out;
  }

  function selfTest(rounds) {
    rounds = rounds || 40;
    var fails = [];
    var counts = {};
    for (var i = 0; i < rounds; i++) {
      DOMAINS.forEach(function (d) {
        try {
          var q = generate(d.key);
          var e = validate(q);
          counts[d.key] = (counts[d.key] || 0) + 1;
          if (e.length) fails.push({ domain: d.key, errors: e });
        } catch (err) {
          fails.push({ domain: d.key, errors: ['throw:' + err.message] });
        }
      });
    }
    return { rounds: rounds, generated: counts, failures: fails };
  }

  global.MensaEngine = {
    version: '1.0.0',
    DOMAINS: DOMAINS,
    DOMAIN_BY_KEY: DOMAIN_BY_KEY,
    generate: generate,
    generateQuiz: generateQuiz,
    validate: validate,
    selfTest: selfTest,
    setSeed: setSeed
  };
})(window);
