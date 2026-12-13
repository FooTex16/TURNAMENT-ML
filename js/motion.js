/* ============================================================================
   MOTION SYSTEM — MLBB-inspired cinematic interactions
   - Loading screen
   - Scroll reveal (IntersectionObserver + MutationObserver)
   - Hero parallax ringan
   - Page transition
   - Partikel emas halus
   - Stagger otomatis per group
   Performance: transform/opacity only, respect prefers-reduced-motion.
   ========================================================================== */
(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ---------- aktifkan state motion di CSS ---------- */
  if (!reduced) root.classList.add('motion');

  /* ---------- LOADER ---------- */
  function buildLoader() {
    let l = document.getElementById('loader');
    if (!l) {
      l = document.createElement('div');
      l.id = 'loader';
      l.innerHTML = `
        <div class="loader-emblem">
          <div class="loader-hex"><span>ML</span></div>
          <div class="loader-title">Tournament</div>
          <div class="loader-bar"><i></i></div>
        </div>`;
      document.body.appendChild(l);
    }
    /* selalu jadwalkan penyembunyian — loader boleh statis di HTML */
    const hide = () => setTimeout(() => l.classList.add('done'), 650);
    if (document.readyState === 'complete') hide();
    else window.addEventListener('load', hide, { once: true });
    /* jangan pernah memblokir user lebih dari 2.5 detik */
    setTimeout(() => l.classList.add('done'), 2500);
  }

  /* ---------- SCROLL REVEAL ---------- */
  let io = null;
  function initReveal() {
    if (reduced) return;
    io = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          /* lepas layer GPU setelah reveal selesai (hemat memori di HP) */
          setTimeout(() => { e.target.style.willChange = 'auto'; }, 900);
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    observeAll(document);

    /* elemen baru (hasil render JS) ikut ter-observe */
    new MutationObserver(muts => {
      muts.forEach(m => m.addedNodes.forEach(n => {
        if (n.nodeType === 1) observeAll(n);
      }));
    }).observe(document.body, { childList: true, subtree: true });
  }

  function observeAll(scope) {
    if (!io) return;
    if (scope.nodeType === 1 && scope.hasAttribute && scope.hasAttribute('data-reveal')) io.observe(scope);
    if (scope.querySelectorAll) scope.querySelectorAll('[data-reveal]:not(.is-in)').forEach(el => io.observe(el));
    /* stagger otomatis untuk group */
    if (scope.querySelectorAll) {
      scope.querySelectorAll('[data-reveal-group]').forEach(g => {
        if (g.dataset.staggerDone) return;
        g.dataset.staggerDone = '1';
        let i = 0;
        Array.from(g.children).forEach(ch => {
          if (ch.hasAttribute && ch.hasAttribute('data-reveal')) {
            ch.style.setProperty('--rd', (i * 90) + 'ms');
            i++;
          }
        });
      });
    }
  }

  /* ---------- HERO PARALLAX (ringan, rAF — dimatikan di smartphone) ---------- */
  function initParallax() {
    if (reduced) return;
    if (window.innerWidth < 760) return; /* HP: hemat baterai & GPU */
    const scene = document.querySelector('.bg-scene');
    if (!scene) return;
    const layers = scene.querySelectorAll('.ridge, .rings, .portal, .spot');
    if (!layers.length) return;
    let ticking = false, y = 0;
    function onScroll() {
      y = window.scrollY;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          layers.forEach((el, i) => {
            el.style.setProperty('transform',
              el.classList.contains('portal')
                ? `translate(-50%, calc(-50% + ${y * 0.06}px))`
                : el.classList.contains('spot')
                  ? `translateX(-50%) translateY(${y * 0.08}px)`
                  : `translateY(${y * (0.04 + i * 0.03)}px)`);
          });
          ticking = false;
        });
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- PARTIKEL EMAS ---------- */
  function initParticles() {
    if (reduced) return;
    const scene = document.querySelector('.bg-scene');
    if (!scene || scene.querySelector('.pt')) return;
    const n = window.innerWidth < 760 ? 6 : 14; /* lebih sedikit partikel di HP */
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'pt';
      p.style.left = (Math.random() * 100) + '%';
      p.style.bottom = (-8 - Math.random() * 20) + '%';
      p.style.animationDuration = (12 + Math.random() * 16) + 's';
      p.style.animationDelay = (-Math.random() * 20) + 's';
      p.style.transform = `scale(${0.6 + Math.random()})`;
      scene.appendChild(p);
    }
  }

  /* ---------- PAGE TRANSITION ---------- */
  function initPageTransition() {
    if (reduced) return;
    /* veil untuk transisi keluar */
    const veil = document.createElement('div');
    veil.className = 'page-veil';
    document.body.appendChild(veil);

    /* entrance halaman */
    const main = document.querySelector('main') || document.querySelector('.container');
    if (main) main.classList.add('page-enter');

    /* tangkap klik link internal */
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http') || a.target === '_blank') return;
      e.preventDefault();
      veil.classList.add('on');
      setTimeout(() => { window.location.href = href; }, 260);
    }, true);

    /* saat kembali dari bfcache, sembunyikan veil */
    window.addEventListener('pageshow', () => veil.classList.remove('on'));
  }

  /* ---------- MICRO: tekan tombol sudah via CSS ---------- */

  /* ---------- BOOT ---------- */
  function boot() {
    buildLoader();
    initReveal();
    initParallax();
    initParticles();
    initPageTransition();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.Motion = { observe: observeAll };
})();
