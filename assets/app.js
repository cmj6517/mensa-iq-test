/* ============================================================================
   IQ LAB — 화면 흐름 · 채점 · 약점 분석 · 결과 리포트
   ========================================================================== */
(function () {
  'use strict';

  var E = window.MensaEngine;
  var DOMAINS = E.DOMAINS;
  var LS_KEY = 'iqLab.history.v2';

  var state = {
    email: '', name: '', mode: 'full',
    questions: [], answers: [], idx: 0,
    qStart: 0, startedAt: 0, timerId: null,
    result: null, prevAttempt: null, autoSent: false
  };

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* --------------------------------------------------------------- 저장소 */
  function loadAll() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveAll(obj) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(obj)); } catch (e) { /* private mode */ }
  }
  function attemptsFor(email) {
    var all = loadAll();
    return (all[email] || []).slice();
  }
  function pushAttempt(email, attempt, keep) {
    var all = loadAll();
    var list = all[email] || [];
    list.push(attempt);
    if (list.length > (keep || 12)) list = list.slice(list.length - (keep || 12));
    all[email] = list;
    saveAll(all);
  }

  /* ---------------------------------------------------------------- 유틸 */
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function emailValid(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }

  function showScreen(id) {
    $$('.screen').forEach(function (el) { el.hidden = el.id !== id; });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================================================================ 인트로 */
  var modeBtns = $$('#modeBtns button');

  function setMode(mode) {
    state.mode = mode;
    modeBtns.forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-mode') === mode); });
    $('#modeHint').textContent = mode === 'quick'
      ? '빠른 테스트 · 10문항 · 영역당 2문항 · 약 5분'
      : '정식 테스트 · 15문항 · 영역당 3문항 · 약 8분';
  }
  modeBtns.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
  });

  function renderIntroPrev() {
    var email = ($('#emailInput').value || '').trim().toLowerCase();
    var box = $('#introPrev');
    if (!emailValid(email)) { box.hidden = true; return; }
    var list = attemptsFor(email);
    if (!list.length) { box.hidden = true; return; }
    var last = list[list.length - 1];
    var domains = last.domains || {};
    var worst = Object.keys(domains).map(function (k) {
      return { k: k, acc: domains[k].total ? domains[k].correct / domains[k].total : 0, avg: domains[k].avgSec || 0 };
    }).sort(function (a, b) { return a.acc - b.acc || b.avg - a.avg; })[0];
    var worstName = worst ? (E.DOMAIN_BY_KEY[worst.k] || {}).short : '';
    box.hidden = false;
    box.innerHTML = '<div class="prev-head">이 이메일의 최근 응시 기록 <span>' + list.length + '회</span></div>' +
      '<div class="prev-main">' +
      '<div class="prev-stat"><b>' + last.score + '</b><span>종합 점수</span></div>' +
      '<div class="prev-stat"><b>' + last.correct + '/' + last.total + '</b><span>정답</span></div>' +
      '<div class="prev-stat"><b>' + fmtTime(last.durationSec) + '</b><span>소요 시간</span></div>' +
      (worstName ? '<div class="prev-stat"><b class="prev-weak">' + esc(worstName) + '</b><span>약점 영역</span></div>' : '') +
      '</div>' +
      '<div class="prev-foot">' + fmtDate(last.at) + ' 응시 · 다시 응시하면 영역별 변화를 비교해 드립니다.</div>';
  }

  $('#emailInput').addEventListener('input', function () {
    renderIntroPrev();
    $('#emailError').hidden = true;
  });

  $('#startBtn').addEventListener('click', startQuiz);
  $('#emailInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') startQuiz(); });
  $('#nameInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') startQuiz(); });

  function startQuiz() {
    var email = ($('#emailInput').value || '').trim().toLowerCase();
    var name = ($('#nameInput').value || '').trim().slice(0, 24);
    if (!emailValid(email)) {
      $('#emailError').hidden = false;
      $('#emailError').textContent = '결과를 받을 이메일 주소를 정확히 입력해 주세요.';
      $('#emailInput').focus();
      return;
    }
    state.email = email;
    state.name = name;
    var list = attemptsFor(email);
    state.prevAttempt = list.length ? list[list.length - 1] : null;
    state.questions = E.generateQuiz(state.mode);
    state.answers = [];
    state.idx = 0;
    state.startedAt = Date.now();
    state.autoSent = false;
    renderQuestion();
    showScreen('screen-test');
    if (state.timerId) clearInterval(state.timerId);
    state.timerId = setInterval(tickTimer, 500);
    tickTimer();
  }

  function tickTimer() {
    $('#qTimer').textContent = fmtTime((Date.now() - state.startedAt) / 1000);
  }

  /* ================================================================== 시험 */
  function currentQ() { return state.questions[state.idx]; }

  function renderQuestion() {
    var q = currentQ();
    var total = state.questions.length;
    var dom = E.DOMAIN_BY_KEY[q.domain];
    $('#qIndex').textContent = (state.idx + 1) + ' / ' + total;
    $('#qProgressBar').style.width = Math.round((state.idx / total) * 100) + '%';
    $('#qDomain').textContent = dom ? dom.name : '';
    $('#qDomain').style.setProperty('--dom', dom ? dom.color : '#4f46e5');
    $('#qStem').innerHTML = q.stem;
    $('#qVisual').innerHTML = q.visual || '';
    $('#qVisual').hidden = !q.visual;
    $('#qOptions').innerHTML = q.options.map(function (o, i) {
      return '<button class="opt" type="button" data-i="' + i + '">' +
        '<span class="opt-key">' + (i + 1) + '</span>' +
        '<span class="opt-body">' + o.html + '</span>' +
        '</button>';
    }).join('');
    $('#qOptions').classList.toggle('opts-svg', /<svg/.test(q.options[0].html));
    $('#nextBtn').textContent = state.idx === total - 1 ? '결과 보기' : '다음 문항';
    $('#nextBtn').disabled = true;
    state.sel = null;
    state.qStart = performance.now();
    $$('#qOptions .opt').forEach(function (btn) {
      btn.addEventListener('click', function () { selectOption(parseInt(btn.getAttribute('data-i'), 10)); });
    });
  }

  function selectOption(i) {
    $$('#qOptions .opt').forEach(function (b) {
      b.classList.toggle('is-sel', parseInt(b.getAttribute('data-i'), 10) === i);
    });
    state.sel = i;
    $('#nextBtn').disabled = false;
  }

  document.addEventListener('keydown', function (e) {
    if ($('#screen-test').hidden) {
      if (e.key === 'Escape') closeModal();
      return;
    }
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= currentQ().options.length) { selectOption(n - 1); }
    if ((e.key === 'Enter' ) && !$('#nextBtn').disabled) { e.preventDefault(); nextQuestion(); }
  });

  $('#nextBtn').addEventListener('click', nextQuestion);

  function nextQuestion() {
    if (state.sel == null) return;
    var q = currentQ();
    var ms = performance.now() - state.qStart;
    state.answers.push({ i: state.idx, choice: state.sel, correct: state.sel === q.answerIndex, ms: ms });
    state.sel = null;
    if (state.idx === state.questions.length - 1) {
      finish();
    } else {
      state.idx += 1;
      renderQuestion();
    }
  }

  /* ================================================================== 채점 */
  function computeResult() {
    var perDomain = {};
    DOMAINS.forEach(function (d) { perDomain[d.key] = { key: d.key, name: d.name, short: d.short, color: d.color, total: 0, correct: 0, ms: 0 }; });
    var correct = 0;
    state.answers.forEach(function (a) {
      var q = state.questions[a.i];
      var d = perDomain[q.domain];
      d.total += 1;
      d.ms += a.ms;
      if (a.correct) { d.correct += 1; correct += 1; }
    });
    var total = state.questions.length;
    var totalMs = state.answers.reduce(function (s, a) { return s + a.ms; }, 0);
    var stats = DOMAINS.map(function (d) {
      var x = perDomain[d.key];
      return {
        key: x.key, name: x.name, short: x.short, color: x.color,
        total: x.total, correct: x.correct,
        accuracy: x.total ? x.correct / x.total : 0,
        avgSec: x.total ? Math.round(x.ms / x.total / 100) / 10 : 0
      };
    });
    var acc = correct / total;
    var avgMs = totalMs / total;
    var est = 82 + acc * 58 - Math.max(0, (avgMs - 45000) / 1000) * 1.1;
    est = Math.round(Math.max(70, Math.min(145, est)));
    return {
      at: new Date().toISOString(),
      mode: state.mode,
      email: state.email,
      name: state.name,
      total: total,
      correct: correct,
      score: Math.round(acc * 100),
      accuracy: acc,
      durationSec: Math.round(totalMs / 1000),
      avgSec: Math.round(avgMs / 100) / 10,
      estimatedIndex: est,
      grade: gradeOf(est),
      domains: stats,
      weakAreas: weakAreas(stats, acc),
      answers: state.answers.map(function (a) {
        var q = state.questions[a.i];
        return {
          domain: q.domain,
          stem: q.stem,
          explanation: q.explanation,
          visual: q.visual,
          options: q.options.map(function (o) { return { html: o.html, label: o.label }; }),
          choice: a.choice,
          answerIndex: q.answerIndex,
          correct: a.correct,
          sec: Math.round(a.ms / 100) / 10
        };
      })
    };
  }

  function gradeOf(est) {
    if (est >= 130) return { label: '매우 우수', tone: 'top', note: '상위권 수준의 추론 패턴을 보였습니다.' };
    if (est >= 115) return { label: '우수', tone: 'good', note: '평균보다 빠르고 정확한 편입니다.' };
    if (est >= 100) return { label: '평균 상', tone: 'good', note: '규칙 파악이 안정적입니다.' };
    if (est >= 85) return { label: '평균', tone: 'mid', note: '영역별 편차를 줄이면 점수가 크게 오릅니다.' };
    return { label: '기초', tone: 'low', note: '규칙을 하나씩 분리해 읽는 연습이 먼저입니다.' };
  }

  var COACH = {
    matrix: {
      why: '도형·개수·채움·회전 같은 속성이 동시에 바뀌면 하나를 놓치기 쉽습니다.',
      how: '행과 열을 따로 읽으세요. 먼저 “한 행 안에서 무엇이 같은가”를 확인하고, 다음에 “열로 갈 때 무엇이 바뀌는가”를 한 속성씩 확인하면 후보가 절반으로 줄어듭니다.'
    },
    spatial: {
      why: '회전과 뒤집기를 같은 변환으로 처리하면서 기준점을 잃는 경우가 많습니다.',
      how: '색이 다른 기준점 칸을 가장 먼저 옮겨 보세요. 기준점 → 이웃 칸 순서로 따라가면 90·180·270도가 구분되고, 뒤집힌 모양은 회전으로는 절대 만들어지지 않습니다.'
    },
    number: {
      why: '차이를 한 번만 계산하고 규칙이 안 보이면 멈추는 패턴이 나타납니다.',
      how: '① 이웃한 수의 차이 → ② 차이가 일정하지 않으면 “차이의 차이” → ③ 그래도 안 되면 홀수/짝수 자리 분리 → ④ 곱셈·제곱 규칙 순서로 확인하세요.'
    },
    logic: {
      why: '역·이(거꾸로 된 조건문)를 참인 결론으로 고르는 실수가 잦습니다.',
      how: '“P이면 Q”에서 확실히 따라오는 것은 Q와 “P가 아니다”뿐입니다. “Q이면 P”는 별도 확인이 필요하고, 대우(¬Q → ¬P)만 원래 명제와 같은 진리값을 가집니다.'
    },
    analogy: {
      why: 'A→B에서 바뀐 속성과 그대로인 속성을 구분하지 않고 전체 모양으로 기억합니다.',
      how: '바뀐 것만 짧게 적어 보세요(“개수 +1, 채움 반전”). 바뀌지 않은 속성은 C에서 그대로 두고, 바뀐 속성만 적용하면 보기 네 개가 빠르게 걸러집니다.'
    }
  };

  function weakAreas(stats, overallAcc) {
    var sorted = stats.slice().sort(function (a, b) {
      return a.accuracy - b.accuracy || b.avgSec - a.avgSec;
    });
    var out = [];
    var worst = sorted[0];
    if (!worst) return out;
    var slowest = stats.slice().sort(function (a, b) { return b.avgSec - a.avgSec; })[0];
    var lowReason = worst.accuracy <= Math.min(overallAcc, 0.8) ? 'accuracy' : 'speed';
    out.push(makeWeak(worst, lowReason === 'accuracy' && worst.accuracy < 1 ? 'accuracy' : 'speed', 1));
    if (sorted[1] && sorted[1].accuracy < 1 && sorted[1].accuracy <= overallAcc) {
      out.push(makeWeak(sorted[1], 'accuracy', 2));
    }
    if (slowest && slowest.avgSec >= 55 && slowest.key !== out[0].key) {
      out.push(makeWeak(slowest, 'speed', 2));
    }
    return out.slice(0, 2);
  }
  function makeWeak(st, reason, rank) {
    var c = COACH[st.key] || { why: '', how: '' };
    var accPct = Math.round(st.accuracy * 100);
    var head;
    if (reason === 'accuracy') {
      head = rank === 1
        ? st.name + ' 정답률 ' + accPct + '% — 가장 먼저 보완할 영역'
        : st.name + ' 정답률 ' + accPct + '% — 함께 보완할 두 번째 영역';
    } else {
      head = st.name + ' 평균 ' + st.avgSec + '초 — 정확해도 시간이 걸리는 영역';
    }
    return {
      key: st.key,
      name: st.name,
      reason: reason,
      accuracy: st.accuracy,
      avgSec: st.avgSec,
      headline: head,
      why: c.why,
      how: c.how,
      data: '정답 ' + st.correct + '/' + st.total + ' · 평균 ' + st.avgSec + '초'
    };
  }

  /* ================================================================ 결과 화면 */
  function finish() {
    if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
    var res = computeResult();
    state.result = res;
    pushAttempt(state.email, {
      at: res.at, mode: res.mode, score: res.score, correct: res.correct, total: res.total,
      durationSec: res.durationSec,
      domains: res.domains.reduce(function (o, d) { o[d.key] = { correct: d.correct, total: d.total, avgSec: d.avgSec }; return o; }, {}),
      weak: res.weakAreas.map(function (w) { return w.key; })
    });
    renderResult(res);
    showScreen('screen-result');
    sendReport(false);
  }

  function ringSvg(pct) {
    var r = 54, c = 2 * Math.PI * r;
    return '<svg class="ring" viewBox="0 0 130 130" aria-hidden="true">' +
      '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="#e6e8f0" stroke-width="11"/>' +
      '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="url(#ringGrad)" stroke-width="11" stroke-linecap="round" ' +
      'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - pct / 100)).toFixed(1) + '" transform="rotate(-90 65 65)"/>' +
      '<defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs>' +
      '</svg>';
  }

  function radarSvg(stats) {
    var n = stats.length;
    var cx = 200, cy = 166, R = 104;
    var pt = function (i, val) {
      var a = (-90 + i * 360 / n) * Math.PI / 180;
      return [cx + Math.cos(a) * R * val, cy + Math.sin(a) * R * val];
    };
    var rings = [0.25, 0.5, 0.75, 1].map(function (v) {
      var pts = [];
      for (var i = 0; i < n; i++) pts.push(pt(i, v).map(function (x) { return x.toFixed(1); }).join(','));
      return '<polygon points="' + pts.join(' ') + '" fill="none" stroke="#e6e8f0" stroke-width="1"/>';
    }).join('');
    var spokes = '';
    for (var i = 0; i < n; i++) {
      var p = pt(i, 1);
      spokes += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="#eef0f6" stroke-width="1"/>';
    }
    var poly = [];
    var dots = '';
    stats.forEach(function (s, i) {
      var v = Math.max(s.accuracy, 0.02);
      var p = pt(i, v);
      poly.push(p.map(function (x) { return x.toFixed(1); }).join(','));
      dots += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4" fill="#fff" stroke="' + s.color + '" stroke-width="2.5"/>';
    });
    var labels = stats.map(function (s, i) {
      var a = (-90 + i * 360 / n) * Math.PI / 180;
      var cosA = Math.cos(a), sinA = Math.sin(a);
      var lx = cx + cosA * (R + 22), ly = cy + sinA * (R + 20);
      var anchor = Math.abs(cosA) < 0.3 ? 'middle' : (cosA > 0 ? 'start' : 'end');
      return '<text x="' + lx.toFixed(1) + '" y="' + (ly + (sinA < -0.5 ? -6 : 4)).toFixed(1) + '" text-anchor="' + anchor +
        '" class="radar-label" fill="' + s.color + '">' + esc(s.short) + '</text>' +
        '<text x="' + lx.toFixed(1) + '" y="' + (ly + (sinA < -0.5 ? 10 : 19)).toFixed(1) + '" text-anchor="' + anchor +
        '" class="radar-val">' + Math.round(s.accuracy * 100) + '%</text>';
    }).join('');
    return '<svg class="radar" viewBox="0 0 400 340" role="img" aria-label="영역별 정답률 레이더 차트">' +
      rings + spokes +
      '<polygon points="' + poly.join(' ') + '" fill="rgba(79,70,229,0.16)" stroke="#4f46e5" stroke-width="2"/>' +
      dots + labels + '</svg>';
  }

  function barsHtml(stats) {
    return stats.map(function (s) {
      var pct = Math.round(s.accuracy * 100);
      return '<div class="bar-row">' +
        '<div class="bar-head"><span class="bar-name"><i style="background:' + s.color + '"></i>' + esc(s.short) + '</span>' +
        '<span class="bar-num">' + s.correct + '/' + s.total + ' · ' + pct + '%</span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + Math.max(2, pct) + '%;background:' + s.color + '"></div></div>' +
        '<div class="bar-meta">평균 ' + s.avgSec + '초</div>' +
        '</div>';
    }).join('');
  }

  function comparisonHtml(res) {
    var prev = state.prevAttempt;
    if (!prev) return '';
    var rows = [{
      label: '종합 점수',
      now: res.score,
      before: prev.score,
      unit: '',
      better: res.score - prev.score
    }];
    var pd = prev.domains || {};
    res.domains.forEach(function (d) {
      var p = pd[d.key];
      if (!p) return;
      var pacc = p.total ? Math.round(p.correct / p.total * 100) : 0;
      rows.push({
        label: d.short,
        now: Math.round(d.accuracy * 100),
        before: pacc,
        unit: '%',
        better: Math.round(d.accuracy * 100) - pacc
      });
    });
    var html = rows.map(function (r) {
      var tone = r.better > 0 ? 'up' : r.better < 0 ? 'down' : 'flat';
      var sign = r.better > 0 ? '+' : '';
      var arrow = r.better > 0 ? '▲' : r.better < 0 ? '▼' : '–';
      return '<tr><th>' + esc(r.label) + '</th>' +
        '<td class="cmp-before">' + r.before + r.unit + '</td>' +
        '<td class="cmp-now">' + r.now + r.unit + '</td>' +
        '<td class="cmp-diff ' + tone + '">' + arrow + ' ' + sign + r.better + (r.unit || '') + '</td></tr>';
    }).join('');
    return '<section class="card cmp-card">' +
      '<h2 class="card-title">이전 응시 대비 변화</h2>' +
      '<p class="card-sub">' + fmtDate(prev.at) + ' 응시(' + prev.total + '문항, ' + prev.correct + '문항 정답)와 비교했습니다.</p>' +
      '<table class="cmp-table"><thead><tr><th>영역</th><th>이전</th><th>이번</th><th>변화</th></tr></thead>' +
      '<tbody>' + html + '</tbody></table>' +
      '</section>';
  }

  function reviewHtml(res) {
    var items = res.answers.map(function (a, i) {
      var dom = E.DOMAIN_BY_KEY[a.domain] || {};
      var mine = a.options[a.choice];
      var right = a.options[a.answerIndex];
      var status = a.correct ? '<span class="tag ok">정답</span>' : '<span class="tag no">오답</span>';
      return '<details class="rev-item' + (a.correct ? '' : ' rev-wrong') + '">' +
        '<summary>' +
        '<span class="rev-no">' + (i + 1) + '</span>' +
        '<span class="rev-domain" style="--d:' + (dom.color || '#64748b') + '">' + esc(dom.short || '') + '</span>' +
        '<span class="rev-stem">' + stripHtml(a.stem).slice(0, 46) + (stripHtml(a.stem).length > 46 ? '…' : '') + '</span>' +
        status +
        '<span class="rev-sec">' + a.sec + '초</span>' +
        '</summary>' +
        '<div class="rev-body">' +
        '<div class="rev-stem-full">' + a.stem + '</div>' +
        (a.visual ? '<div class="rev-visual">' + a.visual + '</div>' : '') +
        '<div class="rev-ans">' +
        '<div class="' + (a.correct ? 'ans-right' : 'ans-wrong') + '"><span>내 답</span>' + mine.html + '</div>' +
        '<div class="ans-right"><span>정답</span>' + right.html + '</div>' +
        '</div>' +
        '<div class="rev-expl"><div class="rev-expl-title">해설</div>' + a.explanation + '</div>' +
        '</div></details>';
    }).join('');
    return '<section class="card rev-card"><h2 class="card-title">문항별 오답 노트 · 해설</h2>' +
      '<p class="card-sub">각 문항을 눌러 내가 고른 답과 정답, 해설을 확인하세요.</p>' +
      '<div class="rev-list">' + items + '</div></section>';
  }

  function stripHtml(html) {
    return String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function renderResult(res) {
    var weak = res.weakAreas;
    var weakHtml = weak.map(function (w, i) {
      return '<article class="weak-card">' +
        '<div class="weak-top"><span class="weak-rank">집중 진단 ' + (i + 1) + '</span>' +
        '<span class="weak-data">' + esc(w.data) + '</span></div>' +
        '<h3>' + esc(w.headline) + '</h3>' +
        '<p class="weak-why"><b>왜 약한가</b>' + esc(w.why) + '</p>' +
        '<p class="weak-how"><b>먼저 볼 패턴</b>' + esc(w.how) + '</p>' +
        '</article>';
    }).join('');

    var html = '' +
      '<section class="card sum-card">' +
      '<div class="sum-left">' +
      '<div class="score-ring">' + ringSvg(res.score) + '<div class="score-in"><b>' + res.score + '</b><span>점</span></div></div>' +
      '<div class="sum-meta">' +
      '<div class="sum-name">' + (res.name ? esc(res.name) + ' 님' : esc(res.email)) + '</div>' +
      '<div class="sum-sub">' + (res.mode === 'quick' ? '빠른 테스트' : '정식 테스트') + ' · ' + res.total + '문항 · ' + fmtDate(res.at) + '</div>' +
      '</div></div>' +
      '<div class="sum-stats">' +
      '<div class="stat"><b>' + res.correct + '<span>/' + res.total + '</span></b><em>정답</em></div>' +
      '<div class="stat"><b>' + res.score + '<span>%</span></b><em>정답률</em></div>' +
      '<div class="stat"><b>' + fmtTime(res.durationSec) + '</b><em>총 소요</em></div>' +
      '<div class="stat"><b>' + res.estimatedIndex + '</b><em>추정 지수</em></div>' +
      '</div>' +
      '<div class="sum-note"><b>' + res.grade.label + '</b> · ' + esc(res.grade.note) +
      '<br><span>추정 지수는 연습용 참고 수치이며, 공식 멘사 검사 결과가 아닙니다.</span></div>' +
      '</section>' +
      '<section class="card chart-card">' +
      '<h2 class="card-title">5대 영역 성과</h2>' +
      '<p class="card-sub">영역별 정답률과 평균 풀이 시간입니다. 안쪽일수록 정답률이 낮습니다.</p>' +
      '<div class="chart-wrap">' + radarSvg(res.domains) + '</div>' +
      '<div class="bars">' + barsHtml(res.domains) + '</div>' +
      '</section>' +
      '<section class="weak-sec">' + weakHtml + '</section>' +
      comparisonHtml(res) +
      '<section class="card mail-card">' +
      '<h2 class="card-title">결과 리포트 받기</h2>' +
      '<p class="card-sub">' + esc(res.email) + ' 주소로 요약 리포트를 보내 드립니다.</p>' +
      '<div class="mail-actions">' +
      '<button class="btn btn-primary" id="sendMailBtn" type="button">내 이메일로 리포트 보내기</button>' +
      '<button class="btn btn-ghost" id="previewBtn" type="button">이메일 리포트 미리보기</button>' +
      '</div>' +
      '<div class="mail-status" id="mailStatus" hidden></div>' +
      '</section>' +
      reviewHtml(res) +
      '<div class="result-foot">' +
      '<button class="btn btn-outline" id="retryBtn" type="button">다시 응시하기</button>' +
      '<p>이 테스트는 연습용 추리 퀴즈이며 공식 멘사(Mensa) 검사나 지능검사가 아닙니다. 점수와 추정 지수는 참고용입니다.</p>' +
      '</div>';

    $('#resultRoot').innerHTML = html;

    $('#sendMailBtn').addEventListener('click', function () { sendReport(true); });
    $('#previewBtn').addEventListener('click', openPreview);
    $('#retryBtn').addEventListener('click', function () {
      renderIntroPrev();
      showScreen('screen-intro');
    });
  }

  /* ================================================================ 메일 */
  function setMailStatus(kind, html) {
    var box = $('#mailStatus');
    if (!box) return;
    box.hidden = false;
    box.className = 'mail-status ' + kind;
    box.innerHTML = html;
  }

  function sendReport(manual) {
    var res = state.result;
    if (!res) return;
    var btn = $('#sendMailBtn');
    if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }
    if (manual) setMailStatus('info', '결과 리포트를 준비하고 있습니다…');

    var payload = {
      email: res.email,
      name: res.name,
      mode: res.mode,
      score: res.score,
      total: res.total,
      correct: res.correct,
      durationSec: res.durationSec,
      estimatedIndex: res.estimatedIndex,
      grade: res.grade.label,
      weakAreas: res.weakAreas.map(function (w) { return { name: w.name, headline: w.headline, how: w.how }; }),
      weakSummary: res.weakAreas.map(function (w) { return w.headline; }).join(' / '),
      domains: res.domains.map(function (d) {
        return { key: d.key, name: d.name, correct: d.correct, total: d.total, accuracy: d.accuracy, avgSec: d.avgSec };
      }),
      reportHtml: buildReportHtml(res)
    };

    fetch('/api/send-result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json().catch(function () { return { ok: false, reason: 'bad_response' }; }); })
      .then(function (data) {
        if (btn) { btn.disabled = false; btn.textContent = '내 이메일로 다시 보내기'; }
        if (data && data.ok) {
          setMailStatus('ok', '<b>리포트를 보냈습니다.</b> ' + esc(res.email) + ' 받은편지함을 확인해 주세요. (스팸함도 함께 확인)');
        } else if (data && data.reason === 'mail_not_configured') {
          setMailStatus('warn', '<b>메일 발송 서버 키가 아직 연결되지 않았습니다.</b> 지금은 <b>이메일 리포트 미리보기</b>에서 리포트를 바로 확인하거나 복사할 수 있습니다. (결과는 이 브라우저에 저장되어 다시 열 수 있습니다.)');
        } else if (data && data.reason === 'rate_limited') {
          setMailStatus('warn', '요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요.');
        } else if (data && data.reason === 'invalid_email') {
          setMailStatus('warn', '이메일 주소 형식이 올바르지 않습니다. 소개 화면에서 다시 응시해 주세요.');
        } else {
          setMailStatus('warn', '메일 발송에 실패했습니다. 미리보기로 내용을 확인하고 복사해 주세요.');
        }
        if (manual && data && data.previewHtml) { openPreview(); }
      })
      .catch(function () {
        if (btn) { btn.disabled = false; btn.textContent = '내 이메일로 다시 보내기'; }
        setMailStatus('warn', '메일 서버에 연결하지 못했습니다. <b>이메일 리포트 미리보기</b>로 내용을 확인해 주세요.');
      });
  }

  function buildReportHtml(res) {
    var rows = res.domains.map(function (d) {
      return '<tr><td style="padding:8px 10px;border-bottom:1px solid #eef0f6;">' + esc(d.name) + '</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #eef0f6;text-align:center;">' + d.correct + '/' + d.total + '</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #eef0f6;text-align:center;font-weight:700;color:' + d.color + ';">' + Math.round(d.accuracy * 100) + '%</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #eef0f6;text-align:center;color:#64748b;">' + d.avgSec + '초</td></tr>';
    }).join('');
    var weak = res.weakAreas.map(function (w) {
      return '<div style="margin:10px 0 0;padding:12px 14px;background:#f8f7ff;border-left:3px solid #4f46e5;border-radius:6px;">' +
        '<div style="font-weight:700;color:#312e81;font-size:14px;">' + esc(w.headline) + '</div>' +
        '<div style="margin-top:6px;color:#475569;font-size:13px;line-height:1.6;">' + esc(w.how) + '</div></div>';
    }).join('');
    var quiet = res.answers.map(function (a, i) {
      var status = a.correct ? '<span style="color:#0f766e;">정답</span>' : '<span style="color:#b91c1c;">오답</span>';
      return '<tr><td style="padding:7px 10px;border-bottom:1px solid #eef0f6;color:#94a3b8;">' + (i + 1) + '</td>' +
        '<td style="padding:7px 10px;border-bottom:1px solid #eef0f6;">' + status + '</td>' +
        '<td style="padding:7px 10px;border-bottom:1px solid #eef0f6;color:#64748b;">' + a.sec + '초</td></tr>';
    }).join('');

    return '<div style="font-family:-apple-system,\'Malgun Gothic\',sans-serif;max-width:600px;margin:0 auto;background:#ffffff;color:#0f172a;">' +
      '<div style="padding:26px 24px 18px;background:linear-gradient(135deg,#4f46e5,#0ea5e9);color:#fff;">' +
      '<div style="font-size:12px;letter-spacing:2px;opacity:.85;">IQ LAB · 추리 테스트</div>' +
      '<div style="font-size:22px;font-weight:800;margin-top:6px;">' + (res.name ? esc(res.name) + ' 님의 ' : '') + '결과 리포트</div>' +
      '<div style="font-size:13px;opacity:.9;margin-top:6px;">' + fmtDate(res.at) + ' · ' + (res.mode === 'quick' ? '빠른 테스트 10문항' : '정식 테스트 15문항') + '</div>' +
      '</div>' +
      '<div style="padding:20px 24px;">' +
      '<table style="width:100%;border-collapse:collapse;"><tr>' +
      '<td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;color:#4f46e5;">' + res.score + '</div><div style="font-size:12px;color:#64748b;">종합 점수</div></td>' +
      '<td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">' + res.correct + '/' + res.total + '</div><div style="font-size:12px;color:#64748b;">정답</div></td>' +
      '<td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">' + fmtTime(res.durationSec) + '</div><div style="font-size:12px;color:#64748b;">총 소요</div></td>' +
      '<td style="text-align:center;padding:10px;"><div style="font-size:26px;font-weight:800;">' + res.estimatedIndex + '</div><div style="font-size:12px;color:#64748b;">추정 지수</div></td>' +
      '</tr></table>' +
      '<h3 style="font-size:15px;margin:22px 0 8px;color:#0f172a;">5대 영역 성과</h3>' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
      '<tr style="background:#f8fafc;color:#64748b;"><th style="padding:8px 10px;text-align:left;">영역</th><th style="padding:8px;">정답</th><th style="padding:8px;">정답률</th><th style="padding:8px;">평균 시간</th></tr>' +
      rows + '</table>' +
      '<h3 style="font-size:15px;margin:22px 0 4px;">약점 집중 진단</h3>' + (weak || '<p style="font-size:13px;color:#64748b;">뚜렷한 약점 영역이 없습니다.</p>') +
      '<h3 style="font-size:15px;margin:22px 0 8px;">문항별 정오</h3>' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
      '<tr style="background:#f8fafc;color:#64748b;"><th style="padding:7px 10px;text-align:left;">#</th><th style="padding:7px 10px;text-align:left;">결과</th><th style="padding:7px 10px;text-align:left;">소요</th></tr>' +
      quiet + '</table>' +
      '<p style="font-size:12px;color:#94a3b8;line-height:1.7;margin-top:22px;">이 리포트는 연습용 추리 테스트 결과이며 공식 멘사 검사나 지능검사가 아닙니다. 추정 지수는 정답률과 풀이 시간을 바탕으로 한 참고 수치입니다.</p>' +
      '</div></div>';
  }

  function buildReportText(res) {
    var lines = [];
    lines.push('IQ LAB · 추리 테스트 결과 리포트');
    lines.push(fmtDate(res.at) + ' / ' + (res.mode === 'quick' ? '빠른 테스트 10문항' : '정식 테스트 15문항'));
    lines.push('');
    lines.push('종합 점수: ' + res.score + '점 (정답 ' + res.correct + '/' + res.total + ')');
    lines.push('총 소요: ' + fmtTime(res.durationSec) + ' / 추정 지수: ' + res.estimatedIndex + ' (' + res.grade.label + ')');
    lines.push('');
    lines.push('[영역별 성과]');
    res.domains.forEach(function (d) {
      lines.push('- ' + d.name + ': ' + d.correct + '/' + d.total + ' (' + Math.round(d.accuracy * 100) + '%), 평균 ' + d.avgSec + '초');
    });
    lines.push('');
    lines.push('[약점 집중 진단]');
    res.weakAreas.forEach(function (w) {
      lines.push('- ' + w.headline);
      lines.push('  ' + w.how);
    });
    lines.push('');
    lines.push('※ 연습용 테스트이며 공식 멘사 검사가 아닙니다.');
    return lines.join('\n');
  }

  /* ================================================================ 모달 */
  function openPreview() {
    var res = state.result;
    if (!res) return;
    $('#modalBody').innerHTML = buildReportHtml(res);
    $('#modal').hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal() {
    $('#modal').hidden = true;
    document.body.classList.remove('modal-open');
  }
  $('#modalClose').addEventListener('click', closeModal);
  $$('[data-close]').forEach(function (b) { b.addEventListener('click', closeModal); });
  $('#modal').addEventListener('click', function (e) {
    if (e.target === $('#modal')) closeModal();
  });
  $('#copyReportBtn').addEventListener('click', function () {
    var res = state.result;
    if (!res) return;
    var text = buildReportText(res);
    var done = function () {
      $('#copyReportBtn').textContent = '복사되었습니다 ✓';
      setTimeout(function () { $('#copyReportBtn').textContent = '텍스트로 복사'; }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  });
  $('#printReportBtn').addEventListener('click', function () { window.print(); });

  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* noop */ }
    document.body.removeChild(ta);
  }

  /* ================================================================ 시작 */
  setMode('full');
  (function prefill() {
    var last = loadAll();
    var emails = Object.keys(last);
    if (emails.length) {
      $('#emailInput').value = emails[emails.length - 1];
      renderIntroPrev();
    }
  })();
})();
