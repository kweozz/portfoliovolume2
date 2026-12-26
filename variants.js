/* Preview only. The page is unchanged unless the address asks for another version:
   ?icons=loose|glass  ?systems=letters|field  ?proto=timer  ?meet=fine  ?twig=1.12  ?only=.xp--a (shows one part, for review.html) */
(() => {
  'use strict';
  const ask = new URLSearchParams(location.search), root = document.documentElement;
  if (![...ask.keys()].some(k => /^(icons|systems|proto|meet|twig|only)$/.test(k))) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, $ = (s, e = document) => e.querySelector(s);
  const css = document.createElement('style'); document.head.append(css); const style = t => { css.textContent += t; };
  if (ask.get('twig')) root.dataset.twig = Math.min(1.3, Math.max(.8, +ask.get('twig') || 1));

  /* runs from 0 to its length in seconds each time the card starts, and goes back to 0 when the card resets */
  const mix = (a, b, t) => a + (b - a) * t, cl = v => Math.min(1, Math.max(0, v)), ease = v => (v = cl(v)) * v * v * (v * (v * 6 - 15) + 10), part = (t, a, b) => ease((t - a) / (b - a));
  const timeline = (card, seconds, draw) => {
    let raf = 0, t = 0, last = 0; card.dataset.ms = seconds * 1000 + 300;
    const run = now => { const on = card.classList.contains('is-on'), dt = Math.min(.05, (now - last) / 1000); last = now; t = on ? Math.min(seconds, t + dt) : Math.max(0, t - dt * seconds / .9); draw(t); raf = on ? t < seconds ? requestAnimationFrame(run) : 0 : t > 0 ? requestAnimationFrame(run) : 0; };
    if (calm) return draw(seconds);
    draw(0); new MutationObserver(() => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(run); } }).observe(card, { attributeFilter: ['class'] });
  };
  const light = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const INK = [25, 53, 155], WHITE = [255, 255, 255], rgb = c => `rgb(${c.map(Math.round)})`, set = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  const swap = (card, html) => { const old = $('.demo', card), box = document.createElement('div'); box.innerHTML = html; const now = box.firstElementChild; old.replaceWith(now); return now; };

  /* ---------- icons ---------- */
  const icons = ask.get('icons');
  if (icons === 'loose') style(`.xp__icon svg { width: 28px; height: 28px; margin: -3px; } .xp--b .xp__icon svg { width: 30px; height: 30px; margin: -4px; } .xp--c .xp__icon svg { width: 27px; height: 27px; margin: -2px -1px; }`);      /* the same visual weight, not the same box */
  if (icons === 'glass') {
    const line = ['<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><circle cx="16.5" cy="16.5" r="3.5"/>', '<path d="M5.2 4.4l14 5.9c.9.4.8 1.7-.1 2l-5.2 1.5-1.8 5.2c-.3.9-1.6 1-2 .1L4 5.6c-.3-.8.4-1.5 1.2-1.2z"/>', '<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>'];
    document.querySelectorAll('.xp__icon').forEach((e, i) => { e.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${line[i]}</svg>`; });
    style(`.xp__icon { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 16px; background: rgba(255,255,255,.16); border: 1px solid rgba(255,255,255,.35); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }
      .xp__icon svg { width: 24px; height: 24px; margin: 0; } .xp[data-tone="light"] .xp__icon { background: rgba(255,255,255,.7); border-color: rgba(20,40,80,.12); }`);
  }

  const tick = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path class="v-cross" d="M4.5 4.5l7 7M11.5 4.5l-7 7"/><path class="v-tick" d="M3.5 8.5l3 3 6-7"/></svg>';
  const row = (name, end) => `<p class="v-row"><span>${name}</span><b></b><em>${tick}<i>${end}</i></em></p>`;
  const verdict = (r, ok, yes, no) => { r.classList.toggle('is-ok', ok); set($('i', r), ok ? yes : no); };
  const ROW = `.v-row { display: flex; align-items: center; gap: 8px; margin: 0; font-size: .8125rem; line-height: 20px; color: #161718; } .v-row b { margin-left: auto; font-weight: 500; font-variant-numeric: tabular-nums; }
    .v-row em { display: flex; align-items: center; gap: 4px; width: 72px; font-style: normal; } .v-row i { font-style: normal; } .v-row svg { width: 16px; height: 16px; } .v-row path { opacity: 1 !important; stroke-dashoffset: 0 !important; stroke-dasharray: none !important; transition: none !important; } .v-row .v-tick, .v-row.is-ok .v-cross { display: none; } .v-row.is-ok .v-tick { display: block; }`;
  const systems = ask.get('systems'), a = $('.xp--a');

  /* ---------- design systems: the letters, on a calm part of the photo ---------- */
  if (systems === 'letters') {
    const box = swap(a, `<div class="demo v-letters" aria-hidden="true"><span class="v-aa">Aa</span>${row('Contrast', 'Fails')}</div>`), aa = $('.v-aa', box), r = $('.v-row', box), PAPER = [226, 240, 251];
    style(ROW + `.v-letters { align-self: flex-end; display: grid; gap: 16px; width: 216px; margin-right: 24px; } .v-aa { font-size: 9rem; letter-spacing: -.06em; line-height: .9; }
      .v-letters::before { content: ""; position: absolute; inset: -64px -72px; z-index: -1; background: radial-gradient(closest-side, rgba(236,246,253,.92) 40%, rgba(236,246,253,0)); } .v-letters .v-row { padding-top: 12px; border-top: 1px solid rgba(22,23,24,.2); }
      @media (max-width: 860px) { .v-letters { width: 176px; margin: 8px 0 0; } .v-aa { font-size: 7rem; } }`);
    timeline(a, 3.4, t => { const c = INK.map((v, i) => mix(mix(PAPER[i], v, .16), v, part(t, .5, 3))), k = contrast(c, PAPER); aa.style.color = rgb(c); set($('b', r), k.toFixed(1) + ':1'); verdict(r, k >= 4.5, 'Passes', 'Fails'); });
  }

  /* ---------- design systems: one real component, checked while it is being fixed ---------- */
  if (systems === 'field') {
    const box = swap(a, `<div class="demo v-field" aria-hidden="true"><div class="v-input"><small>Email</small><span>hello@studio.com<u></u></span></div>${row('Border contrast', 'Fails')}${row('Keyboard focus', 'Missing')}</div>`), field = $('.v-input', box), caret = $('u', box), [r1, r2] = box.querySelectorAll('.v-row');
    style(ROW + `.v-field { display: grid; gap: 12px; width: 312px; max-width: 100%; padding: 20px; border-radius: 20px; background: #fff; } .v-field .v-row em { width: 76px; }
      .v-input { margin-bottom: 8px; padding: 10px 16px 12px; border: 1.5px solid; border-radius: 12px; color: #161718; } .v-input small { display: block; font-size: .75rem; line-height: 16px; color: #5f6368; } .v-input span { display: flex; align-items: center; font-size: 1rem; line-height: 24px; } .v-input u { width: 1.5px; height: 20px; margin-left: 2px; background: #19359b; }`);
    timeline(a, 4.2, t => {
      const c = [212, 216, 222].map((v, i) => mix(v, INK[i], part(t, .6, 2.2))), k = contrast(c, WHITE), f = part(t, 2.5, 3.2);
      field.style.borderColor = rgb(c); field.style.boxShadow = `0 0 0 ${(f * 4).toFixed(2)}px rgba(25,53,155,${(f * .22).toFixed(3)})`; caret.style.opacity = f;
      set($('b', r1), k.toFixed(1) + ':1'); verdict(r1, k >= 3, 'Passes', 'Fails'); verdict(r2, f > .5, 'Visible', 'Missing');
    });
  }

  /* ---------- prototyping: a wireframe becomes a focus timer, and one drag sets the time ---------- */
  if (ask.get('proto') === 'timer') {
    const b = $('.xp--b'), RAD = 62, arc = (from, to) => { const p = v => { const q = v * Math.PI * 2 - Math.PI / 2; return (112 + RAD * Math.cos(q)).toFixed(2) + ' ' + (118 + RAD * Math.sin(q)).toFixed(2); }; return `M${p(from)}A${RAD} ${RAD} 0 ${to - from > .5 ? 1 : 0} 1 ${p(to)}`; };
    const box = swap(b, `<svg class="demo v-timer" viewBox="0 0 224 224" fill="none" aria-hidden="true"><rect class="v-face" x="1" y="1" width="222" height="222" rx="28"/><rect class="v-line v-l1" pathLength="1" x="1" y="1" width="222" height="222" rx="28"/>
      <circle class="v-track" cx="112" cy="118" r="${RAD}"/><path class="v-line v-l2" pathLength="1" d="${arc(0, .4999)}${arc(.5, .9999).replace('M', 'L')}"/>
      <path class="v-line v-l3" pathLength="1" d="M20 28h48"/><path class="v-line v-l3" pathLength="1" d="M88 114h48"/><path class="v-line v-l3" pathLength="1" d="M98 134h28"/>
      <path class="v-arc"/><g class="v-text"><text x="20" y="33" font-size="14">Focus</text><text class="v-num" x="112" y="126" font-size="36" text-anchor="middle">25</text><text x="112" y="146" font-size="13" text-anchor="middle" fill="#5f6368">min</text></g><circle class="v-knob" r="9"/><circle class="v-touch" r="20"/></svg>`);
    style(`.v-timer { width: 224px; height: 224px; overflow: visible; font-family: inherit; } .v-face { fill: #fff; } .v-line { stroke: #fff; stroke-width: 1.5; stroke-linecap: round; stroke-dasharray: 1; transition: none !important; } .v-track { stroke: #e6e8ec; stroke-width: 8; } .v-arc { stroke: #19359b; stroke-width: 8; stroke-linecap: round; stroke-dasharray: none !important; stroke-dashoffset: 0 !important; opacity: 1 !important; transition: none !important; }
      .v-text { fill: #161718; font-variant-numeric: tabular-nums; } .v-num { letter-spacing: -.04em; } .v-knob { fill: #fff; stroke: #19359b; stroke-width: 3; } .v-touch { fill: rgba(22,23,24,.14); stroke: rgba(22,23,24,.28); }
      .js .xp:not(.is-on) .v-timer .v-line { stroke-dashoffset: var(--o, 1); opacity: var(--a, 1); }
      @media (max-width: 860px) { .v-timer { width: 200px; height: 200px; } }`);
    const q = s => [...box.querySelectorAll(s)], lines = [[q('.v-l1'), .3, 1.5], [q('.v-l2'), .8, 1.8], [q('.v-l3'), 1.3, 2]], face = $('.v-face', box), track = $('.v-track', box), bar = $('.v-arc', box), knob = $('.v-knob', box), touch = $('.v-touch', box), text = $('.v-text', box), num = $('.v-num', box);
    timeline(b, 6.4, t => {
      const real = part(t, 2.2, 3), words = part(t, 2.9, 3.2), fill = part(t, 2.7, 3.7), drag = part(t, 4.2, 5.7), v = 25 / 60 * fill + 20 / 60 * drag, away = 1 - part(t, 2.8, 3.1), tint = rgb(WHITE.map((c, i) => mix(c, [206, 211, 219][i], part(t, 2.2, 2.7))));
      for (const [list, from, to] of lines) for (const e of list) { const o = 1 - part(t, from, to); e.style.setProperty('--o', o); e.style.strokeDashoffset = o; const show = (o < .999 ? 1 : 0) * away; e.style.setProperty('--a', show); e.style.opacity = show; e.style.stroke = tint; }
      face.style.opacity = real; track.style.opacity = real; text.style.opacity = words; bar.setAttribute('d', arc(0, Math.max(.0001, v))); bar.style.visibility = knob.style.visibility = fill > .002 ? '' : 'hidden';
      const w = v * Math.PI * 2 - Math.PI / 2, x = 112 + RAD * Math.cos(w), y = 118 + RAD * Math.sin(w); for (const e of [knob, touch]) { e.setAttribute('cx', x); e.setAttribute('cy', y); }
      const press = part(t, 3.8, 4.2) * (1 - part(t, 5.8, 6.3)); touch.style.opacity = press; touch.setAttribute('r', mix(28, 18, press)); set(num, String(Math.round(25 + 20 * drag)));
    });
  }

  /* ---------- product: the same drawing. The two lines arrive and leave as one, in one movement ---------- */
  if (ask.get('meet') === 'fine') {
    const c = $('.xp--c'), box = $('.demo--meet', c), [p1, p2, p3] = box.querySelectorAll('path'), [l1, l2, l3] = box.querySelectorAll('span');
    style(`.demo--meet path, .demo--meet span { transition: none !important; } .demo--meet path { stroke-width: 1.75; } .demo--meet path:nth-child(3) { stroke-width: 2.5; } .demo--meet span { font-size: 1rem; font-weight: 500; } @media (max-width: 860px) { .demo--meet path { stroke-width: 2.5; } .demo--meet path:nth-child(3) { stroke-width: 3.5; } .demo--meet span { font-size: .9375rem; } }`);
    timeline(c, 3.6, t => {
      const way = 1.5 * part(t, .5, 3), one = cl(way), two = cl((way - 1) * 2);
      for (const [e, v] of [[p1, one], [p2, one], [p3, two]]) { e.style.strokeDashoffset = 1 - v; e.style.opacity = v > .001 ? 1 : 0; }
      for (const [e, k] of [[l1, part(t, .1, .8)], [l2, part(t, .1, .8)], [l3, part(t, 2.1, 2.9)]]) { e.style.opacity = 1; e.style.clipPath = `inset(-4px ${((1 - k) * 100).toFixed(1)}% -4px 0)`; }      // the words are uncovered at full strength, never half visible
    });
  }

  /* ---------- one part on its own, for the review page ---------- */
  const only = ask.get('only');
  if (/^\.(xp--[abc]|footer__card)$/.test(only)) {
    const part = $(only); for (let e = part; e && e !== document.body; e = e.parentElement) for (const o of [...e.parentElement.children]) if (o !== e && !/^(SCRIPT|STYLE)$/.test(o.tagName)) o.remove();
    for (let e = part.parentElement; e && e !== document.body; e = e.parentElement) e.style.cssText += 'padding:0;margin:0;border:0;max-width:none;width:auto;background:none';
    part.classList.add('is-in'); part.style.margin = '24px';
    if (only !== '.footer__card') { part.parentElement.style.display = 'block'; style(`${only} { width: min(656px, calc(100vw - 48px)); } .xp--c { width: calc(100vw - 48px) !important; }`); }
    else style('.footer__card { width: calc(100vw - 48px) !important; max-width: none; } footer, footer * { background-image: none; } footer::before, footer::after { display: none; }');
    style('html { scrollbar-width: none; scroll-behavior: auto; } body { min-height: 0; background: #fff; } .skip-link { display: none; }');
    const tell = () => { const r = part.getBoundingClientRect(); parent !== window && parent.postMessage({ card: r.height + 48, wide: r.width + 48 }, location.origin); };
    new ResizeObserver(tell).observe(part);
    addEventListener('message', e => { if (e.origin === location.origin && e.data === 'again') location.reload(); });
  }
})();
