/* ============================================================
   Hero: a particle illustration.
   Every visible mark is a dot. Two small tone maps say how dense
   the dots are (img/opt/hero-tones.webp or hero-ink.webp, and hero-robin.webp); they are
   read as data and never shown.
   Two layers: the scene, and the robin on its own canvas.
   The still drawing always comes first. If motion is welcome, a small
   WebGL layer takes over: the loose dots shift, and the grass bends as
   real curves behind a printing screen that stands still.
   ============================================================ */
(() => {
  'use strict';
  const scene = document.querySelector('[data-particles]');
  if (!scene) return;

  // the composition was drawn at 1440 x 900; everything below is in those units
  const FIG = { x: 136, y: 382.7, s: .618, tx: 1040, ty: 235, w: 836, h: 565, cx: 1066 };
  /* on wide screens the picture is framed the way a phone frames it: the figure a little larger, and the land close around it only.
     hush: how much of the grass stands at x, with a few loose blades wandering on to the left; whole: how short a blade may get where the grass thins out;
     more: extra blades around the figure; crown: how much tone the light rim of the hair gets; mist: how dense the hill is, thinning out on every side */
  const WIDE = {
    size: 1.2, more: .14, whole: .5, crown: .64,
    hush: x => Math.max(st(640, 910, x) * (1 - st(1260, 1400, x)), .3 * st(390, 640, x) * (1 - st(900, 1000, x))),
    mist: (x, y) => {
      const wx = x + (noise(x * .013 + 3, y * .016 + 51) - .5) * 150, d = y - (808 - 78 * Math.exp(-Math.pow((x - 960) / (x < 960 ? 300 : 360), 2))) + (noise(x * .02 + 9, y * .02 + 61) - .5) * 44;
      return .15 * Math.pow(st(-46, 84, d), 1.8) * Math.exp(-Math.pow(Math.max(0, d) / 120, 2)) * Math.pow(st(560, 960, wx), 1.8) * Math.pow(1 - st(1090, 1400, wx), 1.5) * (.65 + .7 * noise(x * .024, y * .03 + 71));
    },
  };
  const scatter = (q, r) => { const v = Math.sin(q * 12.9898 + r * 78.233) * 43758.5453; return v - Math.floor(v); };
  /* the light rim of the hair, from the nape over the crown to the forehead, softened on both sides */
  const RIM = [956, 635, 953, 618, 957, 596, 962, 580, 973, 564, 987, 553, 1005, 546, 1022, 544, 1040, 548, 1056, 554, 1068, 561, 1077, 568, 1066, 569, 1048, 561, 1032, 553, 1015, 552, 999, 558, 985, 569, 973, 584, 966, 600, 963, 618, 966, 638];
  const crownMap = () => {
    const k = 3, X = 935, Y = 530, c = canvas(170 * k, 130 * k), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.scale(k, k); g.translate(-X, -Y); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineJoin = 'round'; g.filter = `blur(${2.2 * k}px)`;
    g.beginPath(); for (let i = 0; i < RIM.length; i += 2) g.lineTo(RIM[i], RIM[i + 1]); g.closePath(); g.fill(); g.stroke();
    const px = grey(c); return (x, y) => { const i = (x - X) * k | 0, j = (y - Y) * k | 0; return i < 0 || j < 0 || i >= c.width || j >= c.height ? 0 : px[j * c.width + i]; };
  };
  const BIRD = { x: 1213, y: 701.6, s: .1896, w: 240, h: 203, fx: 101.1, fy: 183.8 };
  const TOP = 520;                                              // nothing is drawn above this line
  const LOOKS = {
    dark: { dot: [243, 238, 227], paper: '#07131a', tile: 0, ink: false },
    // one solid ink on paper: every dot the same size and fully opaque, only their number makes the tone
    cobalt: { dot: [25, 53, 155], paper: '#fafafa', tile: 2, ink: true },
    forest: { dot: [8, 99, 77], paper: '#fafaf8', tile: 2, ink: true },
    black: { dot: [23, 23, 23], paper: '#fafaf8', tile: 2, ink: true },
  };

  /* where the robin comes from, where it lives and where its short trip goes. Any spot can be a start, a home or a trip:
     x and y are the place of its feet in the units of the drawing (1440 x 900); air means it only passes there, outside the picture.
     A spot inside the picture, such as branch: { x: 1330, y: 520 }, is a perch: it lands, sits and leaves from there.
     wander: false keeps it at home (locally: ?wander=off, or ?wander=soon to see the hop and the trip right away). The seconds only count while the hero is in view and playing */
  const ROBIN = {
    spots: { laptop: { x: BIRD.x, y: BIRD.y }, sky: { x: 'right', y: 470, air: true } },
    start: 'sky', home: 'laptop', trip: 'sky',
    wander: document.body.dataset.wander !== 'off', soon: document.body.dataset.wander === 'soon', wanderAfter: [35, 60], wanderAgain: [120, 240], away: [2.5, 6],
  };

  /* how strongly each part answers to the cursor, 1 is loose dust. The areas are outlines in the units of the drawing, and flow into each other */
  const GIVE = { dust: 1, grass: .85, dunes: .7, clothing: .5, hair: .4, hands: .22, face: .17, laptop: .12, details: .06 };
  const AREAS = [
    ['clothing', 850, 905, 862, 800, 878, 735, 915, 680, 950, 636, 1000, 664, 1022, 690, 1030, 790, 1200, 800, 1250, 860, 1290, 905],
    ['hands', 1020, 772, 1120, 748, 1175, 762, 1184, 798, 1130, 814, 1060, 836, 960, 840, 955, 826, 1015, 800],
    ['laptop', 1158, 782, 1190, 698, 1246, 688, 1206, 796],
    ['hair', 942, 640, 940, 590, 968, 548, 1010, 528, 1060, 530, 1092, 566, 1096, 628, 1070, 640, 1010, 664, 985, 652],
    ['face', 990, 640, 1002, 626, 1002, 596, 1019, 594, 1023, 618, 1034, 605, 1052, 598, 1069, 591, 1069, 626, 1104, 632, 1104, 684, 1002, 684],
    ['details', 1042, 604, 1056, 599, 1070, 603, 1073, 624, 1078, 634, 1078, 652, 1064, 662, 1040, 660, 1038, 648, 1050, 640, 1052, 628, 1042, 622],
  ];
  const zones = () => {
    const X = 830, Y = 510, w = 480, h = 400, c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    const tone = v => { v = Math.round(v * 255); return `rgb(${v},${v},${v})`; };
    g.fillStyle = tone(GIVE.dunes); g.fillRect(0, 0, w, h);
    for (const [name, ...p] of AREAS) { g.fillStyle = tone(GIVE[name]); g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i] - X, p[i + 1] - Y); g.fill(); }
    let a = grey(c), b = new Float32Array(a.length);
    for (let n = 0; n < 3; n++) for (const [d, e, o, q] of [[1, w, w, h], [w, 1, h, w]]) {             // softened three times in both directions: no hard edges
      const s = 3; for (let j = 0; j < q; j++) for (let i = 0; i < o; i++) { let t = 0; for (let k = -s; k <= s; k++) t += a[cl(i + k, 0, o - 1) * d + j * e]; b[i * d + j * e] = t / (s * 2 + 1); }
      [a, b] = [b, a];
    }
    return (x, y) => { x -= X; y -= Y; return x < 0 || y < 0 || x >= w || y >= h ? GIVE.dunes : a[(y | 0) * w + (x | 0)]; };
  };

  const look = LOOKS[document.body.dataset.look || scene.dataset.look] || LOOKS.dark;

  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const st = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const mix = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + (b - a) * Math.random();
  let seed = 7;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R();
  const lattice = new Float32Array(65536);                      // random values on whole numbers from -64 to 191
  for (let i = 0; i < 65536; i++) { const v = Math.sin(((i >> 8) - 64) * 127.1 + ((i & 255) - 64) * 311.7) * 43758.5453; lattice[i] = v - Math.floor(v); }
  const hash = (x, y) => lattice[((x + 64) & 255) << 8 | ((y + 64) & 255)];
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j;
    f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g;
  };
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];

  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const load = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const grey = c => {
    const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, o = new Float32Array(c.width * c.height);
    for (let i = 0; i < o.length; i++) o[i] = d[i * 4] / 255;
    return o;
  };

  /* tone grid in, dots out: ordered dither carried by error diffusion */
  function* print(cols, rows, tone, bayer, rnd, put) {              // hands back after every row, so a big drawing can be spread over time
    const T = new Float32Array(cols * rows), e = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) { for (let q = 0; q < cols; q++) { const t = tone(q, r); e[r * cols + q] = T[r * cols + q] = t < .012 ? 0 : Math.min(t, 1); } yield; }
    for (let r = 0; r < rows; r++) { yield; for (let k = 0; k < cols; k++) {
      const d = r % 2 ? -1 : 1, q = d > 0 ? k : cols - 1 - k, i = r * cols + q, t = T[i];
      if (!t) continue;
      const on = e[i] > .5 + ((BAYER[(r % 8) * 8 + q % 8] + .5) / 64 - .5) * bayer * (1 - st(.55, .92, t)) + (R() - .5) * rnd, z = e[i] - (on ? 1 : 0);
      if (q + d >= 0 && q + d < cols) e[i + d] += z * .4375;
      if (r + 1 < rows) {
        e[i + cols] += z * .3125;
        if (q - d >= 0 && q - d < cols) e[i + cols - d] += z * .1875;
        if (q + d >= 0 && q + d < cols) e[i + cols + d] += z * .0625;
      }
      if (on) put(q, r, t);
    } }
  }
  const dither = (...a) => { for (const _ of print(...a)); };

  /* round, anti-aliased dots written straight into the pixels */
  function painter(c, rgb) {
    const w = c.width, h = c.height, a = new Float32Array(w * h);
    return {
      dot(x, y, r, al) {
        for (let j = Math.max(0, Math.floor(y - r - 1)); j <= Math.min(h - 1, y + r + 1); j++) for (let i = Math.max(0, Math.floor(x - r - 1)); i <= Math.min(w - 1, x + r + 1); i++) {
          const e = i + .5 - x, f = j + .5 - y, v = cl(r + .5 - Math.sqrt(e * e + f * f)) * al, k = j * w + i;
          if (v > a[k]) a[k] = v;
        }
      },
      square(x, y, s) {
        for (let j = Math.max(0, y); j < Math.min(h, y + s); j++) for (let i = Math.max(0, x); i < Math.min(w, x + s); i++) a[j * w + i] = 1;
      },
      flush() {
        const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
        for (let i = 0; i < a.length; i++) if (a[i]) { d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = cl(a[i]) * 255; }
        return im;
      },
    };
  }

  /* every loose dot, kept for the motion layer:
     x, y | sand | random per dot | how much the wind moves it | how much the cursor moves it | radius or size, alpha */
  const STRIDE = 8;
  let store = new Float32Array(0), count = 0;
  const keep = (x, y, bend, phase, edge, give, r, al) => {
    if ((count + 1) * STRIDE > store.length) { const n = new Float32Array(Math.max(262144, store.length * 2)); n.set(store); store = n; }
    store.set([x, y, bend, phase, edge, give, r, al], count++ * STRIDE);
  };

  /* dunes, far to near: a long windward side, a shorter lee side, one winding ridge between light and shadow */
  const DUNES = [
    { x: 818, y: 652, h: 84, l: 470, r: 230, k: .8, w: 9, a: .17, al: .34, W: 330, D: 88 },
    { x: 1330, y: 708, h: 44, l: 210, r: 260, k: 1, w: 6, a: .15, al: .32, W: 170, D: 44 },
    { x: 498, y: 702, h: 104, l: 350, r: 430, k: 1.9, w: 24, a: .27, al: .5, W: 280, D: 112 },
    { x: 700, y: 788, h: 62, l: 520, r: 460, k: 2.7, w: 28, a: .35, al: .66, W: 330, D: 82 },
  ];
  const crest = (m, n, x) => {
    const left = x < m.x, u = Math.abs(x - m.x) / (left ? m.l : m.r);
    return m.y + m.h * (1 - (left ? Math.exp(-Math.pow(u, 1.65) * 1.5) : Math.exp(-Math.pow(u, 1.25) * 1.7))) + (noise(x * .0062 + n * 7, n + .5) - .5) * 20 * st(0, .35, u) + (noise(x * .024 + n * 3, n + 4) - .5) * 3.5;
  };
  function land(x, y, ink, tops) {
    let t = 0, al = 0, near = 0;
    for (let n = 0; n < DUNES.length; n++) {
      const m = DUNES[n], d = y - tops[n]; if (d < 0) continue;
      const u = Math.abs(x - m.x) / (x < m.x ? m.l : m.r);
      const dy = Math.max(0, y - m.y), rx = m.x + m.k * dy + Math.sin(dy * .052 + n * 1.3) * m.w * st(4, 46, dy) + (noise(dy * .045, n + 9) - .5) * m.w, s = rx - x, lit = st(-26, 10, s);
      const slope = .2 + .8 * Math.exp(-Math.max(s, 0) / m.W * 1.5), haze = Math.exp(-Math.pow(d / m.D, 1.5)), wind = .8 + .4 * noise(x * .008 + dy * .05 + n, dy * .12 - x * .012);
      t = ink   // on paper the light is the paper itself, so the lee side is what gets drawn
        ? m.a * haze * ((1 - lit) * 1.15 * Math.exp(-Math.max(-s, 0) / m.W * 1.7) + lit * (.1 + .62 * st(40, 330, s)) * wind) + (d < 1.6 ? m.a * 1.05 * Math.exp(-u * 1.2) : 0)
        : m.a * haze * (lit * slope * wind + (1 - lit) * .05) + (d < 1.6 ? m.a * .6 * Math.exp(-u * 1.5) : 0);
      al = m.al; near = n;
    }
    return { t, al, near };
  }

  /* grass: one wind, loose clumps, the whole width. Painted as grey strokes off screen, then read as tone */
  function grass(x0, x1, y0, u, pauseX, open) {
    const k = 2 * u, c = canvas(Math.ceil((x1 - x0) * k), Math.ceil((900 - y0) * k)), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.lineCap = 'round';
    const list = [], wave = x => noise(x * .0046 + 3, 1.7) * .75 + noise(x * .015, 8) * .25;
    for (let i = 0, n = Math.round(900 * (x1 - x0 + 90) / 1530); i < n; i++) {
      const x = rr(x0 - 30, x1 + 60), near = Math.exp(-Math.pow((x - FIG.cx) / 360, 2)), clump = st(.32, .72, noise(x * .0135, 4.2));
      if (R() > .13 + near * (.3 + (open?.more || 0)) + clump * .34 + (x < 260 || x > 1300 ? .12 : 0)) continue;
      const stand = open ? open.hush(x) : 1; if (stand < 1 && hash(i, 17) > stand + .12 * st(.02, .1, stand)) continue;
      const wv = wave(x), tall = R() < .06, off = st(60, 150, Math.abs(x - pauseX + 14));
      const h = (rr(12, 40) + near * 22 * R() + clump * 24) * (tall ? 1.5 : 1) * (.62 + .38 * off) * (.35 + .65 * Math.max(stand, open?.whole || 0)), lean = h * (mix(.18, .8, wv) + rr(-.2, .2)), y = rr(872, 926);
      const br = (rr(.2, .52) + (tall ? .16 : 0)) * mix(.65, 1.25, wv) * (.6 + near * .35 + clump * .2) * (.85 + .15 * off) * (.42 + .58 * Math.sqrt(stand));
      list.push(x, y, lean, h, br, (y - 872) / 54);
      const cx = x - lean * .02, cy = y - h * .8, ex = x - lean, ey = y - h * (1 - .2 * lean / h);
      const at = t => [((1 - t) * (1 - t) * x + 2 * t * (1 - t) * cx + t * t * ex - x0) * k, ((1 - t) * (1 - t) * y + 2 * t * (1 - t) * cy + t * t * ey - y0) * k];
      for (let s = 1, a = at(0); s <= 7; s++) {
        const b = at(s / 7), v = Math.round(cl(br * (.3 + s / 7 * .9)) * 255);
        g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = (s < 6 ? 2.9 : 2.1) * u; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); a = b;
      }
    }
    const px = grey(c), W = c.width, H = c.height;
    const read = (x, y, s) => {
      let q = 0, n = 0;
      for (let j = Math.floor((y - y0) * k); j < (y - y0 + s) * k; j++) for (let i = Math.floor((x - x0) * k); i < (x - x0 + s) * k; i++) { if (i < 0 || j < 0 || i >= W || j >= H) continue; q += px[j * W + i]; n++; }
      return n ? q / n : 0;
    };
    read.list = list;
    return read;
  }

  const STALE = {};                                               // a resize started a newer drawing
  let run = 0, redraw = () => {};
  const breathe = () => new Promise(r => setTimeout(r));          // keeps the page responsive between passes
  async function draw(tones, birdImg) {
    const mine = ++run; count = 0; life?.end(); life = null;
    const slow = async (...a) => { let t = performance.now(); for (const _ of print(...a)) if (performance.now() - t > 14) { await breathe(); if (mine !== run) throw STALE; t = performance.now(); } };
    const W = scene.offsetWidth, H = scene.offsetHeight, dpr = Math.min(devicePixelRatio || 1, 3);
    // where the two buttons rest, whatever the scroll or reveal is doing to them
    const rect = s => {
      const e = document.querySelector(s); if (!e || !e.offsetWidth) return null;
      let x = e.offsetWidth / 2, y = e.offsetHeight / 2;
      for (let n = e; n && !n.matches('.hero'); n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      return { x, y, w: e.offsetWidth, h: e.offsetHeight };
    };
    const pause = rect('.hero .motion-btn'), cta = rect('.hero .btn'), tall = W <= H, open = tall ? null : WIDE;
    // the figure keeps its share of the height; on narrow screens the width decides, and it never reaches the button
    const u = Math.max(.5, Math.min(H / 900, W / 440, tall && cta ? (H - cta.y - cta.h / 2 - 16) / 361 : 9)) * (open ? open.size : 1);
    const cx = tall ? Math.max(W - 374 * u, W / 2) : Math.min(W - 374 * u, pause ? pause.x - 297 * u : W);
    const dx = sx => (sx - cx) / u + FIG.cx, dy = sy => 900 - (H - sy) / u;
    const wide = W / u > 1440, landX = sx => wide ? sx / W * 1440 : dx(sx);
    const top = Math.max(0, Math.floor(H - (900 - TOP) * u)), h = H - top;
    const calm = (sx, sy) => pause ? st(34, 92, Math.hypot((sx - pause.x) * .9, sy - pause.y)) : 1;
    const clear = (sx, sy) => cta ? st(.9, 2.3, Math.hypot((sx - cta.x) / (cta.w / 2 + 26), (sy - cta.y) / (cta.h / 2 + 18))) : 1;

    const map = (tile, X, Y) => {
      X = (X - FIG.x) / FIG.s - FIG.tx; Y = (Y - FIG.y) / FIG.s - FIG.ty;
      if (X < 0 || Y < 0 || X >= FIG.w - 1 || Y >= FIG.h - 1) return 0;
      const i = X | 0, j = Y | 0, f = X - i, g = Y - j, k = (tile * FIG.h + j) * FIG.w + i, m = tones;
      return (m[k] * (1 - f) + m[k + 1] * f) * (1 - g) + (m[k + FIG.w] * (1 - f) + m[k + FIG.w + 1] * f) * g;
    };
    /* the tone of the figure. In the rim of the hair the gaps between the curls fill up, the curls themselves keep their shape */
    const rim = open ? crownMap() : null;
    const body = (X, Y) => { const t = map(look.tile, X, Y); if (!rim) return t; const w = rim(X, Y); return w < .02 ? t : t + (1 - t) * w * open.crown * (.55 + .45 * st(0, .35, t)); };
    seed = 7;
    const blade = grass(dx(0), dx(W), 740, u, pause ? dx(pause.x) : 1e4, open && cta ? { ...open, hush: x => open.hush(x) * st(30, 150, x - dx(cta.x + cta.w / 2)) } : open);      // the loose blades keep clear of the button
    const out = canvas(Math.round(W * dpr), Math.round(h * dpr)), p = painter(out, look.dot);
    const pitch = css => Math.max(2, Math.round(css * dpr * 2) / 2);     // whole or half device pixels: an even grid on every screen
    const grain = Math.max(1, Math.round(dpr));   // ink: one dot size on one grid, whole pixels only
    const srcY = Y => (Y - FIG.y) / FIG.s;
    const foot = look.ink ? sy => 1 - st(H - 22, H - 2, sy) : () => 1;    // on paper the drawing ends softly
    const G = (X, Y, s, m) => Y < 740 ? 0 : Math.pow(blade(X, Y, s) * (look.ink ? 1.7 : 1.3), 1.05) * (1 - m * (1 - st(742, 792, srcY(Y) + noise(X * .03, 1) * 26)));

    /* how a dot may move, from where it sits: the wind stirs only the back and the curls a little, the cursor reaches everything in its own measure */
    const give = zones();
    const traits = (X, Y, m, q, r) => {
      const ax = (X - FIG.x) / FIG.s, ay = (Y - FIG.y) / FIG.s, h = hash(q * 7 + r, r * 3 + q);
      const back = ay > 440 ? 1 - st(1330, 1400, ax) : 1 - st(1440, 1480, ax);
      const g = give(X, Y); if (back <= 0 || ay > 780) return [0, h, 0, g];
      if (m < .5) return [0, h, ay < 470 ? 1 : 0, g];
      const near = list => 1 - list.reduce((n, d) => n + Math.min(map(look.tile + 1, X - d * FIG.s, Y), ay < 400 ? map(look.tile + 1, X, Y - d * FIG.s) : 1), 0) / list.length;
      return [0, h, near([3, 8, 14]) * back, g];
    };

    const wp = look.ink ? grain : pitch(1.5), ws = wp / dpr / u, wc = Math.ceil(out.width / wp), wr = Math.ceil(out.height / wp);
    const tops = Array.from({ length: wc }, (_, q) => DUNES.map((m, n) => crest(m, n, landX(q * wp / dpr)))), sand = [];

    /* all dots, back to front. The still drawing has its grass printed in; for motion the grass is left out, because that is drawn live */
    async function layers(still) {
      const ink = (x, y, s, tr) => { if (still) p.square(x, y, s); else keep(x + s / 2, y + s / 2, ...tr(), s, 1); };
      const soft = (x, y, r, al, tr) => { if (still) p.dot(x, y, r, al); else keep(x, y, ...tr(), r, al); };
      const field = still ? G : () => 0;

      /* the person */
      const fp = look.ink ? grain : pitch(1.25), fs = fp / dpr / u, x0 = Math.max(0, Math.floor((cx + (770 - FIG.cx) * u) * dpr)), cols = Math.ceil(Math.min(out.width - x0, 530 * u * dpr) / fp), rows = Math.ceil(out.height / fp);
      await slow(cols, rows, (q, r) => {
        const sx = (x0 + q * fp) / dpr, sy = top + r * fp / dpr, X = dx(sx) + fs / 2, Y = dy(sy) + fs / 2, m = map(look.tile + 1, X, Y);
        return m < .5 ? 0 : Math.max(body(X, Y), field(X, Y, fs, m)) * foot(sy);
      }, look.ink ? .8 : .42, look.ink ? 0 : .05, (q, r, t) => {
        const mx = dx((x0 + q * fp) / dpr) + fs / 2, my = dy(top + r * fp / dpr) + fs / 2, tr = () => traits(mx, my, 1, q, r);
        if (look.ink) return ink(x0 + q * fp, r * fp, grain, tr);
        let x = x0 + (q + .5) * fp, y = (r + .5) * fp, al = .76 + t * .26;
        const X = dx(x / dpr), Y = dy(top + y / dpr), Z = srcY(Y);
        if (Z > 470 && Z < 700 && map(look.tile + 1, X - 13, Y) < .4 && R() < .05) {   // the back of the shirt gives a little to the wind
          const l = Math.pow(R(), 1.8); x -= l * 92 * u * dpr; y += (-l * 22 + (noise(X * .03, Y * .03) - .5) * 26 * l) * u * dpr; al *= 1 - l * .7;
        }
        soft(x, y, fp * .784 * (.86 + t * .2) / 2, al, tr);
      });

      /* grass, then dunes, on a slightly wider grid */
      const g0 = new Float32Array(wc * wr);
      await slow(wc, wr, (q, r) => {
        const sx = q * wp / dpr, sy = top + r * wp / dpr, X = dx(sx), Y = dy(sy), m = map(look.tile + 1, X + ws / 2, Y + ws / 2);
        if (m >= .5) return 0;
        const own = body(X + ws / 2, Y + ws / 2);
        return (g0[r * wc + q] = Math.max(own * (look.ink ? 1 : calm(sx, sy) * .8), field(X, Y, ws, m))) * foot(sy);
      }, look.ink ? .7 : .42, look.ink ? 0 : .06, (q, r, t) => {
        const tr = () => traits(dx(q * wp / dpr), dy(top + r * wp / dpr), 0, q, r);
        if (look.ink) ink(q * wp, r * wp, grain, tr); else soft((q + .5) * wp, (r + .5) * wp, wp * .733 * (.86 + t * .2) / 2, .78 + t * .22, tr);
      });
      const depth = new Float32Array(wc * wr), layer = new Uint8Array(wc * wr);
      await slow(wc, wr, (q, r) => {
        const sx = q * wp / dpr, sy = top + r * wp / dpr, X = dx(sx), Y = dy(sy), m = map(look.tile + 1, X + ws / 2, Y + ws / 2);
        if (Y < 625 || m > .35 || g0[r * wc + q] > .05) return 0;
        if (open) return scatter(q, r) + .004 < open.mist(X, Y) * (1 - m * 2) * clear(sx, sy) * calm(sx, sy) * (1 - .95 * Math.exp(-Math.pow((X - BIRD.x) / 60, 2) - Math.pow((Y - BIRD.y + 28) / 46, 2))) * foot(sy) ? 1 : 0;      // every dot decides for itself: the mist gets thinner, it never stops at a line
        const l = land(landX(sx), Y, look.ink, tops[q]); depth[r * wc + q] = l.al; layer[r * wc + q] = l.near;
        const air = 1 - .95 * Math.exp(-Math.pow((X - BIRD.x) / 60, 2) - Math.pow((Y - BIRD.y + 28) / 46, 2));      // still air behind the robin
        return l.t * (look.ink ? .5 + l.al * .5 : 1) * (1 - m * 2) * clear(sx, sy) * calm(sx, sy) * air * (W / u > 900 ? st(0, 170, sx / u) : 1) * foot(sy);
      }, open ? .1 : look.ink ? .8 : .62, open ? .8 : look.ink ? .04 : .22, (q, r) => {
        const n = layer[r * wc + q], h = hash(q * 5 + r, r * 11 + q), tr = () => [1, h, 0, give(dx(q * wp / dpr), dy(top + r * wp / dpr))];
        if (look.ink) ink(q * wp, r * wp, grain, tr); else soft((q + .5) * wp, (r + .5) * wp, wp * .653 * .86 / 2, depth[r * wc + q], tr);
        const X = dx(q * wp / dpr), Y = dy(top + r * wp / dpr);
        if (!still && !open && n > 1 && h > .5 && (X < 770 || X > 1330 && Y > 720)) sand.push([q * wp, r * wp, X < 770 ? 170 : X - 1290]);       // where dust can lift off, and how far it may fly
      });
    }
    await breathe();
    await layers(true);
    await breathe();
    if (mine !== run) return;
    out.getContext('2d').putImageData(p.flush(), 0, 0);
    out.dataset.layer = 'scene';
    out.style.cssText = `left:0;top:${top}px;width:${W}px;height:${h}px`;

    /* the robin: its own small canvas, with its own paper behind it, so it can move by itself later */
    const bs = BIRD.s * u, bw = Math.ceil(BIRD.w * bs * dpr), bh = Math.ceil(BIRD.h * bs * dpr), fit = v => look.ink ? Math.ceil(Math.ceil(v / dpr) * dpr) : v, cw = fit(bw), ch = fit(bh), bird = canvas(cw, ch), bp = Math.max(1, Math.floor(dpr)), bc = Math.ceil(bw / bp), br = Math.ceil(bh / bp);
    const HEAD = [54, 34], NECK = [74, 60], bg = bird.getContext('2d'), poses = new Map();
    const weight = (x, y) => 1 - st(30, 60, Math.hypot(x - HEAD[0], (y - HEAD[1]) * .92));
    const RUMP = [160, 78], wag = (x, y) => st(150, 176, x) * (1 - st(92, 104, y));
    const turned = (deg, flick) => {                               // the same bird with its head turned around the neck, or its tail lifted
      const c = canvas(BIRD.w, birdImg.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(birdImg, 0, 0);
      const s = g.getImageData(0, 0, c.width, c.height), o = g.createImageData(c.width, c.height), w = BIRD.w;
      o.data.set(s.data);
      for (let y = 0; y < 110; y++) for (let x = 0; x < w; x++) {
        const tail = x >= 140, P = tail ? RUMP : NECK, A = -(tail ? flick * wag(x, y) : deg * weight(x, y)) * Math.PI / 180; if (!A) continue;
        const C = Math.cos(A), S = Math.sin(A), ex = x - P[0], ey = y - P[1];
        const sx = cl(P[0] + ex * C - ey * S, 0, w - 2), sy = cl(P[1] + ex * S + ey * C, 0, BIRD.h - 2), i = sx | 0, j = sy | 0, f = sx - i, h = sy - j;
        for (let n = 0; n < 3; n++) {
          const at = (n * BIRD.h + j) * w + i, d = s.data, v = (d[at * 4] * (1 - f) + d[at * 4 + 4] * f) * (1 - h) + (d[(at + w) * 4] * (1 - f) + d[(at + w) * 4 + 4] * f) * h, t = ((n * BIRD.h + y) * w + x) * 4;
          o.data[t] = o.data[t + 1] = o.data[t + 2] = v;
        }
      }
      g.putImageData(o, 0, 0); return c;
    };
    const pose = (deg, flick = 0) => {
      const key = deg + '|' + flick; if (poses.has(key)) return poses.get(key);
      const src = deg || flick ? turned(deg, flick) : birdImg;
      const tile = (n, w, hh) => { const c = canvas(w, hh), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, n * BIRD.h, BIRD.w, BIRD.h, 0, 0, w, hh); return c; };
      const bt = grey(tile(look.ink ? 1 : 0, bc, br)), sil = tile(2, bw, bh), sg = sil.getContext('2d'), si = sg.getImageData(0, 0, bw, bh);
      for (let i = 0; i < si.data.length; i += 4) si.data[i + 3] = look.ink ? (si.data[i] > 127 ? 255 : 0) : si.data[i];
      sg.putImageData(si, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = look.paper; sg.fillRect(0, 0, bw, bh);
      let list = [];
      dither(bc, br, (q, r) => cl((bt[r * bc + q] - .03) * 1.06), .3, .03, (q, r, t) => list.push([q, r, t]));
      const moved = d => { const x = (d[0] + .5) * bp / bw * BIRD.w, y = (d[1] + .5) * bp / bh * BIRD.h; return deg && weight(x, y) > .02 || flick && wag(x, y) > .02; };
      if (deg || flick) list = pose(0).list.filter(d => !moved(d)).concat(list.filter(moved));         // only what moved is printed again, the body keeps its dots
      const o = { list, sil }; poses.set(key, o); return o;
    };
    const paint = (deg, breath, flick, dip = 0) => {               // dip: how many dots the body sinks through its knees
      const { list, sil } = pose(deg, flick), feet = dip ? painter(bird, look.dot) : null, body = painter(bird, look.dot), cutAt = Math.round(146 / BIRD.h * bh / bp) * bp;
      for (const [q, r, t] of list) {
        const x = (q + .5) * bp / bw * BIRD.w, y = (r + .5) * bp / bh * BIRD.h, ex = (x - 84) / 72, ey = (y - 88) / 60;
        const swell = breath && y < 146 && x < 165 ? breath * st(.35, 1, Math.hypot(ex, ey)) * st(52, 84, y) * Math.max(1, dpr / 2) * 1.05 : 0;       // the breast fills, the feet and back stay
        const low = dip && r * bp >= cutAt, b = low ? feet : body;
        const px = q * bp + Math.round(Math.min(ex, 0) * swell), py = r * bp + Math.round(Math.max(ey, 0) * swell) + (low ? 0 : dip * bp);
        if (look.ink) b.square(px, py, bp); else b.dot(px + bp / 2, py + bp / 2, bp * (bp > 1 ? .98 : 1) * (.9 + t * .14) / 2, .84 + t * .16);
      }
      const print = p => { const dots = canvas(cw, ch); dots.getContext('2d').putImageData(p.flush(), 0, 0); bg.drawImage(dots, 0, 0); };
      bg.clearRect(0, 0, cw, ch);
      if (dip) { bg.drawImage(sil, 0, cutAt, bw, bh - cutAt, 0, cutAt, bw, bh - cutAt); print(feet); bg.drawImage(sil, 0, 0, bw, cutAt, 0, dip * bp, bw, cutAt); } else bg.drawImage(sil, 0, 0);
      print(body);
    };
    paint(0, 0);
    bird.dataset.layer = 'robin';
    const snap = v => look.ink ? Math.round(v) : Math.round(v * dpr) / dpr;      // solid dots stay razor sharp on whole pixels
    bird.style.cssText = `left:${snap(cx + (BIRD.x - FIG.cx) * u - BIRD.fx * bs)}px;top:${snap(H - (900 - BIRD.y) * u - BIRD.fy * bs)}px;width:${cw / dpr}px;height:${ch / dpr}px`;

    /* the robin in the air. Its own tones, printed through the same standing screen, but with working parts:
       wings with an arm and a hand, a tail that trails and fans, legs that push off and reach out, and a body that keeps its volume when it turns */
    const flight = () => {
      const sheet = canvas(BIRD.w, birdImg.height), hc = sheet.getContext('2d', { willReadFrequently: true }); hc.drawImage(birdImg, 0, 0);
      const tones = hc.getImageData(0, (look.ink ? 1 : 0) * BIRD.h, BIRD.w, BIRD.h), shape = hc.getImageData(0, 2 * BIRD.h, BIRD.w, BIRD.h).data;
      const part = keepIt => { const c = canvas(BIRD.w, BIRD.h), g = c.getContext('2d'), im = g.createImageData(BIRD.w, BIRD.h); im.data.set(tones.data); for (let i = 0; i < shape.length; i += 4) im.data[i + 3] = keepIt(i / 4 % BIRD.w, i / 4 / BIRD.w | 0) ? shape[i] : 0; g.putImageData(im, 0, 0); return c; };
      const isTail = (x, y) => x > 158 && y < 89, isHead = (x, y, r) => Math.hypot(x - HEAD[0], y - HEAD[1]) < r;
      const tail = part((x, y) => x > 150 && y < 89), trunk = part((x, y) => y < 146 && !isTail(x, y) && !isHead(x, y, 30) && !(x < 34 && y < 62)), head = part((x, y) => (isHead(x, y, 40) || x < 34) && y < 62), face = part((x, y) => isHead(x, y, 29)), legs = part((x, y) => y >= 142);
      const step = bp / dpr, m = bs / step, ox = 110, oy = 170, n = Math.ceil(440 * m), c = canvas(n * bp, n * bp), g = c.getContext('2d'), t = canvas(n, n), q = t.getContext('2d', { willReadFrequently: true });
      c.dataset.layer = 'flight'; c.style.cssText = `width:${n * step}px;height:${n * step}px;left:0;top:0;visibility:hidden;will-change:transform`;
      const shade = v => { v = Math.round(cl(v) * 255); return `rgb(${v},${v},${v})`; }, deg = Math.PI / 180, V = BIRD.fx;
      const FILL = look.ink ? .56 : .3, EDGE = look.ink ? .98 : .85, GAP = look.ink ? .16 : .62;

      /* one wing. ph: place in the beat, amp: how deep it beats, open: 1 spread, 0 folded away. The hand follows the arm late and folds in on the way up.
         k: how much of its depth shows, near: 1 on our side of the body, out: where the wing points on the page */
      const wing = (x, y, k, near, out, ph, amp, open, brake) => {
        const rise = mix(.5, Math.max(0, Math.cos(ph)), amp) * (1 - brake * .5), arm = (mix(40, 10, amp) + 16 * brake + (66 - 14 * brake) * amp * Math.sin(ph)) * deg, hand = arm + (-30 * amp * Math.cos(ph) + 6 - 12 * (1 - amp)) * deg;
        const go = (from, l, a) => [from[0] + l * Math.cos(a) * out[0], from[1] + l * (Math.cos(a) * out[1] - Math.sin(a))];
        const S = [x, y], w = go(S, 52 * open, arm), R = [x + 58 * k, y + 26], span = [Math.cos(hand) * out[0], Math.cos(hand) * out[1] - Math.sin(hand)];
        const feather = (from, l, a) => [from[0] + l * (Math.cos(a) * span[0] + Math.sin(a) * k * .96), from[1] + l * (Math.cos(a) * span[1] + Math.sin(a) * .34)];       // a: from the leading edge round to the back
        const fan = [], fold = open * (1 - .22 * rise);
        for (let i = 0; i < 8; i++) { const f = i / 7; fan.push([w, feather(w, mix(132, 98, f) * (1 - .1 * (1 - f) ** 3) * fold, mix(.02 + .3 * rise, 1.12, f))]); }               // the hand: eight long feathers, spread like fingers
        for (let i = 1; i <= 4; i++) { const f = i / 4.6, from = [mix(w[0], R[0], f), mix(w[1], R[1], f)]; fan.push([from, feather(from, mix(84, 46, f) * fold, mix(1.18, 1.42, f))]); }     // the arm: shorter ones that close the gap to the body
        q.lineJoin = q.lineCap = 'round'; q.fillStyle = shade(FILL * mix(.72, 1, near));
        q.beginPath(); q.moveTo(...S); q.quadraticCurveTo(S[0] - 8 * k, mix(S[1], w[1], .5), ...w);
        fan.forEach(([, a], i) => { if (i) { const b = fan[i - 1][1]; q.lineTo(mix(mix(a[0], b[0], .5), w[0], .11), mix(mix(a[1], b[1], .5), w[1], .11)); } q.lineTo(...a); });
        q.lineTo(...R); q.closePath(); q.fill();
        q.strokeStyle = shade(GAP); q.lineWidth = 4.2; fan.forEach(([from, a], i) => { if (!i || i % 2) return; const b = fan[i - 1][1], e = [mix(a[0], b[0], .5), mix(a[1], b[1], .5)]; q.beginPath(); q.moveTo(mix(from[0], e[0], .5), mix(from[1], e[1], .5)); q.lineTo(...e); q.stroke(); });
        q.strokeStyle = shade(EDGE * mix(.8, 1, near)); q.lineWidth = 8; q.beginPath(); q.moveTo(...S); q.quadraticCurveTo(S[0] - 8 * k, mix(S[1], w[1], .5), ...w); q.lineTo(...fan[0][1]); q.stroke();
      };

      /* prints one pose. x, y: where the feet would rest, in the units of the drawing. yaw: 0 faces left, half a turn faces right, and in between it faces us */
      const REST = { yaw: 0, ph: 0, amp: 0, open: 0, brake: 1, pitch: 0, trail: 0, spread: 0, slim: 0, reach: 1, swing: 0, down: 1, slip: [0, 0], give: 0 };
      const show = pose => {
        const { x, y, yaw, ph, amp, open, brake, pitch, trail, spread, slim, reach, swing, down, slip, give } = { ...REST, ...pose };
        const C = Math.cos(yaw), Z = Math.sin(yaw), sign = C < 0 ? -1 : 1, A = pitch * deg * C, mid = V + (92 - V) * C, wide = f => sign * Math.sqrt(C * C + f * f * Z * Z);      // a round body never gets thinner than it is
        const body = (x, y) => { const ex = (x - 92) * C, ey = y - 96; return [mid + ex * Math.cos(A) - ey * Math.sin(A), 96 + ex * Math.sin(A) + ey * Math.cos(A) + give]; };
        q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, n, n); q.setTransform(m, 0, 0, m, ox * m, oy * m); q.imageSmoothingQuality = 'high';
        const stands = down === 1 && reach > .7 && Math.abs(C) > .97 && Math.hypot(...slip) < 12;
        if (stands) {                                                  // its own legs: the toes stay put, the knees give
          q.save(); q.transform(C, 0, 0, 1, V * (1 - C), 0); const tall = (183 - 146 - give - slip[1]) / 37; q.transform(1, 0, slip[0] * C / 37, tall, -slip[0] * C * 183 / 37, 183 - slip[1] - 183 * tall); q.drawImage(legs, 0, 0); q.restore();
        } else if (reach > .05) {
          q.lineCap = q.lineJoin = 'round'; q.strokeStyle = shade(.95); q.lineWidth = 6;
          for (const [hx, hy, kx, ky, fx, fy] of [[97, 138, 86, 168, 77, 183], [131, 136, 128, 165, 119, 181]]) {
            const a = body(hx, hy), leg = (x, y, stay) => { const v = body(x, y); return [mix(mix(a[0], v[0] + swing * C * stay * 1.3, reach), V + (x - V) * C - slip[0] * stay, down), mix(mix(a[1], v[1] - give, reach), y - slip[1] * stay, down)]; };      // in the air under the body, on its perch where it stands
            const b = leg(kx, ky, .5), f = leg(fx, fy, 1); b[0] -= give * .5 * C * down; b[1] += give * .35 * down;
            q.beginPath(); q.moveTo(...a); q.lineTo(...b); q.lineTo(...f); q.moveTo(f[0] - 18 * reach * C, f[1] + 5 * down + 2); q.lineTo(...f); q.lineTo(f[0] + 20 * reach * C, f[1] - 3 + 9 * (1 - down)); q.stroke();
          }
        }
        q.save(); q.translate(mid, 96 + give); q.rotate(A); q.scale(1 + .1 * slim, 1 - .13 * slim);
        const k = sign * Math.max(.42, Math.abs(C)), sides = [1, -1].map(side => ({ side, near: (1 + side * C) / 2 })).sort((a, b) => a.near - b.near), spreadWing = ({ side, near }) => open > .12 && wing((mix(80, 92, near) - 92) * C + side * Z * 24, mix(52, 62, near) - 96, k, near, [mix(-.12, .36, near) * C + side * Z * .9, mix(-.2, .2, near)], ph - .15 * (1 - near), amp, open, brake);
        spreadWing(sides[0]);
        q.save(); q.translate(71 * C, -22); q.scale(sign * Math.max(.12, Math.abs(C)), 1); q.rotate((trail - 17) * deg); q.scale(1, 1 + .9 * spread); q.rotate(17 * deg); q.translate(-163, -74); q.drawImage(tail, 0, 0); q.restore();
        if (Math.abs(C) > .97) {                                       // the head stays level while the body tips
          q.save(); q.scale(sign, 1); q.drawImage(trunk, -92, -96); q.translate(NECK[0] - 92, NECK[1] - 96); q.rotate(-pitch * .62 * deg); q.drawImage(head, -NECK[0], -NECK[1]); q.restore();
        }
        else {                                                         // turning: breast, back and head each keep their own shape and move past each other
          q.fillStyle = shade(look.ink ? .42 : .6); q.beginPath(); q.ellipse(4 * C, -6, Math.abs(wide(.76)) * 60, 50, 0, 0, 7); q.fill();
          q.save(); q.scale(wide(.76), 1); q.drawImage(trunk, -92, -96); q.restore();
          q.save(); q.translate((HEAD[0] - 92) * C, 0); q.scale(wide(.9), 1); q.drawImage(Math.abs(C) > .5 ? head : face, -HEAD[0], -96); q.restore();
        }
        spreadWing(sides[1]);
        q.restore();
        const X = Math.round((left + (x - BIRD.x) * u - ox * bs) / step) * step, Y = Math.round((upper + (y - BIRD.y) * u - oy * bs) / step) * step, qx = Math.round(X / step), qy = Math.round(Y / step);
        const d = q.getImageData(0, 0, n, n).data, b = painter(c, look.dot); g.clearRect(0, 0, c.width, c.height); g.fillStyle = look.paper;
        for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) {
          const o = (r * n + i) * 4; if (d[o + 3] < 110) continue;
          g.fillRect(i * bp, r * bp, bp, bp);
          const v = d[o] / 255; if (v <= (BAYER[((r + qy) & 7) * 8 + ((i + qx) & 7)] + .5) / 64) continue;
          if (look.ink) b.square(i * bp, r * bp, bp); else b.dot((i + .5) * bp, (r + .5) * bp, bp * (bp > 1 ? .98 : 1) * (.9 + v * .14) / 2, .84 + v * .16);
        }
        const dots = canvas(c.width, c.height); dots.getContext('2d').putImageData(b.flush(), 0, 0); g.drawImage(dots, 0, 0);
        c.style.transform = `translate(${X}px,${Y}px)`; c.style.visibility = '';
      };

      /* one flight, from any spot to any other. Its speed is worked out step by step, so it never stands still in the air:
         the legs throw it off at an angle, a burst of beats pulls it on, a glide lets it slow a little, and braking is one even pull until the feet touch */
      const LAUNCH = 345, PULL = 520, GLIDE = 430, TOUCH = 160, BRAKE = 105, SIZE = BIRD.s;                   // speeds and length in units of the drawing
      const route = (A, B, yaw0) => {
        const h = Math.sign(B.x - A.x) || 1, yaw1 = h < 0 ? 0 : Math.PI, L = Math.hypot(B.x - A.x, B.y - A.y), jump = !A.air, land = !B.air;
        const lean = jump ? .13 : 0, turn = jump && yaw0 !== yaw1 ? .12 : 0, off = lean + turn, a = Math.min(80, L * .3), z = Math.min(56, L * .25);
        const P = [[A.x, A.y], jump ? [A.x + h * a, A.y - a * mix(.95, .3, st(0, 150, B.y - A.y))] : [mix(A.x, B.x, .5), mix(A.y, B.y, .74)], land ? [B.x - h * z, B.y - z * .32] : [mix(B.x, A.x, .4), mix(B.y, A.y, .2)], [B.x, B.y]];
        const at = p => [0, 1].map(i => (1 - p) ** 3 * P[0][i] + 3 * (1 - p) ** 2 * p * P[1][i] + 3 * (1 - p) * p * p * P[2][i] + p ** 3 * P[3][i]), N = 240, way = [0];
        for (let i = 1, o = at(0); i <= 400; i++) { const e = at(i / 400); way.push(way[i - 1] + Math.hypot(e[0] - o[0], e[1] - o[1])); o = e; }
        const total = way[400], list = []; let s = 0, v = jump ? 0 : PULL * .92, ph = 1.5, bob = 0, i = 0;
        for (let t = 0; s < total && t < 6; t += 1 / N) {
          const left_ = total - s, brake = land ? 1 - st(BRAKE * .45, BRAKE * 1.25, left_) : 0, c = t % .47, f = Math.max(brake, t < .06 && jump ? 1 : (1 - st(.29, .33, c)) + st(.44, .47, c));       // beats in short bursts, glides in between
          if (jump && t < .055) v = LAUNCH * st(0, .055, t); else v += (mix(GLIDE, PULL, f) - v) / N * 7;
          if (land) v = Math.min(v, Math.sqrt(TOUCH * TOUCH + (PULL * PULL - TOUCH * TOUCH) / BRAKE * left_));
          while (i < 399 && way[i + 1] < s) i++;
          const p = (i + (s - way[i]) / (way[i + 1] - way[i] || 1)) / 400, [x, y] = at(p), [x2, y2] = at(p + .004);
          bob += ((f - .55) * 46 - bob * 4) / N; ph += f * mix(10.4, 9.8, brake) * Math.PI * 2 / N;
          list.push({ x, y: y - bob * st(.12, .3, t) * (1 - brake), f, ph, brake, climb: Math.atan2(y - y2, Math.abs(x2 - x)) / deg }); s += v / N;
        }
        const T = list.length / N, end = list[list.length - 1], extra = land ? ((Math.PI / 2 - end.ph) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) : 0;                    // it touches down with its wings high
        const pose = t => {
          if (t < off) {                                               // down and forward onto its legs, and round while it is still low
            const k = st(0, lean, t), r = turn ? st(lean * .8, off, t) : 0, w = st(off - .07, off, t);
            return { x: A.x, y: A.y, yaw: mix(yaw0, yaw1, r), ph: 1.5, amp: 1, open: w * .9, brake: 0, pitch: mix(-21 * k, -6, st(off - .06, off, t)), trail: 26 * k, give: 17 * k };
          }
          if (t < off + T) {
            const s = t - off, q = cl(s * N, 0, list.length - 1.001), o = list[q | 0], e = list[(q | 0) + 1], F = q % 1, x = mix(o.x, e.x, F), y = mix(o.y, e.y, F), b = o.brake, air = jump ? st(.05, .22, s) : 1;
            const slip = [(x - A.x) / SIZE, (y - A.y) / SIZE], gone = jump ? st(26, 52, Math.hypot(...slip)) : 1, near = land ? st(.12, .8, b) : 0;      // the legs stretch until the toes let go
            return { x, y, yaw: yaw1, ph: mix(o.ph, e.ph, F) + extra * s / T, amp: mix(o.f, 1, b) * (1 - .12 * b), open: mix(.86, 1, o.f), brake: b, pitch: mix(cl(-25 + o.climb * .8, -40, 14), 34, b), trail: mix(mix(26, 44, air), 30, b), spread: Math.max(b, .5 * (1 - air)), slim: air * (1 - b),
              reach: Math.max(jump ? 1 - st(.07, .24, s) : 0, near), swing: near ? -11 : 14 + 30 * gone, down: 1 - gone, slip, give: jump ? 17 * (1 - st(0, .05, s)) : 0 };
          }
          if (!land) return null;
          const s = t - off - T; if (s > .215) return null;            // as the wings close, the seated robin takes over             // the feet hold, the body still travels a little, the legs take it
          const run = TOUCH * s * Math.exp(-s * 23), sink = s * 22 * Math.exp(1 - s * 22), fold = 1 - st(.03, .24, s);
          return { x: B.x + h * run, y: B.y, yaw: yaw1, slip: [h * run / SIZE, 0], ph: Math.PI / 2 + 2.2 * st(0, .26, s), amp: .88, open: fold, brake: 1, pitch: 34 * Math.exp(-s * 15) - 9 * s * 20 * Math.exp(1 - s * 20), trail: 30 * Math.exp(-s * 16) - 13 * s * 18 * Math.exp(1 - s * 18), spread: 1 - st(0, .2, s), give: 15 * sink };
        };
        return { pose, yaw: yaw1 };
      };
      /* a small flutter on the spot: a push, a few beats, a little way up and round, and down on the same toes */
      const HOP = { off: .1, air: .6, high: 30, beats: 6 };
      const hop = (A, yaw) => ({ yaw, pose: t => {
        const h = yaw ? 1 : -1, k = st(0, HOP.off, t), s = t - HOP.off, j = s / HOP.air, e = s - HOP.air;
        if (s < 0) return { x: A.x, y: A.y, yaw, ph: 1.5, amp: 1, open: .8 * st(.05, HOP.off, t), brake: 0, pitch: -9 * k, trail: 14 * k, give: 14 * k };
        if (e < 0) {
          const rise = Math.sin(Math.PI * Math.pow(j, .86)), x = A.x - h * 9 * Math.sin(Math.PI * j) * (1 - .5 * j), y = A.y - HOP.high * rise, slip = [(x - A.x) / SIZE, (y - A.y) / SIZE], gone = st(24, 50, Math.hypot(...slip)), b = st(.5, .85, j);
          return { x, y, yaw, ph: 1.5 + j * (HOP.beats * Math.PI * 2 + Math.PI / 2 - 1.5), amp: 1 - .1 * b, open: 1, brake: b, pitch: mix(-4, 13, st(0, .3, j)) + 9 * b, trail: mix(14, 26, st(0, .3, j)), spread: .45 + .55 * b, reach: 1 - .3 * gone, swing: mix(14, -9, b), down: 1 - gone, slip, give: 14 * (1 - st(0, .06, s)) };
        }
        if (e > .215) return null;
        return { x: A.x, y: A.y, yaw, ph: Math.PI / 2 + 2.2 * st(0, .24, e), amp: .9, open: 1 - st(.03, .24, e), brake: 1, pitch: 22 * Math.exp(-e * 15) - 7 * e * 20 * Math.exp(1 - e * 20), trail: 26 * Math.exp(-e * 16) - 11 * e * 18 * Math.exp(1 - e * 18), spread: 1 - st(0, .2, e), give: 13 * e * 22 * Math.exp(1 - e * 22) };
      } });
      return { canvas: c, show, route, hop };
    };
    /* a named spot, in the units of the drawing. x: 'right' or 'left' lies just outside the picture, whatever the screen */
    const left = parseFloat(bird.style.left), upper = parseFloat(bird.style.top);
    const spot = name => { const o = ROBIN.spots[name]; return { ...o, x: o.x === 'right' ? dx(W) + 70 : o.x === 'left' ? dx(0) - 70 : o.x, y: o.y + (o.air ? rnd(-30, 30) : 0) }; };
    const sit = (o, yaw) => { bird.style.left = left + Math.round((o.x - BIRD.x) * u * dpr) / dpr + 'px'; bird.style.top = upper + Math.round((o.y - BIRD.y) * u * dpr) / dpr + 'px'; bird.style.transformOrigin = BIRD.fx * bs + 'px 0'; bird.style.transform = yaw ? 'scaleX(-1)' : ''; };

    const hold = !calmer.matches && !landed; if (hold) bird.style.visibility = 'hidden';                    // with motion on, the robin is still on its way
    scene.replaceChildren(out, bird);
    if (calmer.matches) return;
    await layers(false);                                             // the same dots once more, without the grass
    if (mine !== run) return;
    const cover = { w: wc, h: wr, data: new Uint8Array(wc * wr) };   // where grass may show: in front of the figure only near the ground
    for (let j = 0; j < wr; j++) for (let i = 0; i < wc; i++) {
      const sx = i * wp / dpr, sy = top + j * wp / dpr, X = dx(sx) + ws / 2, Y = dy(sy) + ws / 2; if (Y < 700) continue;
      const m = map(look.tile + 1, X, Y); cover.data[j * wc + i] = 255 * foot(sy) * (1 - m * (1 - st(742, 792, srcY(Y) + noise(X * .03, 1) * 26)));
    }
    bring({ out, bird, paint, flight, spot, sit, sand, W, h, top, u, dpr, cell: wp, grain: look.ink ? grain : 0, cover, blades: blade.list, view: [(cx - FIG.cx * u) * dpr, (H - 900 * u - top) * dpr, u * dpr] });
  }

  /* ---------- Motion ---------- */
  const calmer = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 800px), (pointer: coarse)');
  const HEADER = '#version 300 es\nprecision highp float;\n';
  /* wind: broad fronts that roll over the field from right to left, smaller gusts inside them, and quiet in between */
  const WIND = `
  float rnd(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float ns(float x) { float i = floor(x), f = x - i; return mix(rnd(i), rnd(i + 1.), f * f * f * (f * (f * 6. - 15.) + 10.)); }
  float gust(float x, float t) {
    float hush = smoothstep(.3, .62, ns(x * .0009 + t * .17 + 7.));            // now and then the whole field falls still
    return smoothstep(.24, .84, ns(x * .0036 + t * .5) * .72 + ns(x * .011 + t * 1.25 + 40.) * .28) * mix(.05, 1., hush);
  }`;

  /* every blade is a real curve again each frame: it bends along its length, keeps that length, and its tip follows late */
  const BLADE_V = HEADER + `
  layout(location=0) in vec4 a; layout(location=1) in vec2 b;      // root x, y, lean, height | tone, which blade
  uniform vec2 size, cells; uniform vec3 view; uniform float T, wind, dpr; uniform sampler2D field; out vec2 v; out float tone;` + WIND + `
  void main() {
    const float N = 14.; int n = gl_VertexID / 2; float side = float(gl_VertexID % 2) * 2. - 1.;
    vec2 p0 = a.xy, c = a.xy + vec2(-a.z * .02, -a.w * .8), e = a.xy + vec2(-a.z, -a.w * (1. - .2 * a.z / a.w)), p = p0, dir = vec2(0., -1.);
    float z = b.y, tall = clamp(a.w / 70., .15, 1.3), clump = ns(a.x * .027 + 11.), own = 9.4 * ns(a.x * .016 + 3.) + z * 1.1, beat = mix(3.7, 1.9, clamp(tall, 0., 1.));      // neighbours sway together, the next clump a moment later
    vec2 mid = (vec2((a.x - a.z * .4) * view.z + view.x, (a.y - a.w * .6) * view.z + view.y)) / dpr;
    float hand = clamp(-texture(field, (mid / 16. + .5) / cells).z * ${(.05 * GIVE.grass).toFixed(4)}, -.95, .95);
    for (int i = 0; i < n; i++) {
      float t = (float(i) + .5) / N, late = T - t * .34 * (.6 + tall * .5) - (1. - fract(z * 7.)) * .12 - clump * .5;
      float g = gust(a.x, late) * (.78 + .44 * clump), swing = sin(late * beat + own) * (.012 + .085 * g) + sin(late * beat * 2.3 + own * 2.) * .022 * g * t;
      float bend = (wind * ((g - .24) * .7 + swing) + hand) * pow(t, .85) * mix(.7, 1.1, z);
      vec2 d = (2. * (1. - t) * (c - p0) + 2. * t * (e - c)) / N; float C = cos(bend), S = sin(bend);
      d = vec2(d.x * C + d.y * S, -d.x * S + d.y * C); p += d; dir = d;
    }
    float t = float(n) / N, half_ = mix(1.45, .62, t * t);
    dir = normalize(dir); vec2 q = vec2(p.x * view.z + view.x, p.y * view.z + view.y) + vec2(-dir.y, dir.x) * side * (half_ * view.z + 1.);
    v = vec2(side * (half_ * view.z + 1.), half_ * view.z); tone = b.x * (.34 + .86 * t);
    gl_Position = vec4(q.x / size.x * 2. - 1., 1. - q.y / size.y * 2., 0., 1.);
  }`;
  const BLADE_F = HEADER + `in vec2 v; in float tone; out vec4 o; void main() { o = vec4(tone * clamp(v.y + .5 - abs(v.x), 0., 1.)); }`;

  /* the printing screen: it stands still, and the grass moves behind it */
  const SCREEN_V = HEADER + `void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;
  const SCREEN_F = HEADER + `
  uniform vec2 size; uniform float cell, inked; uniform vec3 rgb; uniform sampler2D grass, cover, screen, ink; out vec4 o;
  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), k = floor(px / cell), at = (k + .5) * cell, uv = vec2(at.x / size.x, 1. - at.y / size.y);
    float t = min(1., texture(grass, uv).r * (inked > .5 ? 1.7 : 1.5)) * texelFetch(cover, ivec2(k), 0).r;
    float dots = texelFetch(ink, ivec2(gl_FragCoord.xy), 0).r;          // the loose dots: ink added up, so a dark area stays just as dark while it moves
    float al = t < .03 || t <= texelFetch(screen, ivec2(k) % 8, 0).r ? 0. : inked > .5 ? 1. : clamp(cell * .733 * (.86 + t * .2) / 2. + .5 - distance(px, at), 0., 1.) * (.78 + t * .22);
    al = max(al, dots); o = vec4(rgb * al, al);
  }`;

  /* the hand on the keyboard: how far a dot goes up, in the units of the drawing. The fingers turn in the knuckle, so the tip moves most.
     tap.x is the finger in front, tap.y the one behind it, tap.z how far the back of the hand sinks between the wrist and the tips; the arm and the laptop stay where they are */
  const FINGERS = `
  float fingers(vec2 q) {
    if (q.x < 1062. || q.x > 1164. || q.y < 745.) return 0.;
    float under = 778.6 + .022 * (q.x - 1147.) * (q.x - 1147.), between = min(775., 767.5 + .4 * abs(q.x - 1149.));      // along the round underside of the front finger, and just above its outline
    float turn = pow(smoothstep(1100., 1160., q.x), 1.3) * step(q.y, under) * mix(tap.y, tap.x, step(between, q.y));
    float sink = smoothstep(1062., 1118., q.x) * (1. - .85 * smoothstep(1128., 1160., q.x)) * step(q.y, 795. - .2 * (q.x - 1100.));      // down into its own shadow, so no gap opens
    return turn - sink * tap.z;
  }`;

  /* the loose dots: sand, the outline of the figure, dust */
  const DOT_V = HEADER + `
  layout(location=0) in vec2 at; layout(location=1) in vec4 how; layout(location=2) in vec2 dot_;
  uniform vec2 size, cells; uniform vec3 view, tap; uniform float T, wind, k, dpr, inked; uniform sampler2D field, grass; out vec3 c; out float al;` + WIND + FINGERS + `
  void main() {
    float z = how.y, z2 = fract(z * 57.31), hide = 0.; vec2 d = vec2(0.);
    if (how.z > 0.) d = how.z * wind * k * vec2(-2.4 * gust(at.x / k, T - z * .3) + .7 * sin(T * 1.6 + z * 6.283), .5 * sin(T * 1.1 + z2 * 6.283)) * smoothstep(.2, .7, z);
    if (how.x > 0.) hide = step(.07, textureLod(grass, vec2(at.x / size.x, 1. - at.y / size.y), 0.).r);       // the ground clears behind a blade
    vec2 f = textureLod(field, (at / dpr / 16. + .5) / cells, 0.).xy * how.w; float loose = smoothstep(.08, .72, how.w); f *= mix(1., .4 + 1.15 * z, loose);
    float a = (z2 - .5) * 1.5 * loose * smoothstep(0., 9., length(f)); f = vec2(f.x * cos(a) - f.y * sin(a), f.x * sin(a) + f.y * cos(a));      // no two grains take the same way
    if (tap.x + tap.y + tap.z > 0.) d.y -= floor(fingers((at - view.xy) / view.z) * k / dpr + .5) * dpr;            // whole dots, so they stay sharp
    vec2 p = at + d + f * dpr;
    c = vec3(p.x, size.y - p.y, dot_.x); al = dot_.y;
    gl_Position = hide > 0. ? vec4(2., 2., 2., 1.) : vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.);
    gl_PointSize = inked > .5 ? dot_.x + 2. : ceil(dot_.x * 2. + 2.) + 1.;
  }`;
  const DOT_F = HEADER + `
  in vec3 c; in float al; uniform float inked; out vec4 o;
  void main() {
    vec2 e = abs(gl_FragCoord.xy - c.xy), s = clamp(c.z * .5 + .5 - e, 0., 1.);
    float a = (inked > .5 ? s.x * s.y : clamp(c.z + .5 - length(e), 0., 1.)) * al; if (a <= 0.) discard; o = vec4(a);
  }`;

  let life = null, paused = false, seen = true, landed = false;
  scene.setPaused = on => { paused = on; life?.wake(); };

  function bring(s) {
    life?.end(); life = null;
    if (calmer.matches) return;
    const { W, h, dpr, u, cell } = s, k = u * dpr, w = s.out.width, hh = s.out.height, MAXDUST = 90, C = 16;
    const GW = Math.ceil(W / C) + 1, GH = Math.ceil(h / C) + 1, push = new Float32Array(GW * GH * 4), vel = new Float32Array(GW * GH);

    /* the scene in WebGL. Without it the still drawing simply stays */
    const cv = canvas(w, hh), gl = cv.getContext('webgl2', { antialias: false, powerPreference: 'low-power' });
    let G = null;
    const setup = () => {
      const program = (v, f) => {
        const p = gl.createProgram();
        for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); gl.attachShader(p, o); }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
        gl.useProgram(p); const at = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
        const set = (n, ...v) => at[n] && gl[`uniform${v.length}f`](at[n], ...v);
        ['field', 'grass', 'cover', 'screen', 'ink'].forEach((n, i) => at[n] && gl.uniform1i(at[n], i));
        set('size', w, hh); set('cells', GW, GH); set('dpr', dpr); set('k', k); set('cell', cell); set('inked', look.ink ? 1 : 0); set('rgb', ...look.dot.map(v => v / 255)); set('view', ...s.view);
        return { p, set };
      };
      const texture = (unit, fmt, tw, th, src, type, data, filter) => {
        const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, fmt, tw, th, 0, src, type, data);
        for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
        return t;
      };
      const attributes = (data, use, stride, parts, each) => {
        const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use);
        parts.forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4); gl.vertexAttribDivisor(i, each); });
        return [v, b];
      };
      const o = { blade: program(BLADE_V, BLADE_F), screen: program(SCREEN_V, SCREEN_F), dot: program(DOT_V, DOT_F), dots: count, blades: s.blades.length / 6 };
      const parts = [[2, 0], [4, 2], [2, 6]];
      [o.bladeVao] = attributes(new Float32Array(s.blades), gl.STATIC_DRAW, 6, [[4, 0], [2, 4]], 1);
      [o.dotVao] = attributes(store.subarray(0, count * STRIDE), gl.STATIC_DRAW, STRIDE, parts, 0);
      [o.dustVao, o.dustBuf] = attributes(new Float32Array(MAXDUST * STRIDE), gl.DYNAMIC_DRAW, STRIDE, parts, 0);
      o.empty = gl.createVertexArray();
      texture(0, gl.RGBA16F, GW, GH, gl.RGBA, gl.FLOAT, push, gl.LINEAR);
      o.tw = Math.ceil(w / cell) * 2; o.th = Math.ceil(hh / cell) * 2;                         // grass is drawn smooth, at twice the fineness of the screen
      const t = texture(1, gl.R8, o.tw, o.th, gl.RED, gl.UNSIGNED_BYTE, null, gl.LINEAR);
      o.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      texture(2, gl.R8, s.cover.w, s.cover.h, gl.RED, gl.UNSIGNED_BYTE, s.cover.data, gl.NEAREST);
      texture(3, gl.R8, 8, 8, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from(BAYER, v => (v + .5) * 4), gl.NEAREST);
      const n = texture(4, gl.R8, w, hh, gl.RED, gl.UNSIGNED_BYTE, null, gl.NEAREST);
      o.ink = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.ink); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, n, 0);
      gl.activeTexture(gl.TEXTURE0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      return o;
    };
    if (gl) try { G = setup(); } catch (e) { console.warn('Hero motion off:', e.message); G = null; }
    if (G) {
      cv.style.cssText = s.out.style.cssText; cv.dataset.layer = 'motion';
      cv.addEventListener('webglcontextlost', () => { G = null; s.out.style.visibility = ''; cv.remove(); });
    }

    /* cursor: it moves the air, not the dots. The air keeps flowing and swirling for a moment, dust is carried along and settles slowly, blades lean with it */
    const QUICK = 1.3;                                               // how fast everything finds its place again
    const cur = { x: 0, y: 0, ox: 0, oy: 0, vx: 0, vy: 0, on: 0, inside: false }, cells = GW * GH;
    let awake = false, ax = new Float32Array(cells), ay = new Float32Array(cells), bx = new Float32Array(cells), by = new Float32Array(cells);
    const press = new Float32Array(cells), div = new Float32Array(cells);
    const move = e => {
      if (e.pointerType === 'touch') return;
      cur.x = e.pageX; cur.y = e.pageY - s.top; if (!cur.inside) { cur.ox = cur.x; cur.oy = cur.y; }
      cur.inside = cur.y > -120 && cur.y < h; if (cur.inside) awake = true;
    };
    const leave = () => { cur.inside = false; };
    addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', leave);
    const at = (f, x, y) => { x = cl(x, 0, GW - 1.001); y = cl(y, 0, GH - 1.001); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * GW + i; return (f[o] * (1 - u) + f[o + 1] * u) * (1 - v) + (f[o + GW] * (1 - u) + f[o + GW + 1] * u) * v; };
    function field(dt) {
      if (!awake) return;
      const a = 1 - Math.exp(-dt * 14); let sx = 0, sy = 0;
      if (cur.inside) { sx = cl((cur.x - cur.ox) / dt, -1500, 1500); sy = cl((cur.y - cur.oy) / dt, -1500, 1500); }
      const fx = cur.ox, fy = cur.oy, lx = cur.x - fx, ly = cur.y - fy, len = lx * lx + ly * ly; cur.ox = cur.x; cur.oy = cur.y;
      cur.vx += (sx - cur.vx) * a; cur.vy += (sy - cur.vy) * a; const sp = Math.hypot(cur.vx, cur.vy); cur.on = cl(sp / 60);
      const soft = 210 / (sp + 420), wx = cur.vx * soft, wy = cur.vy * soft, take = 1 - Math.exp(-dt * 11), slow = Math.exp(-dt * 1.7 * QUICK);
      // the air carries itself along, and takes over the hand's speed where it passes
      for (let j = 0, o = 0; j < GH; j++) for (let i = 0; i < GW; i++, o++) {
        const x = i - ax[o] * dt / C, y = j - ay[o] * dt / C; let vx = at(ax, x, y) * slow, vy = at(ay, x, y) * slow;
        if (sp > 4) {
          const t = len ? cl(((i * C - fx) * lx + (j * C - fy) * ly) / len) : 1, ex = i * C - fx - lx * t, ey = j * C - fy - ly * t, f = Math.exp(-(ex * ex + ey * ey) / 3000) * take;
          vx += (wx - vx) * f; vy += (wy - vy) * f;
        }
        bx[o] = vx; by[o] = vy;
      }
      [ax, bx] = [bx, ax]; [ay, by] = [by, ay];
      // it cannot pile up, so it curls away to the sides
      for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const o = j * GW + i; div[o] = (ax[o + 1] - ax[o - 1] + ay[o + GW] - ay[o - GW]) * .5; press[o] *= .8; }
      for (let n = 0; n < 10; n++) for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const o = j * GW + i; press[o] = (press[o - 1] + press[o + 1] + press[o - GW] + press[o + GW] - div[o]) * .25; }
      let most = 0; const home = Math.exp(-dt * .95 * QUICK);
      for (let j = 0, o = 0; j < GH; j++) for (let i = 0; i < GW; i++, o++) {
        if (i && j && i < GW - 1 && j < GH - 1) { ax[o] -= (press[o + 1] - press[o - 1]) * .5; ay[o] -= (press[o + GW] - press[o - GW]) * .5; }
        const n = o * 4; let px = (push[n] + ax[o] * dt * .62 * QUICK) * home, py = (push[n + 1] + ay[o] * dt * .62 * QUICK) * home; const l = Math.hypot(px, py), lim = l > 30 ? (30 + (l - 30) * .4) / l : 1;
        push[n] = px * lim; push[n + 1] = py * lim;
        vel[o] += ((ax[o] * .16 - push[n + 2]) * 40 - vel[o] * 5.4) * dt; push[n + 2] += vel[o] * dt;
        most = Math.max(most, l, Math.abs(push[n + 2]), Math.abs(vel[o]) * .1, Math.abs(ax[o]) * .02);
      }
      if (most < .04 && sp < 1) { [push, vel, ax, ay, press].forEach(f => f.fill(0)); awake = false; }
      gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RGBA, gl.FLOAT, push);
    }

    /* dust: grains lift from the terrain, travel with the wind and settle. A passing hand stirs up a few more */
    const always = small.matches ? 12 : 26, grains = Array.from({ length: MAXDUST }, (_, i) => ({ wait: i < always ? rnd(.3, 9) : -1, p: 1 })), dustData = new Float32Array(MAXDUST * STRIDE);
    const lift = (g, from, stirred) => { const [x, y, far] = from; Object.assign(g, { x, y, p: 0, life: stirred ? rnd(1.8, 3.6) : rnd(3.5, 7), far: Math.min(far, rnd(60, 170)) * (stirred ? .5 : 1), up: rnd(14, 48) * (stirred ? .7 : 1), z: Math.random() * 6, hx: stirred ? cl(cur.vx * .09, -70, 70) : 0 }); };
    let stir = 0;
    function dust(dt) {
      let n = 0; const sp = cur.on * Math.hypot(cur.vx, cur.vy);
      stir += dt * Math.min(26, sp * .05);
      for (let i = 0; i < MAXDUST; i++) {
        const g = grains[i];
        if (g.p >= 1) {
          if (i < always) { if ((g.wait -= dt) <= 0 && s.sand.length) { lift(g, s.sand[Math.random() * s.sand.length | 0]); g.wait = rnd(2, 10); } }
          else if (stir > 1 && s.sand.length) {
            stir -= 1; for (let j = 0; j < 60; j++) { const c = s.sand[Math.random() * s.sand.length | 0]; if (Math.hypot(c[0] / dpr - cur.x, c[1] / dpr - cur.y) < 70) { lift(g, c, true); break; } }
          }
          if (g.p >= 1) continue;
        }
        g.p += dt / g.life; const p = g.p; if (p >= 1) continue;
        const e = p * p * (3 - 2 * p), x = g.x - e * g.far * k + g.hx * (1 - Math.pow(1 - p, 3)) * dpr, y = g.y - (Math.sin(p * Math.PI * .8) * g.up + Math.sin(p * 8 + g.z) * 2.4 * p) * k;
        const size = s.grain ? s.grain * Math.min(1, (1 - p) * 5) : .55 * dpr, al = s.grain ? 1 : .7 * st(0, .12, p) * (1 - st(.7, 1, p));
        dustData.set([x, y, 0, .5, 0, GIVE.dust, size, al], n++ * STRIDE);
      }
      stir = Math.min(stir, 2); return n;
    }

    /* the robin at home: small, quick things with a quiet moment in between. It looks around and up at him, bobs through its knees,
       flicks its tail, inspects the laptop, shakes its feathers and, now and then, flutters up for a moment.
       Its trips go between the spots named in ROBIN: the arrival, once per visit, and the short flight that wander switches on or off */
    const rob = { next: 1.6, breaths: 0, b: 0, rest: 3, hops: rnd(14, 26), trip: rnd(...ROBIN.wanderAfter), key: '0|0|0|0' };
    /* every gesture is a row of moments: seconds, head (up is positive), knees, tail, feathers. In between it moves on smoothly, and it always ends at rest */
    const GESTURES = {
      look: () => { const a = [12, 9, 13, -7][Math.random() * 4 | 0], b = Math.random() < .5 ? a : a > 0 ? 4 : -2, w = rnd(.5, 1.3), v = w + rnd(.4, 1.1); return [[.13, a], [w, a], [w + .12, b], [v, b], [v + .15]]; },
      first: () => [[.14, 12], [2.3, 12], [2.46]],
      bob: () => [[.09, 3, 3, -11], [.21, 0, 0, -13], [.42, 0, 0, -3], ...(Math.random() < .6 ? [[.5, 3, 3, -12], [.62, 0, 0, -13]] : []), [.98]],
      peck: () => [[.14, -9, 1, 4], [.42, -9, 1, 4], [.5, -17, 2, 7], [.58, -10, 1, 4], [.72, -10, 1, 4], [.8, -17, 2, 7], [.9, -9, 1, 4], [1.06, 8], [rnd(1.5, 2), 8], [2.14]],
      flick: () => [[.12, 0, 0, -15], [.24, 0, 0, -4], [.34, 0, 0, -14], [.72]],
      shake: () => [[.16, 0, 0, 3, 1], [.24, 5, 0, -4, 1], [.32, -5, 0, 4, 1], [.4, 5, 0, -4, 1], [.48, -4, 0, 3, 1], [.56, 3, 0, 0, .8], [.95]],
    };
    const ODDS = [['look', .4], ['bob', .3], ['peck', .12], ['flick', .09], ['shake', .09]];
    let doing = null, since = 0, latest = '';
    const begin = name => { doing = GESTURES[name](); since = 0; latest = name; };
    const pick = () => { let n = Math.random(); for (const [name, odds] of ODDS) if ((n -= odds) < 0) return name === latest && name !== 'look' ? 'look' : name; return 'look'; };
    const now = () => { let a = [0], i = 0; if (!doing) return [0, 0, 0, 0, 0]; while (i < doing.length && doing[i][0] < since) a = doing[i++]; if (i === doing.length) { doing = null; return [0, 0, 0, 0, 0]; } const f = st(a[0], doing[i][0], since); return [0, 1, 2, 3, 4].map(n => mix(a[n] || 0, doing[i][n] || 0, f)); };
    if (ROBIN.soon) { rob.hops = 9; rob.trip = 20; }
    const home = s.spot(ROBIN.home);
    let wings = null, act = null, clock = 0, wait = .7, where = landed ? ROBIN.home : ROBIN.start, here = landed ? home : s.spot(where), yaw = !landed && here.x < home.x ? Math.PI : 0, goal = where;
    const rest = () => { act = null; where = goal; if (where === ROBIN.home) landed = true; if (!here.air) s.sit(here, yaw); s.bird.style.visibility = here.air ? 'hidden' : ''; wings?.canvas.remove(); };
    const start = move => { act = move; rob.breaths = rob.b = 0; if (rob.key !== '0|0|0|0') { rob.key = '0|0|0|0'; s.paint(0, 0, 0); } clock = ROBIN.spots[where].air ? 0 : .04;        // straight into the movement, so the change of drawing is never seen on a bird that sits still
      if (!wings.canvas.isConnected) s.bird.after(wings.canvas); wings.show(act.pose(clock)); s.bird.style.visibility = 'hidden'; if (!here.air) s.sit(here, yaw); };
    const flyTo = name => { wings = wings || s.flight(); const to = s.spot(name), move = wings.route(here, to, yaw); goal = name; here = to; yaw = move.yaw; start(move); };
    rest();
    const sitting = () => !doing;
    function robin(dt) {
      if (act) {
        const pose = act.pose(clock += dt); if (pose) return wings.show(pose);
        const trip = where !== goal; rest();
        if (trip && where === ROBIN.home) { rob.next = 1.7; rob.first = true; } else if (trip) wait = rnd(...ROBIN.away);
        return;
      }
      if (where !== ROBIN.home) { if ((wait -= dt) <= 0) flyTo(ROBIN.home); return; }
      if (ROBIN.wander && (rob.trip -= dt) <= 0 && sitting()) { rob.trip = ROBIN.soon ? 20 : rnd(...ROBIN.wanderAgain); return flyTo(ROBIN.trip); }
      if ((rob.hops -= dt) <= 0 && sitting() && rob.trip > 6) { rob.hops = ROBIN.soon ? 9 : rnd(24, 48); wings = wings || s.flight(); return start(wings.hop(here, yaw)); }
      if (doing) since += dt; else if ((rob.next -= dt) <= 0) { begin(rob.first ? 'first' : pick()); rob.first = false; rob.next = rnd(1.4, 4.2); }
      if (rob.breaths > 0) { rob.b += dt / 2.7; if (rob.b >= rob.breaths) { rob.breaths = 0; rob.b = 0; rob.rest = rnd(3, 7); } }
      else if ((rob.rest -= dt) <= 0) rob.breaths = 2 + (Math.random() * 3 | 0);
      const [, head, knees, lift, puff] = now(), deg = Math.round(head) || 0, dip = Math.round(knees), tail = Math.round(lift / 2) * 2 || 0, br = Math.round(Math.max(puff, rob.breaths ? Math.pow(Math.sin(rob.b * Math.PI), 2) : 0) * 6) / 6, key = deg + '|' + br + '|' + tail + '|' + dip;
      if (key !== rob.key) { rob.key = key; s.paint(deg, br, tail, dip); }
    }

    /* typing: he is already at it when the page opens. As in real typing the whole hand takes part: it rides along softly, the fingers stay close to the keys,
       and the next one leaves while the last is still down. When the robin lands or flutters up he stops and looks at it, then he goes on */
    const TYPE = { float: 1.5, raise: [3.2, 2.8], beat: [.13, .24], word: [3, 8], gap: [.22, .5], words: [4, 8], think: [2.2, 4.5], look: 2.6, hand: 2.4 };
    const some = r => Math.round(rnd(...r)), typing = { next: .1, keys: some(TYPE.word), words: 9, look: 0, on: 1, turn: 0, clock: 0, up: [{ t: 9, h: 1, y: 0 }, { t: 9, h: 1, y: 0 }], hand: 0, place: .4 };
    function type(dt) {
      const t = typing, landing = act && goal === ROBIN.home, near = (a, b, speed) => a + (b - a) * (1 - Math.exp(-dt * speed));
      if (landing) t.near = true; else if (t.near) { t.near = false; t.look = TYPE.look; }            // it just came down on the laptop
      t.look -= dt; t.next -= dt; t.clock += dt; const busy = t.look <= 0 && !(act && where === ROBIN.home);
      if (busy && t.next <= 0) {
        if (Math.random() < .72) t.turn = 1 - t.turn;                                              // mostly the other finger, sometimes the same one again
        t.up[t.turn].t = 0; t.up[t.turn].h = rnd(.55, 1); t.next = rnd(...TYPE.beat);
        if (--t.keys <= 0) { t.keys = some(TYPE.word); t.place = Math.random(); t.next += rnd(...TYPE.gap); if (--t.words <= 0) { t.words = some(TYPE.words); t.next += rnd(...TYPE.think); } }      // another word, another place for the hand
      }
      t.on = near(t.on, busy && t.next < .9 ? 1 : 0, 6);                                            // at rest the hand lies down again, exactly as it was drawn
      let press = 0;
      const [a, b] = t.up.map((f, i) => {
        f.t += dt; const v = f.t, low = TYPE.float * t.on, up = st(0, .09, v) * (1 - st(.09, .16, v)), down = st(.09, .16, v) * (1 - st(.2, .4, v)); press = Math.max(press, down);
        return f.y = near(f.y, low * (1 - down) + Math.max(0, TYPE.raise[i] * f.h * t.on - low) * up, 45);      // a small lift, down, a short press, and back above the keys
      });
      t.hand = near(t.hand, t.on * TYPE.hand * (.2 + .4 * t.place + .15 * Math.sin(t.clock * 1.7) + .4 * press), 14);
      return [a, b, Math.max(0, t.hand)];
    }

    let raf = 0, last = 0, T = 60, ease = 0, shown = 0, tap = [0, 0, 0];
    const show = n => {
      const pass = (p, vao) => { gl.useProgram(p.p); gl.bindVertexArray(vao); p.set('T', T); p.set('wind', ease); };
      gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbo); gl.viewport(0, 0, G.tw, G.th); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendEquation(gl.MAX); pass(G.blade, G.bladeVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 30, G.blades);
      gl.blendEquation(gl.FUNC_ADD); gl.bindFramebuffer(gl.FRAMEBUFFER, G.ink); gl.viewport(0, 0, w, hh); gl.clear(gl.COLOR_BUFFER_BIT);
      pass(G.dot, G.dotVao); G.dot.set('tap', ...tap); gl.drawArrays(gl.POINTS, 0, G.dots);
      if (n) { G.dot.set('tap', 0, 0, 0); gl.bindVertexArray(G.dustVao); gl.bindBuffer(gl.ARRAY_BUFFER, G.dustBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dustData, 0, n * STRIDE); gl.drawArrays(gl.POINTS, 0, n); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT); pass(G.screen, G.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!shown) { shown = 1; s.out.after(cv); s.out.style.visibility = 'hidden'; }          // the same picture, so it takes over at once: the hand moves right away and is never seen twice
    };
    const frame = now => {
      raf = requestAnimationFrame(frame);
      const gap = now - last; if (gap < (small.matches ? 30 : 9)) return;        // phones draw 30 times a second, screens 60 to 75
      last = now; const dt = Math.min(gap / 1000, .05);
      ease = Math.min(1, ease + dt / 2.5); T += dt;                               // the wind picks up slowly
      if (G) { field(dt); if (!small.matches) tap = type(dt); show(dust(dt)); }
      robin(dt);
      scene.frames = (scene.frames || 0) + 1;
    };
    const wake = () => {
      const go = !paused && seen && !document.hidden && !calmer.matches;
      if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    life = {
      s, wake,
      end() {
        cancelAnimationFrame(raf); raf = 0; removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave);
        s.out.style.visibility = ''; cv.remove(); if (act) landed = true; act = null; s.sit(home, 0); s.bird.style.visibility = ''; wings?.canvas.remove();
        s.paint(0, 0, 0); gl?.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
    wake();
  }
  document.addEventListener('visibilitychange', () => life?.wake());
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { seen = e.isIntersecting; life?.wake(); }).observe(scene);
  calmer.addEventListener('change', () => { if (calmer.matches) { life?.end(); life = null; } else redraw(); });

  Promise.all([load(`img/opt/hero-${look.ink ? 'ink' : 'tones'}.webp`), load('img/opt/hero-robin.webp'), document.fonts?.ready]).then(([t, b]) => {
    const c = canvas(FIG.w, FIG.h * 4); c.getContext('2d', { willReadFrequently: true }).drawImage(t, 0, 0);
    const tones = grey(c);
    let size = '', timer;
    const render = () => {
      const s = [scene.offsetWidth, scene.offsetHeight, devicePixelRatio].join();
      if (s === size || !scene.offsetWidth) return;
      size = s; draw(tones, b).catch(e => { if (e !== STALE) scene.classList.add('is-still'); });
    };
    redraw = () => { size = ''; render(); };
    render();
    new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(render, 160); }).observe(scene);
  }).catch(() => scene.classList.add('is-still'));      // the pre-rendered particle drawing takes over
})();
