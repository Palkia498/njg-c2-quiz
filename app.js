/* 新日本语教程 初级2 · 刷题 PWA
 * 全部逻辑本地运行：题目来自 data/bank.json，进度存在 localStorage。
 */
(function () {
  'use strict';

  var VOL = (localStorage.getItem('njg.vol') || 'c2');
  var KEY = 'njg.' + VOL + '.state.v1';
  var WKEY = 'njg.' + VOL + '.wrong.v1';
  var LETTER = ['A', 'B', 'C', 'D'];
  var bank = null;
  var state = null;
  var answeredThis = false;
  var curQ = null;
  /* 错题本：wrong.q[题号] / wrong.g[语法点号]，值=记入时间；wSel 是本次勾选的键（'q:xxx' / 'g:xxx'） */
  var wrong = { q: {}, g: {} };
  var wSel = {};
  var wTab = 'q';

  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- 工具 ---------------- */
  function show(id) {
    ['screen-setup', 'screen-quiz', 'screen-done', 'screen-wrong'].forEach(function (s) {
      $(s).classList.toggle('hidden', s !== id);
    });
    window.scrollTo(0, 0);
  }
  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.add('hidden'); }, ms || 1800);
  }
  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function saveState() {
    if (!state) return;
    state.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  function clearState() {
    state = null;
    try { localStorage.removeItem(KEY); } catch (e) {}
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function qById(id) {
    for (var i = 0; i < bank.questions.length; i++) {
      if (bank.questions[i].id === id) return bank.questions[i];
    }
    return null;
  }

  /* ---------------- 错题本数据 ---------------- */
  function loadWrong() {
    try {
      var o = JSON.parse(localStorage.getItem(WKEY) || 'null');
      wrong = { q: (o && o.q) || {}, g: (o && o.g) || {} };
    } catch (e) { wrong = { q: {}, g: {} }; }
  }
  function saveWrong() {
    try {
      localStorage.setItem(WKEY, JSON.stringify({ v: 1, q: wrong.q, g: wrong.g }));
    } catch (e) {}
  }
  function gidLesson() {
    if (gidLesson._m) return gidLesson._m;
    var m = {};
    bank.units.forEach(function (u) {
      u.lessons.forEach(function (l) {
        (l.points || []).forEach(function (g) { m[g] = l.lesson; });
      });
    });
    gidLesson._m = m;
    return m;
  }
  function lessonTitle(n) {
    for (var i = 0; i < bank.units.length; i++) {
      var ls = bank.units[i].lessons;
      for (var j = 0; j < ls.length; j++) if (ls[j].lesson === n) return ls[j].title;
    }
    return '';
  }
  function questionsOfGid(gid) {
    return bank.questions.filter(function (q) { return q.gid === gid; });
  }
  function wrongTotals() {
    return { q: Object.keys(wrong.q).length, g: Object.keys(wrong.g).length };
  }
  function updateWrongBadge() {
    var t = wrongTotals();
    var el = $('wrong-count');
    if (el) el.textContent = t.q + ' 题 / ' + t.g + ' 点';
  }
  function renderMarks() {
    if (!curQ) return;
    var qOn = !!wrong.q[curQ.id], gOn = !!wrong.g[curQ.gid];
    var bq = $('btn-mark-q'), bg = $('btn-mark-g');
    bq.textContent = qOn ? '✓ 已记入错题本' : '＋ 记入错题本';
    bq.classList.toggle('on', qOn);
    bg.textContent = gOn ? '✓ 已记入语法点' : '＋ 记入语法点';
    bg.classList.toggle('on', gOn);
  }
  function toggleMark(kind) {
    if (!curQ) return;
    if (kind === 'q') {
      if (wrong.q[curQ.id]) { delete wrong.q[curQ.id]; toast('已从错题本移除'); }
      else { wrong.q[curQ.id] = Date.now(); toast('已记入错题本'); }
    } else {
      if (wrong.g[curQ.gid]) { delete wrong.g[curQ.gid]; toast('已从语法点本移除'); }
      else { wrong.g[curQ.gid] = Date.now(); toast('已记入语法点本'); }
    }
    saveWrong();
    renderMarks();
    updateWrongBadge();
  }

  /* ---------------- 错题本界面 ---------------- */
  function openWrongBook() {
    wSel = {};
    wTab = 'q';
    renderWrongScreen();
    show('screen-wrong');
  }
  function wrongSelIds() {
    var ids = [], gids = [];
    Object.keys(wSel).forEach(function (k) {
      if (!wSel[k]) return;
      if (k.indexOf('q:') === 0) ids.push(k.slice(2));
      else gids.push(k.slice(2));
    });
    gids.forEach(function (g) {
      questionsOfGid(g).forEach(function (q) {
        if (ids.indexOf(q.id) < 0) ids.push(q.id);
      });
    });
    return ids;
  }
  function renderWrongScreen() {
    var t = wrongTotals();
    $('tab-q').textContent = '错题 ' + t.q;
    $('tab-g').textContent = '语法点 ' + t.g;
    $('tab-q').classList.toggle('on', wTab === 'q');
    $('tab-g').classList.toggle('on', wTab === 'g');
    $('w-title').textContent = '错题本';
    $('w-sub').textContent = t.q + ' 道错题 · ' + t.g + ' 个语法点';

    // 按课分组
    var groups = {};
    if (wTab === 'q') {
      Object.keys(wrong.q).forEach(function (id) {
        var q = qById(id);
        if (!q) return;
        (groups[q.lesson] = groups[q.lesson] || []).push({ key: 'q:' + id, q: q });
      });
    } else {
      var m = gidLesson();
      Object.keys(wrong.g).forEach(function (gid) {
        var les = m[gid];
        (groups[les] = groups[les] || []).push({ key: 'g:' + gid, gid: gid });
      });
    }

    var list = $('wrong-list');
    list.innerHTML = '';
    var lesKeys = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; });
    if (!lesKeys.length) {
      list.innerHTML = '<div class="empty">' +
        (wTab === 'q'
          ? '还没有错题。<br>答题后点「＋ 记入错题本」，这里就会出现。'
          : '还没有记过语法点。<br>答题后点「＋ 记入语法点」，这里就会出现。') +
        '</div>';
    }

    lesKeys.forEach(function (les) {
      var items = groups[les], keys = items.map(function (x) { return x.key; });
      var wrap = document.createElement('div');
      wrap.className = 'unit';
      var head = document.createElement('div');
      head.className = 'unit-head';
      head.innerHTML = '<span class="unit-name">第' + les + '課　' +
        escapeHtml(lessonTitle(les)) + '</span>';
      var allBtn = document.createElement('button');
      allBtn.className = 'unit-all';
      allBtn.textContent = '本课全选';
      allBtn.addEventListener('click', function () {
        var allOn = keys.every(function (k) { return wSel[k]; });
        keys.forEach(function (k) { if (allOn) delete wSel[k]; else wSel[k] = 1; });
        renderWrongScreen();
      });
      head.appendChild(allBtn);
      wrap.appendChild(head);

      items.forEach(function (it) {
        var row = document.createElement('div');
        row.className = 'item' + (wSel[it.key] ? ' checked' : '');
        var main = '';
        if (it.q) {
          main = '<div class="item-t">' + escapeHtml(it.q.stem) + '</div>' +
                 '<div class="item-s">' + escapeHtml(bank.grammar[it.q.gid].pattern) +
                 '　·　答：' + escapeHtml(it.q.options[it.q.answer]) + '</div>';
        } else {
          var g = bank.grammar[it.gid];
          main = '<div class="item-t">' + escapeHtml(g.pattern) + '</div>' +
                 '<div class="item-s">' + escapeHtml(g.cn) + '　·　' +
                 questionsOfGid(it.gid).length + ' 题</div>';
        }
        row.innerHTML = '<div class="box">' + (wSel[it.key] ? '✓' : '') + '</div>' +
          '<div class="item-main">' + main + '</div>' +
          '<button class="item-x" aria-label="移除">✕</button>';
        row.addEventListener('click', function () {
          if (wSel[it.key]) delete wSel[it.key]; else wSel[it.key] = 1;
          renderWrongScreen();
        });
        row.querySelector('.item-x').addEventListener('click', function (e) {
          e.stopPropagation();
          if (it.q) delete wrong.q[it.q.id]; else delete wrong.g[it.gid];
          delete wSel[it.key];
          saveWrong();
          renderWrongScreen();
          updateWrongBadge();
          toast('已移除');
        });
        wrap.appendChild(row);
      });
      list.appendChild(wrap);
    });

    var ids = wrongSelIds();
    var nq = 0, ng = 0;
    Object.keys(wSel).forEach(function (k) {
      if (!wSel[k]) return;
      if (k.indexOf('q:') === 0) nq++; else ng++;
    });
    var parts = [];
    if (nq) parts.push(nq + ' 道错题');
    if (ng) parts.push(ng + ' 个语法点');
    $('w-sel').textContent = ids.length
      ? '已选 ' + parts.join(' + ') + ' · 共 ' + ids.length + ' 题'
      : '已选 0 项 · 0 题';
    $('btn-wstart').disabled = ids.length === 0;
    $('btn-wstart').textContent = ids.length ? '开始练习（' + ids.length + ' 题）' : '开始练习';
  }

  /* ---------------- 选题范围 ---------------- */
  var ui = { mode: 'lesson', size: 0 };   /* size = 0 表示「全部」 */
  var lessonSel = {};
  var pointSel = {};
  var byGid = {};
  var SIZES = [10, 20, 30, 50];

  /* ---------------- 册切换 ---------------- */
  function applyVol(v) {
    var list = bank.volumes || [], found = null, i;
    for (i = 0; i < list.length; i++) if (list[i].vol === v) found = list[i];
    if (!found) found = list[0];
    if (!found) return;
    VOL = found.vol;
    try { localStorage.setItem('njg.vol', VOL); } catch (e) {}
    KEY = 'njg.' + VOL + '.state.v1';
    WKEY = 'njg.' + VOL + '.wrong.v1';
    bank.units = found.units;
    bank.questions = found.questions;
    state = null;
    wrong = { q: {}, g: {} };
    wSel = {};
    /* 册名在数据里带着丛书名（如「新日本语教程 初级1」），标题里已写丛书名，这里只取册别 */
    var shortName = found.name.indexOf(bank.series) === 0
      ? found.name.slice(bank.series.length).replace(/^\s+/, '')
      : found.name;
    var nm = $('vol-name'); if (nm) nm.textContent = shortName;
    var tabs = document.querySelectorAll('.vtab');
    for (i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', tabs[i].getAttribute('data-vol') === VOL);
    }
    $('bank-sub').textContent = '选择题库范围 · 共 ' + found.questions.length +
      ' 题 / ' + found.points + ' 个语法点 · ' + found.units.length + ' 个单元';
  }

  function switchVol(v) {
    if (!bank || v === VOL) return;
    applyVol(v);
    buildIndex();
    loadWrong();
    updateWrongBadge();
    var saved = loadState();
    if (saved && saved.version === bank.version && saved.order && saved.order.length) {
      state = saved;
      $('bank-sub').textContent += ' · 有未完成的练习';
    }
    show('screen-setup');
    renderSetup();
    toast('已切换到 ' + $('vol-name').textContent);
  }

  function buildIndex() {
    byGid = {};
    bank.questions.forEach(function (q) {
      if (!byGid[q.gid]) byGid[q.gid] = [];
      byGid[q.gid].push(q.id);
    });
  }

  function pointsOf(lesson) {
    for (var i = 0; i < bank.units.length; i++) {
      var ls = bank.units[i].lessons;
      for (var j = 0; j < ls.length; j++) if (ls[j].lesson === lesson) return ls[j].points;
    }
    return [];
  }

  function selectedGids() {
    var gids = [];
    Object.keys(lessonSel).forEach(function (n) {
      if (lessonSel[n]) gids = gids.concat(pointsOf(Number(n)));
    });
    Object.keys(pointSel).forEach(function (g) {
      if (pointSel[g]) gids.push(g);
    });
    var seen = {}, out = [];
    gids.forEach(function (g) { if (!seen[g]) { seen[g] = 1; out.push(g); } });
    out.sort();
    return out;
  }

  function poolIds(gids) {
    var ids = [];
    gids.forEach(function (g) { ids = ids.concat(byGid[g] || []); });
    return ids;
  }

  /* 每个语法点先保底 1 题，多出来的按轮转补 —— 各语法点题数最多差 1 */
  function sampleBalanced(gids, n) {
    var pools = {}, G = gids.length;
    if (!G || n <= 0) return [];
    gids.forEach(function (g) { pools[g] = shuffle((byGid[g] || []).slice()); });
    var base = Math.floor(n / G), extra = n % G;
    var order = shuffle(gids.slice());
    var take = {}, left = 0;
    order.forEach(function (g, i) {
      var want = base + (i < extra ? 1 : 0);
      take[g] = Math.min(want, pools[g].length);
      left += want - take[g];
    });
    while (left > 0) {
      var moved = false;
      for (var i = 0; i < order.length && left > 0; i++) {
        var g = order[i];
        if (take[g] < pools[g].length) { take[g]++; left--; moved = true; }
      }
      if (!moved) break;
    }
    var out = [];
    order.forEach(function (g) { out = out.concat(pools[g].slice(0, take[g])); });
    return shuffle(out);
  }

  function renderSetup() {
    lessonSel = {};
    pointSel = {};
    if (state) {
      (state.sel || []).forEach(function (n) { lessonSel[n] = true; });
      (state.selG || []).forEach(function (g) { pointSel[g] = true; });
    }
    renderLessonList();
    renderPointList();
    renderSizes();
    refresh();
    setMode(ui.mode);
    renderResumeBanner();
  }

  function renderLessonList() {
    var list = $('lesson-list');
    list.innerHTML = '';
    bank.units.forEach(function (u, ui2) {
      var wrap = document.createElement('div');
      wrap.className = 'unit';
      var head = document.createElement('div');
      head.className = 'unit-head';
      head.innerHTML = '<span class="unit-name">' + escapeHtml(u.name || (bank.unit_names && bank.unit_names[ui2]) || '') + '</span>';
      var rows = [];
      var allBtn = document.createElement('button');
      allBtn.className = 'unit-all';
      allBtn.textContent = '整单元全选';
      allBtn.addEventListener('click', function () {
        var allOn = u.lessons.every(function (l) { return lessonSel[l.lesson]; });
        u.lessons.forEach(function (l) {
          if (allOn) delete lessonSel[l.lesson]; else lessonSel[l.lesson] = true;
        });
        rows.forEach(function (r) { syncLessonRow(r, Number(r.dataset.lesson)); });
        refresh();
      });
      head.appendChild(allBtn);
      wrap.appendChild(head);

      u.lessons.forEach(function (l) {
        var row = document.createElement('div');
        row.className = 'lesson';
        row.dataset.lesson = l.lesson;
        row.innerHTML =
          '<div class="box"></div>' +
          '<div class="lesson-main">' +
            '<div class="lesson-title">第' + l.lesson + '課　' + escapeHtml(l.title) + '</div>' +
            '<div class="lesson-meta">' + l.points.length + ' 个语法点 · ' + l.count + ' 题</div>' +
          '</div>';
        row.addEventListener('click', function () {
          if (lessonSel[l.lesson]) delete lessonSel[l.lesson]; else lessonSel[l.lesson] = true;
          syncLessonRow(row, l.lesson);
          refresh();
        });
        rows.push(row);
        wrap.appendChild(row);
        syncLessonRow(row, l.lesson);
      });
      list.appendChild(wrap);
    });
  }

  function syncLessonRow(row, n) {
    var on = !!lessonSel[n];
    row.classList.toggle('checked', on);
    row.querySelector('.box').textContent = on ? '✓' : '';
  }

  function renderPointList() {
    var list = $('point-list');
    list.innerHTML = '';
    bank.units.forEach(function (u, ui2) {
      var wrap = document.createElement('div');
      wrap.className = 'unit';
      var head = document.createElement('div');
      head.className = 'unit-head';
      head.innerHTML = '<span class="unit-name">' + escapeHtml(u.name || (bank.unit_names && bank.unit_names[ui2]) || '') + '</span>';
      wrap.appendChild(head);

      u.lessons.forEach(function (l) {
        var sub = document.createElement('div');
        sub.className = 'pgroup-head';
        sub.innerHTML = '<span class="pgroup-name">第' + l.lesson + '課　' + escapeHtml(l.title) + '</span>';
        var allBtn = document.createElement('button');
        allBtn.className = 'unit-all';
        allBtn.textContent = '本课全选';
        var rows = [];
        allBtn.addEventListener('click', function () {
          var allOn = l.points.every(function (g) { return pointSel[g]; });
          l.points.forEach(function (g) {
            if (allOn) delete pointSel[g]; else pointSel[g] = true;
          });
          rows.forEach(function (x) { syncPointRow(x, x.dataset.gid); });
          refresh();
        });
        sub.appendChild(allBtn);
        wrap.appendChild(sub);

        l.points.forEach(function (g) {
          var gp = bank.grammar[g] || {};
          var row = document.createElement('div');
          row.className = 'item';
          row.dataset.gid = g;
          row.innerHTML =
            '<div class="box"></div>' +
            '<div class="item-main">' +
              '<div class="item-t">' + escapeHtml(gp.pattern || g) + '</div>' +
              '<div class="item-s">' + escapeHtml(gp.cn || '') + ' · ' +
                (byGid[g] ? byGid[g].length : 0) + ' 题</div>' +
            '</div>';
          row.addEventListener('click', function () {
            if (pointSel[g]) delete pointSel[g]; else pointSel[g] = true;
            syncPointRow(row, g);
            refresh();
          });
          rows.push(row);
          wrap.appendChild(row);
          syncPointRow(row, g);
        });
      });
      list.appendChild(wrap);
    });
  }

  function syncPointRow(row, g) {
    var on = !!pointSel[g];
    row.classList.toggle('checked', on);
    row.querySelector('.box').textContent = on ? '✓' : '';
  }

  function renderSizes() {
    var box = $('size-chips');
    box.innerHTML = '';
    var opts = SIZES.map(function (n) { return { n: n, label: String(n) }; });
    opts.push({ n: 0, label: '全部' });
    opts.forEach(function (o) {
      var b = document.createElement('button');
      b.className = 'sizechip' + (ui.size === o.n ? ' on' : '');
      b.dataset.size = o.n;
      b.textContent = o.label;
      b.addEventListener('click', function () {
        ui.size = o.n;
        var chips = box.querySelectorAll('.sizechip');
        for (var i = 0; i < chips.length; i++) {
          chips[i].classList.toggle('on', Number(chips[i].dataset.size) === ui.size);
        }
        refresh();
      });
      box.appendChild(b);
    });
  }

  /* 按课勾选 → 展开成语法点；按语法点全选 → 反推课级勾选（两个视图共用一份选择） */
  function expandLessons() {
    Object.keys(lessonSel).forEach(function (n) {
      if (lessonSel[n]) pointsOf(Number(n)).forEach(function (g) { pointSel[g] = 1; });
    });
  }

  function syncLessonFromPoints() {
    bank.units.forEach(function (u) {
      u.lessons.forEach(function (l) {
        var all = l.points.length > 0 && l.points.every(function (g) { return pointSel[g]; });
        if (all) lessonSel[l.lesson] = 1; else delete lessonSel[l.lesson];
      });
    });
  }

  function setMode(m) {
    if (m === 'point') expandLessons();
    else syncLessonFromPoints();
    ui.mode = m;
    $('tab-lesson').classList.toggle('on', m === 'lesson');
    $('tab-point').classList.toggle('on', m === 'point');
    $('lesson-list').classList.toggle('hidden', m !== 'lesson');
    $('point-list').classList.toggle('hidden', m !== 'point');
    refresh();
  }

  /* 按当前勾选 + 题量，刷新底栏、按钮与提示 */
  function refresh() {
    var gids = selectedGids();
    var avail = poolIds(gids).length;
    var G = gids.length;
    var want = ui.size === 0 ? avail : Math.min(ui.size, avail);
    if (ui.size > 0 && G > 0 && want < G) want = Math.min(G, avail);
    var shown = (ui.size === 0 || want >= avail) ? avail : want;

    var head;
    if (ui.mode === 'lesson') {
      var nl = Object.keys(lessonSel).filter(function (k) { return lessonSel[k]; }).length;
      head = '已选 ' + nl + ' 课';
    } else {
      head = '已选 ' + G + ' 个语法点';
    }
    $('sel-info').textContent = avail
      ? head + ' · ' + avail + ' 题' + (shown < avail ? ' → 随机出 ' + shown + ' 题' : '')
      : head + ' · 0 题';
    $('btn-start').disabled = avail === 0;
    $('btn-start').textContent = avail ? '开始练习（' + shown + ' 题）' : '开始练习';
    $('btn-start').onclick = startRound;

    var hint = '';
    if (G > 0 && ui.size > 0) {
      if (ui.size < G) hint = '已选 ' + G + ' 个语法点，每点至少 1 题 → 最少 ' + G + ' 题';
      else if (ui.size > avail) hint = '题库只有 ' + avail + ' 题，按全部出';
      else hint = G + ' 个语法点，每点 ' + Math.floor(shown / G) +
                  (shown % G ? '～' + (Math.floor(shown / G) + 1) : '') + ' 题';
    } else if (G > 0 && ui.size === 0) {
      hint = '全部 ' + avail + ' 题 · ' + G + ' 个语法点';
    }
    $('size-hint').textContent = hint;
  }

  function countOf(lesson) {
    for (var i = 0; i < bank.units.length; i++) {
      var ls = bank.units[i].lessons;
      for (var j = 0; j < ls.length; j++) if (ls[j].lesson === lesson) return ls[j].count;
    }
    return 0;
  }

  function renderResumeBanner() {
    var b = $('resume-banner');
    if (state && state.order && state.order.length &&
        state.idx < state.order.length && state.version === bank.version) {
      var done = Object.keys(state.answers || {}).length;
      $('resume-detail').textContent =
        '已答 ' + done + ' / ' + state.order.length + ' 题，第 ' + (state.idx + 1) + ' 题等你';
      b.classList.remove('hidden');
    } else {
      b.classList.add('hidden');
    }
  }

  /* 只重洗「还没做到」的那一段，已答的题位置不动，进度不丢 */
  function reshuffleRemaining() {
    if (!state || !state.order) return;
    var cut = Math.min(state.idx, state.order.length);
    var tail = shuffle(state.order.slice(cut));
    state.order = state.order.slice(0, cut).concat(tail);
    state.updatedAt = Date.now();
    saveState();
    renderResumeBanner();
    toast('已重新打乱剩下的 ' + tail.length + ' 题');
  }

  /* ---------------- 开始 / 继续 ---------------- */
  function startRound() {
    /* 按当前勾选范围出题：题量=全部就直接全出，否则每点保底后均衡抽样 */
    var gids = selectedGids();
    var all = poolIds(gids);
    if (!all.length) return;
    var want = ui.size === 0 ? all.length : Math.min(ui.size, all.length);
    if (want < gids.length) want = Math.min(gids.length, all.length);
    var ids = (want >= all.length) ? all : sampleBalanced(gids, want);
    var lessons = Object.keys(lessonSel).filter(function (k) { return lessonSel[k]; }).map(Number);
    beginRound(ids, lessons, gids);
  }

  function beginRound(ids, sel, selG) {
    ids = shuffle(ids);
    state = {
      v: 1,
      version: bank.version,
      sel: sel || [],
      selG: selG || [],
      order: ids,
      idx: 0,
      answers: {},
      startedAt: Date.now(),
      updatedAt: Date.now()
    };
    saveState();
    renderQuestion();
    show('screen-quiz');
  }

  function resumeRound() {
    renderQuestion();
    show('screen-quiz');
  }

  function startWrongOnly() {
    if (!state || !state.answers) return;
    var wrong = state.order.filter(function (id) {
      var q = qById(id);
      return q && state.answers[id] !== undefined && state.answers[id] !== q.answer;
    });
    if (!wrong.length) { toast('没有错题，太厉害了'); return; }
    var sel = (state.sel || []).slice();
    state = {
      v: 1, version: bank.version, sel: sel,
      order: shuffle(wrong.slice()), idx: 0, answers: {},
      startedAt: Date.now(), updatedAt: Date.now()
    };
    saveState();
    renderQuestion();
    show('screen-quiz');
  }

  /* ---------------- 答题 ---------------- */
  function renderQuestion() {
    if (!state || !state.order.length) { show('screen-setup'); return; }
    if (state.idx >= state.order.length) { showDone(); return; }

    var q = qById(state.order[state.idx]);
    if (!q) { state.idx++; saveState(); renderQuestion(); return; }
    curQ = q;

    answeredThis = false;
    var n = state.order.length;
    $('q-counter').textContent = (state.idx + 1) + ' / ' + n;
    $('q-lesson').textContent = '第' + q.lesson + '課';
    $('progress-fill').style.width = (state.idx / n * 100) + '%';

    $('q-stem').innerHTML = escapeHtml(q.stem).split('（　　）').join('<span class="blank">　　</span>');

    var box = $('q-options');
    box.innerHTML = '';
    q.options.forEach(function (opt, i) {
      var btn = document.createElement('button');
      btn.className = 'opt';
      btn.innerHTML = '<span class="lt">' + LETTER[i] + '</span><span>' + escapeHtml(opt) + '</span>';
      btn.addEventListener('click', function () { answer(i, q); });
      box.appendChild(btn);
    });

    $('q-feedback').classList.add('hidden');
    $('btn-next').textContent = (state.idx === n - 1) ? '看成绩' : '下一题';
  }

  function answer(pick, q) {
    if (answeredThis) return;
    answeredThis = true;
    state.answers[q.id] = pick;
    saveState();

    var ok = pick === q.answer;
    var btns = $('q-options').querySelectorAll('.opt');
    for (var i = 0; i < btns.length; i++) {
      btns[i].disabled = true;
      if (i === q.answer) btns[i].classList.add('correct');
      else if (i === pick) btns[i].classList.add('wrong');
      else btns[i].classList.add('dim');
    }

    var v = $('fb-verdict');
    v.className = 'verdict ' + (ok ? 'ok' : 'ng');
    v.textContent = ok
      ? '✓ 答对了　' + LETTER[q.answer] + '. ' + q.options[q.answer]
      : '✗ 答错了　正确答案 ' + LETTER[q.answer] + '. ' + q.options[q.answer] +
        '　（你选 ' + LETTER[pick] + '. ' + q.options[pick] + '）';

    var g = bank.grammar[q.gid];
    $('gp-pattern').textContent = g.pattern;
    $('gp-meta').textContent = '第' + q.lesson + '課 · ' + q.gid;
    var book = $('gp-book');
    if (g.cn_book && g.cn_book.text) {
      book.className = 'gp-book';
      book.innerHTML = escapeHtml(g.cn_book.text) +
        '<span class="pg">—— 教材 p.' + g.cn_book.page + ' 原文</span>';
    } else {
      book.className = 'gp-book missing';
      book.textContent = '（这个语法点的教材中文讲解还没录入）';
    }
    $('gp-brief').textContent = g.cn;
    $('q-src').textContent = '例句出处：' + (q.source === 'tb' ? '教材' : '同步辅导') +
      ' p.' + q.page + '　·　句子为书中原文，未改写';

    $('q-feedback').classList.remove('hidden');
    renderMarks();
    $('q-feedback').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function next() {
    if (!answeredThis) {
      // 允许跳过（不计入对错，稍后仍会再出现？这里选择：直接跳过不记录）
      state.idx++;
      saveState();
      renderQuestion();
      return;
    }
    state.idx++;
    saveState();
    renderQuestion();
  }

  /* ---------------- 完成 ---------------- */
  function showDone() {
    var total = state.order.length;
    var right = 0, wrongs = [];
    state.order.forEach(function (id) {
      var q = qById(id);
      if (!q) return;
      var pick = state.answers[id];
      if (pick === q.answer) right++;
      else if (pick !== undefined) wrongs.push(q);
    });
    var answered = Object.keys(state.answers).length;
    $('done-rate').textContent = (answered ? Math.round(right / total * 100) : 0) + '%';
    $('done-nums').textContent = '共 ' + total + ' 题 · 答对 ' + right +
      ' · 答错 ' + (answered - right) + (answered < total ? ' · 未答 ' + (total - answered) : '');

    var box = $('wrong-box');
    box.innerHTML = '';
    if (!wrongs.length) {
      box.innerHTML = '<div class="wrow"><div class="wq">全对，没有错题 🎉</div></div>';
    } else {
      wrongs.forEach(function (q) {
        var d = document.createElement('div');
        d.className = 'wrow';
        d.innerHTML = '<div class="wq">' + escapeHtml(q.stem) + '</div>' +
          '<div class="wa">正确：' + escapeHtml(q.options[q.answer]) +
          '　·　' + escapeHtml(bank.grammar[q.gid].pattern) + '</div>';
        box.appendChild(d);
      });
    }
    $('btn-again-wrong').classList.toggle('hidden', !wrongs.length);
    $('progress-fill').style.width = '100%';
    show('screen-done');
  }

  /* ---------------- 导出 ---------------- */
  function exportState() {
    var data = JSON.stringify(state || {}, null, 1);
    try {
      var blob = new Blob([data], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'njg-c2-progress.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast('已导出 progress.json');
    } catch (e) {
      toast('导出失败，已复制到剪贴板');
      if (navigator.clipboard) navigator.clipboard.writeText(data);
    }
  }

  /* ---------------- 绑定 ---------------- */
  function bind() {
    $('btn-resume').addEventListener('click', resumeRound);
    $('btn-reshuffle').addEventListener('click', reshuffleRemaining);
    $('tab-lesson').addEventListener('click', function () { setMode('lesson'); });
    $('tab-point').addEventListener('click', function () { setMode('point'); });
    $('btn-discard').addEventListener('click', function () {
      clearState();
      renderSetup();
      toast('已放弃上次进度');
    });
    $('btn-quit').addEventListener('click', function () {
      saveState();
      show('screen-setup');
      renderSetup();
      toast('进度已保存');
    });
    $('btn-skip').addEventListener('click', next);
    $('btn-next').addEventListener('click', next);
    $('btn-again-wrong').addEventListener('click', startWrongOnly);
    $('btn-newround').addEventListener('click', function () {
      clearState();
      show('screen-setup');
      renderSetup();
    });
    $('btn-export').addEventListener('click', exportState);

    /* 册切换 */
    var vt = document.querySelectorAll('.vtab');
    for (var vi = 0; vi < vt.length; vi++) {
      (function (btn) {
        btn.addEventListener('click', function () { switchVol(btn.getAttribute('data-vol')); });
      })(vt[vi]);
    }

    /* 错题本 */
    $('btn-wrongbook').addEventListener('click', openWrongBook);
    $('btn-wback').addEventListener('click', function () {
      show('screen-setup');
      renderSetup();
      updateWrongBadge();
    });
    $('tab-q').addEventListener('click', function () { wTab = 'q'; renderWrongScreen(); });
    $('tab-g').addEventListener('click', function () { wTab = 'g'; renderWrongScreen(); });
    $('btn-wstart').addEventListener('click', function () {
      var ids = wrongSelIds();
      if (!ids.length) return;
      beginRound(ids, state && state.sel ? state.sel.slice() : []);
    });
    $('btn-mark-q').addEventListener('click', function () { toggleMark('q'); });
    $('btn-mark-g').addEventListener('click', function () { toggleMark('g'); });
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    fetch('./data/bank.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        bank = data;
        applyVol(VOL);
        buildIndex();
        loadWrong();
        bind();
        updateWrongBadge();
        var saved = loadState();
        if (saved && saved.version === bank.version && saved.order && saved.order.length) {
          state = saved;
          if (state.idx < state.order.length) { resumeRound(); return; }
          if (state.idx >= state.order.length && Object.keys(state.answers || {}).length) {
            showDone(); return;
          }
        }
        if (saved && saved.version !== bank.version) { clearState(); }
        show('screen-setup');
        renderSetup();
      })
      .catch(function (e) {
        $('bank-sub').textContent = '题库加载失败：' + e.message + '（首次使用请联网打开一次）';
      });
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
  boot();
})();
