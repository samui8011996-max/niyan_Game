/* 泥研新年村共用：羊貓圖、商品圖、API、信箱記憶、擋右鍵
   地圖 /newyear/、喵神籤 /newyear/temple/、羊圈牧場 /newyear/sheep/ 都會載入這支 */
(function () {
  var NY = (window.NY = {});

  /* ===== 活動期間（台灣時間）：跟 lib/newyear.js 一致 ===== */
  NY.START = Date.UTC(2026, 11, 31, 16, 0, 0);   // 2027/1/1 00:00
  NY.END = Date.UTC(2027, 1, 20, 16, 0, 0);      // 2027/2/20 23:59 結束
  NY.started = function () { return Date.now() >= NY.START; };
  NY.closed = function () { return Date.now() >= NY.END; };
  NY.SHOP = 'https://www.niyan-cement.com/';

  /* ===== 來源追蹤：?src=linegift 之類，進地圖後一路帶到各遊戲 ===== */
  var qs = new URLSearchParams(location.search);
  var src = qs.get('src') || qs.get('utm_source') || '';
  try {
    if (src) sessionStorage.setItem('ny-src', src);
    else src = sessionStorage.getItem('ny-src') || '';
  } catch (e) {}
  NY.src = src.slice(0, 60);

  /* ===== 信箱：留過一次就記在這台裝置，下次不用再填 ===== */
  NY.getEmail = function () { try { return localStorage.getItem('ny-email') || ''; } catch (e) { return ''; } };
  NY.setEmail = function (v) { try { v ? localStorage.setItem('ny-email', v) : localStorage.removeItem('ny-email'); } catch (e) {} };
  NY.EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  NY.api = function (path, body) {
    return fetch(path, body ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    } : { cache: 'no-store' }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: '連線怪怪的，請再試一次' }; });
    }, function () { return { ok: false, error: '網路好像斷了，請再試一次' }; });
  };

  NY.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  // 手繪胖星星：實心=有、空心=沒有(跟雷雕印的詩籤同一顆)
  var STAR_D = 'M51.1 2.0 49.1 2.0 45.5 3.5 44.2 4.8 38.5 14.2 31.5 30.7 16.0 32.5 5.5 35.0 2.5 36.7 1.1 38.0 -0.0 40.3 -0.0 42.9 3.2 48.2 12.8 57.5 21.3 63.9 18.1 75.9 16.0 89.3 16.8 94.4 17.5 95.8 19.8 97.6 23.0 97.6 27.5 96.5 40.2 89.5 49.8 82.7 50.6 82.7 60.6 89.5 74.0 96.3 76.2 96.9 80.6 96.5 82.6 94.8 83.6 92.5 83.8 90.5 83.0 81.8 78.3 63.1 79.6 61.6 87.4 55.6 95.7 47.1 99.2 42.0 99.8 39.0 99.6 36.9 98.1 35.0 95.8 33.5 90.8 32.2 77.5 30.5 67.7 30.3 64.0 20.8 57.2 7.5 54.7 4.4Z';
  NY.stars = function (n) {
    var h = '';
    for (var i = 0; i < 5; i++) h += '<svg class="nstar" viewBox="-6 -6 112 112" aria-hidden="true"><path d="' + STAR_D + '" ' +
      (i < n ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round"') + '/></svg>';
    return '<span class="nstars" role="img" aria-label="' + n + ' 顆星">' + h + '</span>';
  };

  NY.copy = function (text, btn) {
    var done = function () { if (btn) { var t = btn.textContent; btn.textContent = '已複製'; setTimeout(function () { btn.textContent = t; }, 1500); } };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {});
    else { var i = document.createElement('input'); i.value = text; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); done(); } catch (e) {} i.remove(); }
  };

  /* ===== 整頁擋右鍵／長按／拖曳／選字，只留輸入欄位 ===== */
  var typing = function (el) { return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el.closest && el.closest('.selectable'))); };
  document.addEventListener('contextmenu', function (e) { if (!typing(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', function (e) { e.preventDefault(); });
  document.addEventListener('selectstart', function (e) { if (!typing(e.target)) e.preventDefault(); });

  /* ===== 羊貓：圓滾滾的羊毛身體＋貓臉＋小羊角，面向右 ===== */
  var SHEEP = {
    w: { body: '#FFFDF8', line: '#CDBFA9', face: '#F7EEDF', horn: '#C9A77E', leg: '#8B735C' },
    g: { body: '#BDB6AC', line: '#8D857A', face: '#E4DDD2', horn: '#8B6F52', leg: '#5E5247' },
    k: { body: '#EDC966', line: '#B48A2C', face: '#F8E6B0', horn: '#A8782A', leg: '#7A5A25' },
  };
  NY.sheepSVG = function (kind, opt) {
    var c = SHEEP[kind] || SHEEP.w;
    opt = opt || {};
    var legY = opt.legUp ? 92 : 96;
    var fluff = [[30, 58, 17], [46, 46, 18], [64, 44, 18], [78, 54, 15], [74, 72, 16], [56, 78, 17], [36, 76, 16], [24, 68, 13]]
      .map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '"/>'; }).join('');
    var sparkle = kind === 'k'
      ? '<g fill="#FFF6D6"><path d="M18 30l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M96 12l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z"/></g>' : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 110">' +
      // 腳
      '<g fill="' + c.leg + '"><rect x="32" y="80" width="8" height="' + (legY - 80) + '" rx="4"/><rect x="62" y="80" width="8" height="' + (legY - 80 + (opt.legUp ? 4 : 0)) + '" rx="4"/></g>' +
      // 尾巴
      '<circle cx="13" cy="56" r="8" fill="' + c.body + '" stroke="' + c.line + '" stroke-width="2.5"/>' +
      // 羊毛身體：先描邊再填色，接縫就不會有線
      '<g fill="' + c.line + '" stroke="' + c.line + '" stroke-width="5">' + fluff + '</g>' +
      '<g fill="' + c.body + '">' + fluff + '</g>' +
      // 貓耳
      '<path d="M78 30 L80 8 L94 22 Z" fill="' + c.face + '" stroke="' + c.line + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M100 22 L112 6 L114 30 Z" fill="' + c.face + '" stroke="' + c.line + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M82 25 L83 14 L90 21 Z M104 22 L111 13 L111 26 Z" fill="#EBB7A8"/>' +
      // 頭
      '<ellipse cx="96" cy="44" rx="21" ry="19" fill="' + c.face + '" stroke="' + c.line + '" stroke-width="2.5"/>' +
      // 頭頂一撮羊毛
      '<g fill="' + c.body + '" stroke="' + c.line + '" stroke-width="2"><circle cx="90" cy="27" r="6"/><circle cx="99" cy="25" r="6"/></g>' +
      // 捲捲羊角
      '<path d="M78 40 c-9 -2 -12 8 -6 11 c4 2 7 -2 5 -5" fill="none" stroke="' + c.horn + '" stroke-width="4" stroke-linecap="round"/>' +
      // 眼睛、腮紅、鼻子、嘴、鬍鬚
      '<g fill="#3E342C"><ellipse cx="92" cy="43" rx="2.6" ry="3.2"/><ellipse cx="107" cy="43" rx="2.6" ry="3.2"/></g>' +
      '<g fill="#F0A595" opacity=".55"><ellipse cx="87" cy="51" rx="4" ry="2.5"/><ellipse cx="112" cy="51" rx="3.5" ry="2.5"/></g>' +
      '<path d="M98 49 l3 0 l-1.5 2 z" fill="#D9776A"/>' +
      '<path d="M96.5 53 q3 3 6 0" fill="none" stroke="#3E342C" stroke-width="1.5" stroke-linecap="round"/>' +
      '<g stroke="' + c.line + '" stroke-width="1.2" stroke-linecap="round"><path d="M112 52 l9 -2 M112 55 l9 1"/></g>' +
      sparkle +
      '</svg>';
  };

  /* ===== 混進羊群的泥研製所商品（不能跳）。名單待會議確認，改這裡就好
     look: true = 外型像羊貓，後期才出現，增加難度；url 換成商品頁網址 ===== */
  /* 混進羊群的商品：六色招財貓（金運／招福）＋六色圓滾滾雙手貓。圖在 assets/newyear/luckycat-款式-顏色.svg
     url 是官網各顏色的商品頁 */
  var COLORS = [['pink', '戀愛粉'], ['yellow', '招財黃'], ['black', '炭錢黑'], ['white', '純淨白'], ['grey', '清水灰'], ['green', '健康綠']];
  var STYLES = [['jin', '胖胖招財貓・金運'], ['fu', '胖胖招財貓・招福'], ['round', '圓滾滾幸運貓']];
  NY.PRODUCTS = [];
  STYLES.forEach(function (st) {
    COLORS.forEach(function (c) {
      NY.PRODUCTS.push({ id: st[0] + '-' + c[0], color: c[0], name: st[1] + '｜' + c[1],
        url: NY.SHOP + 'products/' + encodeURIComponent('【開運送禮】' + (st[0] === 'round' ? '圓滾滾幸運貓' : '胖胖招財招福貓') + '－' + c[1]) });   // 官網各顏色商品頁（金運、招福同一頁選款式）
    });
  });
  var cat = function (body, line, extra) {   // 胖胖貓系列共用的貓身體（沒有羊毛、沒有角）
    return '<ellipse cx="60" cy="68" rx="36" ry="32" fill="' + body + '" stroke="' + line + '" stroke-width="2.5"/>' +
      '<path d="M32 46 L30 18 L50 36 Z M88 46 L90 18 L70 36 Z" fill="' + body + '" stroke="' + line + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<g fill="#3E342C"><ellipse cx="48" cy="60" rx="3" ry="3.6"/><ellipse cx="72" cy="60" rx="3" ry="3.6"/></g>' +
      '<path d="M58 67 l4 0 l-2 2.5 z" fill="#D9776A"/>' +
      '<g fill="#F0A595" opacity=".5"><ellipse cx="40" cy="70" rx="5" ry="3"/><ellipse cx="80" cy="70" rx="5" ry="3"/></g>' + (extra || '');
  };
  var PRODUCT_SVG = {
    fatcat: cat('#FFFDF8', '#BCA17F',
      '<ellipse cx="94" cy="44" rx="8" ry="11" fill="#FFFDF8" stroke="#BCA17F" stroke-width="2.5"/>' +
      '<rect x="44" y="80" width="32" height="14" rx="4" fill="#C9A15B"/><text x="60" y="91" font-size="11" text-anchor="middle" fill="#fff" font-weight="700">招福</text>'),
    roundcat: '<circle cx="60" cy="62" r="40" fill="#F6E7C1" stroke="#BCA17F" stroke-width="2.5"/>' +
      '<path d="M30 40 L28 14 L48 30 Z M90 40 L92 14 L72 30 Z" fill="#F6E7C1" stroke="#BCA17F" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<g stroke="#3E342C" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="M42 58 q5 -5 10 0 M68 58 q5 -5 10 0"/></g>' +
      '<path d="M58 66 l4 0 l-2 2.5 z" fill="#D9776A"/><g fill="#F0A595" opacity=".55"><ellipse cx="38" cy="70" rx="6" ry="3.5"/><ellipse cx="82" cy="70" rx="6" ry="3.5"/></g>',
    zodiac: cat('#D9D3E8', '#8E86A8', '<path d="M60 84 l3 6 6.5 1 -4.7 4.5 1.1 6.5 -5.9 -3 -5.9 3 1.1 -6.5 -4.7 -4.5 6.5 -1z" fill="#C9A15B"/>'),
    globe: '<rect x="28" y="88" width="64" height="14" rx="4" fill="#8B603A"/>' +
      '<circle cx="60" cy="54" r="38" fill="#EAF2F2" fill-opacity=".7" stroke="#9FB8B8" stroke-width="2.5"/>' +
      '<path d="M60 86 V58" stroke="#4F7A5A" stroke-width="3"/><path d="M60 72 q-10 -4 -12 -12 q10 2 12 12z M60 68 q10 -4 12 -12 q-10 2 -12 12z" fill="#4F7A5A"/>' +
      '<g fill="#E08C9A"><circle cx="60" cy="48" r="9"/><circle cx="52" cy="54" r="7"/><circle cx="68" cy="54" r="7"/></g><circle cx="60" cy="51" r="4" fill="#C9586E"/>' +
      '<path d="M36 40 q6 -14 20 -18" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>',
    oil: '<rect x="50" y="8" width="20" height="18" rx="4" fill="#3E342C"/><rect x="54" y="2" width="12" height="10" rx="5" fill="#5E5247"/>' +
      '<path d="M44 30 h32 q6 0 6 6 v58 q0 8 -8 8 h-28 q-8 0 -8 -8 v-58 q0 -6 6 -6z" fill="#A86A2C" stroke="#7A4A1A" stroke-width="2.5"/>' +
      '<rect x="44" y="50" width="32" height="30" rx="3" fill="#EFEDE9"/><text x="60" y="69" font-size="11" text-anchor="middle" fill="#8B603A" font-weight="700">精油</text>',
    tetra: '<g fill="#A9A49C" stroke="#757575" stroke-width="2.5" stroke-linejoin="round">' +
      '<path d="M52 56 L20 98 L36 102 L62 64 Z"/><path d="M68 56 L100 98 L84 102 L58 64 Z"/><path d="M50 60 L46 10 L62 8 L68 58 Z"/></g>' +
      '<circle cx="60" cy="60" r="14" fill="#BDB8B0" stroke="#757575" stroke-width="2.5"/>',
  };
  NY.productSVG = function (id) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 110">' + (PRODUCT_SVG[id] || PRODUCT_SVG.tetra) + '</svg>';
  };

  /* 直接開檔案（file://）時，資料夾連結補上 index.html，才能在本機互相切換 */
  if (location.protocol === 'file:') {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var u = new URL(a.href);
      if (u.protocol === 'file:' && /\/$/.test(u.pathname)) { u.pathname += 'index.html'; a.href = u.href; }
    }, true);
  }

  /* 羊貓插圖（白／灰／金），放在 /assets/newyear/ */
  // 以 common.js 的位置算圖檔路徑：網站上、直接開檔案都找得到
  var ASSET = (function () {
    var me = document.currentScript && document.currentScript.src;
    try { return new URL('../assets/newyear/', me || location.href).href; } catch (e) { return '/assets/newyear/'; }
  })();
  NY.assetURL = function (name) { return ASSET + name; };
  /* 籤等字（描好的 SVG，用 mask 上色 → 跟著 CSS color 變色）。zh=true 只有中文、沒有英文那行 */
  // [檔名, 寬, 含英文的高, 只有中文的高]（= 各 SVG 的 viewBox）
  var GRADE_SVG = { '小吉': ['xiaoji', 346, 227, 176], '吉': ['ji', 163, 228, 177], '中吉': ['zhongji', 338, 226, 178],
    '大吉': ['daji', 338, 227, 176], '超吉': ['chaoji', 355, 227, 177] };
  /* 金運招財貓，硬幣上寫籤等（grade-cat-*.svg） */
  NY.gradeCatHTML = function (name) {
    var g = GRADE_SVG[name]; if (!g) return String(name || '');
    return '<img src="' + ASSET + 'grade-cat-' + g[0] + '.svg" alt="' + name + '">';
  };
  NY.gradeHTML = function (name, zh) {
    var g = GRADE_SVG[name]; if (!g) return String(name || '');
    var url = ASSET + 'grade-' + g[0] + (zh ? '-zh' : '') + '.svg', h = zh ? g[3] : g[2];
    return '<span class="gsvg" role="img" aria-label="' + name + '" style="aspect-ratio:' + g[1] + '/' + h +
      ';-webkit-mask-image:url(' + url + ');mask-image:url(' + url + ')"></span>';
  };
  NY.productURL = function (id) { return ASSET + 'luckycat-' + id + '.svg'; };
  NY.sheepURL = function (kind) {
    return ASSET + 'sheepcat-' + ({ w: 'w', g: 'grey', k: 'gold' }[kind] || 'w') + '.svg';
  };
  NY.urlImage = function (src) { var im = new Image(); im.src = src; return im; };

  /* SVG 字串 → Image（canvas 用） */
  NY.svgImage = function (svg) {
    var im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return im;
  };
})();
