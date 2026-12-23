/* ============================================================
 * audio.js —— 声音层
 *
 * 三条线：
 *   1. 音效：全部现场合成。核心是 Karplus-Strong 拨弦算法，把一段
 *      白噪声灌进一根"虚拟弦"里反复衰减混响，得到接近古琴、古筝的
 *      拨弦音色；对错、过关各有固定音型。
 *   2. 音乐：一条 90 秒古琴曲（bgm-guqin.m4a）循环播放，
 *      常驻音量压得很低，音效响起时自动再压一档。
 *   3. 结局：三星用编钟氛围乐，二星用箫与古琴，一星是低沉的风声与
 *      一声轻磬（amb-star1.wav）；进结算时替换掉背景乐。
 *
 * 音乐与音效各有独立音量（0-100），由设置面板调节，存 localStorage。
 * 所有对外接口都做了 try/catch 包裹：浏览器在无用户手势、或纯 file://
 * 环境下可能拒绝播放，此时静默降级。
 * ============================================================ */
window.Sfx = (function () {
  'use strict';

  var ctx = null, master = null, ready = false;
  var sfxPct = 50;                 /* 音效音量百分比，0 即关闭 */
  var bgmPct = 34;                 /* 音乐音量百分比，0 即关闭 */
  var lastSfx = 50, lastBgm = 34;  /* 拖到 0 之前的档位，开关恢复用 */

  var ambient = null, bellTimer = null;

  var BGM_SRC = 'bgm-guqin.m4a';
  var END_SRC = {
    3: 'amb-star3.m4a',
    2: 'amb-star2.m4a',
    1: 'amb-star1.wav'
  };
  var PREF_KEY = 'ygwz.audio.v1';

  var bgmEl = null, endEl = null;

  /* 五声音阶（宫商角徵羽），古琴曲的常用骨架 */
  var PENTA = [293.66, 329.63, 392.00, 440.00, 587.33, 659.25, 783.99];

  function on() { return sfxPct > 0; }
  function bgmOn() { return bgmPct > 0; }
  function bgmBase() { return bgmPct / 200; }   /* 34 → 0.17 */

  function ensure() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = sfxPct / 100;
      master.connect(ctx.destination);
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  /* ---------- Karplus-Strong 拨弦 ---------- */
  function ksBuffer(freq, dur, decay) {
    var c = ensure();
    if (!c) return null;
    var sr = c.sampleRate;
    var len = Math.max(64, Math.floor(sr * dur));
    var buf = c.createBuffer(1, len, sr);
    var d = buf.getChannelData(0);
    var N = Math.max(2, Math.round(sr / freq));
    var i;
    for (i = 0; i < N && i < len; i++) d[i] = Math.random() * 2 - 1;
    for (i = N; i < len; i++) {
      d[i] = decay * 0.5 * (d[i - N] + d[i - N + 1]);
    }
    /* 尾部做淡出，避免截断的"咔"声 */
    var fade = Math.min(len, Math.floor(sr * 0.06));
    for (i = 0; i < fade; i++) {
      d[len - 1 - i] *= i / fade;
    }
    return buf;
  }

  function pluck(freq, when, dur, vol, decay, bright) {
    var c = ensure();
    if (!c) return;
    var buf = ksBuffer(freq, dur || 1.1, decay || 0.9965);
    if (!buf) return;
    var src = c.createBufferSource();
    src.buffer = buf;
    var lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = bright || 2600;
    var g = c.createGain();
    g.gain.value = vol || 0.28;
    src.connect(lp); lp.connect(g); g.connect(master);
    src.start(when || c.currentTime);
  }

  /* 一声轻磬：正弦 + 泛音，长衰减 */
  function chime(freq, when, vol) {
    var c = ensure();
    if (!c) return;
    var t = when || c.currentTime;
    [1, 2.76, 5.4].forEach(function (m, i) {
      var o = c.createOscillator();
      var g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq * m;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime((vol || 0.12) / (i + 1.6), t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4 / (i + 1));
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 2.6);
    });
  }

  function now() { return ensure() ? ctx.currentTime : 0; }

  function seq(freqs, step, dur, vol, decay) {
    var c = ensure();
    if (!c) return;
    var t = c.currentTime + 0.01;
    freqs.forEach(function (f, i) {
      pluck(f, t + i * step, dur, vol, decay);
    });
  }

  /* ---------- 对外音效 ---------- */
  function unlock() {
    var c = ensure();
    if (!c) return false;
    try { if (c.state === 'suspended') c.resume(); } catch (e) {}
    ready = true;
    if (on()) startAmbient();
    if (bgmOn() && !endEl) bgmPlay();
    return true;
  }

  function click() {
    if (!on() || !ready) return;
    pluck(1046.5, now(), 0.22, 0.09, 0.988, 4200);
  }

  function correct() {
    if (!on() || !ready) return;
    duck();
    seq([PENTA[2], PENTA[3], PENTA[4]], 0.065, 1.2, 0.22, 0.9968);
  }

  function wrong() {
    if (!on() || !ready) return;
    duck();
    /* 两个相差半音的低音同时拨响，产生不协和的"闷"感 */
    pluck(155.56, now(), 0.7, 0.2, 0.993, 900);
    pluck(164.81, now() + 0.01, 0.7, 0.16, 0.993, 900);
  }

  function level() {
    if (!on() || !ready) return;
    duck();
    seq([PENTA[0], PENTA[2], PENTA[3], PENTA[4], PENTA[6]], 0.085, 1.5, 0.22, 0.9972);
    chime(1318.5, now() + 0.42, 0.10);
  }

  function win() {
    if (!on() || !ready) return;
    seq([PENTA[0], PENTA[1], PENTA[2], PENTA[3], PENTA[4], PENTA[6], PENTA[4]], 0.13, 1.8, 0.24, 0.9975);
    chime(1567.98, now() + 0.9, 0.12);
  }

  function fail() {
    if (!on() || !ready) return;
    seq([PENTA[3] * 0.5, PENTA[2] * 0.5, PENTA[1] * 0.5], 0.16, 1.4, 0.2, 0.9955);
  }

  /* ---------- 音量淡入淡出（文件音轨通用） ---------- */
  function fadeEl(el, to, ms, done) {
    if (!el) return;
    if (el.__fade) { clearInterval(el.__fade); el.__fade = null; }
    var from = el.volume;
    var steps = Math.max(1, Math.round((ms || 600) / 60));
    var i = 0;
    el.__fade = setInterval(function () {
      i++;
      try { el.volume = Math.max(0, Math.min(1, from + (to - from) * (i / steps))); } catch (e) {}
      if (i >= steps) {
        clearInterval(el.__fade); el.__fade = null;
        if (done) done();
      }
    }, 60);
  }

  /* ---------- 背景乐 ---------- */
  function bgmPlay() {
    if (!bgmOn() || endEl) return;
    if (!bgmEl) {
      try {
        bgmEl = new Audio(BGM_SRC);
        bgmEl.loop = true;
        bgmEl.preload = 'auto';
        bgmEl.volume = 0;
      } catch (e) { bgmEl = null; return; }
    }
    try {
      var p = bgmEl.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
    fadeEl(bgmEl, bgmBase(), 900);
  }

  /* 音效响起时把背景乐压低一点，拨弦声盖过去 */
  function duck() {
    if (!bgmOn() || !bgmEl || endEl) return;
    fadeEl(bgmEl, bgmBase() * 0.35, 180);
    setTimeout(function () { if (bgmOn() && !endEl) fadeEl(bgmEl, bgmBase(), 900); }, 520);
  }

  /* ---------- 结局氛围乐 ---------- */
  function ending(stars) {
    if (!bgmOn()) return;
    var src = END_SRC[stars] || END_SRC[1];
    if (endEl) stopEnding(0);
    try {
      endEl = new Audio(src);
      endEl.loop = true;
      endEl.preload = 'auto';
      endEl.volume = 0;
    } catch (e) { endEl = null; return; }
    if (bgmEl) fadeEl(bgmEl, 0, 420, function () { try { bgmEl.pause(); } catch (e) {} });
    try {
      var p = endEl.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
    fadeEl(endEl, bgmBase() * 0.9, 1400);
  }

  function stopEnding(ms) {
    if (!endEl) return;
    var el = endEl;
    endEl = null;
    fadeEl(el, 0, ms == null ? 400 : ms, function () { try { el.pause(); } catch (e) {} });
  }

  /* ---------- 音量与开关 ---------- */
  function applySfx() {
    var c = ensure();
    if (c && master) {
      try { master.gain.value = (sfxPct / 100) * (ready ? 1 : 1); } catch (e) {}
    }
    if (on()) startAmbient(); else stopAmbient();
    savePrefs();
    return sfxPct;
  }

  function applyBgm() {
    if (!bgmOn()) {
      fadeEl(bgmEl, 0, 320, function () { try { bgmEl.pause(); } catch (e) {} });
      stopEnding(320);
    } else if (endEl) {
      fadeEl(endEl, bgmBase() * 0.9, 500);
    } else if (ready) {
      bgmPlay();
    }
    savePrefs();
    return bgmPct;
  }

  function setSfxPct(v) {
    v = Math.max(0, Math.min(100, Math.round(v)));
    if (v > 0) lastSfx = v;
    sfxPct = v;
    return applySfx();
  }

  function setBgmPct(v) {
    v = Math.max(0, Math.min(100, Math.round(v)));
    if (v > 0) lastBgm = v;
    bgmPct = v;
    if (v > 0 && bgmEl && !ready) { /* 等用户手势后再放 */ }
    return applyBgm();
  }

  function setEnabled(v) {
    return setSfxPct(v ? (lastSfx || 50) : 0) > 0;
  }

  function setBgmEnabled(v) {
    return setBgmPct(v ? (lastBgm || 34) : 0) > 0;
  }

  function loadPrefs() {
    try {
      var raw = window.localStorage.getItem(PREF_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o) return;
      if (typeof o.sfx === 'number') sfxPct = Math.max(0, Math.min(100, o.sfx));
      else if (typeof o.sfx === 'boolean') sfxPct = o.sfx ? 50 : 0;
      if (typeof o.bgm === 'number') bgmPct = Math.max(0, Math.min(100, o.bgm));
      else if (typeof o.bgm === 'boolean') bgmPct = o.bgm ? 34 : 0;
      if (sfxPct > 0) lastSfx = sfxPct;
      if (bgmPct > 0) lastBgm = bgmPct;
    } catch (e) {}
  }

  function savePrefs() {
    try {
      window.localStorage.setItem(PREF_KEY, JSON.stringify({ sfx: sfxPct, bgm: bgmPct }));
    } catch (e) {}
  }

  /* ---------- 背景环境音（一直垫着的一点空气声） ---------- */
  function startAmbient() {
    var c = ensure();
    if (!c || ambient || !on()) return;
    try {
      var base = c.createGain();
      base.gain.value = 0.007;   /* 有了背景乐，这条长音只留一点空气感 */
      base.connect(master);
      var o1 = c.createOscillator();
      o1.type = 'sine'; o1.frequency.value = 110;
      var o2 = c.createOscillator();
      o2.type = 'sine'; o2.frequency.value = 164.81;
      var lfo = c.createOscillator();
      lfo.type = 'sine'; lfo.frequency.value = 0.06;
      var lfoGain = c.createGain();
      lfoGain.gain.value = 0.006;
      o1.connect(base); o2.connect(base);
      lfo.connect(lfoGain);
      lfoGain.connect(base.gain);
      o1.start(); o2.start(); lfo.start();
      ambient = { o1: o1, o2: o2, lfo: lfo, gain: base };

      if (bellTimer) clearInterval(bellTimer);
      bellTimer = setInterval(function () {
        if (!on()) return;
        chime(PENTA[Math.floor(Math.random() * 3)] * 2, null, 0.05);
      }, 21000);
    } catch (e) {}
  }

  function stopAmbient() {
    if (bellTimer) { clearInterval(bellTimer); bellTimer = null; }
    if (!ambient) return;
    try {
      ambient.gain.gain.value = 0;
      ambient.o1.stop(); ambient.o2.stop(); ambient.lfo.stop();
    } catch (e) {}
    ambient = null;
  }

  loadPrefs();

  return {
    unlock: unlock,
    click: click,
    correct: correct,
    wrong: wrong,
    level: level,
    win: win,
    fail: fail,
    ending: ending,
    stopEnding: stopEnding,
    setEnabled: setEnabled,
    isEnabled: on,
    setBgmEnabled: setBgmEnabled,
    isBgmEnabled: bgmOn,
    setSfxPct: setSfxPct,
    setBgmPct: setBgmPct,
    getSfxPct: function () { return sfxPct; },
    getBgmPct: function () { return bgmPct; }
  };
})();
