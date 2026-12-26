/* ===========================================================
   Contact card: a branch and the robin from the hero, printed in the same cobalt dots.
   The branch moves the way the grass does in the hero: the printing screen stands still, and the drawing bends behind it.
   A very soft wind, leaves that turn on their own stalks, a leaf that lets go now and then,
   and air that gives way to the cursor and to the robin (robin.js). Less motion asked for: one still.
   The tone maps (white is ink) are printed at the size of the card, so the dots stay sharp on every screen.
   =========================================================== */
(() => {
  const card = document.querySelector('.footer__card--branch');
  if (!card) return;
  const branch = card.querySelector('.footer__branch'), robin = card.querySelector('.footer__robin'), mail = robin.parentElement;
  const INK = [25, 53, 155], PAPER = '#f3f4f6';
  const BIRD = { w: 240, h: 203, fx: 101, fy: 193, css: 52 };           // feet in the units of its image, and how wide it stands on the page
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const st = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const load = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const files = {}, file = src => files[src] ||= load(src);

  /* part of a tone map, read on a grid of cols by rows */
  const tones = (img, cols, rows, sy = 0, sh = img.height) => {
    const c = Object.assign(document.createElement('canvas'), { width: cols, height: rows }), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, sy, img.width, sh, 0, 0, cols, rows);
    const d = g.getImageData(0, 0, cols, rows).data, o = new Float32Array(cols * rows);
    for (let i = 0; i < o.length; i++) o[i] = d[i * 4] / 255;
    return o;
  };

  /* ordered dither carried by error diffusion, as in the hero. cell: one dot in screen pixels */
  const print = (tone, cols, rows, bayer, put) => {
    const e = Float32Array.from(tone, t => t < .025 ? 0 : t);
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const d = r % 2 ? -1 : 1, q = d > 0 ? k : cols - 1 - k, i = r * cols + q, t = tone[i];
      if (t < .025) continue;
      const on = e[i] > .5 + ((BAYER[(r % 8) * 8 + q % 8] + .5) / 64 - .5) * bayer * (1 - st(.55, .92, t)), z = e[i] - (on ? 1 : 0);
      if (q + d >= 0 && q + d < cols) e[i + d] += z * .4375;
      if (r + 1 < rows) {
        e[i + cols] += z * .3125;
        if (q - d >= 0 && q - d < cols) e[i + cols - d] += z * .1875;
        if (q + d >= 0 && q + d < cols) e[i + cols + d] += z * .0625;
      }
      if (on) put(q, r);
    }
  };

  const mix = (a, b, t) => a + (b - a) * t;
  const PAD = 24;                                                          // room around the branch, in css pixels
  /* where the leaves hold on and where their middle is, and the bare stretch where the robin can sit. All from 0 to 1 across the drawing */
  const MAPS = {
    wide: { src: 'img/opt/contact-branch.webp', perch: [.405, .562], falls: 1, leaves: [[.226, .537, .113, .513, .1], [.216, .558, .177, .69, .066], [.259, .566, .279, .7, .066], [.551, .468, .591, .29, .092], [.737, .355, .704, .553, .078], [.744, .368, .788, .508, .068], [.967, .118, .857, .15, .108]] },
    small: { src: 'img/opt/contact-branch-small.webp', perch: [.42, .428], falls: 1, leaves: [[.29, .387, .156, .357, .11], [.287, .402, .218, .528, .085], [.623, .323, .674, .136, .1], [.733, .28, .748, .439, .085]] },
  };
  let twig = null;
  async function drawBranch(dpr, cell) {
    const W = card.clientWidth, wide = W >= 520, map = MAPS[wide ? 'wide' : 'small'], row = card.querySelector('.footer__row');
    const img = await file(map.src);
    /* a leaf is about as long as the robin. Wide: it hangs in the top right corner. Narrow: it takes the room between the title and the text */
    let w, top = 0;
    const grow = +document.documentElement.dataset.twig || 1;
    if (wide) w = 408 * cl(W / 1328, .74, 1.1) * grow;
    else {
      const from = card.querySelector('.footer__title'), a = from.offsetTop + from.offsetHeight, b = row.offsetTop;
      w = Math.min(190 * Math.min(W / 342, 1.4) * grow, Math.max(0, b - a + 8) * img.width / img.height);
      top = a + (b - a - w * img.height / img.width) / 2 - 2;
      cell = Math.min(cell, 2);                                            // small leaves need finer dots on a phone
    }
    const bw = Math.round(w * dpr / cell), bh = Math.round(w * img.height / img.width * dpr / cell), pad = Math.round(PAD * dpr / cell);
    if (bw < 8) return;
    const cols = bw + pad, rows = bh + pad * 2, src = tones(img, bw, bh), tone = new Float32Array((cols + 1) * (rows + 1)), S = cols + 1;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) tone[(y + pad) * S + x + pad] = src[y * bw + x] < .27 ? 0 : src[y * bw + x];     // its shadow on the wall would only be loose specks at this size
    for (let y = 0; y < bh; y++) tone[(y + pad) * S + cols] = tone[(y + pad) * S + cols - 1];          // where it enters the card it simply goes on
    branch.width = cols * cell; branch.height = rows * cell;
    const y0 = Math.round(top * dpr - pad * cell) / dpr;
    branch.style.cssText = `width:${branch.width / dpr}px;height:${branch.height / dpr}px;top:${y0}px`;

    /* only the cells near the drawing ever print. Each knows how much the twig gives there, and which leaf it belongs to */
    const reach = Math.round(10 * dpr / cell) * 2, near = new Uint8Array(cols * rows), list = [];
    for (let y = 0; y < rows; y += 2) for (let x = 0; x < cols; x += 2) if (tone[y * S + x] || tone[y * S + x + 1] || tone[(y + 1) * S + x])
      for (let b = Math.max(0, y - reach); b <= Math.min(rows - 1, y + reach); b += 2) for (let a = Math.max(0, x - reach); a <= Math.min(cols - 1, x + reach); a += 2) near[b * cols + a] = 1;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (near[(y & ~1) * cols + (x & ~1)]) list.push(y * cols + x);
    const n = list.length, at = Int32Array.from(list), give = new Float32Array(n), sag = new Float32Array(n), hold = new Float32Array(n), leaf = new Uint8Array(n), rx = new Float32Array(n), ry = new Float32Array(n), screen = new Float32Array(n), stray = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const q = at[i] % cols, l = at[i] / cols | 0, x = (q - pad) / bw, y = (l - pad) / bh;
      give[i] = Math.pow(cl(1 - x, 0, 1.2), 1.5); sag[i] = under(1 - x, 1 - map.perch[0]);
      map.leaves.forEach(([px, py, mx, my, size], k) => { const dx = (x - mx), dy = (y - my) * bh / bw, f = 1 - st(size * .72, size * 1.25, Math.hypot(dx, dy)), v = f * st(0, size * .7, Math.hypot(x - px, (y - py) * bh / bw)); if (v > hold[i]) { hold[i] = v; leaf[i] = k; rx[i] = (x - px) * bw; ry[i] = (y - py) * bh; } });
      const noise = Math.abs(Math.sin(q * 12.9898 + l * 78.233) * 43758.5453) % 1;
      screen[i] = .06 + .88 * ((BAYER[(l & 7) * 8 + (q & 7)] + .5) / 64 * .78 + noise * .22); stray[i] = noise * 2 - 1;
    }
    const g = branch.getContext('2d'), im = g.createImageData(branch.width, branch.height), G = 8, gc = Math.ceil(cols / G) + 2, gr = Math.ceil(rows / G) + 2, field = () => new Float32Array(gc * gr);
    twig = { map, tone, S, cols, rows, cell, dpr, pad, bw, bh, n, at, give, sag, hold, leaf, rx, ry, screen, stray, g, im, soft: bw * cell / dpr / 408, sway: map.leaves.map(() => 0), swing: map.leaves.map(() => 0), px: new Uint32Array(im.data.buffer), G, gc, gr, ox: field(), oy: field(), vx: field(), vy: field(), top: y0, left: W - branch.width / dpr, floor: wide ? card.clientHeight - 40 : row.offsetTop - 6, img };
    /* on the narrowest phones there is no room for the robin between the title and the twig */
    const words = document.createRange(), walk = document.createTreeWalker(card.querySelector('.footer__title'), 4), c0 = card.getBoundingClientRect(), title = card.querySelector('.footer__title');
    let right = 0;
    while (walk.nextNode()) { words.selectNodeContents(walk.currentNode); for (const r of words.getClientRects()) { right = Math.max(right, (r.right - c0.left) * W / c0.width); } }
    const px = twig.left + (pad + map.perch[0] * bw) * cell / dpr, py = y0 + (pad + map.perch[1] * bh) * cell / dpr;
    twig.room = py - 42 > title.offsetTop + title.offsetHeight - 2 || px - 26 > right;
    place(0);
  }

  const COLOR = (255 << 24 | INK[2] << 16 | INK[1] << 8 | INK[0]) >>> 0;
  const air = [];                                                          // what stirs it: x, y, reach and push, in cells
  let bend = 0, ease = 0, T = 0, stirred = false, wings = null;
  /* the weight of the robin. The twig is a springy rod, held at the right: it hangs lower as long as someone sits on it, swings a few times after a landing and springs up when it leaves */
  let burden = 0, dip = 0, dipping = 0;
  const REST = 4.6;                                                        // how far it sinks under a sitting robin, in css pixels
  const under = (s, p) => s <= 0 ? 0 : s < p ? s * s * (3 * p - s) / (2 * p ** 3) : 1 + (s - p) * 1.5 / p * .7;
  const wave = x => { const i = Math.floor(x), f = x - i, h = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }; return mix(h(i), h(i + 1), f * f * f * (f * (f * 6 - 15) + 10)); };

  function place(dt) {
    const { map, tone, S, cols, rows, cell, dpr, n, at, give, sag, hold, leaf, rx, ry, screen, stray, g, im, soft, sway, swing, px, G, gc, gr, ox, oy, vx, vy, pad } = twig, W = cols * cell, unit = dpr / cell;
    /* slow fronts with quiet in between, like the field in the hero */
    const gust = st(.24, .84, wave(T * .21 + 3)) * mix(.25, 1, st(.3, .62, wave(T * .11 + 9)));
    const pull = (burden * REST * soft - dip) * 95 - dipping * 3.4;
    if (dt) { dipping += pull * dt; dip += dipping * dt; }
    bend = ease * ((gust - .3) * 3.4 + Math.sin(T * .52) * (1.1 + 1.9 * gust));
    /* the leaves hang on by a thin stalk: they lag behind when the twig jolts, and flutter in the draught of the wings */
    if (dt) map.leaves.forEach(([, , mx, my], k) => {
      const d = wings ? Math.hypot(wings.x - (pad + mx * twig.bw), wings.y - (twig.pad + my * twig.bh)) / unit : 999, far = under(1 - mx, 1 - map.perch[0]);
      swing[k] += (-sway[k] * 60 - swing[k] * 3.2 + pull * far * .009 * (k % 2 ? 1 : -1) + (d < 90 ? (1 - d / 90) * 9 * Math.sin(T * 31 + k * 2) : 0)) * dt; sway[k] = cl(sway[k] + swing[k] * dt, -.13, .13);
    });
    wings = null;
    const turn = map.leaves.map((_, k) => sway[k] + ease * (Math.sin(T * (.74 + k * .06) + k * 1.9) * (.022 + .05 * gust) + (gust - .3) * .045));
    if (dt && (air.length || stirred)) {
      stirred = false; const slow = Math.exp(-dt * 5.5);
      for (let y = 0, i = 0; y < gr; y++) for (let x = 0; x < gc; x++, i++) {
        let fx = 0, fy = 0;
        for (const a of air) { const dx = x * G - a.x, dy = y * G - a.y, d = Math.hypot(dx, dy) || 1; if (d < a.r) { const f = (1 - d / a.r) ** 2; fx += f * (dx / d * a.push + a.vx); fy += f * (dy / d * a.push + a.vy); } }
        vx[i] = (vx[i] + (fx - ox[i] * 34) * dt) * slow; vy[i] = (vy[i] + (fy - oy[i] * 34) * dt) * slow;
        ox[i] = cl(ox[i] + vx[i] * dt, -11 * unit, 11 * unit); oy[i] = cl(oy[i] + vy[i] * dt, -11 * unit, 11 * unit);
        if (Math.abs(ox[i]) + Math.abs(oy[i]) > .04 || Math.abs(vx[i]) + Math.abs(vy[i]) > .4) stirred = true;
      }
    }
    px.fill(0);
    for (let i = 0; i < n; i++) {
      const o = at[i], q = o % cols, r = o / cols | 0, t = turn[leaf[i]] * hold[i];
      let x = q + t * ry[i] - (bend * give[i] + dip * sag[i]) * unit * .2, y = r - t * rx[i] - (bend * give[i] + dip * sag[i]) * unit;      // which part of the drawing is behind this dot now
      if (stirred) {
        const a = q / G, b = r / G, u = a | 0, v = b | 0, f = a - u, h = b - v, k = v * gc + u, X = (ox[k] * (1 - f) + ox[k + 1] * f) * (1 - h) + (ox[k + gc] * (1 - f) + ox[k + gc + 1] * f) * h, Y = (oy[k] * (1 - f) + oy[k + 1] * f) * (1 - h) + (oy[k + gc] * (1 - f) + oy[k + gc + 1] * f) * h, loose = stray[i] * (Math.abs(X) + Math.abs(Y)) * .55;
        x -= X + loose; y -= Y - loose * .8;
      }
      if (x < 0 || y < 0 || y >= rows - 1) continue; if (x > cols - 1) x = cols - 1;
      const u = x | 0, v = y | 0, f = x - u, h = y - v, k = v * S + u;
      if ((tone[k] * (1 - f) + tone[k + 1] * f) * (1 - h) + (tone[k + S] * (1 - f) + tone[k + S + 1] * f) * h <= screen[i]) continue;
      for (let b = 0; b < cell; b++) { const p = (r * cell + b) * W + q * cell; for (let a = 0; a < cell; a++) px[p + a] = COLOR; }
    }
    g.putImageData(im, 0, 0);
  }

  /* where the robin can sit, in page pixels. It moves along with the twig */
  branch.perch = () => {
    if (!twig?.room) return null;
    const r = branch.getBoundingClientRect(), [x, y] = twig.map.perch, k = Math.pow(1 - x, 1.5), c = twig.cell / twig.dpr;
    return { x: r.left + scrollX + (twig.pad + x * twig.bw) * c + (bend * k + dip) * .2, y: r.top + scrollY + (twig.pad + y * twig.bh) * c + bend * k + dip };
  };

  /* now and then one leaf lets go. It leaves from behind its twin on the twig, sways down and dissolves before it touches anything */
  const drop = Object.assign(document.createElement('canvas'), { className: 'footer__leaf' }); drop.setAttribute('aria-hidden', 'true'); branch.after(drop);
  let falling = null, until = 5;
  const letGo = () => {
    const { map, img, bw, bh, cell, dpr, pad, left, top, floor } = twig, [px, py, mx, my, size] = map.leaves[map.falls], c = cell / dpr, R = Math.ceil(size * bw * 1.25), n = R * 2 + 8;
    const cut = Object.assign(document.createElement('canvas'), { width: R * 2, height: R * 2 }), g = cut.getContext('2d'), k = bw / img.width;
    g.imageSmoothingQuality = 'high'; g.drawImage(img, mx * img.width - R / k, my * img.height - R / k, R * 2 / k, R * 2 / k, 0, 0, R * 2, R * 2);
    const d = g.getImageData(0, 0, R * 2, R * 2); for (let i = 0; i < R * R * 4; i++) { const x = i % (R * 2) - R, y = (i / (R * 2) | 0) - R; d.data[i * 4 + 3] = 255 * (1 - st(R * .74, R * .84, Math.hypot(x, y))) * st(60, 92, d.data[i * 4]); } g.putImageData(d, 0, 0);
    drop.width = drop.height = n * cell; drop.style.width = drop.style.height = n * c + 'px';
    falling = { t: 0, cut, R, n, c, x: left + (pad + mx * bw) * c, y: top + (pad + my * bh) * c, floor, sheet: Object.assign(document.createElement('canvas'), { width: n, height: n }), down: 0 };
  };
  const fall = dt => {
    if (!falling) { if ((until -= dt) <= 0) { until = 16 + Math.random() * 18; letGo(); } return; }
    const f = falling, t = f.t += dt, free = st(0, 1.6, t); f.down += dt * 30 * free * (1 + .35 * Math.sin(t * 3 + 1));
    const x = f.x - t * 11 * free + Math.sin(t * 1.5) * 15 * free, y = f.y + f.down, gone = st(f.floor - Math.min(80, (f.floor - f.y) * .6), f.floor, y);
    if (gone >= 1) { falling = null; drop.style.visibility = 'hidden'; return; }
    const { cell, dpr } = twig, q = Math.round(x / f.c - f.n / 2), r = Math.round(y / f.c - f.n / 2), g = f.sheet.getContext('2d', { willReadFrequently: true }), o = drop.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, f.n, f.n); g.translate(x / f.c - q, y / f.c - r); g.rotate(-Math.cos(t * 1.5) * .55 * free + .1 * free * t); g.scale(1, mix(1, .62 + .38 * Math.cos(t * 1.15), free)); g.drawImage(f.cut, -f.R, -f.R);
    const d = g.getImageData(0, 0, f.n, f.n).data; o.clearRect(0, 0, drop.width, drop.height); o.fillStyle = `rgb(${INK})`;
    for (let i = 0; i < f.n * f.n; i++) { const a = i % f.n, b = i / f.n | 0; if (d[i * 4 + 3] / 255 * d[i * 4] / 255 * (1 - gone) > .05 + .9 * (BAYER[((b + r) & 7) * 8 + ((a + q) & 7)] + .5) / 64) o.fillRect(a * cell, b * cell, cell, cell); }
    drop.style.transform = `translate(${q * cell / dpr}px,${r * cell / dpr}px)`; drop.style.visibility = '';
  };

  async function drawRobin(dpr, cell) {
    const img = await file('img/opt/hero-robin.webp');                    // three tiles: tones for a dark page, tones for paper, outline
    const cols = Math.round(BIRD.css * dpr / cell), rows = Math.round(cols * BIRD.h / BIRD.w), w = cols * cell, h = rows * cell;
    robin.width = w; robin.height = h;
    const g = robin.getContext('2d'), shape = tones(img, w, h, BIRD.h * 2, BIRD.h);
    g.fillStyle = PAPER;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (shape[y * w + x] > .5) g.fillRect(x, y, 1, 1);
    g.fillStyle = `rgb(${INK})`;
    print(tones(img, cols, rows, BIRD.h, BIRD.h).map(t => cl((t - .03) * 1.06)), cols, rows, .3, (q, r) => g.fillRect(q * cell, r * cell, cell, cell));
    const s = w / dpr / BIRD.w;
    robin.style.cssText = `width:${w / dpr}px;height:${h / dpr}px;left:${mail.clientWidth * .5 - BIRD.fx * s}px;top:${-BIRD.fy * s}px`;
  }

  let key = '', near = false;
  async function draw() {
    const dpr = devicePixelRatio || 1, cell = Math.max(1, Math.floor(dpr)), now = [card.clientWidth, card.clientHeight, mail.clientWidth, dpr].join();
    if (!near || now === key) return;
    key = now; falling = null; drop.style.visibility = 'hidden';
    try { await Promise.all([drawBranch(dpr, cell), drawRobin(dpr, cell)]); } catch { return; }   // without the images the card simply stays empty
    card.classList.add('is-drawn'); wake();
  }

  /* the motion: only while the card is on screen */
  const calmer = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 680px)');
  let raf = 0, last = 0, seen = false, hand = null, paused = false;
  addEventListener('motion', e => { paused = e.detail; wake(); });          // the pause button in the hero stops this too
  const local = (x, y) => { const r = branch.getBoundingClientRect(), k = twig.dpr / twig.cell; return [(x - r.left) * k, (y - r.top) * k, k]; };
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const gap = now - last; if (gap < (small.matches ? 30 : 15)) return;
    last = now; const dt = Math.min(gap / 1000, .034);
    ease = Math.min(1, ease + dt / 2.5); T += dt;
    place(dt); fall(dt);
    air.length = 0; if (hand) { hand.vx *= .8; hand.vy *= .8; air.push(hand); }
  };
  const wake = () => {
    const go = twig && seen && !document.hidden && !calmer.matches && !paused;
    if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(card);
  document.addEventListener('visibilitychange', wake);
  calmer.addEventListener('change', () => { wake(); if (calmer.matches && twig) { for (const f of [twig.ox, twig.oy, twig.vx, twig.vy]) f.fill(0); twig.sway.fill(0); twig.swing.fill(0); stirred = false; ease = dip = dipping = burden = 0; falling = null; drop.style.visibility = 'hidden'; place(0); } });
  card.addEventListener('pointermove', e => {
    if (!raf || e.pointerType === 'touch') return;
    const [x, y, k] = local(e.clientX, e.clientY), sx = hand ? x - hand.x : 0, sy = hand ? y - hand.y : 0;
    hand = { x, y, r: 84 * k, push: 420 * k, vx: cl(sx * 26, -620 * k, 620 * k), vy: cl(sy * 26, -620 * k, 620 * k) };
  }, { passive: true });
  card.addEventListener('pointerleave', () => { hand = null; });
  addEventListener('robin', e => {                                         // what the robin does: its weight on the twig, a push as it lands or jumps, and the draught of its wings
    if (!twig) return; const d = e.detail;
    if ('load' in d) burden = d.load; if (d.push) dipping += d.push * twig.soft;
    if (d.x) { const [x, y] = local(d.x - scrollX, d.y - scrollY - 18); wings = { x, y }; }
  });

  new IntersectionObserver((list, io) => {
    if (!list.some(e => e.isIntersecting)) return;
    io.disconnect(); near = true; draw();
    let wait = 0;
    new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(draw, 120); }).observe(card);
  }, { rootMargin: '600px 0px' }).observe(card);
})();
