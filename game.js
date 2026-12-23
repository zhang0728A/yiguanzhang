/* ============================================================
 * game.js —— 游戏主逻辑
 *
 * 六关结构：
 *   一 纹样识意（配对）   二 补子辨官（问答·基础）
 *   三 纹样拼图（拼图）   四 一眼识纹（限时辨识）
 *   五 衣冠有序（看图排序）  六 服色与礼制（问答·进阶）
 *
 * 设计原则：
 *   1. 只用原生 DOM 与 CSS，不引入任何框架与外部资源；
 *   2. 每关一个 build 函数，互不干扰，便于单独扩写；
 *   3. 所有定时器集中登记，切关时统一清理，避免残留；
 *   4. localStorage 读写全部 try/catch，file:// 下不可用也不影响游玩。
 * ============================================================ */
(function () {
  'use strict';

  var D = window.CULTURE;
  var CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  var MAX_SCORE = 7520;         /* 理论满分，用于三星评定 */
  var SAVE_KEY = 'yiguanzhang.save.v1';

  /* ---------------- 小工具 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function rand(n) { return Math.floor(Math.random() * n); }

  /* ---------------- 存档（离线可用，失败则静默降级） ---------------- */
  var Store = {
    read: function () {
      try {
        var s = window.localStorage.getItem(SAVE_KEY);
        return s ? JSON.parse(s) : {};
      } catch (e) { return {}; }
    },
    write: function (obj) {
      try {
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(obj));
        return true;
      } catch (e) { return false; }
    }
  };

  /* ---------------- 定时器集中管理 ---------------- */
  var timers = [];
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function every(fn, ms) { var id = setInterval(fn, ms); timers.push(id); return id; }
  function clearTimers() {
    for (var i = 0; i < timers.length; i++) { clearTimeout(timers[i]); clearInterval(timers[i]); }
    timers = [];
  }

  /* ---------------- 关卡表 ---------------- */
  var LEVELS = [
    {
      name: '纹样识意',
      tip: '六种纹样，六句寓意。点一张纹样，再点它的名字。',
      total: 6,
      build: buildPair
    },
    {
      name: '补子辨官',
      tip: '补子是缝在官服上的「身份证」。五道题，每局随机抽取。',
      total: 5,
      build: function () { return buildQuiz('basic'); }
    },
    {
      name: '纹样拼图',
      tip: '九块碎片被打乱，点两块就能交换，把满地团花拼回原样。',
      total: 9,
      build: buildPuzzle
    },
    {
      name: '一眼识纹',
      tip: '六种纹样铺在眼前，限时找出题目所指的那一种。',
      total: 6,
      build: buildSpeed
    },
    {
      name: '衣冠有序',
      tip: '六件衣裳，从最早的朝代开始，依次点选。',
      total: 6,
      build: buildOrder
    },
    {
      name: '服色与礼制',
      tip: '服色、纹样与礼制五题，答完后便是终局。',
      total: 5,
      build: function () { return buildQuiz('pro'); }
    }
  ];

  /* ---------------- 全局状态 ---------------- */
  var state = {
    level: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    lives: 3,
    levelStart: 0,
    levelScores: [],
    done: 0,
    ending: false
  };
  var S = {};              /* 当前关卡的临时状态 */
  var stage = null;

  /* ============================================================
   *  界面与 HUD
   * ============================================================ */
  function showScreen(name) {
    ['start', 'game', 'end'].forEach(function (k) {
      var s = document.getElementById('screen-' + k);
      if (s) s.classList.toggle('is-active', k === name);
    });
  }

  function updateHud() {
    var L = LEVELS[state.level];
    $('#hudChapter').textContent = '第 ' + CN[state.level + 1] + ' 关';
    $('#hudLevel').textContent = L.name;
    $('#hudScore').textContent = state.score;

    var doneTxt = state.done + ' / ' + L.total;
    $('#hudProgress').textContent = doneTxt;
    $('#progressBar').style.width = Math.min(100, state.done / L.total * 100) + '%';

    var lives = '';
    for (var i = 0; i < 3; i++) lives += '<i class="' + (i < state.lives ? 'on' : '') + '">◆</i>';
    var livesBox = $('#hudLives');
    livesBox.innerHTML = lives;
    livesBox.setAttribute('aria-label', '剩余失误机会 ' + Math.max(0, state.lives) + ' 次');
    livesBox.setAttribute('title', '本关还剩 ' + Math.max(0, state.lives) + ' 次失误机会');

    var combo = $('#hudCombo');
    if (state.combo >= 2) {
      combo.textContent = '连击 ×' + state.combo;
      combo.classList.add('is-show');
    } else {
      combo.classList.remove('is-show');
    }
  }

  function bumpScore() {
    var s = $('#hudScore');
    s.classList.remove('is-bump');
    void s.offsetWidth;
    s.classList.add('is-bump');
  }

  function gain(pts, x, y, ok) {
    state.score = Math.max(0, state.score + pts);
    $('#hudScore').textContent = state.score;
    bumpScore();
    if (x != null) floatScore((pts > 0 ? '+' : '') + pts, x, y, ok);
  }

  function floatScore(txt, x, y, ok) {
    var d = el('div', 'float-score' + (ok ? ' ok' : ''), txt);
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1000);
  }

  var toastTimer = null;
  function toast(title, text, ms) {
    var t = $('#toast');
    t.innerHTML = '<b>' + title + '</b>' + text;
    t.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-show'); }, ms || 5200);
  }

  var curtainTimer = null;
  function showCurtain(no, name, tip, ms) {
    var c = $('#curtain');
    $('#curtainNo').textContent = no;
    $('#curtainName').textContent = name;
    $('#curtainTip').textContent = tip;
    c.classList.add('is-show');
    if (curtainTimer) clearTimeout(curtainTimer);
    curtainTimer = setTimeout(function () { c.classList.remove('is-show'); }, ms || 1600);
  }

  /* ============================================================
   *  关卡流转
   * ============================================================ */
  function startLevel(i, skipCurtain) {
    clearTimers();
    if (window.Sfx && Sfx.stopEnding) Sfx.stopEnding();
    state.level = i;
    state.lives = 3;
    state.combo = 0;
    state.done = 0;
    state.ending = false;
    state.levelStart = state.score;
    S = {};

    showScreen('game');
    stage = $('#stage');
    stage.innerHTML = '';
    stage.scrollTop = 0;

    LEVELS[i].build();
    updateHud();

    if (!skipCurtain && !window.__QA) {
      showCurtain('第 ' + CN[i + 1] + ' 关', LEVELS[i].name, LEVELS[i].tip, 1750);
    }
  }

  function levelClear() {
    if (state.ending) return;
    state.ending = true;
    state.levelScores[state.level] = state.score - state.levelStart;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    Sfx.level();
    showCurtain('过 关', LEVELS[state.level].name, '得 ' + state.levelScores[state.level] + ' 分', 1450);
    later(function () {
      if (state.level >= LEVELS.length - 1) endGame(true);
      else startLevel(state.level + 1, true);
    }, 1500);
  }

  function levelFail(reason) {
    if (state.ending) return;
    state.ending = true;
    Sfx.fail();
    if (reason) toast('心数用尽', reason + '。本关到此为止。');
    later(function () { endGame(false); }, 900);
  }

  /* 失误统一处理：扣心、断连击、判断是否结束
     soft = true 时只扣心、不立刻结束（问答关需要先看完释义） */
  function miss(x, y, reason, soft) {
    state.combo = 0;
    state.lives--;
    updateHud();
    if (state.lives > 0) return false;
    if (!soft) { levelFail(reason); return true; }
    return true;
  }

  /* ============================================================
   *  第一关：纹样识意（配对）
   * ============================================================ */
  function buildPair() {
    stage.appendChild(el('div', 'stage-head',
      '<p class="stage-tip">点一张<b>纹样</b>，再点它对应的<b>名字</b>，六对全部消除即过关。</p>'));

    var grid = el('div', 'pair-grid');
    var cards = [];
    D.patterns.forEach(function (p) {
      cards.push({ t: 'pat', id: p.id, p: p });
      cards.push({ t: 'name', id: p.id, p: p });
    });
    shuffle(cards);

    cards.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pair-card ' + (it.t === 'pat' ? 'is-pat' : 'is-name');
      b.dataset.id = it.id;
      b.dataset.t = it.t;
      if (it.t === 'pat') {
        b.style.setProperty('--pat-bg', it.p.bg);
        b.innerHTML = PATTERNS.render(it.id);
        b.setAttribute('aria-label', '纹样：' + it.p.name + '，' + it.p.meaning);
      } else {
        b.innerHTML = '<span class="pn-name">' + it.p.name + '</span>' +
                      '<span class="pn-mean">' + it.p.meaning + '</span>';
        b.setAttribute('aria-label', '名称：' + it.p.name);
      }
      b.addEventListener('click', function () { pairClick(b); });
      grid.appendChild(b);
    });

    stage.appendChild(grid);
    S.pair = { first: null, left: 6, locked: false };
  }

  function pairClick(btn) {
    var P = S.pair;
    if (!P || P.locked || btn.classList.contains('is-done')) return;
    Sfx.click();

    if (P.first === btn) {                       /* 再点一次即取消选择 */
      btn.classList.remove('is-sel');
      P.first = null;
      return;
    }
    if (!P.first || P.first.dataset.t === btn.dataset.t) {
      if (P.first) P.first.classList.remove('is-sel');
      P.first = btn;
      btn.classList.add('is-sel');
      return;
    }

    /* 一图一名，开始判定 */
    var a = P.first, b = btn;
    if (a.dataset.id === b.dataset.id) {
      var pat = null;
      D.patterns.forEach(function (p) { if (p.id === a.dataset.id) pat = p; });
      a.classList.remove('is-sel');
      a.classList.add('is-done');
      b.classList.add('is-done');
      a.setAttribute('aria-label', a.getAttribute('aria-label') + '（已配对）');
      b.setAttribute('aria-label', b.getAttribute('aria-label') + '（已配对）');
      P.first = null;
      P.left--;
      state.done = 6 - P.left;
      state.combo++;
      var pts = 120 + (state.combo - 1) * 20;
      var r = b.getBoundingClientRect();
      gain(pts, r.left + r.width / 2, r.top + r.height / 2, true);
      Sfx.correct();
      if (pat) toast('配对成功 · ' + pat.name, pat.knowledge);
      updateHud();
      if (P.left === 0) { P.locked = true; later(levelClear, 700); }
    } else {
      P.locked = true;
      a.classList.add('is-wrong');
      b.classList.add('is-wrong');
      Sfx.wrong();
      gain(-30, null, null, false);
      var nm = '';
      D.patterns.forEach(function (p) { if (p.id === b.dataset.id) nm = p.name; });
      var dead = miss(0, 0, '「' + nm + '」配错了');
      later(function () {
        a.classList.remove('is-wrong', 'is-sel');
        b.classList.remove('is-wrong');
        P.first = null;
        P.locked = false;
      }, 560);
      if (dead) return;
      toast('再想一想', '这张卡片是「' + nm + '」，看看它的寓意，再找对应的纹样。', 3200);
    }
  }

  /* ============================================================
   *  第二 / 第六关：问答
   * ============================================================ */
  function buildQuiz(tier) {
    var src = tier === 'pro' ? D.quizPro : D.quizBasic;
    var pool = shuffle(src.slice()).slice(0, 5);
    var base = tier === 'pro' ? 260 : 200;
    var step = tier === 'pro' ? 50 : 40;

    stage.appendChild(el('div', 'stage-head',
      '<p class="stage-tip">' + (tier === 'pro'
        ? '进阶五题：<b>服色、纹样与礼制</b>。题库每局随机抽取。'
        : '基础五题：<b>补子与章服</b>。答错也有释义，边玩边记。') + '</p>'));

    var wrap = el('div', 'quiz');
    wrap.innerHTML =
      '<div class="quiz-head">' +
        '<span class="quiz-idx" id="qIdx"></span>' +
        '<span class="quiz-tag">' + (tier === 'pro' ? '进 阶' : '基 础') + ' · 共 5 题</span>' +
      '</div>' +
      '<p class="quiz-q" id="qText"></p>' +
      '<div class="quiz-opts" id="qOpts"></div>' +
      '<div class="quiz-know" id="qKnow"></div>';
    stage.appendChild(wrap);

    S.quiz = { i: 0, pool: pool, base: base, step: step, locked: false, right: 0 };
    renderQuiz();
  }

  function renderQuiz() {
    var Q = S.quiz;
    if (Q.i >= Q.pool.length) {
      if (state.lives <= 0) levelFail();
      else levelClear();
      return;
    }
    var q = Q.pool[Q.i];
    Q.locked = false;

    $('#qIdx').textContent = '第 ' + CN[Q.i + 1] + ' 题 / 五';
    $('#qText').textContent = q.q;

    /* 选项顺序打乱，但记住原始序号，避免答案错位 */
    var order = shuffle(q.options.map(function (_, i) { return i; }));
    var labels = ['甲', '乙', '丙', '丁'];
    var box = $('#qOpts');
    box.innerHTML = '';
    order.forEach(function (orig, idx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-card';
      b.dataset.k = orig;
      b.innerHTML = '<span class="opt-mark">' + labels[idx] + '</span>' +
                    '<span class="opt-text">' + q.options[orig] + '</span>' +
                    '<span class="opt-flag" aria-hidden="true"></span>';
      b.addEventListener('click', function () { answerQuiz(b, q); });
      box.appendChild(b);
    });

    var know = $('#qKnow');
    know.classList.remove('is-show');
    know.innerHTML = '';
  }

  function answerQuiz(btn, q) {
    var Q = S.quiz;
    if (!Q || Q.locked) return;
    Q.locked = true;

    var ok = Number(btn.dataset.k) === q.answer;
    var all = $('#qOpts').querySelectorAll('.opt-card');
    for (var i = 0; i < all.length; i++) {
      all[i].classList.add('is-frozen');
      all[i].setAttribute('aria-disabled', 'true');
      if (Number(all[i].dataset.k) === q.answer) {
        all[i].classList.add('is-correct');
        all[i].querySelector('.opt-flag').textContent = '✔ 正解';
      }
    }
    btn.querySelector('.opt-flag').textContent = ok ? '✔ 你选对了' : '✘ 你选的是这里';
    if (!ok) btn.classList.add('is-wrong');

    state.done = Q.i + 1;

    if (ok) {
      state.combo++;
      var pts = Q.base + (state.combo - 1) * Q.step;
      var r = btn.getBoundingClientRect();
      gain(pts, r.left + r.width / 2, r.top + 20, true);
      Sfx.correct();
    } else {
      Sfx.wrong();
      gain(-40, null, null, false);
    }
    updateHud();

    /* 展开释义 + 下一题按钮 */
    var know = $('#qKnow');
    know.innerHTML = '<p class="know-text"><b>释义</b>' + q.knowledge + '</p>' +
                     '<button type="button" class="btn btn-mini" id="btnNext"></button>';
    know.classList.add('is-show');

    var dead = !ok ? miss(0, 0, '', true) : false;
    var last = Q.i >= Q.pool.length - 1;
    var next = $('#btnNext');
    next.textContent = dead ? '查看结果' : (last ? '完成本关' : '下一题 ›');
    next.addEventListener('click', function () {
      Sfx.click();
      if (state.lives <= 0) { levelFail(); return; }
      Q.i++;
      if (Q.i >= Q.pool.length) levelClear();
      else renderQuiz();
    });
  }

  /* ============================================================
   *  第三关：纹样拼图
   * ============================================================ */
  function buildPuzzle() {
    var N = 3, TOTAL = N * N;
    /* 第三关仍用矢量版的满地团花：碎片接缝更干净，比照片好辨认 */
    var uri = 'url("data:image/svg+xml;charset=utf-8,' +
              encodeURIComponent(PATTERNS.puzzleSvg()) + '")';

    stage.appendChild(el('div', 'stage-head',
      '<p class="stage-tip">九块碎片被打乱。点<b>两块</b>即可交换，把满地团花拼回原样。' +
      '步数越少，得分越高（参考 <b>9</b> 步）。</p>'));

    var wrap = el('div', 'pz-wrap');
    var board = el('div', 'pz-board');
    board.id = 'pzBoard';
    var side = el('div', 'pz-side');
    side.innerHTML =
      '<span class="pz-side-label">原 样</span>' +
      '<div class="pz-ref" id="pzRef"></div>' +
      '<p class="pz-moves">步数 <b id="pzMoves">0</b></p>' +
      '<p class="pz-hint">点两块碎片<br>即可交换</p>';

    wrap.appendChild(board);
    wrap.appendChild(side);
    stage.appendChild(wrap);

    var ref = $('#pzRef');
    ref.style.backgroundImage = uri;
    ref.style.backgroundColor = PATTERNS.config.tuanhua.bg;

    /* 初始为正确顺序，再做若干次随机交换打乱 */
    var order = [];
    for (var i = 0; i < TOTAL; i++) order.push(i);
    var swaps = 0, guard = 0;
    while (swaps < 10 && guard < 200) {
      guard++;
      var a = rand(TOTAL), b = rand(TOTAL);
      if (a === b) continue;
      var t = order[a]; order[a] = order[b]; order[b] = t;
      swaps++;
    }
    S.pz = { order: order, sel: -1, moves: 0, locked: false, uri: uri };

    for (var k = 0; k < TOTAL; k++) {
      var tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'pz-tile';
      tile.dataset.slot = k;
      tile.style.backgroundColor = PATTERNS.config.tuanhua.bg;
      tile.addEventListener('click', function () { puzzleClick(this); });
      board.appendChild(tile);
    }
    paintPuzzle();
    state.done = countRight();
    updateHud();
  }

  function countRight() {
    var n = 0;
    for (var i = 0; i < S.pz.order.length; i++) if (S.pz.order[i] === i) n++;
    return n;
  }

  function paintPuzzle() {
    var tiles = document.querySelectorAll('.pz-tile');
    for (var i = 0; i < tiles.length; i++) {
      var piece = S.pz.order[i];
      var col = piece % 3, row = Math.floor(piece / 3);
      tiles[i].style.backgroundImage = S.pz.uri;
      tiles[i].style.backgroundSize = '300% 300%';
      tiles[i].style.backgroundPosition = (col * 50) + '% ' + (row * 50) + '%';
      tiles[i].classList.toggle('is-right', piece === i);
      tiles[i].setAttribute('aria-label',
        '第 ' + (i + 1) + ' 格' + (piece === i ? '，已归位' : ''));
    }
  }

  function puzzleClick(tile) {
    var P = S.pz;
    if (!P || P.locked) return;
    var slot = Number(tile.dataset.slot);
    Sfx.click();

    if (P.sel === slot) {                        /* 取消选择 */
      tile.classList.remove('is-sel');
      P.sel = -1;
      return;
    }
    if (P.sel < 0) {
      P.sel = slot;
      tile.classList.add('is-sel');
      return;
    }

    /* 交换两格的内容 */
    var a = P.sel, b = slot;
    var t = P.order[a]; P.order[a] = P.order[b]; P.order[b] = t;
    P.moves++;
    P.sel = -1;
    document.querySelectorAll('.pz-tile')[a].classList.remove('is-sel');
    $('#pzMoves').textContent = P.moves;
    paintPuzzle();

    state.done = countRight();
    updateHud();

    if (state.done === 9) {
      P.locked = true;
      var bonus = Math.max(200, 600 - 30 * Math.max(0, P.moves - 9));
      gain(bonus, window.innerWidth / 2, 140, true);
      Sfx.correct();
      toast('拼合完成', '用了 ' + P.moves + ' 步。满地团花在唐代织锦上极盛，' +
        '程式化的花形被称为「宝相花」，取圆满和合之意。');
      later(levelClear, 850);
    }
  }

  /* ============================================================
   *  第四关：一眼识纹（限时）
   * ============================================================ */
  function buildSpeed() {
    stage.appendChild(el('div', 'stage-head',
      '<p class="stage-tip">六种纹样铺开，限时找出题目所指的那一种。共 <b>6</b> 轮，每轮时限递减。</p>'));

    var ask = el('div', 'sp-ask');
    ask.innerHTML = '<span class="sp-ask-label">请 找 出</span><strong id="spTarget">—</strong>';
    stage.appendChild(ask);

    var bar = el('div', 'sp-timer', '<i id="spBar"></i>');
    stage.appendChild(bar);

    var grid = el('div', 'sp-grid');
    grid.id = 'spGrid';
    stage.appendChild(grid);

    S.sp = { round: 0, target: null, last: null, locked: true, bar: bar, limits: [6000, 5500, 5000, 4500, 4000, 3500] };
    speedNext();
  }

  function speedNext() {
    var P = S.sp;
    if (P.round >= 6) { levelClear(); return; }

    var grid = $('#spGrid');
    grid.innerHTML = '';

    var list = shuffle(D.patterns.slice());
    var pool = list.filter(function (p) { return p.id !== P.last; });
    var tgt = pool[rand(pool.length)];
    P.target = tgt;
    P.last = tgt.id;

    for (var i = 0; i < list.length; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sp-cell';
      b.dataset.id = list[i].id;
      b.style.setProperty('--pat-bg', list[i].bg);
      b.innerHTML = PATTERNS.render(list[i].id);
      b.setAttribute('aria-label', '纹样：' + list[i].name);
      b.addEventListener('click', function (e) { speedPick(e, this); });
      grid.appendChild(b);
    }

    $('#spTarget').textContent = tgt.name;
    $('#spTarget').setAttribute('aria-label', '请找出 ' + tgt.name);

    var limit = P.limits[P.round];
    var bar = $('#spBar');
    bar.style.width = '100%';
    P.locked = false;

    var t0 = Date.now();
    var tick = every(function () {
      /* 打开设置面板时暂停计时，关掉后接着走 */
      if (document.body.classList.contains('is-paused')) { t0 += 60; return; }
      var left = limit - (Date.now() - t0);
      if (left < 0) left = 0;
      bar.style.width = (left / limit * 100) + '%';
      if (left <= 0) {
        clearInterval(tick);
        speedMiss(null);
      }
    }, 60);
    P.tick = tick;
  }

  function speedPick(e, cell) {
    var P = S.sp;
    if (!P || P.locked) return;
    P.locked = true;
    clearInterval(P.tick);
    Sfx.click();

    if (cell.dataset.id === P.target.id) {
      cell.classList.add('is-ok');
      state.combo++;
      var pts = 150 + (state.combo - 1) * 30;
      gain(pts, e.clientX, e.clientY, true);
      Sfx.correct();
      P.round++;
      state.done = P.round;
      updateHud();
      later(speedNext, 520);
    } else {
      speedMiss(cell);
    }
  }

  function speedMiss(cell) {
    var P = S.sp;
    var cells = document.querySelectorAll('.sp-cell');
    for (var i = 0; i < cells.length; i++) {
      if (cells[i].dataset.id === P.target.id) cells[i].classList.add('is-ok');
      if (cell && cells[i] === cell) cells[i].classList.add('is-bad');
    }
    Sfx.wrong();
    var dead = miss(0, 0, '');
    P.round++;
    state.done = P.round;
    updateHud();
    toast('没看清 · 是「' + P.target.name + '」',
      '它代表「' + P.target.meaning + '」。' + P.target.knowledge, 4600);
    if (dead) return;
    later(speedNext, 1250);
  }

  /* ============================================================
   *  第五关：衣冠有序（看图排序）
   * ============================================================ */
  function buildOrder() {
    stage.appendChild(el('div', 'stage-head',
      '<p class="stage-tip">按<b>朝代先后</b>依次点选六件衣裳，从最早的开始。顺序错了会扣一次失误。</p>'));

    var slots = el('div', 'tl-row');
    for (var i = 0; i < 6; i++) {
      var s = el('div', 'slot');
      s.dataset.idx = i;
      s.innerHTML = '<span class="slot-no">' + CN[i + 1] + '</span><span class="slot-ph">待 填</span>';
      slots.appendChild(s);
    }
    stage.appendChild(slots);

    var axis = el('div', 'tl-axis', '<i></i><em>早 — 朝代先后 — 晚</em><i></i>');
    stage.appendChild(axis);

    var pool = el('div', 'tl-pool');
    var items = D.timeline.map(function (t, idx) { return { i: idx, t: t }; });
    shuffle(items);
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tl-card';
      b.dataset.idx = it.i;
      b.innerHTML = '<span class="tl-thumb">' + GARMENTS.render(it.t.id) + '</span>' +
                    '<strong>' + it.t.name + '</strong>' +
                    '<span class="tl-note">' + it.t.note + '</span>';
      b.setAttribute('aria-label', '衣裳：' + it.t.name);
      b.addEventListener('click', function () { orderClick(b, it); });
      pool.appendChild(b);
    });
    stage.appendChild(pool);

    S.ord = { next: 0, locked: false };
  }

  function orderClick(card, it) {
    var O = S.ord;
    if (!O || O.locked || card.classList.contains('is-used')) return;
    Sfx.click();

    if (it.i === O.next) {
      var slot = document.querySelectorAll('.slot')[O.next];
      slot.classList.add('is-filled');
      slot.innerHTML = '<span class="slot-no">' + CN[O.next + 1] + '</span>' +
        '<span class="slot-thumb">' + GARMENTS.render(it.t.id) + '</span>' +
        '<strong>' + it.t.name + '</strong>' +
        '<span class="slot-era">' + it.t.era + '</span>' +
        '<span class="slot-year">' + it.t.year + '</span>';
      card.classList.add('is-used');
      O.next++;
      state.done = O.next;
      state.combo++;
      var pts = 150 + (state.combo - 1) * 30;
      var r = slot.getBoundingClientRect();
      gain(pts, r.left + r.width / 2, r.top + 16, true);
      Sfx.correct();
      updateHud();
      if (O.next === 6) {
        O.locked = true;
        toast('衣冠有序', '曲裾、襦裙、褙子、马面裙、旗装、旗袍——' +
          '衣裳随时代而变，纹样与礼制却始终在讲同一件事：以衣辨等，以纹载意。', 6000);
        later(levelClear, 800);
      }
    } else {
      card.classList.add('is-wrong');
      Sfx.wrong();
      gain(-40, null, null, false);
      var dead = miss(0, 0, '');
      later(function () { card.classList.remove('is-wrong'); }, 520);
      if (dead) return;
      toast('次序不对', '第 ' + CN[O.next + 1] + ' 位应该是更早的朝代。想想「汉唐宋明清」的先后。');
    }
  }

  /* ============================================================
   *  结算
   * ============================================================ */
  function endGame(win) {
    clearTimers();
    var stars = 0;
    if (win) {
      if (state.score >= MAX_SCORE * 0.88) stars = 3;
      else if (state.score >= MAX_SCORE * 0.66) stars = 2;
      else stars = 1;
    }
    var titles = ['初识章服', '云肩霞帔', '锦衣华服'];
    var title = win ? titles[stars - 1] : '衣冠未成';
    /* 三个结局各一句话，配合各自的底图与氛围乐 */
    var flavors = win
      ? ['衣冠未整，尚可再读一遍', '大体不失，细节仍有可补', '六关皆通，衣冠与纹样各归其位']
      : ['心数已尽，不妨从头再来'];
    var flavor = win ? flavors[stars - 1] : flavors[0];

    /* 存档：记录最佳成绩与游玩次数 */
    var save = Store.read();
    var prevBest = save.best || 0;
    var isNew = false;
    if (win && state.score > prevBest) { isNew = true; save.best = state.score; }
    save.plays = (save.plays || 0) + 1;
    if (win && stars > (save.stars || 0)) save.stars = stars;
    if (!save.date) save.date = new Date().toISOString().slice(0, 10);
    Store.write(save);

    var rows = '';
    if (!win) state.levelScores[state.level] = state.score - state.levelStart;
    LEVELS.forEach(function (L, i) {
      var s = state.levelScores[i];
      var txt = (s == null) ? '<span class="row-val dim">未达成</span>'
                            : '<span class="row-val">' + s + ' 分</span>';
      rows += '<li><span class="row-name">' + CN[i + 1] + ' · ' + L.name + '</span>' + txt + '</li>';
    });

    var starHtml = '';
    for (var i = 0; i < 3; i++) starHtml += '<i class="' + (i < stars ? 'on' : '') + '">★</i>';

    var kicker = win ? '六 关 已 尽' : ('第 ' + CN[state.level + 1] + ' 关 · 中断');
    var summary = win
      ? '六关走完，得分 <b>' + state.score + '</b>，最高连击 <b>×' + state.bestCombo + '</b>。' +
        '衣冠之制随朝代而变，纹样之意却一脉相承——这正是一套衣服能讲出的历史。'
      : '在第 ' + CN[state.level + 1] + ' 关「' + LEVELS[state.level].name + '」处心数用尽。' +
        '本局得分 ' + state.score + '，可重试本关，或从第一关重新开始。';

    var bestLine = (save.best && save.best > 0)
      ? '历史最佳 ' + save.best + ' 分' + (isNew ? ' · <b>本局刷新纪录</b>' : '')
      : '这是你的第一局';

    var actions = win
      ? '<button type="button" class="btn btn-primary" id="btnAgain">再玩一次</button>' +
        '<button type="button" class="btn btn-ghost" id="btnHome2">返回首页</button>'
      : '<button type="button" class="btn btn-primary" id="btnRetry">重试本关</button>' +
        '<button type="button" class="btn btn-ghost" id="btnAgain">从第一关重开</button>' +
        '<button type="button" class="btn btn-ghost" id="btnHome2">返回首页</button>';

    var inner = $('#endInner');
    inner.innerHTML =
      '<div class="end-card">' +
        '<p class="end-kicker">' + kicker + '</p>' +
        '<h2 class="end-title">' + title + '</h2>' +
        '<div class="end-rule" aria-hidden="true"></div>' +
        '<div class="end-stars" aria-label="评价：' + (win ? stars + ' 星' : '未通关') + '">' + starHtml + '</div>' +
        '<p class="end-flavor">' + flavor + '</p>' +
        '<p class="end-score"><b>' + state.score + '</b><span>分</span></p>' +
        '<p class="end-best">' + bestLine + '</p>' +
        '<ul class="end-rows">' + rows + '</ul>' +
        '<p class="end-summary">' + summary + '</p>' +
        '<div class="end-actions">' + actions + '</div>' +
      '</div>';

    /* 结算底图随层级换：三星厅堂、二星庭院、一星书斋；未通关按一星 */
    var endScreen = $('#screen-end');
    endScreen.classList.remove('end-star1', 'end-star2', 'end-star3');
    endScreen.classList.add('end-star' + (win ? stars : 1));

    showScreen('end');
    if (win) Sfx.win();
    Sfx.ending(win ? stars : 1);

    var again = $('#btnAgain');
    if (again) again.addEventListener('click', function () { Sfx.click(); resetAll(); startLevel(0); });
    var retry = $('#btnRetry');
    if (retry) retry.addEventListener('click', function () {
      Sfx.click();
      var lv = state.level;
      state.score = state.levelStart;
      state.levelScores[lv] = null;
      startLevel(lv);
    });
    var home = $('#btnHome2');
    if (home) home.addEventListener('click', function () { Sfx.click(); homeScreen(); });
  }

  /* ============================================================
   *  首页 / 初始化
   * ============================================================ */
  function resetAll() {
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.levelScores = [];
    state.levelStart = 0;
    state.level = 0;
    state.lives = 3;
    state.done = 0;
    state.ending = false;
  }

  function paintBest() {
    var s = Store.read();
    var box = $('#bestLine');
    if (!box) return;
    if (s.best && s.best > 0) {
      box.innerHTML = '历史最佳 <b>' + s.best + '</b> 分 · ' +
        '最高评价 ' + '★'.repeat(s.stars || 0) + (s.stars ? '' : '—') +
        ' · 已挑战 <b>' + (s.plays || 1) + '</b> 次';
      box.classList.add('is-has');
    } else {
      box.innerHTML = '尚无记录 —— 你的第一局，从现在开始';
      box.classList.remove('is-has');
    }
  }

  function homeScreen() {
    clearTimers();
    if (window.Sfx && Sfx.stopEnding) Sfx.stopEnding();
    var c = $('#curtain');
    if (c) c.classList.remove('is-show');
    paintBest();
    showScreen('start');
  }

  function paintAudio() {
    var on = Sfx.isEnabled(), bon = Sfx.isBgmEnabled();
    document.querySelectorAll('.js-sound').forEach(function (b) {
      if (b.classList.contains('is-icon')) {
        b.textContent = '♪';
      } else {
        b.textContent = on ? '♪ 音效：开' : '♪ 音效：关';
      }
      b.classList.toggle('is-off', !on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('title', on ? '音效开（点击关闭）' : '音效关（点击开启）');
    });
    document.querySelectorAll('.js-bgm').forEach(function (b) {
      if (b.classList.contains('is-icon')) {
        b.textContent = '♫';
      } else {
        b.textContent = bon ? '♫ 背景乐：开' : '♫ 背景乐：关';
      }
      b.classList.toggle('is-off', !bon);
      b.setAttribute('aria-pressed', bon ? 'true' : 'false');
      b.setAttribute('title', bon ? '背景乐开（点击关闭）' : '背景乐关（点击开启）');
    });
    paintSettings();
  }

  /* 设置面板里的两条音量条与开关保持同步 */
  function paintSettings() {
    var m = $('#setMusic'), s = $('#setSfx');
    var mv = $('#setMusicVal'), sv = $('#setSfxVal');
    if (m) m.value = Sfx.getBgmPct();
    if (s) s.value = Sfx.getSfxPct();
    if (mv) mv.textContent = Sfx.getBgmPct() > 0 ? Sfx.getBgmPct() : '静音';
    if (sv) sv.textContent = Sfx.getSfxPct() > 0 ? Sfx.getSfxPct() : '静音';
  }

  function openSettings() {
    var box = $('#settings');
    if (!box) return;
    paintSettings();
    box.hidden = false;
    box.classList.add('is-show');
    document.body.classList.add('is-paused');
    var close = $('#btnSetClose');
    if (close) close.focus();
  }

  function closeSettings() {
    var box = $('#settings');
    if (!box) return;
    box.classList.remove('is-show');
    box.hidden = true;
    document.body.classList.remove('is-paused');
  }

  function toggleSound() {
    Sfx.setEnabled(!Sfx.isEnabled());
    paintAudio();
  }

  function toggleBgm() {
    Sfx.setBgmEnabled(!Sfx.isBgmEnabled());
    paintAudio();
  }

  function bindEvents() {
    var start = $('#btnStart');
    if (start) start.addEventListener('click', function () {
      Sfx.unlock();
      Sfx.click();
      resetAll();
      startLevel(0);
    });

    document.querySelectorAll('.js-sound').forEach(function (b) {
      b.addEventListener('click', function () {
        Sfx.unlock();
        toggleSound();
      });
    });

    document.querySelectorAll('.js-bgm').forEach(function (b) {
      b.addEventListener('click', function () {
        Sfx.unlock();
        toggleBgm();
      });
    });

    /* 设置面板 */
    ['#btnSettings', '#btnSet'].forEach(function (sel) {
      var b = $(sel);
      if (b) b.addEventListener('click', function () { Sfx.unlock(); openSettings(); });
    });
    var closeBtn = $('#btnSetClose');
    if (closeBtn) closeBtn.addEventListener('click', function () { Sfx.click(); closeSettings(); });

    var mIn = $('#setMusic');
    if (mIn) mIn.addEventListener('input', function () {
      Sfx.unlock();
      Sfx.setBgmPct(Number(this.value));
      paintSettings();
      paintAudio();
    });
    var sIn = $('#setSfx');
    if (sIn) sIn.addEventListener('input', function () {
      Sfx.unlock();
      Sfx.setSfxPct(Number(this.value));
      paintSettings();
      paintAudio();
    });
    var box = $('#settings');
    if (box) box.addEventListener('click', function (e) { if (e.target === box) closeSettings(); });

    var home = $('#btnHome');
    if (home) home.addEventListener('click', function () { Sfx.click(); homeScreen(); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var box = $('#settings');
        if (box && box.classList.contains('is-show')) { closeSettings(); return; }
        var g = $('#screen-game');
        if (g && g.classList.contains('is-active')) homeScreen();
      }
    });

    /* 首次交互时解锁音频（浏览器策略要求用户手势） */
    var unlocked = false;
    document.addEventListener('pointerdown', function () {
      if (unlocked) return;
      unlocked = true;
      Sfx.unlock();
    }, { once: false });
  }

  /* 开发者跳关：#1 ~ #6 */
  function devEntry() {
    var m = (location.hash || '').match(/^#([1-6])$/);
    if (!m) return false;
    window.__QA = true;
    resetAll();
    startLevel(Number(m[1]) - 1, true);
    return true;
  }
  /* ---------------- 素材自检 ----------------
     图片全部走相对路径（assets/…）。若有人只拷了 index.html、或者解压时漏了 assets，
     页面仍能靠矢量画法玩下去，但要在页脚说清楚去哪儿找素材。 */
  var ASSET_LIST = [
    'start.jpg', 'play.jpg',
    'end-1.jpg', 'end-2.jpg', 'end-3.jpg',
    'hui.jpg', 'wan.jpg', 'chanzhi.jpg',
    'tuanhua.jpg', 'ruyi.jpg', 'haishui.jpg',
    'quju.png', 'ruqun.png', 'beizi.png',
    'mamian.png', 'qizhuang.png', 'qipao.png'
  ];
  var assetMiss = [];
  function probeAssets() {
    var left = ASSET_LIST.length, miss = [];
    ASSET_LIST.forEach(function (src) {
      var im = new Image();
      im.onload = tick;
      im.onerror = function () { miss.push(src); tick(); };
      im.src = src;
    });
    function tick() {
      if (--left > 0) return;
      assetMiss = miss.slice();
      if (window.__GAME) window.__GAME.assetMiss = assetMiss;
      if (!miss.length) return;
      document.documentElement.classList.add('no-assets');
      var note = el('p', 'asset-note', '有 ' + miss.length + ' 张图没找到，画面先用线描版顶上。' +
        '请把整个「衣冠纹章」文件夹（连 assets）一起复制，双击其中的 index.html。');
      note.setAttribute('role', 'status');
      document.getElementById('app').appendChild(note);
    }
  }
  /* ---------------- 启动 ---------------- */
  function boot() {
    bindEvents();
    paintAudio();
    paintBest();
    probeAssets();
    if (!devEntry()) showScreen('start');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* 供自动化测试读取 */
  window.__GAME = { state: state, levels: LEVELS, maxScore: MAX_SCORE, startLevel: startLevel, showEnd: endGame, assetMiss: assetMiss };
})();