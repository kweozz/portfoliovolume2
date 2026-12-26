/* ===========================================================
   The small drawings in cobalt ink (img[data-dots]) answer to the mouse the way the hero does: the pointer moves the air,
   the air takes the dots along, and they drift back to their place. One pixel of the picture is one dot.
   Nothing runs until the mouse comes by, and it stops as soon as every dot is home; at rest you see the picture itself.
   Not on touch, not with less motion, and not while the hero is paused.
   =========================================================== */
(() => {
  'use strict';
  const pics = [...document.querySelectorAll('img[data-dots]')], calmer = matchMedia('(prefers-reduced-motion: reduce)');
  if (!pics.length) return;
  const C = 16, EDGE = 64, QUICK = 1.3, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  let paused = false; addEventListener('motion', e => { paused = e.detail; });

  pics.forEach(img => {
    let S = null, raf = 0, last = 0, still = 0;
    const INK = img.dataset.dots === '#fff' ? 0xffffffff : 0xff9b3519;          // white on the photo cards, else #19359b
    const cur = { x: 0, y: 0, ox: 0, oy: 0, vx: 0, vy: 0, inside: false };

    /* the picture taken apart: where every dot belongs and how loose it is */
    const open = () => {
      const w = img.naturalWidth, h = img.naturalHeight, W = w + EDGE * 2, H = h + EDGE * 2, read = Object.assign(document.createElement('canvas'), { width: w, height: h }), r = read.getContext('2d');
      r.drawImage(img, 0, 0); let px; try { px = r.getImageData(0, 0, w, h).data; } catch { return null; }
      const dots = []; for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (px[i] > 127) dots.push(x, y);
      const n = dots.length / 2, loose = new Float32Array(n), turn = new Float32Array(n); for (let i = 0; i < n; i++) { loose[i] = .5 + .85 * Math.random(); turn[i] = (Math.random() - .5) * 1.1; }
      const u = Math.max(1, Math.round(devicePixelRatio || 1)), cv = Object.assign(document.createElement('canvas'), { width: W * u, height: H * u }), g = cv.getContext('2d'), out = g.createImageData(W * u, H * u);
      cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = `position:absolute;width:${W}px;height:${H}px;max-width:none;pointer-events:none;image-rendering:pixelated;visibility:hidden`;
      const GW = Math.ceil(W / C) + 1, GH = Math.ceil(H / C) + 1, f = () => new Float32Array(GW * GH);
      img.after(cv);
      return { W, H, u, cv, g, out, ink: new Uint32Array(out.data.buffer), dots: Int16Array.from(dots), n, loose, turn, GW, GH, ax: f(), ay: f(), bx: f(), by: f(), px: f(), py: f(), press: f(), div: f() };
    };
    const place = () => { S.cv.style.left = img.offsetLeft - EDGE + 'px'; S.cv.style.top = img.offsetTop - EDGE + 'px'; };
    const look = (f, x, y) => { const { GW, GH } = S; x = cl(x, 0, GW - 1.001); y = cl(y, 0, GH - 1.001); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * GW + i; return (f[o] * (1 - u) + f[o + 1] * u) * (1 - v) + (f[o + GW] * (1 - u) + f[o + GW + 1] * u) * v; };

    /* the same air as in hero-particles.js, on a small grid of its own */
    const air = dt => {
      const { GW, GH, press, div, px, py } = S; let { ax, ay, bx, by } = S, sx = 0, sy = 0;
      if (cur.inside) { sx = cl((cur.x - cur.ox) / dt, -1500, 1500); sy = cl((cur.y - cur.oy) / dt, -1500, 1500); }
      const fx = cur.ox, fy = cur.oy, lx = cur.x - fx, ly = cur.y - fy, len = lx * lx + ly * ly, a = 1 - Math.exp(-dt * 14); cur.ox = cur.x; cur.oy = cur.y;
      cur.vx += (sx - cur.vx) * a; cur.vy += (sy - cur.vy) * a; const sp = Math.hypot(cur.vx, cur.vy);
      const soft = 210 / (sp + 420), wx = cur.vx * soft, wy = cur.vy * soft, take = 1 - Math.exp(-dt * 11), slow = Math.exp(-dt * 1.7 * QUICK);
      for (let j = 0, o = 0; j < GH; j++) for (let i = 0; i < GW; i++, o++) {
        const x = i - ax[o] * dt / C, y = j - ay[o] * dt / C; let vx = look(ax, x, y) * slow, vy = look(ay, x, y) * slow;
        if (sp > 4) {
          const t = len ? cl(((i * C - fx) * lx + (j * C - fy) * ly) / len) : 1, ex = i * C - fx - lx * t, ey = j * C - fy - ly * t, f = Math.exp(-(ex * ex + ey * ey) / 3000) * take;
          vx += (wx - vx) * f; vy += (wy - vy) * f;
        }
        bx[o] = vx; by[o] = vy;
      }
      [ax, bx] = [bx, ax]; [ay, by] = [by, ay]; Object.assign(S, { ax, ay, bx, by });
      for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const o = j * GW + i; div[o] = (ax[o + 1] - ax[o - 1] + ay[o + GW] - ay[o - GW]) * .5; press[o] *= .8; }
      for (let n = 0; n < 10; n++) for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const o = j * GW + i; press[o] = (press[o - 1] + press[o + 1] + press[o - GW] + press[o + GW] - div[o]) * .25; }
      let most = 0; const home = Math.exp(-dt * .95 * QUICK);
      for (let j = 0, o = 0; j < GH; j++) for (let i = 0; i < GW; i++, o++) {
        if (i && j && i < GW - 1 && j < GH - 1) { ax[o] -= (press[o + 1] - press[o - 1]) * .5; ay[o] -= (press[o + GW] - press[o - GW]) * .5; }
        const x = (px[o] + ax[o] * dt * .62 * QUICK) * home, y = (py[o] + ay[o] * dt * .62 * QUICK) * home, l = Math.hypot(x, y), lim = l > 30 ? (30 + (l - 30) * .4) / l : 1;
        px[o] = x * lim; py[o] = y * lim; most = Math.max(most, l, Math.abs(ax[o]) * .02);
      }
      return most > .3 || sp > 4;
    };

    const show = () => {
      const { W, H, u, ink, dots, n, loose, turn, px, py } = S, row = W * u; ink.fill(0);
      for (let i = 0; i < n; i++) {
        const x0 = dots[i * 2] + EDGE, y0 = dots[i * 2 + 1] + EDGE, fx = look(px, x0 / C, y0 / C) * loose[i], fy = look(py, x0 / C, y0 / C) * loose[i], b = turn[i] * Math.min(1, (Math.abs(fx) + Math.abs(fy)) / 9);
        const x = Math.round((x0 + fx - fy * b) * u), y = Math.round((y0 + fy + fx * b) * u); if (x < 0 || y < 0 || x > row - u || y > H * u - u) continue;
        for (let q = 0; q < u; q++) ink.fill(INK, (y + q) * row + x, (y + q) * row + x + u);
      }
      S.g.putImageData(S.out, 0, 0);
    };
    const rest = () => { cancelAnimationFrame(raf); raf = 0; if (!S) return; for (const k of ['ax', 'ay', 'bx', 'by', 'px', 'py', 'press', 'div']) S[k].fill(0); cur.vx = cur.vy = 0; S.cv.style.visibility = 'hidden'; img.style.opacity = ''; };
    const frame = now => {
      const dt = Math.min((now - last) / 1000, .034); last = now;
      if (dt > 0) { still = air(dt) ? 0 : still + 1; show(); }
      if (still < 12) raf = requestAnimationFrame(frame); else rest();
    };

    const move = e => {
      if (e.pointerType === 'touch' || calmer.matches || paused || !img.complete || !img.naturalWidth) return;
      const r = img.getBoundingClientRect(), x = e.clientX - r.left + EDGE, y = e.clientY - r.top + EDGE, near = r.width && x > 0 && y > 0 && x < r.width + EDGE * 2 && y < r.height + EDGE * 2;
      if (!near) { cur.inside = false; return; }
      S ||= open(); if (!S) return;
      cur.x = x; cur.y = y; if (!cur.inside) { cur.ox = x; cur.oy = y; cur.inside = true; }
      if (!raf) { place(); show(); S.cv.style.visibility = ''; img.style.transition = 'none'; img.style.opacity = 0; still = 0; last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { cur.inside = false; });
    addEventListener('resize', rest); calmer.addEventListener('change', rest);
  });
})();
