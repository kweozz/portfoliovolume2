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

  /* ---------- Hero: content lifts away, marble drifts slower (scroll parallax) ---------- */
  const hero = document.querySelector("[data-hero]");
  if (hero && !reduced) {
    const inner = hero.querySelector(".hero__inner");
    const canvas = hero.querySelector("canvas");
    let sp = 0, running = false;
    const tick = () => {
      const tsp = clamp01(scrollY / hero.offsetHeight);
      sp = lerp(sp, tsp, 0.18);
      inner.style.transform = `translate3d(0, ${(-sp * 90).toFixed(1)}px, 0)`;
      inner.style.opacity = String(1 - sp * 1.2);
      if (canvas) canvas.style.transform = `translate3d(0, ${(sp * 25).toFixed(2)}%, 0) scale(${1 + sp * 0.08})`;
      if (Math.abs(sp - tsp) > 0.0005) requestAnimationFrame(tick); else running = false;
    };
    const kick = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
    addEventListener("scroll", kick, { passive: true });
    kick();
  }

  /* ---------- Hero: clean marble shader (WebGL, falls back to the marble photo) ---------- */
  const marble = document.querySelector('canvas[data-marble]');
  if (marble) initMarble(marble);

  /* Footer: the same ice as one still frame, drawn once when it comes near */
  const still = document.querySelector('canvas[data-marble-still]');
  if (still) {
    const sio = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      sio.disconnect();
      initMarble(still, true);
    }, { rootMargin: '600px 0px' });
    sio.observe(still);
  }

  function initMarble(canvas, frozen = false) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) { canvas.remove(); return; }

    const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    const fs = `precision mediump float;
      uniform vec2 r; uniform float t; uniform vec2 m; uniform float mi;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}
      float fbm(vec2 p){float v=0.,a=.5;mat2 R=mat2(.8,.6,-.6,.8);
        for(int i=0;i<5;i++){v+=a*n(p);p=R*p*2.03;a*=.5;}return v;}
      float rid(vec2 p){return 1.-abs(2.*fbm(p)-1.);}           /* ridged noise: sharp ice folds */
      void main(){
        vec2 uv=gl_FragCoord.xy/r;
        vec2 p=(gl_FragCoord.xy-.5*r)/r.y*1.3;
        vec2 d=p-m; float L=exp(-dot(d,d)*5.)*mi;               /* cursor acts like a soft lens */
        p-=d*L*.3;
        float T=t*.03;
        vec2 q=vec2(fbm(p+vec2(0.,T)),fbm(p+vec2(5.2,1.3)-T));
        vec2 w=vec2(fbm(p+2.4*q+vec2(1.7,9.2)+T),fbm(p+2.4*q+vec2(8.3,2.8)-T*.7));
        float f=fbm(p+2.*w);
        vec2 ip=p*1.1+w*1.6;
        float A=rid(ip), B=rid(ip+vec2(.012,.018));
        float edge=pow(A,14.);                                   /* bright ribbon edges */
        float sheet=smoothstep(.62,.95,A);                       /* translucent ice sheets */
        float relief=clamp((A-B)*9.,-1.,1.);                     /* light from the top left */
        float crack=pow(rid(p*3.2+w*2.5+3.1),38.)*smoothstep(.4,.8,f);
        vec2 g=p*18.+w*2., gi=floor(g), gf=fract(g);
        float bub=step(.94,h(gi))*(1.-smoothstep(.04,.09,length(gf-(.2+.6*vec2(h(gi+3.1),h(gi+7.7))))))*smoothstep(.45,.75,f);
        /* palette from the ice close-ups: night navy, deep teal, steel blue, ice white */
        vec3 night=vec3(.015,.03,.045), deep=vec3(.035,.11,.15), teal=vec3(.08,.26,.32), steel=vec3(.42,.58,.67), ice=vec3(.86,.93,.97);
        vec3 c=mix(night,deep,smoothstep(.2,.8,f));
        c=mix(c,teal,smoothstep(.45,.95,length(w)-.15)*.6);
        c=mix(c,steel,smoothstep(.55,.92,fbm(p*.7+q*1.4))*smoothstep(.25,.95,uv.x)*.5); /* lighter ice drifts in from the right, text side stays dark */
        float zone=smoothstep(.36,.62,fbm(p*.45+q*.8+3.7))*mix(.35,1.,smoothstep(.15,.75,uv.x)); /* ice only in calm patches, quieter behind the text */
        c=mix(c,steel,sheet*.28*zone);
        c+=relief*.05*zone;
        c=mix(c,ice,pow(A,18.)*.62*zone);
        c=mix(c,ice,crack*.12*zone);
        float spec=step(.978,h(gi+11.))*(1.-smoothstep(.015,.045,length(gf-(.2+.6*vec2(h(gi+5.3),h(gi+9.1))))));
        c=mix(c,ice,(spec*.4+bub*.1)*zone);                              /* tiny suspended specks, like the photos */
        c+=steel*L*.08;
        c+=(h(gl_FragCoord.xy+fract(t))-.5)*.03;
        gl_FragColor=vec4(c,1.);
      }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, 'r'), uT = gl.getUniformLocation(prog, 't'), uM = gl.getUniformLocation(prog, 'm'), uMI = gl.getUniformLocation(prog, 'mi');

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1); // soft image: 1x is plenty and keeps the GPU cool
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uR, canvas.width, canvas.height);
      if (frozen) drawStill();
    };
    function drawStill() {
      gl.uniform1f(uT, 95); gl.uniform2f(uM, 0, 0); gl.uniform1f(uMI, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.classList.add('is-drawn');
    }
    resize();
    new ResizeObserver(resize).observe(canvas);
    if (frozen) return;

    let mx = 0, my = 0, cx = 0, cy = 0, mi = 0, ci = 0, visible = true, raf = 0;
    const start = performance.now() - 40000; // start mid-flow, not at a blank state
    const host = canvas.parentElement;
    if (finePointer) host.addEventListener('pointermove', e => {
      const r = host.getBoundingClientRect();
      // same space as the shader's p: centred, scaled by height
      mx = (e.clientX - r.left - r.width / 2) / r.height * 1.3;
      my = (r.height / 2 - (e.clientY - r.top)) / r.height * 1.3;
      mi = 1;
    });
    if (finePointer) host.addEventListener('pointerleave', () => { mi = 0; });
    let paused = false, pausedAt = 0, offset = 0;
    const frame = now => {
      cx = lerp(cx, mx, 0.06); cy = lerp(cy, my, 0.06); ci = lerp(ci, mi, 0.03);
      gl.uniform1f(uT, ((paused ? pausedAt : now) - start - offset) / 1000);
      gl.uniform2f(uM, cx, cy);
      gl.uniform1f(uMI, ci);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (visible && !reduced && !paused) raf = requestAnimationFrame(frame);
    };
    canvas.setPaused = p => {
      const now = performance.now();
      if (p === paused) return;
      paused = p;
      if (p) { pausedAt = now; cancelAnimationFrame(raf); }
      else { offset += now - pausedAt; if (visible) raf = requestAnimationFrame(frame); }
    };
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible && !paused) raf = requestAnimationFrame(frame);
    }).observe(canvas);
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && visible && !paused) raf = requestAnimationFrame(frame);
    });
    requestAnimationFrame(frame); // reduced motion: one static frame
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
          if (!v.src && v.dataset.src) v.src = v.dataset.src;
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
      if (btn.dataset.motionToggle === 'hero') marble?.setPaused?.(on);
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
