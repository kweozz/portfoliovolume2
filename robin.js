/* ===========================================================
   The robin travels along: once it has left the screen with the hero, it turns up again further down.
   It rests on the thin lines beside the section titles and on the edges of a few cards, and ends on the branch of the contact card and the mail button.
   It stays in the background: it never comes while you scroll, only once you have stopped for a moment, and then not again for a while.
   A place that scrolls away takes it along. On the case pages it is only at the contact card. It never rests on text and never catches a click.
   How it is printed, sits and flies is the same as in hero-particles.js, in page pixels instead of the units of the drawing.
   Less motion asked for: this file does nothing, and contact-branch.js leaves a still robin on the button.
   =========================================================== */
(() => {
  'use strict';
  const calmer = matchMedia('(prefers-reduced-motion: reduce)'), mail = document.querySelector('.footer__card--branch .btn');
  if (!mail || calmer.matches) return;
  const linkedin = mail.nextElementSibling;

  /* where it may land: the top edge of an element, x from 0 to 1 along it. The last one is where it wants to end */
  const PERCHES = [
    ['#work .section-label .rule', .8], ['#work .card--c', .66], ['#work .card--wide', .8],
    ['#expertise .section-label .rule', .72], ['#expertise .xp--c', .8], ['#about .section-label .rule', .8], ['#about .ai__points > :last-child', .72],
  ].map(([s, x]) => ({ el: document.querySelector(s), x })).filter(p => p.el);
  const MAIL = { el: mail, x: .5, button: true }, OTHER = { el: linkedin, x: .5, button: true };
  const twig = document.querySelector('.footer__branch'), BRANCH = { el: twig, at: () => twig.perch?.() };
  PERCHES.push(MAIL);

  const BIRD = { x: 0, y: 0, s: .2167, w: 240, h: 203, fx: 101.1, fy: 183.8 };
  const look = { dot: [25, 53, 155], paper: '#fafafa', ink: true };
  const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const st = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const mix = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + (b - a) * Math.random(), R = Math.random;
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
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
  
  /* everything that depends on the sharpness of the screen */
  const build = (birdImg, dpr) => {
    const u = 1, bs = BIRD.s, left = -BIRD.fx * bs, upper = -BIRD.fy * bs;
    const bw = Math.ceil(BIRD.w * bs * dpr), bh = Math.ceil(BIRD.h * bs * dpr), fit = v => Math.ceil(Math.ceil(v / dpr) * dpr), cw = fit(bw), ch = fit(bh), bird = canvas(cw, ch), bp = Math.max(1, Math.floor(dpr)), bc = Math.ceil(bw / bp), br = Math.ceil(bh / bp);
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
    bird.style.cssText = `width:${cw / dpr}px;height:${ch / dpr}px;left:0;top:0;transform-origin:${BIRD.fx * bs}px 0`;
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
          return { x, y, yaw: jump ? yaw1 : mix(yaw0, yaw1, st(0, .26, s)), ph: mix(o.ph, e.ph, F) + extra * s / T, amp: mix(o.f, 1, b) * (1 - .12 * b), open: mix(.86, 1, o.f), brake: b, pitch: mix(cl(-25 + o.climb * .8, -40, 14), 34, b), trail: mix(mix(26, 44, air), 30, b), spread: Math.max(b, .5 * (1 - air)), slim: air * (1 - b),
            reach: Math.max(jump ? 1 - st(.07, .24, s) : 0, near), swing: near ? -11 : 14 + 30 * gone, down: 1 - gone, slip, give: jump ? 17 * (1 - st(0, .05, s)) : 0 };
        }
        if (!land) return null;
        const s = t - off - T; if (s > .215) return null;            // as the wings close, the seated robin takes over             // the feet hold, the body still travels a little, the legs take it
        const run = TOUCH * s * Math.exp(-s * 23), sink = s * 22 * Math.exp(1 - s * 22), fold = 1 - st(.03, .24, s);
        return { x: B.x + h * run, y: B.y, yaw: yaw1, slip: [h * run / SIZE, 0], ph: Math.PI / 2 + 2.2 * st(0, .26, s), amp: .88, open: fold, brake: 1, pitch: 34 * Math.exp(-s * 15) - 9 * s * 20 * Math.exp(1 - s * 20), trail: 30 * Math.exp(-s * 16) - 13 * s * 18 * Math.exp(1 - s * 18), spread: 1 - st(0, .2, s), give: 15 * sink };
      };
      return { pose, yaw: yaw1, off: jump ? off : -1, touch: land ? off + T : 99, time: off + T };
    };
    /* a small flutter on the spot: a push, a few beats, a little way up and round, and down on the same toes */
    const HOP = { off: .1, air: .6, high: 30, beats: 6 };
    const hop = (A, yaw) => ({ yaw, off: HOP.off, touch: HOP.off + HOP.air, time: HOP.off + HOP.air, pose: t => {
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
    const sit = (x, y, yaw) => { bird.style.transform = `translate(${Math.round((x + left) * dpr) / dpr}px,${Math.round((y + upper) * dpr) / dpr}px)${yaw ? ' scaleX(-1)' : ''}`; };
    return { bird, paint, sit, ...flight() };
  };

  const start = birdImg => {
    const sky = document.createElement('div'); sky.className = 'robin-sky'; sky.setAttribute('aria-hidden', 'true'); document.body.append(sky);
    let s, dpr;
    const make = () => { dpr = devicePixelRatio || 1; s = build(birdImg, dpr); s.bird.style.visibility = 'hidden'; s.paint(0, 0, 0); sky.replaceChildren(s.bird, s.canvas); };
    make();

    const hero = () => document.querySelector('.hero__scene [data-layer="robin"]') || document.querySelector('.hero__scene');
    const spot = p => { if (p.at) return p.at(); const r = p.el.getBoundingClientRect(); return { x: r.left + scrollX + r.width * p.x, y: r.top + scrollY - (p.button ? 1.8 : 1) }; };
    /* its place may move, a button that is hovered for example */
    let on = null, goal = null, here = { x: 0, y: 0 }, yaw = 0, act = null, clock = 0, pace = 1, shown = false, stay = 0, wish = null, wishAt = 0;
    let rest = 3, breaths = 0, b = 0, next = 1.6, hops = rnd(30, 50), key = '0|0|0|0', near = false, lastHop = 0;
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
  const now_ = () => { let a = [0], i = 0; if (!doing) return [0, 0, 0, 0, 0]; while (i < doing.length && doing[i][0] < since) a = doing[i++]; if (i === doing.length) { doing = null; return [0, 0, 0, 0, 0]; } const f = st(a[0], doing[i][0], since); return [0, 1, 2, 3, 4].map(n => mix(a[n] || 0, doing[i][n] || 0, f)); };
    const tell = detail => dispatchEvent(new CustomEvent('robin', { detail }));
    let from = null, target = null, left = true, down = true, last_ = null;                  // the spots a flight was planned between, and whether its feet let go and touched
    const land = () => { const moved = on !== goal; act = null; on = goal; s.canvas.style.visibility = 'hidden'; shown = !!on; s.bird.style.visibility = shown ? '' : 'hidden'; if (on) { here = spot(on); s.sit(here.x, here.y, yaw); next = .9; if (moved) stay = on === BRANCH ? rnd(3.2, 5) : rnd(26, 44); tell({ load: +(on === BRANCH) }); } };
    const go = move => { act = move; clock = .04; left = move.off < 0; down = false; last_ = null; doing = null; breaths = b = 0; if (key !== '0|0|0|0') { key = '0|0|0|0'; s.paint(0, 0, 0); } s.show(act.pose(clock)); s.bird.style.visibility = 'hidden'; };
    const vanish = () => { act = null; on = goal = null; shown = false; s.bird.style.visibility = s.canvas.style.visibility = 'hidden'; tell({ load: 0 }); };
    const flyTo = p => {
      const v = innerHeight, air = act && last_, now = air ? last_ : here, seen = (shown || air) && now.y > scrollY + 10 && now.y < scrollY + v + 30;
      let a = air ? { x: last_.x, y: last_.y, air: true } : here, to;
      if (p) {
        to = spot(p);
        /* never a long way: when it was left behind, it comes in over the nearest edge of the screen, close to where it is going */
        if (!seen) {
          const y = to.y - scrollY, below = drift ? drift > 0 : y < v / 2, side = to.x > innerWidth / 2 ? 1 : -1, over = Math.min(y, v - y) + 50;
          a = innerWidth > 900 && Math.abs(side > 0 ? innerWidth - to.x : to.x) < over ? { x: side > 0 ? innerWidth + 10 : -10, y: to.y - 110, air: true } : { x: cl(to.x - side * 120, 30, innerWidth - 30), y: below && y < v * .7 ? scrollY - 30 : y > v * .5 ? scrollY + v + 40 : scrollY - 30, air: true };
        }
      } else { if (!seen) return vanish(); to = { x: a.x + (a.x > innerWidth / 2 ? -1 : 1) * 200, y: scrollY - 70, air: true }; }
      const move = s.route(a, to, air ? last_.yaw : yaw); pace = cl(move.time / 1.05, 1, 1.55);
      from = a.air ? null : { p: on, ...a }; target = p ? { p, ...to } : null;
      if (on === BRANCH && a.air) tell({ load: 0 });
      goal = p; yaw = move.yaw; go(move);
    };
    const hop = () => { if (act || !on || performance.now() - lastHop < 1500) return; lastHop = performance.now(); pace = 1; goal = on; hops = rnd(40, 80); from = { p: on, ...here }; target = { p: on, ...here }; go(s.hop(here, yaw)); };

    /* which place suits this part of the page */
    const inView = (p, a, b) => { const y = p.at ? ((p.at()?.y ?? -9e4) - scrollY) / innerHeight : p.el.getBoundingClientRect().top / innerHeight; return y > a && y < b; };
    /* where a place will be on the screen by the time it gets there, if you keep scrolling like this */
    const later = p => (p.at ? ((p.at()?.y ?? -9e4) - scrollY) : p.el.getBoundingClientRect().top) / innerHeight - cl(drift * .8 / innerHeight, -.8, .8);
    const sees = p => { const y = later(p); return y > .1 && y < .92 && inView(p, .04, .98); };
    const choose = () => {
      const h = hero(); if (h && h.getBoundingClientRect().bottom > 0) return null;         // the one in the hero is still in sight
      if (inView(MAIL, .1, .97)) {                                                            // first the branch, a little later the button, and now and then back up
        if (wish) return wish;
        if (!inView(BRANCH, .08, .92)) return MAIL;
        if (on !== BRANCH && on !== MAIL && on !== OTHER) return BRANCH;
        return stay > 0 ? on === OTHER ? MAIL : on : on === BRANCH ? MAIL : BRANCH;
      }
      if (on === BRANCH && inView(BRANCH, -.02, 1.02)) return on;
      if (on && on !== OTHER && inView(on, -.02, 1.02)) return on;                             // it does not hop along, it stays where it is
      let best = on === OTHER ? MAIL : on, d = 9;
      for (const p of PERCHES) if (inView(p, .08, .92)) { const y = later(p), e = Math.abs(y - .5) + (shown ? Math.abs(spot(p).y - here.y) / innerHeight * .5 : 0); if (y < .14 || y > .88) continue; if (e < d) { d = e; best = p; } }
      return best;
    };

    let raf = 0, last = 0, y0 = scrollY, speed = 0, drift = 0, idle = 0, paused = false, quiet = 0, came = -1e9;
    const PAUSE = .8, BETWEEN = 12000;                                                         // seconds you stand still before it comes, and the least time between two visits
    const ends = p => p === MAIL || p === BRANCH || p === OTHER;
    const frame = now => {
      raf = requestAnimationFrame(frame);
      const gap = now - last; if (gap < 9) return;
      last = now; const dt = Math.min(gap / 1000, .05);
      drift = mix(drift, (scrollY - y0) / dt, .2); if (Math.abs(drift) < 4) drift = 0; speed = Math.abs(drift); y0 = scrollY; quiet = speed ? 0 : quiet + dt;
      if (act) {
        clock += dt * pace;
        /* a perch can move: the twig swings and a button lifts. It leaves from where its feet are now, and it lands where the perch is by then */
        const pose = act.pose(clock); if (!pose) return land();
        for (const [e, w] of [[from, 1 - st(act.off, act.off + .16, clock)], [target, st(act.touch - .45, act.touch - .05, clock)]]) if (e && w) { const n = spot(e.p); if (n) { pose.x += (n.x - e.x) * w; pose.y += (n.y - e.y) * w; } }
        if (!left && clock >= act.off) { left = true; if (on === BRANCH) tell({ load: 0, push: 16 }); }                        // the jump pushes the twig down, then it springs up
        if (!down && clock >= act.touch) { down = true; if (goal === BRANCH) tell({ load: 1, push: 34 }); }                    // the moment its feet touch
        s.show(pose); last_ = { x: pose.x, y: pose.y, yaw: pose.yaw }; tell(pose.open > .3 ? { x: pose.x, y: pose.y } : {});
        if (goal && !down && !inView(goal, -.05, 1.05) && (pose.y < scrollY - 20 || pose.y > scrollY + innerHeight + 70)) return vanish();          // you have scrolled on: it does not chase you
        return;
      }
      const p = choose(), pending = wish && now < wishAt;
      if (p !== on && !pending && (!p ? speed < 900 : p === wish || sees(p) && (ends(p) ? quiet > .3 : quiet > PAUSE && now - came > BETWEEN))) { if (p) came = now; return flyTo(p); }
      const visible = shown && on && inView(on, -.1, 1.1);
      if (!visible) { if ((idle += dt) > .8 && speed < 1 && p === on) { cancelAnimationFrame(raf); raf = 0; } return; }
      idle = 0; if (!near) stay -= dt;
      const at = spot(on); if (Math.abs(at.x - here.x) > .05 || Math.abs(at.y - here.y) > .05) { here = at; s.sit(here.x, here.y, yaw); }
      if ((hops -= dt) <= 0 && !doing) return hop();
      if (near && !doing) { begin('first'); doing = [[.14, 12], [.9, 12], [1.1]]; } else if (doing) since += dt; else if ((next -= dt) <= 0) { begin(pick()); next = rnd(1.4, 4.2); }
      if (breaths > 0) { b += dt / 2.7; if (b >= breaths) { breaths = b = 0; rest = rnd(3, 7); } } else if ((rest -= dt) <= 0) breaths = 2 + (Math.random() * 3 | 0);
      const [, head, knees, lift, puff] = now_(), deg = Math.round(head) || 0, dip = Math.round(knees), tail = Math.round(lift / 2) * 2 || 0, br = Math.round(Math.max(puff, breaths ? Math.pow(Math.sin(b * Math.PI), 2) : 0) * 6) / 6, k = deg + '|' + br + '|' + tail + '|' + dip;
      if (k !== key) { key = k; s.paint(deg, br, tail, dip); }
    };
    const wake = () => { if (!raf && !document.hidden && !calmer.matches && !paused) { idle = 0; last = performance.now(); raf = requestAnimationFrame(frame); } };

    /* it notices you: it looks up when the cursor comes close, flutters up when you touch it, and hops along to the button you point at */
    const notice = e => { if (!shown || act) return near = false; const d = Math.hypot(e.pageX - here.x, e.pageY - here.y + 20); near = d < 110; if (d < 34) hop(); };
    addEventListener('pointermove', notice, { passive: true }); addEventListener('pointerdown', notice, { passive: true });
    if (matchMedia('(hover: hover)').matches) {
      linkedin.addEventListener('pointerenter', () => { wish = OTHER; wishAt = performance.now() + 140; wake(); });
      linkedin.addEventListener('pointerleave', () => { wish = null; if (on === OTHER) { wish = OTHER; wishAt = 0; setTimeout(() => { if (!linkedin.matches(':hover')) wish = null; }, 1600); } });
      mail.addEventListener('pointerenter', () => { wish = null; if (on === MAIL) hop(); else if (on === BRANCH) stay = 0; });
    }
    addEventListener('scroll', wake, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); });
    new ResizeObserver(() => { sky.style.height = document.body.offsetHeight + 'px'; if (dpr !== (devicePixelRatio || 1)) { act = null; make(); key = '0|0|0|0'; if (on) land(); } wake(); }).observe(document.body);
    addEventListener('motion', e => { paused = e.detail; if (paused) { cancelAnimationFrame(raf); raf = 0; if (act) land(); } else wake(); });          // the pause button in the hero stops it too
    calmer.addEventListener('change', () => { const off = calmer.matches; document.documentElement.classList.toggle('has-robin', !off); if (off) { cancelAnimationFrame(raf); raf = 0; act = null; on = goal = null; shown = false; s.bird.style.visibility = s.canvas.style.visibility = 'hidden'; } else wake(); });
    document.documentElement.classList.add('has-robin');
    wake();
  };

  const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => start(img); img.src = 'img/opt/hero-robin.webp';
})();
