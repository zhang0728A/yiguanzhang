/* ============================================================
 * garments.js —— 服饰形制层
 * 六件衣裳的图像取自 *.png（透明底淡彩线描，本地素材）。
 * 图片读不到时回退为本文件内的矢量线描版本。
 * ============================================================ */
window.GARMENTS = (function () {
  'use strict';

  /* 每件衣裳的配色：主体色、描线色 */
  var CFG = {
    quju:   { c: '#4a6b7c', line: '#4a3c2c' },
    ruqun:  { c: '#b3819a', line: '#4a3c2c' },
    beizi:  { c: '#7d99ab', line: '#4a3c2c' },
    mamian: { c: '#a8474a', line: '#4a3c2c' },
    qizhuang: { c: '#5f8a72', line: '#4a3c2c' },
    qipao:  { c: '#b8873c', line: '#4a3c2c' }
  };

  /* 图片素材路径 */
  var DIR = '';

  function wrap(inner) {
    return '<svg class="gar-svg" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid meet" ' +
           'xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">' +
           inner + '</svg>';
  }

  /* 统一的描线参数 */
  function sil(d, c) {
    return '<path d="' + d + '" fill="' + c.c + '" fill-opacity="0.22" stroke="' + c.line +
           '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>';
  }
  function ln(d, c, w, o) {
    return '<path d="' + d + '" fill="none" stroke="' + c.line + '" stroke-width="' + (w || 1.1) +
           '" stroke-linecap="round" stroke-linejoin="round" opacity="' + (o || 0.85) + '"/>';
  }
  function accent(d, c, w, o) {
    return '<path d="' + d + '" fill="none" stroke="' + c.c + '" stroke-width="' + (w || 3) +
           '" stroke-linecap="round" opacity="' + (o || 0.45) + '"/>';
  }

  /* ---------- 1. 汉·曲裾深衣：交领右衽，衣襟绕身，宽袖长袍 ---------- */
  function quju(c) {
    var p = '';
    p += sil('M50 40 L42 30 L27 43 L14 88 L26 94 L31 64 L26 133 L74 133 L69 64 L74 94 L86 88 L73 43 L58 30 Z', c);
    /* 交领右衽：领缘呈 y 形 */
    p += ln('M50 40 L58 30', c, 2.2);
    p += ln('M50 40 L62 54 L62 62', c, 1.6);
    /* 曲裾：衣襟自右腋斜绕至左腰 */
    p += accent('M62 58 C50 66 40 72 32 84', c, 4, 0.5);
    p += ln('M62 58 C50 66 40 72 32 84', c, 1, 0.5);
    /* 腰带 */
    p += ln('M29 88 L71 88', c, 2.4);
    p += ln('M29 93 L71 93', c, 1, 0.5);
    /* 下摆开衩与褶皱 */
    p += ln('M50 93 L50 133', c, 0.9, 0.35);
    p += ln('M42 96 L36 133', c, 0.8, 0.3);
    p += ln('M58 96 L64 133', c, 0.8, 0.3);
    /* 袖形 */
    p += ln('M31 64 C26 68 22 76 20 86', c, 0.9, 0.45);
    p += ln('M69 64 C74 68 78 76 80 86', c, 0.9, 0.45);
    return wrap(p);
  }

  /* ---------- 2. 唐·齐胸襦裙：短襦 + 高腰长裙 + 披帛 ---------- */
  function ruqun(c) {
    var p = '';
    /* 长裙：裙腰束于胸上 */
    p += sil('M33 62 L67 62 L80 132 L20 132 Z', c);
    /* 短襦 */
    p += sil('M50 40 L43 32 L30 44 L23 66 L32 71 L35 58 L35 70 L65 70 L65 58 L68 71 L77 66 L70 44 L57 32 Z', c);
    /* 裙腰与褶 */
    p += ln('M33 62 L67 62', c, 2.2);
    p += ln('M33 67 L67 67', c, 0.9, 0.5);
    p += ln('M50 67 L50 132', c, 0.8, 0.28);
    p += ln('M42 67 L34 132', c, 0.8, 0.28);
    p += ln('M58 67 L66 132', c, 0.8, 0.28);
    p += ln('M46 67 L42 132', c, 0.7, 0.2);
    p += ln('M54 67 L58 132', c, 0.7, 0.2);
    /* 交领 */
    p += ln('M50 40 L57 32', c, 1.8);
    p += ln('M50 40 L45 52', c, 1.2, 0.6);
    /* 披帛：绕肩垂下、飘曳出裙外的长条帛巾 */
    p += accent('M31 47 C17 63 9 92 14 120', c, 2.6, 0.55);
    p += accent('M69 47 C83 63 91 92 86 120', c, 2.6, 0.55);
    p += ln('M32 50 C19 65 11 92 16 118', c, 0.7, 0.25);
    p += ln('M68 50 C81 65 89 92 84 118', c, 0.7, 0.25);
    return wrap(p);
  }

  /* ---------- 3. 宋·褙子：对襟直领，两腋开衩，长身直筒 ---------- */
  function beizi(c) {
    var p = '';
    p += sil('M50 42 L43 32 L30 40 L24 62 L24 128 L76 128 L76 62 L70 40 L57 32 Z', c);
    /* 直领与对襟 */
    p += ln('M50 42 L57 32', c, 1.8);
    p += ln('M50 42 L43 32', c, 1.8);
    p += ln('M50 42 L50 128', c, 1.4, 0.75);
    p += ln('M45 44 L45 62', c, 1.6);
    p += ln('M55 44 L55 62', c, 1.6);
    /* 两腋开衩 */
    p += ln('M24 74 L28 74', c, 1.4, 0.9);
    p += ln('M76 74 L72 74', c, 1.4, 0.9);
    p += ln('M24 74 L24 92', c, 0.9, 0.4);
    p += ln('M76 74 L76 92', c, 0.9, 0.4);
    /* 衣摆 */
    p += ln('M24 120 L76 120', c, 0.9, 0.3);
    return wrap(p);
  }

  /* ---------- 4. 明·马面裙：前后平幅裙门，两侧打褶 ---------- */
  function mamian(c) {
    var p = '';
    /* 裙腰 */
    p += '<path d="M34 34 L66 34 L66 44 L34 44 Z" fill="' + c.c + '" fill-opacity="0.3" stroke="' +
         c.line + '" stroke-width="1.5"/>';
    /* 裙身 */
    p += sil('M34 44 L66 44 L82 130 L18 130 Z', c);
    /* 前后两幅"裙门"：中间平展无褶的一幅 */
    p += ln('M41 46 L34 130', c, 1.5);
    p += ln('M59 46 L66 130', c, 1.5);
    p += accent('M41 50 L41 126', c, 6, 0.18);
    /* 两侧的褶 */
    var i, x;
    for (i = 0; i < 4; i++) {
      x = 34 + i * 2.2;
      p += ln('M' + x.toFixed(1) + ' 46 L' + (18 + i * 5.6).toFixed(1) + ' 130', c, 0.8, 0.45);
    }
    for (i = 0; i < 4; i++) {
      x = 66 - i * 2.2;
      p += ln('M' + x.toFixed(1) + ' 46 L' + (82 - i * 5.6).toFixed(1) + ' 130', c, 0.8, 0.45);
    }
    /* 腰头系带 */
    p += ln('M34 39 L28 46', c, 1.2, 0.7);
    p += ln('M66 39 L72 46', c, 1.2, 0.7);
    return wrap(p);
  }

  /* ---------- 5. 清·旗装：圆领大襟，四面开衩，长袍 ---------- */
  function qizhuang(c) {
    var p = '';
    p += sil('M50 38 L43 32 L29 41 L20 70 L31 76 L35 60 L35 128 L65 128 L65 60 L69 76 L80 70 L71 41 L57 32 Z', c);
    /* 圆领 */
    p += ln('M43 32 C46 38 54 38 57 32', c, 2);
    /* 大襟：自领口沿右襟弧下 */
    p += ln('M50 38 C58 42 63 50 65 62', c, 1.6);
    p += ln('M46 44 C40 50 37 56 36 62', c, 1.2, 0.55);
    /* 盘扣 */
    p += '<circle cx="50" cy="40" r="1.5" fill="' + c.line + '"/>';
    p += '<circle cx="57" cy="49" r="1.5" fill="' + c.line + '"/>';
    p += '<circle cx="62" cy="58" r="1.5" fill="' + c.line + '"/>';
    /* 四面开衩 */
    p += ln('M35 104 L35 128', c, 1.4);
    p += ln('M65 104 L65 128', c, 1.4);
    p += ln('M50 104 L50 128', c, 0.8, 0.25);
    /* 马蹄袖 */
    p += ln('M20 70 L31 76', c, 1.6);
    p += ln('M80 70 L69 76', c, 1.6);
    p += ln('M22 74 L33 80', c, 0.9, 0.5);
    p += ln('M78 74 L67 80', c, 0.9, 0.5);
    return wrap(p);
  }

  /* ---------- 6. 民国·旗袍：立领收腰，侧开衩 ---------- */
  function qipao(c) {
    var p = '';
    /* 立领 */
    p += '<path d="M44 25 L56 25 L56 34 L44 34 Z" fill="' + c.c + '" fill-opacity="0.32" stroke="' +
         c.line + '" stroke-width="1.5"/>';
    /* 衣身：合体收腰，裙摆微展 */
    p += sil('M44 34 L35 38 L27 54 L36 62 L40 56 L40 66 C37 78 36 88 38 100 L41 132 L59 132 L62 100 ' +
             'C64 88 63 78 60 66 L60 56 L64 62 L73 54 L65 38 L56 34 Z', c);
    /* 侧开衩 */
    p += ln('M57 108 L58 132', c, 1.5);
    p += ln('M58 132 L52 132', c, 1.2, 0.6);
    /* 大襟与盘扣 */
    p += ln('M50 34 C57 38 61 46 63 56', c, 1.3, 0.8);
    p += '<circle cx="50" cy="36" r="1.4" fill="' + c.line + '"/>';
    p += '<circle cx="56" cy="43" r="1.4" fill="' + c.line + '"/>';
    p += '<circle cx="60" cy="51" r="1.4" fill="' + c.line + '"/>';
    /* 开襟线（前中线） */
    p += ln('M50 34 L50 132', c, 0.6, 0.2);
    /* 腰线 */
    p += ln('M39 80 C46 84 54 84 61 80', c, 0.9, 0.35);
    return wrap(p);
  }

  function svgOf(id) {
    var c = CFG[id] || CFG.quju;
    switch (id) {
      case 'quju':     return quju(c);
      case 'ruqun':    return ruqun(c);
      case 'beizi':    return beizi(c);
      case 'mamian':   return mamian(c);
      case 'qizhuang': return qizhuang(c);
      case 'qipao':    return qipao(c);
      default:         return quju(c);
    }
  }

  /* 六件衣裳统一走本地图片；图片读不到时由 error 监听换回矢量版本 */
  function render(id) {
    var key = CFG[id] ? id : 'quju';
    return '<img class="gar-svg" data-gar="' + key + '" src="' + DIR + key + '.png"' +
           ' alt="" aria-hidden="true" draggable="false">';
  }

  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && t.dataset && t.dataset.gar) {
      t.outerHTML = svgOf(t.dataset.gar);
    }
  }, true);

  return { render: render, svgOf: svgOf, config: CFG };
})();