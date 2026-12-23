/* ============================================================
 * patterns.js —— 纹样层
 * 六种传统纹样的图像取自 *.jpg（本地素材，离线可用）。
 * 若某张图缺失或读取失败，自动回退为本文件内同名的矢量 SVG 版本，
 * 保证 game 永远不出现空白卡面。
 * ============================================================ */
window.PATTERNS = (function () {
  'use strict';

  /* 每种纹样的配色：底色（织物）、主色（金线）、辅色（花叶/填充） */
  var CFG = {
    hui:     { bg: '#22414a', line: '#e2c185', alt: '#9dbdb0' },
    wan:     { bg: '#8b2b21', line: '#f0d49a', alt: '#f0d49a' },
    chanzhi: { bg: '#2e4a3c', line: '#e6c987', alt: '#93b184' },
    tuanhua: { bg: '#4a2b3a', line: '#eccb90', alt: '#a8465a' },
    ruyi:    { bg: '#284a63', line: '#f0d79a', alt: 'rgba(238,214,160,.22)' },
    haishui: { bg: '#1f3350', line: '#e3c47d', alt: '#2a4c72' }
  };

  /* 图片素材路径（本地文件，双击 index.html 也可直接读取） */
  var DIR = '';

  function wrap(inner) {
    return '<svg class="pat-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" ' +
           'xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">' + inner + '</svg>';
  }

  /* ---------- 1. 回纹：方折回环，首尾相接 ---------- */
  function hui(c) {
    var p = '';
    for (var r = 0; r < 4; r++) {
      for (var k = 0; k < 4; k++) {
        var x = k * 25 - 4, y = r * 25 - 4;
        p += '<path d="M' + (x + 2) + ' ' + (y + 23) +
             ' H' + (x + 23) + ' V' + (y + 2) +
             ' H' + (x + 8) + ' V' + (y + 17) +
             ' H' + (x + 17) + ' V' + (y + 8) +
             ' H' + (x + 13) + ' V' + (y + 12) + '"' +
             ' fill="none" stroke="' + c.line + '" stroke-width="1.5"' +
             ' stroke-linejoin="miter" stroke-linecap="square" opacity="0.95"/>';
      }
    }
    return wrap(p);
  }

  /* ---------- 2. 万字纹：卍字连缀成「万字不到头」 ---------- */
  function wan(c) {
    function unit(cx, cy, s, w) {
      return '<g transform="translate(' + cx + ' ' + cy + ') scale(' + s + ')">' +
        '<path d="M0 -10 V10 M-10 0 H10 M0 -10 H8 M10 0 V8 M0 10 H-8 M-10 0 V-8"' +
        ' fill="none" stroke="' + c.line + '" stroke-width="' + (w || 1.5) +
        '" stroke-linecap="square" stroke-linejoin="miter"/></g>';
    }
    var p = '';
    /* 中心一个大卍，四角以小卍呼应，构成"万字不到头"的连绵感 */
    p += unit(50, 50, 2.6, 1.3);
    p += unit(13, 13, 0.85, 1.7);
    p += unit(87, 13, 0.85, 1.7);
    p += unit(13, 87, 0.85, 1.7);
    p += unit(87, 87, 0.85, 1.7);
    p += '<rect x="2" y="2" width="96" height="96" fill="none" stroke="' + c.line +
         '" stroke-width="1" opacity="0.42"/>';
    return wrap(p);
  }

  /* ---------- 3. 缠枝纹：藤蔓卷草，枝叶缠绕 ---------- */
  function chanzhi(c) {
    var p = '';
    /* 主藤：一条回环的 S 形枝干 */
    p += '<path d="M22 94 C22 72 46 70 50 52 C54 34 76 28 80 10"' +
         ' fill="none" stroke="' + c.line + '" stroke-width="2.1" stroke-linecap="round"/>';
    /* 侧枝与卷须 */
    p += '<path d="M38 78 C28 74 22 62 26 52" fill="none" stroke="' + c.line +
         '" stroke-width="1.3" stroke-linecap="round"/>';
    p += '<path d="M62 36 C70 30 78 34 80 42" fill="none" stroke="' + c.line +
         '" stroke-width="1.3" stroke-linecap="round"/>';
    p += '<path d="M26 52 C30 46 36 46 40 50 C44 54 42 60 37 60 C33 60 31 56 34 53"' +
         ' fill="none" stroke="' + c.line + '" stroke-width="1.1" stroke-linecap="round"/>';

    function leaf(x, y, rot, s) {
      return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + s + ')">' +
        '<path d="M0 0 C7 -8 17 -6 21 0 C17 6 7 8 0 0 Z" fill="' + c.alt + '"' +
        ' opacity="0.92" stroke="' + c.line + '" stroke-width="0.8"/></g>';
    }
    p += leaf(44, 22, -28, 0.95);
    p += leaf(28, 66, -126, 0.9);
    p += leaf(62, 52, 24, 0.85);
    p += leaf(54, 84, -30, 0.8);
    p += leaf(74, 22, 200, 0.75);

    function flower(x, y, r) {
      var s = '';
      for (var i = 0; i < 5; i++) {
        s += '<ellipse cx="' + x + '" cy="' + (y - r * 0.62).toFixed(2) + '" rx="' + (r * 0.46).toFixed(2) +
             '" ry="' + (r * 0.54).toFixed(2) + '" fill="' + c.line + '" opacity="0.9"' +
             ' transform="rotate(' + (i * 72) + ' ' + x + ' ' + y + ')"/>';
      }
      s += '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.3).toFixed(2) + '" fill="' + c.alt + '"/>';
      return s;
    }
    p += flower(36, 44, 7.4) + flower(66, 66, 6.6) + flower(52, 20, 5.8);
    return wrap(p);
  }

  /* ---------- 4. 团花纹：圆形适合纹样，八瓣向心 ---------- */
  function tuanhua(c) {
    var p = '';
    /* 外圈八瓣 */
    for (var i = 0; i < 8; i++) {
      p += '<g transform="rotate(' + (i * 45) + ' 50 50)">' +
        '<path d="M50 50 C41 40 40 23 50 13 C60 23 59 40 50 50 Z" fill="' + c.alt + '"' +
        ' opacity="0.72" stroke="' + c.line + '" stroke-width="1.1"/></g>';
    }
    /* 内圈八瓣（错位） */
    for (var j = 0; j < 8; j++) {
      p += '<g transform="rotate(' + (j * 45 + 22.5) + ' 50 50)">' +
        '<path d="M50 50 C45 44 45 34 50 28 C55 34 55 44 50 50 Z" fill="' + c.line + '" opacity="0.9"/></g>';
    }
    /* 花心与联珠 */
    p += '<circle cx="50" cy="50" r="9" fill="none" stroke="' + c.line + '" stroke-width="1.3"/>';
    p += '<circle cx="50" cy="50" r="4" fill="' + c.line + '"/>';
    for (var k = 0; k < 12; k++) {
      var a = k * Math.PI / 6;
      p += '<circle cx="' + (50 + Math.cos(a) * 13).toFixed(2) + '" cy="' + (50 + Math.sin(a) * 13).toFixed(2) +
           '" r="1.2" fill="' + c.line + '"/>';
    }
    p += '<circle cx="50" cy="50" r="45" fill="none" stroke="' + c.line + '" stroke-width="1" opacity="0.45"/>';
    return wrap(p);
  }

  /* ---------- 5. 如意云纹：满地云头，错落相连 ---------- */
  function ruyi(c) {
    var headPath = 'M0 -16 C7 -16 11 -10 10 -4 C16 -8 22 -3 20 4 ' +
                   'C18 10 11 11 6 8 C3 12 -3 12 -6 8 ' +
                   'C-11 11 -18 10 -20 4 C-22 -3 -16 -8 -10 -4 C-11 -10 -7 -16 0 -16 Z';
    function head(cx, cy, s) {
      return '<g transform="translate(' + cx + ' ' + cy + ') scale(' + s + ')">' +
        '<path d="' + headPath + '" fill="' + c.alt + '" stroke="' + c.line +
        '" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path d="M0 -11 C1.5 -5 1.5 1 0 6" fill="none" stroke="' + c.line +
        '" stroke-width="1.5" opacity="0.75"/></g>';
    }
    var p = '';
    var rows = [
      { y: 24, xs: [14, 42, 70, 98] },
      { y: 58, xs: [0, 28, 56, 84] },
      { y: 92, xs: [14, 42, 70, 98] }
    ];
    rows.forEach(function (r) {
      r.xs.forEach(function (x) { p += head(x, r.y, 0.72); });
    });
    return wrap(p);
  }

  /* ---------- 6. 海水江崖纹：立水 + 海浪 + 江崖山石 ---------- */
  function haishui(c) {
    var p = '';

    /* 立水：底部斜向细密水纹 */
    for (var x = -6; x <= 106; x += 5.5) {
      p += '<path d="M' + x + ' 101 C' + (x + 5).toFixed(1) + ' 95 ' + (x - 3).toFixed(1) +
           ' 90 ' + (x + 2).toFixed(1) + ' 85" fill="none" stroke="' + c.line +
           '" stroke-width="1.1" opacity="0.5"/>';
    }

    /* 三层海浪，自下而上渐次展开 */
    for (var i = 0; i < 3; i++) {
      var y = 70 + i * 7, d = 'M-6 ' + y;
      for (var k = 0; k < 11; k++) { d += ' q5.5 -7 11 0'; }
      p += '<path d="' + d + '" fill="none" stroke="' + c.line + '" stroke-width="1.7"' +
           ' opacity="' + (0.95 - i * 0.24).toFixed(2) + '" stroke-linecap="round"/>';
    }

    /* 江崖：三峰山石，居中拔起 */
    p += '<path d="M20 66 L32 36 L41 51 L50 20 L59 49 L68 33 L80 66 Z"' +
         ' fill="' + c.alt + '" stroke="' + c.line + '" stroke-width="1.5" stroke-linejoin="round"/>';
    p += '<path d="M50 28 L50 62 M41 51 L41 64 M32 45 L32 64" fill="none" stroke="' + c.line +
         '" stroke-width="1" opacity="0.5"/>';
    p += '<path d="M24 58 L76 58" stroke="' + c.line + '" stroke-width="0.9" opacity="0.4"/>';
    return wrap(p);
  }

  /* ---------- 拼图专用：满地团花锦纹（300×300，九朵团花铺满） --------
   * 第三关的九宫格拼图需要纹样"铺满"整幅，所以单独生成一幅
   * 满地团花：九朵团花 + 菱形联珠骨架，切碎后每一块都有内容。 */
  function medallion(cx, cy, r, c) {
    var s = '';
    var i, k;
    for (i = 0; i < 8; i++) {
      s += '<g transform="translate(' + cx + ' ' + cy + ') rotate(' + (i * 45) + ') scale(' + (r / 37).toFixed(3) + ')">' +
        '<path d="M0 0 C-9 -10 -10 -27 0 -37 C10 -27 9 -10 0 0 Z" fill="' + c.alt +
        '" opacity="0.62" stroke="' + c.line + '" stroke-width="1.1"/></g>';
    }
    for (i = 0; i < 8; i++) {
      s += '<g transform="translate(' + cx + ' ' + cy + ') rotate(' + (i * 45 + 22.5) + ') scale(' + (r / 37).toFixed(3) + ')">' +
        '<path d="M0 0 C-4 -5 -4 -13 0 -18 C4 -13 4 -5 0 0 Z" fill="' + c.line + '" opacity="0.85"/></g>';
    }
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.17).toFixed(1) + '" fill="none" stroke="' + c.line + '" stroke-width="1.3"/>';
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.07).toFixed(1) + '" fill="' + c.line + '"/>';
    for (k = 0; k < 12; k++) {
      var a = k * Math.PI / 6;
      s += '<circle cx="' + (cx + Math.cos(a) * r * 0.28).toFixed(1) + '" cy="' + (cy + Math.sin(a) * r * 0.28).toFixed(1) +
        '" r="1.5" fill="' + c.line + '"/>';
    }
    return s;
  }

  function puzzleSvg() {
    var c = CFG.tuanhua;
    var p = '';
    var i, j;
    /* 菱形暗纹骨架 */
    for (i = 0; i < 4; i++) {
      p += '<path d="M-20 ' + (i * 100) + ' L300 ' + (i * 100 + 300) + '" stroke="' + c.line +
        '" stroke-width="1" opacity="0.14"/>';
      p += '<path d="M320 ' + (i * 100) + ' L0 ' + (i * 100 + 300) + '" stroke="' + c.line +
        '" stroke-width="1" opacity="0.14"/>';
    }
    /* 十六朵团花，间距 75——与三等分的切线错开，保证每块碎片都不同 */
    for (i = 0; i < 4; i++) {
      for (j = 0; j < 4; j++) {
        p += medallion(37.5 + i * 75, 37.5 + j * 75, 29, c);
      }
    }
    /* 花间点缀：小方胜 */
    for (i = 0; i < 3; i++) {
      for (j = 0; j < 3; j++) {
        var cx = 75 + i * 75, cy = 75 + j * 75;
        p += '<path d="M' + cx + ' ' + (cy - 6) + ' L' + (cx + 6) + ' ' + cy +
             ' L' + cx + ' ' + (cy + 6) + ' L' + (cx - 6) + ' ' + cy + ' Z" fill="' + c.line +
             '" opacity="0.55"/>';
      }
    }
    /* 外框：双线，给拼图留一个可辨认的边 */
    p += '<rect x="7" y="7" width="286" height="286" fill="none" stroke="' + c.line +
         '" stroke-width="2.4" opacity="0.85"/>';
    p += '<rect x="15" y="15" width="270" height="270" fill="none" stroke="' + c.line +
         '" stroke-width="1" opacity="0.45"/>';
    return '<svg class="pat-svg" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" ' +
      'xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">' + p + '</svg>';
  }

  function svgOf(id) {
    var c = CFG[id] || CFG.hui;
    switch (id) {
      case 'hui':     return hui(c);
      case 'wan':     return wan(c);
      case 'chanzhi': return chanzhi(c);
      case 'tuanhua': return tuanhua(c);
      case 'ruyi':    return ruyi(c);
      case 'haishui': return haishui(c);
      default:        return hui(c);
    }
  }

  /* 卡面统一走本地图片；图片读不到时由下方 error 监听换回矢量版本 */
  function render(id) {
    var key = CFG[id] ? id : 'hui';
    return '<img class="pat-svg" data-pat="' + key + '" src="' + DIR + key + '.jpg"' +
           ' alt="" aria-hidden="true" draggable="false">';
  }

  /* 第三关拼图用的满地团花由 puzzleSvg() 现场生成，不使用位图 */

  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && t.dataset && t.dataset.pat) {
      t.outerHTML = svgOf(t.dataset.pat);
    }
  }, true);

  return { render: render, svgOf: svgOf, puzzleSvg: puzzleSvg, config: CFG };
})();