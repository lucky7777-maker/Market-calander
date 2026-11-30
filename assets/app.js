/* 증시 일정 캘린더 — 데이터는 data/events.json 하나만 갱신하면 됩니다. */
(function () {
  'use strict';

  var CAT = {
    core: { label: '핵심' },
    earnings: { label: '실적' },
    ipo: { label: '상장' },
    closed: { label: '휴장' },
    issue: { label: '이슈' }
  };
  var MARKET = {
    US: { label: '미국', flag: '🇺🇸', cls: 'us' },
    KR: { label: '한국', flag: '🇰🇷', cls: 'kr' },
    GLOBAL: { label: '글로벌', flag: '🌐', cls: 'global' }
  };
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  var kstDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
  var kstTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false });

  var $ = function (s, r) { return (r || document).querySelector(s); };

  /* ── 입장 잠금 ────────────────────────────────────────────
     비밀번호 평문은 코드에 없다. SHA-256 해시를 비교하고,
     성공 시 해시를 localStorage에 기억해 다시 묻지 않는다. */
  var LOCK_KEY = 'mcal_unlocked_v1';
  var PASS_SHA256 = '9af15b336e6a9619928537df30b2e6a2376569fcf9d7e773eccede65606529a0';

  function hasCrypto() {
    return !!(window.crypto && window.crypto.subtle && window.TextEncoder);
  }

  function sha256Hex(str) {
    var data = new TextEncoder().encode(str);
    return window.crypto.subtle.digest('SHA-256', data).then(function (buf) {
      var b = new Uint8Array(buf), out = '', i;
      for (i = 0; i < b.length; i++) out += (b[i] < 16 ? '0' : '') + b[i].toString(16);
      return out;
    });
  }

  function initLock() {
    var lock = $('#lock'), form = $('#lockForm'), input = $('#lockInput'),
        err = $('#lockErr'), btn = $('#lockBtn'),
        card = lock ? lock.querySelector('.lock-card') : null;
    if (!lock || !form || !input) return;

    var remembered = false;
    try { remembered = localStorage.getItem(LOCK_KEY) === PASS_SHA256; } catch (e) { remembered = false; }

    function unlock(remember) {
      lock.hidden = true;
      document.body.classList.remove('locked');
      if (remember) { try { localStorage.setItem(LOCK_KEY, PASS_SHA256); } catch (e) {} }
    }

    function fail(msg) {
      err.hidden = false;
      err.textContent = msg || '비밀번호가 맞지 않습니다.';
      if (card) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
      input.value = '';
      input.focus();
    }

    function attempt() {
      var v = input.value;
      if (v.length !== 4 || !hasCrypto()) return;
      sha256Hex(v).then(function (h) {
        if (h === PASS_SHA256) unlock(true);
        else fail('비밀번호가 맞지 않습니다.');
      }).catch(function () { fail('잠금 확인 중 오류가 발생했습니다.'); });
    }

    form.addEventListener('submit', function (ev) { ev.preventDefault(); attempt(); });
    input.addEventListener('input', function () {
      input.value = input.value.replace(/[^0-9]/g, '').slice(0, 4);
      err.hidden = true;
      if (input.value.length === 4) attempt();
    });

    if (btn) btn.addEventListener('click', function () {
      try { localStorage.removeItem(LOCK_KEY); } catch (e) {}
      input.value = '';
      err.hidden = true;
      lock.hidden = false;
      document.body.classList.add('locked');
      window.scrollTo(0, 0);
      input.focus();
    });

    if (remembered) {
      unlock(false);
    } else {
      lock.hidden = false;
      document.body.classList.add('locked');
      setTimeout(function () { try { input.focus(); } catch (e) {} }, 120);
    }

    if (!hasCrypto()) {
      err.hidden = false;
      err.textContent = '이 페이지는 https 주소에서 열어야 잠금을 풀 수 있습니다.';
    }
  }

  /* ── 날짜 유틸 (문자열 기반, UTC 연산) ── */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ms(s) { var p = s.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }
  function diffDays(a, b) { return Math.round((ms(a) - ms(b)) / 86400000); }
  function dow(s) { return new Date(ms(s)).getUTCDay(); }
  function monthOf(s) { return s.slice(0, 7); }
  function labelDate(s) { var p = s.split('-').map(Number); return p[1] + '월 ' + p[2] + '일'; }
  function dateKey(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }

  function ddayText(dateStr, today) {
    var n = diffDays(dateStr, today);
    if (n === 0) return '오늘';
    if (n === 1) return '내일';
    if (n === -1) return '어제';
    return n > 0 ? 'D-' + n : 'D+' + (-n);
  }

  var state = {
    data: null,
    today: kstDate.format(new Date()),
    market: 'all',
    cat: 'all',
    view: 'calendar',
    ym: null,
    sel: null
  };

  /* ── 데이터 ── */
  function load() {
    fetch('data/events.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { state.data = d; boot(); })
      .catch(function (err) {
        var app = $('#app');
        var box = document.createElement('div');
        box.className = 'err';
        box.innerHTML = '<strong>일정 데이터를 불러오지 못했습니다.</strong><br>' +
          '<code>data/events.json</code> 경로와 파일 형식을 확인하세요. (' + err.message + ')';
        app.insertBefore(box, app.firstChild);
      });
  }

  function boot() {
    var d = state.data;
    $('#updatedAt').textContent = fmtUpdated(d.updated_at);
    state.ym = pickInitialMonth();
    state.sel = pickInitialDay(state.ym);

    bindControls();
    renderSummary();
    renderCalendar();
    renderDayPanel();
    renderList();
    renderWatch();
    renderGlossary();
  }

  function fmtUpdated(iso) {
    if (!iso) return '—';
    var dt = new Date(iso);
    if (isNaN(dt.getTime())) return iso;
    return kstDate.format(dt) + ' ' + kstTime.format(dt) + ' (KST)';
  }

  function pickInitialMonth() {
    var p = state.today.split('-').map(Number);
    var cands = [];
    for (var i = 0; i < 3; i++) {
      var dt = new Date(Date.UTC(p[0], p[1] - 1 + i, 1));
      cands.push(dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1));
    }
    var best = cands[0], bestN = -1;
    cands.forEach(function (mo) {
      var n = state.data.events.filter(function (e) { return monthOf(e.date) === mo; }).length;
      if (n > bestN) { bestN = n; best = mo; }
    });
    return best;
  }

  function pickInitialDay(ym) {
    if (monthOf(state.today) === ym) return state.today;
    var inMonth = state.data.events.filter(function (e) { return monthOf(e.date) === ym; });
    if (!inMonth.length) return ym + '-01';
    var core = inMonth.filter(function (e) { return e.category === 'core'; })
      .sort(byDateTime)[0];
    return (core || inMonth.slice().sort(byDateTime)[0]).date;
  }

  /* ── 정렬 / 필터 ── */
  function byDateTime(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    var at = a.time || '00:00', bt = b.time || '00:00';
    if (at !== bt) return at < bt ? -1 : 1;
    return (b.importance || 0) - (a.importance || 0);
  }

  function matchMarket(e) {
    if (state.market === 'all') return true;
    return e.market === state.market || e.market === 'GLOBAL';
  }
  function matchCat(e) { return state.cat === 'all' || e.category === state.cat; }
  function visible() { return state.data.events.filter(function (e) { return matchMarket(e) && matchCat(e); }); }

  /* ── 요약 카드 ── */
  function renderSummary() {
    var today = state.today;
    $('#todayLabel').textContent = labelDate(today) + ' ' + WD[dow(today)] + '요일 기준';

    var cores = state.data.events.filter(function (e) { return e.category === 'core'; }).sort(byDateTime);
    var week = cores.filter(function (e) {
      var n = diffDays(e.date, today);
      return n >= 0 && n <= 7;
    }).slice(0, 4);

    var list = $('#summaryList');
    list.innerHTML = '';

    if (!week.length) {
      var next = cores.filter(function (e) { return diffDays(e.date, today) > 7; }).slice(0, 3);
      if (!next.length) {
        list.innerHTML = '<li class="summary-empty" style="display:block;background:none;border:0;padding:4px 2px">이번 주 예정된 핵심 일정이 없습니다.</li>';
        return;
      }
      var note = document.createElement('li');
      note.className = 'summary-empty';
      note.style.cssText = 'display:block;background:none;border:0;padding:0 2px 2px';
      note.textContent = '이번 주 핵심 일정은 없고, 다음 일정입니다.';
      list.appendChild(note);
      next.forEach(function (e) { list.appendChild(summaryRow(e, true)); });
      return;
    }
    week.forEach(function (e) { list.appendChild(summaryRow(e, false)); });
  }

  function summaryRow(e, withDate) {
    var mk = MARKET[e.market] || MARKET.GLOBAL;
    var li = document.createElement('li');
    li.className = diffDays(e.date, state.today) <= 1 ? '' : 'soon';
    var timeTxt = e.time ? e.time : '종일';
    var dateTxt = withDate ? labelDate(e.date) : '';
    li.innerHTML =
      '<span class="sdday">' + ddayText(e.date, state.today) + '</span>' +
      '<span class="sflag">' + mk.flag + '</span>' +
      '<span class="stitle">' + esc(e.title) + (dateTxt ? '<em>' + dateTxt + '</em>' : '') + '</span>' +
      '<span class="stime">' + timeTxt + '</span>';
    if (hasInfo(e)) {
      li.dataset.date = e.date;
      li.dataset.ev = e.id;
      li.classList.add('clickable');
      li.tabIndex = 0;
      li.setAttribute('role', 'button');
      li.setAttribute('aria-label', e.title + ' — 용어 설명과 관련 기사 열기');
    }
    return li;
  }

  /* ── 달력 ── */
  function renderCalendar() {
    var p = state.ym.split('-').map(Number);
    var y = p[0], m = p[1];
    var startDow = dow(dateKey(y, m, 1));
    var lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();

    var vis = visible();
    var byDate = {};
    vis.forEach(function (e) { (byDate[e.date] = byDate[e.date] || []).push(e); });
    Object.keys(byDate).forEach(function (k) { byDate[k].sort(byDateTime); });

    var monthCount = vis.filter(function (e) { return monthOf(e.date) === state.ym; }).length;
    $('#calMonth').textContent = y + '년 ' + m + '월';
    $('#calCount').textContent = monthCount ? '일정 ' + monthCount + '건' : '일정 없음';

    var grid = $('#calGrid');
    grid.innerHTML = '';
    var frag = document.createDocumentFragment();

    for (var i = 0; i < startDow; i++) {
      var blank = document.createElement('div');
      blank.className = 'day empty';
      frag.appendChild(blank);
    }

    for (var d = 1; d <= lastDay; d++) {
      var key = dateKey(y, m, d);
      var evs = byDate[key] || [];
      var hasCore = evs.some(function (e) { return e.category === 'core'; });
      var hasMajor = evs.some(function (e) { return (e.importance || 0) >= 3 && e.category !== 'closed'; });
      var closedEvs = evs.filter(function (e) { return e.category === 'closed'; });
      var hasClosed = closedEvs.length > 0;
      var holTxt = closedEvs.some(function (e) { return e.title.indexOf('휴장') >= 0; }) ? '휴장' : '조기';
      var w = dow(key);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day' + (w === 0 ? ' sun' : w === 6 ? ' sat' : '') +
        (hasCore ? ' has-core' : '') + (hasMajor ? ' has-major' : '') +
        (hasClosed ? ' holiday' : '') +
        (key === state.today ? ' is-today' : '') + (key === state.sel ? ' is-selected' : '');
      btn.dataset.date = key;
      btn.setAttribute('aria-label', labelDate(key) + ' ' + WD[w] + '요일, 일정 ' + evs.length + '건' +
        (hasMajor ? ', 핵심 일정 포함' : '') + (hasClosed ? ', ' + holTxt : ''));

      var html = '<span class="dnum">' + d + '</span>';
      if (hasClosed) html += '<span class="hol">' + holTxt + '</span>';

      if (evs.length) {
        var show = evs.slice(0, 3);
        html += '<span class="dots">';
        show.forEach(function (e) {
          var mk = MARKET[e.market] || MARKET.GLOBAL;
          var imp = e.importance || 2;
          html += '<i class="dot ' + mk.cls + (imp >= 3 ? ' w3' : imp === 1 ? ' w1' : '') + '"></i>';
        });
        if (evs.length > 3) html += '<span class="more">+' + (evs.length - 3) + '</span>';
        html += '</span>';
      }
      btn.innerHTML = html;
      frag.appendChild(btn);
    }

    while ((startDow + lastDay) % 7 !== 0) {
      var tail = document.createElement('div');
      tail.className = 'day empty';
      frag.appendChild(tail);
      startDow++;
    }

    grid.appendChild(frag);
  }

  /* ── 선택한 날짜 상세 ── */
  function renderDayPanel() {
    var sel = state.sel;
    if (!sel) return;
    var w = dow(sel);
    $('#dayTitle').textContent = labelDate(sel) + ' ' + WD[w] + '요일';
    var dd = $('#dayDday');
    dd.textContent = ddayText(sel, state.today);
    dd.className = 'dday' + (diffDays(sel, state.today) < 0 ? ' muted' : '');

    var all = state.data.events.filter(function (e) { return e.date === sel; }).sort(byDateTime);
    var vis = all.filter(function (e) { return matchMarket(e) && matchCat(e); });

    var box = $('#dayList');
    box.innerHTML = '';

    if (!vis.length) {
      if (all.length) {
        box.innerHTML = '<p class="day-empty">필터로 숨겨진 일정이 ' + all.length + '건 있습니다. ' +
          '<button type="button" id="resetFilter" class="chip" style="margin-left:4px">전체 보기</button></p>';
        var rb = $('#resetFilter');
        if (rb) rb.addEventListener('click', function () {
          state.market = 'all'; state.cat = 'all';
          syncButtons(); renderAll();
        });
      } else {
        box.innerHTML = '<p class="day-empty">이 날은 등록된 일정이 없습니다.</p>';
      }
      return;
    }

    var frag = document.createDocumentFragment();
    vis.forEach(function (e) { frag.appendChild(evCard(e)); });
    box.appendChild(frag);
  }

  function evCard(e) {
    var mk = MARKET[e.market] || MARKET.GLOBAL;
    var cat = CAT[e.category] || CAT.core;
    var art = document.createElement('article');
    art.className = 'ev cat-' + e.category + (diffDays(e.date, state.today) < 0 ? ' past' : '');
    art.dataset.evId = e.id;
    art.innerHTML =
      '<div class="ev-top">' +
        '<span class="mtag ' + mk.cls + '">' + mk.flag + ' ' + mk.label + '</span>' +
        '<span class="ctag ' + e.category + '">' + cat.label + '</span>' +
        (e.check ? '<span class="chk">일정 확인 중</span>' : '') +
        '<span class="ev-time' + (e.time ? '' : ' allday') + '">' + (e.time || '종일') + '</span>' +
      '</div>' +
      '<h3>' + esc(e.title) + '</h3>' +
      (e.detail ? '<p>' + esc(e.detail) + '</p>' : '') +
      (e.source ? '<p class="src">출처 · ' + esc(e.source) + '</p>' : '') +
      infoButton(e) + infoPanel(e);
    return art;
  }

  /* ── 핵심 링크: 용어·배경 설명 + 관련 기사 ──
     events.json 의 terms / explain / links 를 그대로 그린다. */
  function glossaryOf() { return (state.data && state.data.glossary) || {}; }

  function eventTerms(e) {
    var g = glossaryOf();
    return (e.terms || []).map(function (k) { return g[k]; }).filter(Boolean);
  }

  function eventLinks(e) {
    return (e.links || []).filter(function (l) { return l && /^https?:\/\//i.test(String(l.url || '')); });
  }

  function hasInfo(e) {
    return !!((e.explain && (e.explain.what || e.explain.why || e.explain.watch)) ||
      eventTerms(e).length || eventLinks(e).length);
  }

  function infoButton(e) {
    if (!hasInfo(e)) return '';
    var hasEx = !!(e.explain && (e.explain.what || e.explain.why || e.explain.watch));
    var nt = eventTerms(e).length, nl = eventLinks(e).length;
    var sub = [];
    if (hasEx) sub.push('해설');
    if (nt) sub.push('용어 ' + nt);
    if (nl) sub.push('기사 ' + nl);
    var hot = (e.importance || 0) >= 3 ? ' hot' : '';
    return '<button type="button" class="ev-more' + hot + '" aria-expanded="false" aria-controls="ei-' + esc(e.id) + '">' +
      '<span class="ev-more-ico" aria-hidden="true">' + (nl ? '📎' : '💡') + '</span>' +
      '<span class="ev-more-label">관련 기사·용어 보기</span>' +
      '<span class="ev-more-sub">' + esc(sub.join(' · ')) + '</span>' +
      '<span class="ev-more-arrow" aria-hidden="true">▾</span></button>'; 
  }

  function infoPanel(e) {
    if (!hasInfo(e)) return '';
    var ex = e.explain || {};
    var terms = eventTerms(e);
    var links = eventLinks(e);
    var html = '<div class="ei" id="ei-' + esc(e.id) + '" hidden>';

    if (ex.what || ex.why || ex.watch) {
      html += '<div class="ei-sec">' +
        '<p class="ei-h">💡 이 일정이 뭐예요?</p>' +
        (ex.what ? '<p class="ei-row">' + esc(ex.what) + '</p>' : '') +
        (ex.why ? '<p class="ei-row"><b>왜 중요한가</b> ' + esc(ex.why) + '</p>' : '') +
        (ex.watch ? '<p class="ei-row"><b>이번엔 볼 것</b> ' + esc(ex.watch) + '</p>' : '') +
        '</div>';
    }

    if (terms.length) {
      html += '<div class="ei-sec"><p class="ei-h">📖 용어 풀이</p><dl class="ei-terms">' +
        terms.map(function (t) {
          return '<div class="ei-term"><dt>' + esc(t.term || '') +
            (t.full ? '<span>' + esc(t.full) + '</span>' : '') + '</dt>' +
            '<dd>' + esc(t.body || '') + '</dd></div>';
        }).join('') + '</dl></div>';
    }

    if (links.length) {
      html += '<div class="ei-sec"><p class="ei-h">🔗 관련 기사 · 공식 자료 <span class="ei-num">' + links.length + '</span></p><ul class="ei-links">' +
        links.map(function (l) {
          var meta = [l.source, l.date].filter(Boolean).join(' · ');
          return '<li><a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' +
            '<span class="ei-link-t">' + esc(l.title || l.url) + '<i class="ei-ext" aria-hidden="true"> ↗</i></span>' +
            (meta ? '<span class="ei-link-m">' + esc(meta) + '</span>' : '') + '</a></li>';
        }).join('') + '</ul></div>';
    }

    html += '</div>';
    return html;
  }

  function toggleInfo(btn) {
    var card = btn.closest('.ev') || btn.closest('.wcard');
    if (!card) return;
    var panel = card.querySelector('.ei');
    if (!panel) return;
    var open = panel.hidden;
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.classList.toggle('is-open', open);
    card.classList.toggle('is-open', open);
  }

  /* 요약 카드에서 핵심 일정을 누르면 그 날짜 패널로 이동해 설명을 펼친다. */
  function openEvent(date, id) {
    if (!date) return;
    state.sel = date;
    if (state.view !== 'calendar') {
      state.view = 'calendar';
      syncButtons();
      renderViews();
    }
    renderCalendar();
    renderDayPanel();
    var card = null;
    try {
      card = $('#dayPanel').querySelector('[data-ev-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
    } catch (err) { card = null; }
    if (!card) return;
    var btn = card.querySelector('.ev-more');
    if (btn && btn.getAttribute('aria-expanded') !== 'true') toggleInfo(btn);
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('flash');
    setTimeout(function () { card.classList.remove('flash'); }, 2400);
  }

  /* ── 용어 사전 ── */
  function renderGlossary() {
    var box = $('#glossaryList');
    if (!box) return;
    var g = glossaryOf();
    var keys = Object.keys(g);
    var sec = $('#glossarySection');
    if (!keys.length) { if (sec) sec.hidden = true; return; }
    var cnt = $('#glossaryCount');
    if (cnt) cnt.textContent = keys.length + '개 용어';
    box.innerHTML = '';
    var frag = document.createDocumentFragment();
    keys.forEach(function (k) {
      var t = g[k] || {};
      var d = document.createElement('details');
      d.className = 'gl-item';
      d.innerHTML = '<summary><span class="gl-term">' + esc(t.term || k) + '</span>' +
        (t.full ? '<span class="gl-full">' + esc(t.full) + '</span>' : '') + '</summary>' +
        '<p class="gl-body">' + esc(t.body || '') + '</p>';
      frag.appendChild(d);
    });
    box.appendChild(frag);
  }

  /* ── 리스트 뷰 ── */
  function renderList() {
    var box = $('#listView');
    var vis = visible().sort(byDateTime);
    box.innerHTML = '';

    if (!vis.length) {
      box.innerHTML = '<div class="card"><p class="day-empty">조건에 맞는 일정이 없습니다.</p></div>';
      return;
    }

    var groups = {};
    var order = [];
    vis.forEach(function (e) {
      if (!groups[e.date]) { groups[e.date] = []; order.push(e.date); }
      groups[e.date].push(e);
    });

    order.forEach(function (date) {
      var evs = groups[date];
      var w = dow(date);
      var hasCore = evs.some(function (e) { return e.category === 'core'; });
      var sec = document.createElement('section');
      sec.className = 'dgroup' + (hasCore ? ' has-core' : '');
      var head = '<div class="dhead"><h3>' + labelDate(date) + '</h3><span class="wd">' + WD[w] + '요일</span>' +
        '<span class="dday' + (diffDays(date, state.today) < 0 ? ' muted' : '') + '">' +
        ddayText(date, state.today) + '</span></div>';
      sec.innerHTML = head + '<div class="day-list"></div>';
      var inner = sec.querySelector('.day-list');
      evs.forEach(function (e) { inner.appendChild(evCard(e)); });
      box.appendChild(sec);
    });
  }

  /* ── 수시 이슈 ── */
  function renderWatch() {
    var box = $('#watchList');
    var items = state.data.watchlist || [];
    box.innerHTML = '';
    if (!items.length) { box.innerHTML = '<p class="day-empty">등록된 이슈가 없습니다.</p>'; return; }

    items.forEach(function (w) {
      var card = document.createElement('article');
      card.className = 'wcard ' + (w.accent || 'issue');
      var pts = (w.points || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
      var wlinks = (w.links || []).filter(function (l) { return l && /^https?:\/\//i.test(String(l.url || '')); });
      var wmore = '';
      if (wlinks.length) {
        wmore = '<button type="button" class="ev-more" aria-expanded="false" aria-controls="ei-w-' + esc(w.id) + '">' +
          '<span class="ev-more-ico" aria-hidden="true">📎</span>' +
          '<span class="ev-more-label">관련 기사·공식 자료</span>' +
          '<span class="ev-more-sub">기사 ' + wlinks.length + '</span>' +
          '<span class="ev-more-arrow" aria-hidden="true">▾</span></button>' +
          '<div class="ei" id="ei-w-' + esc(w.id) + '" hidden><div class="ei-sec"><p class="ei-h">🔗 관련 기사 · 공식 자료</p><ul class="ei-links">' +
          wlinks.map(function (l) {
            var meta = [l.source, l.date].filter(Boolean).join(' · ');
            return '<li><a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' +
              '<span class="ei-link-t">' + esc(l.title || l.url) + '<i class="ei-ext" aria-hidden="true"> ↗</i></span>' +
              (meta ? '<span class="ei-link-m">' + esc(meta) + '</span>' : '') + '</a></li>';
          }).join('') + '</ul></div></div>';
      }
      card.innerHTML =
        '<div class="wtop"><h3>' + esc(w.title) + '</h3>' +
        (w.status ? '<span class="wstatus">' + esc(w.status) + '</span>' : '') + '</div>' +
        '<ul>' + pts + '</ul>' +
        (w.updated ? '<p class="wmeta">업데이트 ' + esc(w.updated) + '</p>' : '') +
        wmore;
      box.appendChild(card);
    });
  }

  /* ── 컨트롤 ── */
  function bindControls() {
    $('#marketSeg').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-market]');
      if (!b) return;
      state.market = b.dataset.market;
      syncButtons(); renderAll();
    });

    $('#catChips').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.dataset.cat;
      syncButtons(); renderAll();
    });

    document.querySelectorAll('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.view = b.dataset.view;
        syncButtons(); renderViews();
      });
    });

    $('#calGrid').addEventListener('click', function (ev) {
      var cell = ev.target.closest('.day[data-date]');
      if (!cell) return;
      state.sel = cell.dataset.date;
      renderCalendar(); renderDayPanel();
      if (window.matchMedia('(max-width: 619px)').matches) {
        var p = $('#dayPanel');
        if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    $('#prevMonth').addEventListener('click', function () { shiftMonth(-1); });
    $('#nextMonth').addEventListener('click', function () { shiftMonth(1); });

    /* 핵심 링크·용어 보기 — 카드가 다시 그려져도 살아 있도록 위임 */
    document.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('.ev-more') : null;
      if (!b) return;
      ev.preventDefault();
      toggleInfo(b);
    });

    $('#summaryList').addEventListener('click', function (ev) {
      var row = ev.target.closest ? ev.target.closest('li[data-date]') : null;
      if (!row) return;
      openEvent(row.dataset.date, row.dataset.ev);
    });
    $('#summaryList').addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var row = ev.target.closest ? ev.target.closest('li[data-date]') : null;
      if (!row) return;
      ev.preventDefault();
      openEvent(row.dataset.date, row.dataset.ev);
    });
  }

  function shiftMonth(delta) {
    var p = state.ym.split('-').map(Number);
    var dt = new Date(Date.UTC(p[0], p[1] - 1 + delta, 1));
    state.ym = dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1);
    if (monthOf(state.sel) !== state.ym) state.sel = pickInitialDay(state.ym);
    renderCalendar(); renderDayPanel();
  }

  function syncButtons() {
    document.querySelectorAll('[data-market]').forEach(function (b) {
      var on = b.dataset.market === state.market;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-cat]').forEach(function (b) {
      b.classList.toggle('is-on', b.dataset.cat === state.cat);
    });
    document.querySelectorAll('[data-view]').forEach(function (b) {
      var on = b.dataset.view === state.view;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function renderViews() {
    var cal = $('#calendarView'), list = $('#listView'), day = $('#dayPanel');
    var isCal = state.view === 'calendar';
    cal.hidden = !isCal;
    day.hidden = !isCal;
    list.hidden = isCal;
    if (!isCal) renderList();
  }

  function renderAll() {
    renderCalendar();
    renderDayPanel();
    if (state.view === 'list') renderList();
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  initLock();
  load();
})();
