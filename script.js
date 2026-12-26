/* =========================================================
   Ilian Bosserez — Portfolio 2026
   Dependency-free motion: reveals, word scrub, stage parallax,
   hover videos, nav. Everything respects reduced motion and
   pauses when off-screen.
   ========================================================= */
(() => {
  'use strict';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- A note for whoever opens the inspector ---------- */
  console.log('%cFollow the white rabbit 🐇', 'font: 600 15px/1.6 Inter, system-ui, sans-serif');
  console.log('%cCurious how this was built? Say hi at il.bosserez@gmail.com', 'font: 13px/1.6 Inter, system-ui, sans-serif; color: #6b7076');
  const clamp01 = v => Math.max(0, Math.min(1, v));

  /* ---------- Smooth scroll (Lenis), desktop + motion allowed ---------- */
  let lenis = null;
  if (window.Lenis && !reduced && finePointer) {
    lenis = new Lenis({ duration: 1.15, easing: t => 1 - Math.pow(1 - t, 4), anchors: { offset: -88 } });
    const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }

  /* ---------- Split headings into masked lines ---------- */
  document.querySelectorAll('.section-head h2, .footer__title, .enjoy-more h3').forEach(h => {
    const parts = h.innerHTML.split(/<br\s*\/?>/i);
    h.innerHTML = parts.map((p, i) => `<span class="line-mask" style="--li:${i}"><span>${p.trim()}</span></span>`).join('');
    if (h.hasAttribute('data-reveal')) h.setAttribute('data-reveal', 'lines');
    else h.classList.add('line-host');
  });
  // headings not inside another revealed block observe themselves
  document.querySelectorAll('.line-host').forEach(h => { if (!h.closest('[data-reveal]')) h.setAttribute('data-reveal', 'lines'); });

  /* ---------- Reveal on scroll (once) ---------- */
  const revealEls = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0, rootMargin: '0px 0px 15% 0px' });
    // Project cards wait until they are really in view, so the wipe is seen instead of finishing below the fold
    const cio = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); cio.unobserve(en.target); }
      });
    }, { threshold: 0, rootMargin: '0px 0px -12% 0px' });
    revealEls.forEach(el => (el.dataset.reveal === 'card' ? cio : io).observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('is-in'));
  }

  /* ---------- Explainer: words light up as you scroll ---------- */
  const explainer = document.getElementById('explainer');
  if (explainer && !reduced && !document.body.classList.contains('case-page')) {
    const words = explainer.textContent.trim().split(/\s+/);
    explainer.innerHTML = words.map(w => `<span class="word">${w}</span>`).join(' ');
    const spans = explainer.querySelectorAll('.word');
    let active = false, last = -1;

    const paint = () => {
      if (!active) return;
      const r = explainer.getBoundingClientRect();
      const vh = innerHeight;
      // 0 when the block's top hits 90% of the viewport, 1 once its top reaches 45%
      const p = clamp01((vh * 0.9 - r.top) / (vh * 0.45));
      const lit = Math.round(p * spans.length);
      if (lit !== last) {
        spans.forEach((s, i) => { s.style.opacity = i < lit ? 1 : 0.18; });
        last = lit;
      }
      requestAnimationFrame(paint);
    };
    spans.forEach(s => { s.style.opacity = 0.18; s.style.transition = 'opacity .35s'; });
    new IntersectionObserver(([en]) => {
      active = en.isIntersecting;
      if (active) requestAnimationFrame(paint);
    }).observe(explainer);
  }

  /* ---------- Hero: content lifts away on scroll, the illustration stays on its ground ---------- */
  const hero = document.querySelector("[data-hero]");
  if (hero && !reduced) {
    const inner = hero.querySelector(".hero__inner");
    let sp = 0, running = false;
    const tick = () => {
      const tsp = clamp01(scrollY / hero.offsetHeight);
      sp = lerp(sp, tsp, 0.18);
      inner.style.transform = `translate3d(0, ${(-sp * 90).toFixed(1)}px, 0)`;
      inner.style.opacity = String(1 - sp * 1.2);
      if (Math.abs(sp - tsp) > 0.0005) requestAnimationFrame(tick); else running = false;
    };
    const kick = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
    addEventListener("scroll", kick, { passive: true });
    kick();
  }

  /* ---------- Expertise: one quiet movement per card, once when it comes into view and again when you point at the card ---------- */
  const demos = [...document.querySelectorAll('.xp:has(.demo)')];
  if (reduced || !('IntersectionObserver' in window)) demos.forEach(c => c.classList.add('is-on'));
  else {
    /* the sketch is drawn by hand first, and then its lines straighten */
    const lines = [...document.querySelectorAll('.demo--sketch path')].map((el, n) => {
      const clean = el.getAttribute('d'), length = el.getTotalLength(), steps = Math.max(8, Math.round(length / 3));
      const points = Array.from({ length: steps + 1 }, (_, i) => {
        const at = length * i / steps, o = el.getPointAtLength(at), k = at / 13 + n * 7;
        return [o.x, o.y, Math.sin(k) * 1.7 + Math.sin(k * .43 + 2) * 2.1, Math.cos(k * .9 + 1) * 1.7 + Math.sin(k * .37) * 2.1];
      });
      return { el, clean, points };
    });
    const rough = v => lines.forEach(({ el, clean, points }) => el.setAttribute('d', v ? 'M' + points.map(([x, y, a, b]) => (x + a * v).toFixed(2) + ' ' + (y + b * v).toFixed(2)).join('L') : clean));
    let raf = 0;
    const straighten = () => {
      cancelAnimationFrame(raf); rough(1); const t0 = performance.now() + 2500;
      const step = now => { const t = Math.min(1, Math.max(0, (now - t0) / 1600)), v = 1 - t * t * t * (t * (t * 6 - 15) + 10); if (t) rough(t < 1 ? v : 0); if (t < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    };
    rough(1);
    const busy = new Map(), play = (card, wait) => {
      busy.set(card, performance.now() + wait + (+card.dataset.ms || 4600));
      setTimeout(() => { card.classList.add('is-on'); if (card.querySelector('.demo--sketch')) straighten(); }, wait);
    };
    const dio = new IntersectionObserver(list => list.filter(e => e.isIntersecting).forEach((e, i) => { dio.unobserve(e.target); play(e.target.closest('.xp'), 400 + i * 500); }), { threshold: .9, rootMargin: '0px 0px -10% 0px' });
    demos.forEach(card => {
      dio.observe(card.querySelector('.demo'));
      card.addEventListener('pointerenter', e => {
        if (e.pointerType === 'touch' || !card.classList.contains('is-on') || performance.now() < busy.get(card)) return;
        card.classList.remove('is-on'); play(card, 1150);                       // back to the beginning first, softly
      });
    });
  }

  /* ---------- Expertise: background parallax (only while visible) ---------- */
  const pImgs = [...document.querySelectorAll('img[data-parallax]')];
  if (pImgs.length && !reduced) {
    const live = new Set();
    let queued = false;
    const update = () => {
      queued = false;
      const vh = innerHeight;
      live.forEach(img => {
        const box = img.parentElement.tagName === "PICTURE" ? img.parentElement.parentElement : img.parentElement;
        const r = box.getBoundingClientRect();
        const p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2); // -1 … 1
        img.style.transform = `translate3d(0, ${(p * 11).toFixed(2)}%, 0)`;
      });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    const pio = new IntersectionObserver(entries => {
      entries.forEach(en => en.isIntersecting ? live.add(en.target) : live.delete(en.target));
      queue();
    }, { rootMargin: '100px 0px' });
    pImgs.forEach(img => pio.observe(img));
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
  }

  /* ---------- Photos: light follows the cursor ---------- */
  if (finePointer && !reduced) {
    document.querySelectorAll('.media, .ai__media').forEach(el => {
      const host = el.closest('.card, li') || el;
      host.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--gx', `${e.clientX - r.left}px`);
        el.style.setProperty('--gy', `${e.clientY - r.top}px`);
        el.style.setProperty('--glow', '1');
      });
      host.addEventListener('pointerleave', () => el.style.setProperty('--glow', '0'));
    });
  }

  /* ---------- Project cards: video on hover (desktop only, lazy src) ---------- */
  if (finePointer && !reduced) {
    document.querySelectorAll('.video-preview').forEach(preview => {
      const video = preview.querySelector('video');
      const card = preview.closest('.card') || preview;
      if (!video) return;
      card.addEventListener('mouseenter', () => {
        if (!video.src && video.dataset.src) video.src = video.dataset.src;
        const p = video.play();
        if (p) p.then(() => preview.classList.add('playing')).catch(() => {});
      });
      card.addEventListener('mouseleave', () => {
        preview.classList.remove('playing');
        video.pause();
      });
    });
  }

  /* ---------- Carousel arrows (scroll-snap does the rest) ---------- */
  document.querySelectorAll('[data-carousel]').forEach(car => {
    const track = car.querySelector('.carousel__track');
    const sec = car.closest('section');
    const prev = sec.querySelector('[data-carousel-prev]');
    const next = sec.querySelector('[data-carousel-next]');
    if (!track || !prev || !next) return;
    const step = () => (track.querySelector('.carousel__item')?.offsetWidth || 300) + parseFloat(getComputedStyle(track).columnGap || 24);
    const sync = () => {
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    };
    prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: reduced ? 'auto' : 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: reduced ? 'auto' : 'smooth' }));
    track.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', sync);
    sync();
  });

  /* ---------- Carousel lightbox: open a decision, show its image whole ---------- */
  const lb = document.querySelector('.lightbox');
  if (lb && typeof lb.showModal === 'function') {
    const lbMedia = lb.querySelector('.lightbox__media');
    const lbTitle = lb.querySelector('#lightbox-title');
    const lbBody = lb.querySelector('.lightbox__body');
    let opener = null;
    document.querySelectorAll('.carousel__open').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.carousel__item');
        const src = item.querySelector('.carousel__media img, .carousel__media video');
        lbMedia.innerHTML = '';
        if (src.tagName === 'VIDEO') {
          const v = document.createElement('video');
          v.src = src.currentSrc || src.dataset.src; v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = !reduced;
          v.setAttribute('aria-label', src.getAttribute('aria-label') || '');
          lbMedia.append(v);
        } else {
          const im = document.createElement('img');
          im.src = src.currentSrc || src.src; im.alt = src.alt;
          lbMedia.append(im);
        }
        lbTitle.textContent = item.querySelector('h3').textContent;
        lbBody.replaceChildren(item.querySelector('.carousel__more').content.cloneNode(true));
        opener = btn;
        lb.showModal();
        lenis?.stop();
      });
    });
    lb.querySelector('.lightbox__close').addEventListener('click', () => lb.close());
    lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });
    lb.addEventListener('close', () => { lbMedia.innerHTML = ''; lenis?.start(); opener?.focus(); });
  }

  /* ---------- Case pages: cards parallax (stack scales back, image zooms in) ---------- */
  document.querySelectorAll("[data-olc-cards]").forEach(section => {
    const rows = [...section.querySelectorAll(".olc__card-container")];
    const cards = rows.map(r => r.querySelector(".olc__card"));
    const media = cards.map(c => c.querySelector("img, video"));
    const n = cards.length;
    cards.forEach((c, i) => c.style.setProperty("--i", i));
    const desktop = matchMedia("(min-width: 721px)");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const clamp = v => Math.min(1, Math.max(0, v));
    let ticking = false;
    const reset = () => { cards.forEach(c => c.style.transform = ""); media.forEach(m => m && (m.style.transform = "")); };
    const update = () => {
      ticking = false;
      if (!desktop.matches || calm.matches) return reset();
      const vh = innerHeight;
      const s = section.getBoundingClientRect();
      const p = clamp(-s.top / Math.max(1, s.height - vh));
      cards.forEach((card, i) => {
        const target = 1 - (n - 1 - i) * 0.02;
        const start = i / n;
        const k = clamp((p - start) / (1 - start));
        card.style.transform = `scale(${1 - (1 - target) * k})`;
        const r = rows[i].getBoundingClientRect();
        const q = clamp(1 - r.top / vh);
        if (media[i]) media[i].style.transform = `scale(${1.2 - 0.2 * q})`;
      });
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    desktop.addEventListener?.("change", onScroll);
    update();
  });

  /* ---------- Case pages: lazy autoplay videos only while visible ---------- */
  const autoVids = document.querySelectorAll('video[data-autoplay]');
  if (autoVids.length && 'IntersectionObserver' in window) {
    const vio = new IntersectionObserver(entries => {
      entries.forEach(({ target: v, isIntersecting }) => {
        if (isIntersecting) {
          if (!v.src && v.dataset.src) {
            if (reduced) { v.controls = true; v.preload = 'metadata'; }          // less motion: one still, and a play button
            v.src = v.dataset.src + (reduced ? '#t=1.5' : '');
          }
          if (!reduced) v.play().catch(() => {});
        } else v.pause();
      });
    }, { rootMargin: '200px 0px' });
    autoVids.forEach(v => vio.observe(v));
  }

  /* ---------- Navbar: glass on scroll, hide on scroll down ---------- */
  const nav = document.querySelector('.navbar');
  if (nav) {
    let lastY = scrollY, ticking = false;
    const update = () => {
      const y = scrollY;
      nav.classList.toggle('scrolled', y > 24);
      if (!document.body.classList.contains('nav-open')) {
        nav.classList.toggle('is-hidden', y > lastY && y > 400);
      }
      lastY = y; ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ---------- Footer: square grid, always whole squares across ---------- */
  const footer = document.querySelector('.footer');
  if (footer) {
    const cells = document.createElement('div');
    cells.className = 'footer__cells';
    cells.setAttribute('aria-hidden', 'true');
    footer.prepend(cells);
    let cols = 0;
    const layout = () => {
      const n = footer.clientWidth > 860 ? 12 : 6;
      cells.style.setProperty('--cell', footer.clientWidth / n + 'px');
      if (n === cols) return;
      cols = n;
      // a few quiet filled cells: column, row from the bottom
      cells.innerHTML = (n === 12 ? [[1, 0], [8, 2], [11, 1]] : [[4, 0], [5, 3]])
        .map(([c, r]) => `<i style="--c:${c};--r:${r}"></i>`).join('');
    };
    layout();
    new ResizeObserver(layout).observe(footer);
  }

  /* ---------- Local time in Belgium (nav) ---------- */
  const clock = document.querySelector('[data-clock]');
  if (clock) {
    const fmt = new Intl.DateTimeFormat('nl-BE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' });
    const tickClock = () => { clock.textContent = `BE ${fmt.format(new Date())}`; };
    tickClock();
    setInterval(tickClock, 30000);
  }

  /* ---------- About bento: local time in Brussels ---------- */
  const localClock = document.querySelector('[data-clock-local]');
  if (localClock) {
    const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' });
    const tick = () => { localClock.textContent = `${fmt.format(new Date())} in Brussels`; };
    tick();
    setInterval(tick, 30000);
  }

  /* ---------- Pause / play for looping motion ---------- */
  document.querySelectorAll('[data-motion-toggle]').forEach(btn => {
    const label = btn.getAttribute('aria-label').replace(/^Pause /, '');
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', `${on ? 'Play' : 'Pause'} ${label}`);
      if (btn.dataset.motionToggle === 'hero') { document.querySelector('.hero__scene')?.setPaused?.(on); dispatchEvent(new CustomEvent('motion', { detail: on })); }
      if (btn.dataset.motionToggle === 'tools') btn.closest('.bento__tools')?.classList.toggle('is-paused', on);
    });
  });

  /* ---------- Mobile menu ---------- */
  const burger = document.querySelector('.burger');
  const panel = document.querySelector('.nav-links');
  const scrim = document.querySelector('.nav-overlay');
  if (burger && panel && scrim) {
    const setOpen = open => {
      if (lenis) open ? lenis.stop() : lenis.start();
      if (open) document.querySelector('.navbar')?.classList.remove('is-hidden'); // a transformed nav would trap the fixed panel
      burger.classList.toggle('open', open);
      panel.classList.toggle('open', open);
      scrim.classList.toggle('show', open);
      document.body.classList.toggle('nav-open', open);
      burger.setAttribute('aria-expanded', String(open));
      if (open) panel.querySelector('a')?.focus({ preventScroll: true });
    };
    burger.addEventListener('click', () => setOpen(!panel.classList.contains('open')));
    scrim.addEventListener('click', () => setOpen(false));
    panel.querySelector('.close-menu')?.addEventListener('click', () => { setOpen(false); burger.focus(); });
    panel.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('open')) { setOpen(false); burger.focus(); } });
    addEventListener('resize', () => { if (innerWidth > 800) setOpen(false); });
  }

})();
