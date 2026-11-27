(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const lerp = (a, b, t) => a + (b - a) * t;

  const isStatic = location.search.includes('static'); // ?static = tanpa animasi (untuk screenshot)
  const reduce = isStatic || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  if (isStatic) {
    const st = document.createElement('style');
    st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}.preloader{display:none!important}[data-scrub] .w{opacity:1!important}';
    document.head.appendChild(st);
  }

  /* ---------- Split text into chars ---------- */
  $$('[data-split]').forEach(el => {
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.style.setProperty('--n', text.length);
    el.innerHTML = [...text].map((c, i) =>
      `<span class="ch" aria-hidden="true" style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  });

  /* ---------- Split into words for scroll scrub ---------- */
  const splitWords = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
          else { const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.appendChild(s); }
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) splitWords(n);
    });
  };
  const scrubs = $$('[data-scrub]').map(el => { splitWords(el); return { el, words: $$('.w', el) }; });

  /* ---------- Lines stagger index ---------- */
  $$('[data-lines]').forEach(el => $$('.ln > span', el).forEach((s, i) => s.style.setProperty('--i', i)));
  $$('.modal__panel > *, .form > *').forEach((el, i) => el.style.setProperty('--k', i));

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ duration: 1.25, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    lenis.stop();
  }

  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id === '#') return;
    const t = id === '#top' ? document.body : $(id);
    if (!t) return;
    e.preventDefault();
    closeMenu();
    lenis ? lenis.scrollTo(id === '#top' ? 0 : t) : t.scrollIntoView({ behavior: 'smooth' });
  }));

  /* ---------- Preloader ---------- */
  const pre = $('.preloader');
  const count = $('.js-count');
  const imgs = $$('img').filter(i => i.loading !== 'lazy');
  let loaded = 0, shown = 0, done = false;
  const total = Math.max(imgs.length, 1);
  imgs.forEach(img => {
    if (img.complete) loaded++;
    else { img.addEventListener('load', () => loaded++); img.addEventListener('error', () => loaded++); }
  });
  const start = performance.now();
  const MIN = reduce ? 0 : 1700;
  const tick = now => {
    const target = Math.min(loaded / total, (now - start) / MIN, 1) * 100;
    shown += (target - shown) * 0.1;
    if (target >= 100 && shown > 99.4) shown = 100;
    count.textContent = Math.round(shown);
    if (shown >= 100 && !done) { done = true; finish(); return; }
    requestAnimationFrame(tick);
  };
  if (isStatic) {
    document.body.classList.remove('is-locked');
    document.documentElement.classList.add('is-loaded');
    setTimeout(() => $$('[data-reveal], [data-lines], [data-split], [data-mask], [data-reveal-map], [data-line], .grid-lines')
      .forEach(el => el.classList.add('is-in')), 0);
  } else requestAnimationFrame(tick);
  setTimeout(() => { loaded = total; }, 6000); // safety

  function finish() {
    pre.classList.add('is-leaving');
    setTimeout(() => {
      pre.classList.add('is-done');
      document.body.classList.remove('is-locked');
      document.documentElement.classList.add('is-loaded');
      lenis && lenis.start();
      setTimeout(() => {
        $$('.hero [data-split], .hero [data-lines], .hero [data-reveal]').forEach(el => el.classList.add('is-in'));
      }, 300);
      // cookie banner muncul setelah pengunjung melewati hero
      if (!localStorage.getItem('altaire-cookie')) {
        const showCookie = () => {
          if (window.scrollY < innerHeight * 0.9) return;
          $('.cookie').classList.add('is-show');
          removeEventListener('scroll', showCookie);
        };
        addEventListener('scroll', showCookie, { passive: true });
      }
    }, 550);
  }

  /* ---------- Clock ---------- */
  const clock = $('.js-clock');
  const setClock = () => clock.textContent = new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' });
  setClock(); setInterval(setClock, 15000);

  /* ---------- Hero ticker ---------- */
  const ticker = $('.js-ticker');
  const phrases = ['Penerbangan privat & charter jet', 'Jakarta → Singapura · 1j 45m', 'Jakarta → Bali · 1j 50m', 'Jakarta → Tokyo · 7j 10m', 'Siaga 24/7 · lepas landas dalam 4 jam'];
  let ph = 0;
  if (!reduce) setInterval(() => {
    ticker.classList.add('is-out');
    setTimeout(() => {
      ph = (ph + 1) % phrases.length;
      ticker.textContent = phrases[ph];
      ticker.classList.remove('is-out');
      ticker.classList.add('is-pre');
      ticker.offsetWidth;
      ticker.classList.remove('is-pre');
    }, 600);
  }, 3200);

  /* ---------- Hero mouse parallax ---------- */
  const heroEl = $('.hero'), heroMedia = $('.hero__media');
  if (fine && !reduce) heroEl.addEventListener('mousemove', e => {
    const x = (e.clientX / innerWidth - 0.5), y = (e.clientY / innerHeight - 0.5);
    heroMedia.style.setProperty('--mx', `${(-x * 24).toFixed(1)}px`);
    heroMedia.style.setProperty('--my', `${(-y * 16).toFixed(1)}px`);
  });

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      $$('.js-counter', e.target).concat(e.target.matches('.js-counter') ? [e.target] : []).forEach(runCounter);
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });

  $$('[data-reveal], [data-lines], [data-split], [data-mask], [data-reveal-map], [data-line]')
    .filter(el => !el.closest('.hero'))
    .forEach(el => io.observe(el));

  /* ---------- Counters ---------- */
  function runCounter(el) {
    if (el.dataset.done) return; el.dataset.done = 1;
    const to = +el.dataset.to, fmt = el.dataset.format;
    if (isStatic) { el.textContent = fmt ? to.toLocaleString('id-ID') : to; return; }
    const dur = 2000, t0 = performance.now();
    const step = now => {
      const p = Math.min((now - t0) / dur, 1);
      const v = Math.round(to * (1 - Math.pow(1 - p, 4)));
      el.textContent = fmt ? v.toLocaleString('id-ID') : v;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Horizontal section sizing ---------- */
  const hs = $('.js-hscroll'), htrack = $('.js-htrack'), hprog = $('.js-hprogress');
  if (reduce) hs.classList.add('is-static');
  const sizeH = () => {
    if (reduce) return;
    const dist = htrack.scrollWidth - innerWidth;
    hs.style.height = `${dist + innerHeight}px`;
  };
  sizeH();
  addEventListener('load', sizeH);

  /* ---------- Scroll-driven frame loop ---------- */
  const header = $('.header');
  const darkSections = $$('.on-dark, .hero, .views, .hangar, .hscroll');
  const parallax = $$('[data-parallax]');
  const drifts = $$('[data-drift]');
  const heroContent = $('.js-hero-content'), heroHead = $('.js-hero-head'), heroShade = $('.js-hero-shade');
  const zoom = $('.js-zoom'), views = $('.views'), viewsMedia = $('.views__sticky .media'), viewsText = $('.js-views-text'), altEl = $('.js-alt');
  const marquee = $('.js-marquee');
  const ctaRows = $$('.js-cta-row');
  let lastY = -1, mqX = 0, ctaX = 0, velocity = 0;

  const frame = () => {
    const y = window.scrollY;
    const vh = innerHeight;
    velocity = lerp(velocity, y - (lastY < 0 ? y : lastY), 0.15);

    if (!reduce) {
      // parallax images
      parallax.forEach(el => {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const off = (r.top + r.height / 2 - vh / 2) * -(+el.dataset.parallax);
        el.style.translate = `0 ${off.toFixed(1)}px`;
      });

      // giant words drift sideways
      drifts.forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const p = (r.top + r.height / 2) / vh - 0.5;
        el.style.translate = `${(p * +el.dataset.drift).toFixed(2)}% 0`;
      });

      // hero out
      const hp = clamp(y / vh, 0, 1);
      heroContent.style.transform = `translate3d(0, ${hp * -10}vh, 0)`;
      heroContent.style.opacity = 1 - hp * 1.6;
      heroHead.style.transform = `translate3d(0, ${hp * 22}vh, 0)`;
      heroHead.style.opacity = 1 - hp * 1.2;
      heroShade.style.opacity = 1 + hp;

      // views: un-clip + zoom + altitude
      if (views) {
        const r = views.getBoundingClientRect();
        const p = clamp(-r.top / (r.height - vh), 0, 1);
        const enter = clamp(1 - r.top / vh, 0, 1);
        viewsMedia.style.setProperty('--clip', `${((1 - enter) * 12).toFixed(2)}%`);
        zoom.style.setProperty('--s', (1.25 - p * 0.25).toFixed(4));
        viewsText.style.transform = `translateY(${(0.5 - p) * 12}vh)`;
        altEl.textContent = Math.round(clamp(enter * 0.4 + p * 0.6, 0, 1) * 51000).toLocaleString('id-ID');
      }

      // scrubbed words
      scrubs.forEach(({ el, words }) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
        const n = Math.round(p * words.length);
        words.forEach((w, i) => w.classList.toggle('on', i < n));
      });

      // horizontal day
      if (hs) {
        const r = hs.getBoundingClientRect();
        const dist = htrack.scrollWidth - innerWidth;
        const p = clamp(-r.top / (r.height - vh), 0, 1);
        htrack.style.transform = `translate3d(${-p * dist}px, 0, 0)`;
        hprog.style.transform = `scaleX(${p})`;
      }

      // marquee with scroll velocity
      if (marquee) {
        mqX -= 0.6 + Math.abs(velocity) * 0.25;
        const half = marquee.scrollWidth / 2;
        if (-mqX >= half) mqX += half;
        marquee.style.transform = `translate3d(${mqX}px,0,0)`;
      }
      ctaX += 0.4 + Math.abs(velocity) * 0.2;
      ctaRows.forEach(row => {
        const half = row.scrollWidth / 2;
        const dir = +row.dataset.speed;
        const x = (ctaX % half);
        row.style.transform = `translate3d(${dir > 0 ? -x : x - half}px,0,0)`;
      });
    }

    // header state
    if (y !== lastY) {
      header.classList.toggle('is-solid', y > vh * 0.6);
      const menuOpen = document.body.classList.contains('menu-open');
      if (Math.abs(y - lastY) > 2) header.classList.toggle('is-hidden', y > lastY && y > vh && !menuOpen);
      const probe = header.offsetHeight / 2;
      const onDark = darkSections.some(s => { const r = s.getBoundingClientRect(); return r.top <= probe && r.bottom >= probe; });
      header.classList.toggle('is-dark', onDark);
      const light = !header.classList.contains('is-solid') || onDark;
      header.style.color = light ? 'var(--c-light)' : 'var(--c-black)';
      header.querySelectorAll('.btn').forEach(b => { b.classList.toggle('btn--light', light); b.classList.toggle('btn--dark', !light); });
    }
    lastY = y;
  };

  const loop = t => { lenis && lenis.raf(t); frame(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  addEventListener('resize', () => { sizeH(); lastY = -1; });

  /* ---------- Cursor ---------- */
  if (fine && !reduce) {
    document.documentElement.classList.add('has-cursor');
    const cur = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate3d(${mx}px,${my}px,0)`; });
    const follow = () => { rx = lerp(rx, mx, 0.16); ry = lerp(ry, my, 0.16); ring.style.transform = `translate3d(${rx}px,${ry}px,0)`; requestAnimationFrame(follow); };
    follow();
    document.addEventListener('mouseover', e => {
      const lab = e.target.closest('[data-cursor]');
      const link = e.target.closest('a, button, .tab, .svc__item');
      cur.classList.toggle('is-label', !!lab);
      label.textContent = lab ? lab.dataset.cursor : '';
      cur.classList.toggle('is-link', !lab && !!link);
    });
    document.addEventListener('mouseleave', () => cur.style.opacity = 0);
    document.addEventListener('mouseenter', () => cur.style.opacity = 1);

    // magnetic buttons
    $$('[data-magnetic]').forEach(b => {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.3, yy = (e.clientY - r.top - r.height / 2) * 0.4;
        b.style.translate = `${x}px ${yy}px`;
      });
      b.addEventListener('mouseleave', () => b.style.translate = '0 0');
    });
  }

  /* ---------- Catalog tabs (auto-advance) ---------- */
  const tabs = $$('.tab'), panels = $$('.catalog__info .panel'), cimgs = $$('.catalog__img img');
  const tabNum = $('.js-tab-num'), timer = $('.js-tab-timer');
  let cur = 0, tabT0 = performance.now(), catalogVisible = false, paused = false;
  const TAB_MS = 5000;
  const setTab = i => {
    if (i === cur) return;
    cimgs.forEach(el => el.classList.remove('was-active'));
    cimgs[cur].classList.add('was-active');
    cur = i;
    [tabs, panels, cimgs].forEach(list => list.forEach((el, k) => el.classList.toggle('is-active', k === i)));
    tabNum.textContent = String(i + 1).padStart(2, '0');
    tabT0 = performance.now();
  };
  tabs.forEach(t => t.addEventListener('click', () => setTab(+t.dataset.tab)));
  const catalog = $('.catalog');
  new IntersectionObserver(([e]) => { catalogVisible = e.isIntersecting; tabT0 = performance.now(); }, { threshold: 0.3 }).observe(catalog);
  catalog.addEventListener('mouseenter', () => paused = true);
  catalog.addEventListener('mouseleave', () => { paused = false; tabT0 = performance.now(); });
  const tabLoop = now => {
    if (catalogVisible && !paused && !reduce) {
      const p = (now - tabT0) / TAB_MS;
      timer.style.transform = `scaleX(${clamp(p, 0, 1)})`;
      if (p >= 1) setTab((cur + 1) % tabs.length);
    }
    requestAnimationFrame(tabLoop);
  };
  requestAnimationFrame(tabLoop);

  /* ---------- Services ---------- */
  const sItems = $$('.svc__item'), sImgs = $$('.svc__stage img');
  const sNum = $('.js-svc-num'), sDesc = $('.js-svc-desc');
  let sCur = 0;
  sItems.forEach(it => {
    const act = () => {
      const i = +it.dataset.svc;
      if (i === sCur) return;
      sCur = i;
      sItems.forEach((el, k) => el.classList.toggle('is-active', k === i));
      sImgs.forEach((el, k) => el.classList.toggle('is-active', k === i));
      sNum.textContent = String(i + 1).padStart(2, '0');
      sDesc.classList.add('is-swap');
      setTimeout(() => { sDesc.textContent = it.dataset.desc; sDesc.classList.remove('is-swap'); }, 300);
    };
    it.addEventListener('mouseenter', act);
    it.addEventListener('click', act);
  });

  /* ---------- Modal ---------- */
  const modal = $('.modal');
  const openModal = e => {
    e && e.preventDefault();
    closeMenu();
    modal.classList.remove('is-sent');
    modal.classList.add('is-open');
    lenis && lenis.stop();
    document.body.classList.add('is-locked');
    setTimeout(() => $('#f-from').focus({ preventScroll: true }), 700);
  };
  const closeModal = () => {
    modal.classList.remove('is-open');
    lenis && lenis.start();
    document.body.classList.remove('is-locked');
  };
  $$('.js-open-modal').forEach(b => b.addEventListener('click', openModal));
  $$('.js-close-modal').forEach(b => b.addEventListener('click', closeModal));
  addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeMenu(); } });

  $('#f-date').min = new Date().toISOString().slice(0, 10);

  $('.form').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    let ok = true;
    $$('[required]', f).forEach(inp => {
      const bad = inp.type === 'checkbox' ? !inp.checked : !inp.value.trim();
      inp.style.borderColor = bad ? '#a40000' : '';
      if (inp.type === 'checkbox') inp.parentElement.style.color = bad ? '#a40000' : '';
      if (bad) ok = false;
    });
    if (!ok) return;
    // Demo: simpan permintaan secara lokal. Ganti dengan fetch() ke backend/CRM Anda.
    const data = Object.fromEntries(new FormData(f));
    const list = JSON.parse(localStorage.getItem('altaire-requests') || '[]');
    list.push({ ...data, at: new Date().toISOString() });
    localStorage.setItem('altaire-requests', JSON.stringify(list));
    f.reset();
    modal.classList.add('is-sent');
  });

  /* ---------- Mobile menu ---------- */
  const menu = $('.menu'), burger = $('.js-burger');
  function closeMenu() {
    menu.classList.remove('is-open');
    document.body.classList.remove('menu-open');
    burger.querySelectorAll('i').forEach(i => i.style.transform = '');
  }
  burger.addEventListener('click', () => {
    if (menu.classList.contains('is-open')) return closeMenu();
    menu.classList.add('is-open');
    document.body.classList.add('menu-open');
    const [a, b] = burger.querySelectorAll('i');
    a.style.transform = 'translateY(3px) rotate(45deg)';
    b.style.transform = 'translateY(-3px) rotate(-45deg)';
  });

  /* ---------- Cookie ---------- */
  $('.js-cookie').addEventListener('click', () => {
    localStorage.setItem('altaire-cookie', '1');
    $('.cookie').classList.remove('is-show');
  });
})();
