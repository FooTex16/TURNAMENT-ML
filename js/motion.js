/* ============================================================================
   MOTION SYSTEM — MLBB-inspired cinematic interactions
   - SKELETON per halaman (pengganti loading logo): kotak yang meniru elemen
     nyata tiap menu, hilang saat konten siap -> halaman terasa langsung tampil
   - Scroll reveal (IntersectionObserver + MutationObserver):
     elemen fade-up dari bawah, judul bagian meluncur dari kiri ke kanan
   - Hero parallax ringan
   - Partikel emas halus
   - Stagger otomatis per group
   Performance: transform/opacity only, respect prefers-reduced-motion.
   ========================================================================== */
(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ---------- aktifkan state motion di CSS ---------- */
  if (!reduced) root.classList.add('motion');

  /* ==========================================================
     SKELETON — pengganti loading logo lama
     - skeleton statis sudah ada di HTML tiap halaman (#skel)
     - halaman memanggil App.skeletonDone() setelah data tampil
     - jaring pengaman: 4 detik halaman tetap terbuka
     ========================================================== */
  const skel = document.getElementById('skel');
  const skelStart = Date.now();
  let skelFinished = false;
  let motionStarted = false;

  function startMotion() {
    if (motionStarted) return;
    motionStarted = true;

    /* judul bagian (section-head) meluncur dari kiri ke kanan */
    document.querySelectorAll('.section-head').forEach(h => {
      if (!h.hasAttribute('data-reveal')) h.setAttribute('data-reveal', 'left');
    });

    /* buka gerbang animasi: page-enter + hero-enter + scroll reveal */
    root.classList.add('sk-done');
    initReveal();
  }

  function finishSkeleton() {
    if (skelFinished) return;
    skelFinished = true;
    /* tampilkan skeleton minimal 380ms supaya tidak berkedip */
    const wait = Math.max(0, 380 - (Date.now() - skelStart));
    setTimeout(() => {
      if (skel) {
        skel.classList.add('done');
        setTimeout(() => { if (skel.parentNode) skel.remove(); }, 520);
      }
      startMotion();
    }, wait);
  }
  /* jaring pengaman: jangan pernah menahan halaman lebih dari 2.5 detik —
     konten di balik skeleton sudah bisa tampil walau data belum selesai */
  setTimeout(finishSkeleton, 2500);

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

  /* ---------- ENTRANCE HALAMAN ----------
     Tidak ada lagi layar loading logo / veil transisi —
     navigasi langsung, halaman baru menampilkan skeleton-nya sendiri. */
  function initEntrance() {
    const main = document.querySelector('main') || document.querySelector('.container');
    if (main) main.classList.add('page-enter');
  }

  /* ---------- BOOT ---------- */
  function boot() {
    if (!skel) finishSkeleton(); /* halaman tanpa skeleton: langsung jalan */
    initEntrance();
    initParallax();
    initParticles();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.Motion = { observe: observeAll, skeletonDone: finishSkeleton };
})();
