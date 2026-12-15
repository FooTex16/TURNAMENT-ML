/* ============================================================
   APP = helper bersama untuk semua halaman
   ============================================================ */
(function () {
  const CFG = window.APP_CONFIG;

  /* ---------- util ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function fmtDate(iso, withTime = true) {
    if (!iso) return 'Belum ditentukan';
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    const s = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    if (!withTime) return s;
    return `${s} • ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')} WIB`;
  }

  function fmtRupiah(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(msg, type = '') {
    let el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = type;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  /* ---------- countdown (mengembalikan fungsi berhenti) ---------- */
  function countdown(targetISO, els) {
    function tick() {
      const diff = new Date(targetISO) - new Date();
      const d = { h: 0, m: 0, s: 0, day: 0 };
      if (diff > 0) {
        d.day = Math.floor(diff / 86400000);
        d.h = Math.floor(diff / 3600000) % 24;
        d.m = Math.floor(diff / 60000) % 60;
        d.s = Math.floor(diff / 1000) % 60;
      }
      if (els.day) els.day.textContent = String(d.day).padStart(2, '0');
      if (els.h) els.h.textContent = String(d.h).padStart(2, '0');
      if (els.m) els.m.textContent = String(d.m).padStart(2, '0');
      if (els.s) els.s.textContent = String(d.s).padStart(2, '0');
      if (els.wrap) els.wrap.classList.toggle('hidden', diff <= 0);
      if (els.done) els.done.classList.toggle('hidden', diff > 0);
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }

  /* ---------- WhatsApp ---------- */
  function waLink(phone, text) {
    const n = String(phone || '').replace(/\D/g, '');
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text || '');
  }
  function waAdmin(text) {
    return waLink(CFG.WA_ADMIN, text || 'Halo Panitia, saya ingin bertanya soal turnamen Mobile Legends.');
  }
  function waGroup() { return CFG.WA_GROUP; }

  /* ==========================================================
     IDENTITAS SITUS — ikon tab (favicon) + nama website
     Diatur admin di Panel Admin > Setelan Situs, tersimpan di
     Store (tabel settings) lalu diterapkan ke SEMUA halaman.
     ========================================================== */
  const SITE_NAME_DEFAULT = 'Turnamen ML';
  /* ikon bawaan: berkas assets/favicon.png (lambang turnamen, latar transparan) */
  const DEFAULT_FAVICON = 'assets/favicon.png';

  function applySiteIdentity(s) {
    s = s || {};
    const brand = String(s.site_title || '').trim().slice(0, 40) || SITE_NAME_DEFAULT;

    /* 1) judul tab: "Nama Halaman • Nama Website" */
    const cut = document.title.indexOf('•');
    document.title = (cut > -1 ? document.title.slice(0, cut).trim() + ' • ' : '') + brand;

    /* 2) ikon tab (favicon) — dibuat bila belum ada di <head> */
    let link = document.querySelector('link[rel~="icon"]');
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
    const icon = String(s.site_icon || '').trim();
    const mime = /^data:image\/([a-z0-9.+-]+);/i.exec(icon);
    link.setAttribute('href', icon || DEFAULT_FAVICON);
    link.setAttribute('type', icon ? ('image/' + (mime ? mime[1] : 'png')) : 'image/png');

    /* 3) nama website di navbar */
    $$('.brand b').forEach(b => { b.textContent = brand; });
  }

  async function syncSiteIdentity() {
    let s = {};
    try { s = await Store.getSettings(); } catch (e) { s = {}; }
    applySiteIdentity(s);
  }

  /* ==========================================================
     BIAYA PENDAFTARAN — teks dinamis GRATIS / BAYAR PER TIM
     Elemen bertanda data-entry-free (+ data-entry-paid) otomatis
     dipilih sesuai setelan admin; {FEE} diganti nominal berlaku.
     ========================================================== */
  function applyEntryInfo(e) {
    e = e || { paid: false, fee: 0 };
    const feeTxt = fmtRupiah(e.fee);
    $$('[data-entry-fee]').forEach(el => { el.textContent = feeTxt; });
    $$('[data-entry-free]').forEach(el => {
      const freeTxt = el.getAttribute('data-entry-free') || '';
      const paidTxt = el.getAttribute('data-entry-paid') || '';
      const src = e.paid ? paidTxt : freeTxt;
      if (!src) return;
      const out = src.replace(/\{FEE\}/g, feeTxt);
      if (el.hasAttribute('data-entry-html')) el.innerHTML = out;
      else el.textContent = out;
    });
    return e;
  }

  async function syncEntryInfo() {
    let e = { paid: false, fee: 0, configured: 0, mode: 'free' };
    try { e = await Store.getEntry(); } catch (err) { /* biarkan default */ }
    return applyEntryInfo(e);
  }

  /* ---------- navbar ---------- */
  /* chip "event yang diikuti" — muncul di samping brand setelah event dipilih */
  function navEventHTML(mod) {
    return `
    <div class="nav-event ${mod}">
      <span class="ne-badge"><svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg?v=2#flag"></use></svg> Event</span>
      <b class="ne-name">—</b>
      <a class="ne-out" href="event.html" title="Keluar dari event ini dan pilih event lain">
        <svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg?v=2#x"></use></svg> Ganti Event
      </a>
    </div>`;
  }

  let navEventBound = false;
  async function renderNavEvent() {
    if (!navEventBound) {
      navEventBound = true;
      Store.onStoreChange(() => renderNavEvent());
    }
    let ev = null;
    try { ev = await Store.getActiveEvent(); } catch (e) { ev = null; }
    document.querySelectorAll('.nav-event').forEach(c => {
      c.classList.toggle('show', !!ev);
      if (ev) {
        const n = c.querySelector('.ne-name');
        if (n) n.textContent = ev.name;
      }
    });
  }

  function renderNav(active) {
    const nav = $('#navLinks');
    if (!nav) return;
    const links = [
      { href: 'index.html', label: 'Beranda' },
      { href: 'event.html', label: 'Event' },
      { href: 'daftar.html', label: 'Daftar' },
      { href: 'bracket.html', label: 'Papan' },
      { href: 'pengumuman.html', label: 'Pengumuman' }
    ];
    nav.innerHTML = navEventHTML('nav-event-m') +
      links.map(l =>
        `<a href="${l.href}" class="${active === l.href ? 'active' : ''}">${l.label}</a>`).join('') +
      `<span id="navAuth"></span>`;

    /* chip event + area auth baris atas (desktop) */
    const inner = document.querySelector('.nav-inner');
    const toggle = $('#navToggle');
    if (inner) {
      const brand = inner.querySelector('.brand');
      if (brand && !inner.querySelector('.nav-event-top')) {
        brand.insertAdjacentHTML('afterend', navEventHTML('nav-event-top'));
      }
      if (toggle && !document.getElementById('acctSlot')) {
        toggle.insertAdjacentHTML('beforebegin', '<span class="acct-slot" id="acctSlot"></span>');
      }
      if (!toggle && inner && !document.getElementById('acctSlot')) {
        inner.insertAdjacentHTML('beforeend', '<span class="acct-slot" id="acctSlot"></span>');
      }
    }
    renderNavEvent();

    /* hamburger (mobile/tablet) */
    if (toggle) {
      const setOpen = (open) => {
        nav.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-controls', 'navLinks');
      toggle.onclick = () => setOpen(!nav.classList.contains('open'));
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); toggle.focus(); }
      });
      document.addEventListener('click', e => {
        if (!nav.classList.contains('open')) return;
        if (nav.contains(e.target) || toggle.contains(e.target)) return;
        setOpen(false);
      });
      nav.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    }

    /* ---- BOTTOM NAV (khusus smartphone) ---- */
    renderBottomNav();
  }

  /* ==========================================================
     MENU AKUN — dropdown (desktop) / bottom sheet (mobile)
     Satu sumber menu: tombol di topbar + item "Akun" di nav bawah.
     ========================================================== */
  let IS_LOGGED = false;
  let ACCT_USER = null;
  let ACCT_PROFILE = null;
  let acctOpen = false;

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }

  function acctItem(act, icon, label, cls) {
    return `<button type="button" class="acct-item${cls ? ' ' + cls : ''}" role="menuitem" data-act="${act}">` +
      `<svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg?v=2#${icon}"></use></svg>` +
      `<span>${label}</span></button>`;
  }

  function loginId() {
    if (!ACCT_USER) return '';
    return ACCT_USER.ident || ACCT_USER.email || ACCT_USER.phone || '';
  }

  function acctMenuHTML() {
    if (!IS_LOGGED) {
      return `
        <div class="acct-head">
          <span class="acct-ava ava-guest"><svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg?v=2#user"></use></svg></span>
          <div class="acct-id"><b>Belum masuk akun</b><span>Masuk untuk daftar tim &amp; dashboard</span></div>
        </div>
        ${acctItem('masuk', 'lock', 'Masuk Akun', 'pri')}
        ${acctItem('daftar', 'plus', 'Buat Akun Baru')}
        <div class="acct-sep"></div>
        ${acctItem('event', 'flag', 'Event Turnamen')}
        ${acctItem('pengumuman', 'megaphone', 'Pengumuman')}`;
    }
    const p = ACCT_PROFILE || {};
    const isAdmin = p.role === 'admin';
    const name = p.full_name || (ACCT_USER && ACCT_USER.full_name) || loginId() || 'Akun Saya';
    return `
      <div class="acct-head">
        <span class="acct-ava">${esc(initials(name))}</span>
        <div class="acct-id">
          <b>${esc(name)}</b>
          <span>${esc(loginId())}</span>
          <em class="acct-role${isAdmin ? ' adm' : ''}">${isAdmin ? 'Admin' : 'Kapten Tim'}</em>
        </div>
      </div>
      ${acctItem('profile', 'settings', 'Profil &amp; Akun', 'pri')}
      ${isAdmin ? '' : acctItem('dashboard', 'shield', 'Dashboard Kapten')}
      ${isAdmin ? acctItem('admin', 'sword', 'Panel Admin') : ''}
      <div class="acct-sep"></div>
      ${acctItem('event', 'flag', 'Event Turnamen')}
      ${acctItem('pengumuman', 'megaphone', 'Pengumuman')}
      <div class="acct-sep"></div>
      ${acctItem('logout', 'logout', 'Keluar', 'danger')}`;
  }

  function setAcctOpen(open) {
    const menu = $('#acctMenu'), btn = $('#acctBtn');
    if (!menu || !btn) { acctOpen = false; return; }
    acctOpen = !!open;
    menu.hidden = !acctOpen;
    btn.setAttribute('aria-expanded', acctOpen ? 'true' : 'false');
    const mob = $('.mob-bottom .mob-acct');
    if (mob) mob.classList.toggle('active', acctOpen);

    /* latar belakang hanya untuk bottom sheet (mobile) */
    let bd = $('#acctBackdrop');
    const isMobile = window.matchMedia('(max-width: 760px)').matches;
    if (acctOpen && isMobile) {
      if (!bd) {
        bd = document.createElement('div');
        bd.className = 'acct-backdrop';
        bd.id = 'acctBackdrop';
        bd.addEventListener('click', () => setAcctOpen(false));
        document.body.appendChild(bd);
      }
    } else if (bd) bd.remove();

    if (acctOpen) {
      const first = menu.querySelector('.acct-item');
      if (first) first.focus();
    }
  }

  async function doLogout() {
    setAcctOpen(false);
    await Store.auth.signOut();
    toast('Anda telah keluar.');
    setTimeout(() => location.reload(), 600);
  }

  function onAcctMenuClick(e) {
    const it = e.target.closest('[data-act]');
    if (!it) return;
    const act = it.getAttribute('data-act');
    if (act === 'profile') { openProfileModal(); return; }
    if (act === 'logout') { doLogout(); return; }
    setAcctOpen(false);
    const go = {
      masuk: 'masuk.html',
      daftar: 'masuk.html?tab=reg',
      event: 'event.html',
      pengumuman: 'pengumuman.html',
      dashboard: 'dashboard.html',
      admin: 'admin.html'
    }[act];
    if (go) location.href = go;
  }

  /* ---- navigasi bawah (smartphone): 4 menu + 1 pintu akun ---- */
  function renderBottomNav() {
    let mob = $('.mob-bottom');
    if (!mob) {
      mob = document.createElement('nav');
      mob.className = 'mob-bottom';
      mob.setAttribute('aria-label', 'Navigasi utama');
      document.body.appendChild(mob);
    }
    const links = IS_LOGGED
      ? [
        { href: 'index.html', label: 'Beranda', icon: 'home' },
        { href: (ACCT_PROFILE && ACCT_PROFILE.role === 'admin') ? 'admin.html' : 'dashboard.html',
          label: (ACCT_PROFILE && ACCT_PROFILE.role === 'admin') ? 'Admin' : 'Dashboard',
          icon: (ACCT_PROFILE && ACCT_PROFILE.role === 'admin') ? 'shield' : 'user' },
        { href: 'bracket.html', label: 'Papan', icon: 'trophy' },
        { href: 'pengumuman.html', label: 'Pengumuman', icon: 'megaphone' }
      ]
      : [
        { href: 'index.html', label: 'Beranda', icon: 'home' },
        { href: 'daftar.html', label: 'Daftar', icon: 'shield' },
        { href: 'bracket.html', label: 'Papan', icon: 'trophy' },
        { href: 'pengumuman.html', label: 'Pengumuman', icon: 'megaphone' }
      ];
    const active = (location.pathname.split('/').pop() || 'index.html');
    const ava = IS_LOGGED
      ? `<span class="mob-ava on">${esc(initials((ACCT_PROFILE || {}).full_name || loginId()))}</span>`
      : `<svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg?v=2#user"></use></svg>`;
    mob.innerHTML = links.map(l => {
      const on = active === l.href;
      return `<a href="${l.href}" class="${on ? 'active' : ''}"${on ? ' aria-current="page"' : ''}>` +
        `<svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg?v=2#${l.icon}"></use></svg>` +
        `<span>${l.label}</span></a>`;
    }).join('') +
      `<a href="#" class="mob-acct${acctOpen ? ' active' : ''}" role="button" data-acct aria-haspopup="menu" aria-label="Menu akun">` +
      `${ava}<span>Akun</span></a>`;

    const trigger = mob.querySelector('[data-acct]');
    if (trigger) trigger.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      setAcctOpen(!acctOpen);
    });
  }

  /* tampilkan tombol masuk / menu akun sesuai sesi */
  async function renderAuthArea() {
    const { user } = await Store.auth.getSession();
    IS_LOGGED = !!user;
    ACCT_USER = user;
    ACCT_PROFILE = user ? await Store.auth.getProfile() : null;

    renderBottomNav();

    /* menu "Pendaftaran" disembunyikan untuk akun yang sudah masuk (nav atas) */
    document.querySelectorAll('#navLinks a[href="daftar.html"]')
      .forEach(a => a.classList.toggle('hidden', IS_LOGGED));

    const slot = document.getElementById('acctSlot');
    if (!slot) return;
    if (!document.getElementById('acctBtn')) {
      slot.innerHTML =
        `<div class="acct" id="acct">` +
        `<button type="button" class="acct-btn" id="acctBtn" aria-haspopup="menu" aria-expanded="false" aria-controls="acctMenu" aria-label="Buka menu akun">` +
        `<span class="acct-ava" id="acctAva"></span>` +
        `<span class="acct-name" id="acctName">Masuk</span>` +
        `<svg class="ico acct-chev" aria-hidden="true" focusable="false"><use href="assets/icons.svg?v=2#chevron"></use></svg>` +
        `</button>` +
        `<div class="acct-menu" id="acctMenu" role="menu" hidden></div>` +
        `</div>`;
      document.getElementById('acctMenu').addEventListener('click', onAcctMenuClick);
      document.getElementById('acctBtn').addEventListener('click', e => {
        e.stopPropagation();
        setAcctOpen(!acctOpen);
      });
    }

    const ava = document.getElementById('acctAva');
    const nm = document.getElementById('acctName');
    if (IS_LOGGED) {
      const p = ACCT_PROFILE || {};
      const full = p.full_name || (ACCT_USER && ACCT_USER.full_name) || loginId();
      ava.className = 'acct-ava';
      ava.textContent = initials(full);
      nm.textContent = String(full || 'Akun').split(' ')[0];
      nm.title = full || '';
    } else {
      ava.className = 'acct-ava ava-guest';
      ava.innerHTML = '<svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg?v=2#user"></use></svg>';
      nm.textContent = 'Masuk';
      nm.title = 'Masuk / buat akun';
    }
    document.getElementById('acctMenu').innerHTML = acctMenuHTML();
  }

  /* ==========================================================
     MODAL PROFIL — ubah nama tampilan & kata sandi sendiri
     ========================================================== */
  function bindPwEye(root) {
    root.querySelectorAll('[data-eye]').forEach(btn => {
      btn.onclick = () => {
        const inp = document.getElementById(btn.getAttribute('data-eye'));
        if (!inp) return;
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.classList.toggle('on', show);
        btn.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
      };
    });
  }

  function closeProfileModal() {
    const back = $('#profBack');
    if (back) back.remove();
  }

  function openProfileModal() {
    setAcctOpen(false);
    if (document.getElementById('profBack')) return;
    const p = ACCT_PROFILE || {};
    const id = loginId() || '—';
    const isAdmin = p.role === 'admin';
    const name = p.full_name || (ACCT_USER && ACCT_USER.full_name) || '';

    const back = document.createElement('div');
    back.className = 'modal-back';
    back.id = 'profBack';
    back.innerHTML =
      `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="profTitle">` +
      `<div class="modal-head">` +
      `<h3 id="profTitle"><svg class="ico"><use href="assets/icons.svg?v=2#settings"></use></svg> Profil &amp; Akun</h3>` +
      `<button type="button" class="modal-x" data-close aria-label="Tutup"><svg class="ico"><use href="assets/icons.svg?v=2#x"></use></svg></button>` +
      `</div>` +

      `<div class="prof-id">` +
      `<span class="prof-ava">${esc(initials(name || id))}</span>` +
      `<div class="prof-txt"><b>${esc(name || 'Akun Saya')}</b><span>${esc(id)}</span>` +
      `<em class="acct-role${isAdmin ? ' adm' : ''}">${isAdmin ? 'Admin' : 'Kapten Tim'}</em></div>` +
      `</div>` +

      `<form class="form" id="pfNameForm" style="gap:10px">` +
      `<div class="field">` +
      `<label><svg class="ico"><use href="assets/icons.svg?v=2#user"></use></svg> Nama tampilan</label>` +
      `<input id="pfName" value="${esc(name)}" maxlength="40" autocomplete="name" placeholder="Nama yang tampil di website">` +
      `<span class="hint">Dipakai di dashboard, papan pertandingan, dan pengumuman.</span>` +
      `</div>` +
      `<button class="btn btn-blue btn-block" type="submit"><svg class="ico"><use href="assets/icons.svg?v=2#save"></use></svg> Simpan Nama</button>` +
      `</form>` +

      `<div class="divider"></div>` +

      `<form class="form" id="pfPassForm" style="gap:10px">` +
      `<div class="field">` +
      `<label><svg class="ico"><use href="assets/icons.svg?v=2#key"></use></svg> Kata sandi baru</label>` +
      `<div class="pw-wrap"><input type="password" id="pfPass" placeholder="Minimal 6 karakter" autocomplete="new-password">` +
      `<button type="button" class="pw-eye" data-eye="pfPass" aria-label="Tampilkan kata sandi"><svg class="ico"><use href="assets/icons.svg?v=2#eye"></use></svg></button></div>` +
      `<span class="hint">Ingat sandi ini untuk masuk berikutnya. Kosongkan bila tidak ingin mengganti.</span>` +
      `</div>` +
      `<div class="field">` +
      `<label><svg class="ico"><use href="assets/icons.svg?v=2#key"></use></svg> Ulangi kata sandi baru</label>` +
      `<div class="pw-wrap"><input type="password" id="pfPass2" placeholder="Ketik ulang sandi" autocomplete="new-password">` +
      `<button type="button" class="pw-eye" data-eye="pfPass2" aria-label="Tampilkan kata sandi"><svg class="ico"><use href="assets/icons.svg?v=2#eye"></use></svg></button></div>` +
      `</div>` +
      `<button class="btn btn-blue btn-block" type="submit"><svg class="ico"><use href="assets/icons.svg?v=2#lock"></use></svg> Perbarui Kata Sandi</button>` +
      `</form>` +

      `<div class="divider"></div>` +
      `<button type="button" class="btn btn-red btn-block" id="pfLogout"><svg class="ico"><use href="assets/icons.svg?v=2#logout"></use></svg> Keluar dari Akun</button>` +
      `</div>`;
    document.body.appendChild(back);
    bindPwEye(back);

    /* pengaman perangkat: bila animasi kartu macet (bug kompositorer beberapa HP),
       paksa kartu tetap tampil setelah animasi seharusnya selesai */
    setTimeout(() => {
      const m = back.querySelector('.modal');
      if (m && getComputedStyle(m).opacity === '0') {
        m.style.animation = 'none';
        m.style.opacity = '1';
        m.style.transform = 'none';
      }
    }, 700);

    back.addEventListener('click', e => {
      if (e.target === back || e.target.closest('[data-close]')) closeProfileModal();
    });

    back.querySelector('#pfNameForm').onsubmit = async e => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      const r = await Store.auth.updateProfile({ fullName: back.querySelector('#pfName').value });
      btn.disabled = false;
      if (r.error) return toast(r.error, 'err');
      toast('Nama tampilan diperbarui.', 'ok');
      await renderAuthArea();
    };

    back.querySelector('#pfPassForm').onsubmit = async e => {
      e.preventDefault();
      const pw = back.querySelector('#pfPass').value;
      const pw2 = back.querySelector('#pfPass2').value;
      if (!pw) return toast('Isi kata sandi baru dulu, atau tutup panel ini.', 'err');
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      const r = await Store.auth.updatePassword({ password: pw, confirm: pw2 });
      btn.disabled = false;
      if (r.error) return toast(r.error, 'err');
      back.querySelector('#pfPass').value = '';
      back.querySelector('#pfPass2').value = '';
      toast('Kata sandi berhasil diperbarui.', 'ok');
    };

    back.querySelector('#pfLogout').onclick = () => { closeProfileModal(); doLogout(); };

    const inp = back.querySelector('#pfName');
    if (inp) inp.focus();
  }

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (document.getElementById('profBack')) { closeProfileModal(); return; }
    if (acctOpen) setAcctOpen(false);
  });
  document.addEventListener('click', e => {
    if (!acctOpen) return;
    const wrap = $('#acct');
    if (wrap && wrap.contains(e.target)) return;
    if (e.target.closest && e.target.closest('[data-acct]')) return;
    setAcctOpen(false);
  });

  /* ---------- guard halaman ---------- */
  async function requireLogin() {
    const { user } = await Store.auth.getSession();
    if (!user) {
      toast('Silakan masuk akun dulu.', 'err');
      setTimeout(() => location.href = 'masuk.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search), 900);
      return null;
    }
    return user;
  }

  async function requireAdmin() {
    const user = await requireLogin();
    if (!user) return null;
    const profile = await Store.auth.getProfile();
    if (!profile || profile.role !== 'admin') {
      toast('Halaman ini khusus admin.', 'err');
      setTimeout(() => location.href = 'index.html', 900);
      return null;
    }
    return { user, profile };
  }

  /* ---------- Status pendaftaran / pembayaran ----------
     Mode GRATIS  : status = persetujuan tim (Konfirmasi Ikut)
     Mode BAYAR   : status = kelunasan biaya per tim           */
  const PAY_LABEL = {
    unpaid: { text: 'Menunggu Konfirmasi', cls: 'badge-red' },
    reported: { text: 'Dikonfirmasi Kapten • Menunggu Persetujuan', cls: 'badge-gold' },
    verified: { text: 'Disetujui Panitia ✓', cls: 'badge-green' },
    rejected: { text: 'Ditolak', cls: 'badge-red' }
  };
  /* label khusus mode berbayar — dibaca dari Store (biaya per tim) */
  const PAY_LABEL_PAID = {
    unpaid: { text: 'Belum Bayar', cls: 'badge-red' },
    reported: { text: 'Sudah Bayar • Menunggu Verifikasi', cls: 'badge-gold' },
    verified: { text: 'Lunas ✓', cls: 'badge-green' },
    rejected: { text: 'Pembayaran Ditolak', cls: 'badge-red' }
  };
  function payBadge(status, paid) {
    const table = paid ? PAY_LABEL_PAID : PAY_LABEL;
    const p = table[status] || table.unpaid;
    return `<span class="badge ${p.cls}">${p.text}</span>`;
  }

  const MATCH_STATUS = {
    waiting: { text: 'Menunggu Lawan', cls: 'badge-muted' },
    scheduled: { text: 'Terjadwal', cls: 'badge-blue' },
    live: { text: 'BERLANGSUNG', cls: 'badge-red' },
    finished: { text: 'Selesai', cls: 'badge-green' }
  };
  function matchBadge(status) {
    const m = MATCH_STATUS[status] || MATCH_STATUS.waiting;
    const dot = status === 'live' ? '<span class="live-dot"></span> ' : '';
    return `<span class="badge ${m.cls}">${dot}${m.text}</span>`;
  }

  /* ---------- VOTING (dipakai halaman daftar / dashboard / hasil) ---------- */
  function voteBarHTML(o, c, total, selectable, selected) {
    const pct = total ? Math.round(c / total * 100) : 0;
    return `
    <div class="vote-option ${selected ? 'selected' : ''} ${selectable ? '' : 'is-plain'}" ${selectable ? `data-id="${o.id}" role="button" tabindex="0"` : 'style="cursor:default"'}>
      <div class="vote-bar" style="width:${pct}%"></div>
      ${selectable ? '<div class="radio"></div>' : ''}
      <div class="v-label">${esc(o.label)}<div class="hint">${pct}% dari total suara</div></div>
      <div class="v-count">${c}</div>
    </div>`;
  }

  /* halaman hasil: hanya menampilkan suara (tanggal + jam) */
  async function renderVoteResults(el) {
    if (!el) return;
    const [dO, dR, tO, tR] = await Promise.all([
      Store.listVoteOptions('date'), Store.voteCounts('date'),
      Store.listVoteOptions('time'), Store.voteCounts('time')
    ]);
    const block = (title, ico, opts, res) => {
      const list = opts.length
        ? opts.slice().sort((a, b) => (res.counts[b.id] || 0) - (res.counts[a.id] || 0))
            .map(o => voteBarHTML(o, res.counts[o.id] || 0, res.total, false, false)).join('')
        : '<p class="muted">Belum ada opsi.</p>';
      const lead = opts.length ? opts.slice().sort((a, b) => (res.counts[b.id] || 0) - (res.counts[a.id] || 0))[0] : null;
      return `
      <div class="eyebrow" style="margin-top:4px"><svg class="ico"><use href="assets/icons.svg?v=2#${ico}"></use></svg> ${title}</div>
      <div class="form" style="gap:10px">${list}</div>
      <p class="hint">Total suara: <b>${res.total}</b>${lead && res.total ? ' • Terbanyak: <b class="gold">' + esc(lead.label) + '</b>' : ''}</p>`;
    };
    el.innerHTML = block('Hasil Voting Tanggal', 'calendar', dO, dR) +
      '<div class="divider"></div>' +
      block('Hasil Voting Jam Pelaksanaan', 'clock', tO, tR);
  }

  /* identitas voter: tampil ramah — nomor WA jadi 0812-xxx, email tetap apa adanya */
  function prettyIdent(k) {
    if (/^628\d{8,12}$/.test(k)) {
      try { return Store.fmtPhonePretty(k) + ' • WhatsApp'; } catch (e) { /* fallback */ }
    }
    return k;
  }

  /* form voting (khusus dashboard kapten) */
  async function renderVoteForm(el, cfg) {
    cfg = cfg || {};
    const [dO, dR, tO, tR] = await Promise.all([
      Store.listVoteOptions('date'), Store.voteCounts('date'),
      Store.listVoteOptions('time'), Store.voteCounts('time')
    ]);
    let selDate = null, selTime = null;
    const key = String(cfg.voterKey || '').trim();

    if (!dO.length && !tO.length) {
      el.innerHTML = '<p class="muted">Belum ada opsi voting — panitia akan membukanya.</p>';
      return;
    }

    /* suara yang sudah tercatat -> tampilkan terpilih & jangan dikirim ulang */
    const myDate = (dR.myVotes && dR.myVotes[0] && dR.myVotes[0].option_id) || null;
    const myTime = (tR.myVotes && tR.myVotes[0] && tR.myVotes[0].option_id) || null;
    if (myDate) selDate = myDate;
    if (myTime) selTime = myTime;

    const group = (title, ico, opts, res, sel, cb) => `
      <div class="eyebrow" style="margin-bottom:4px"><svg class="ico"><use href="assets/icons.svg?v=2#${ico}"></use></svg> ${title}</div>
      <div class="form vgroup" data-vtype="${ico === 'calendar' ? 'date' : 'time'}" style="gap:10px">
        ${opts.length ? opts.map(o => voteBarHTML(o, res.counts[o.id] || 0, res.total, true, sel === o.id)).join('')
          : '<p class="muted">Belum ada opsi.</p>'}
      </div>`;

    /* identitas voter TIDAK perlu diketik: diambil dari akun kapten saat pendaftaran
       (kapten tinggal memilih tanggal & jam saja). Input hanya cadangan bila akun tak terbaca. */
    const idBlock = key ? `
      <div class="field">
        <label><svg class="ico"><use href="assets/icons.svg?v=2#user"></use></svg> Identitas Voter</label>
        <div class="voter-id">
          <span class="v-av"><svg class="ico"><use href="assets/icons.svg?v=2#user"></use></svg></span>
          <span class="v-txt">
            <b>${esc(cfg.voterName || 'Kapten Tim')}</b>
            <small>${esc(prettyIdent(key))}</small>
          </span>
          <span class="badge badge-gold">Otomatis</span>
        </div>
        <span class="hint">Diambil dari akun kapten saat pendaftaran — tidak perlu diisi. Satu akun + satu device hanya sekali memilih.</span>
      </div>` : `
      <div class="field">
        <label><svg class="ico"><use href="assets/icons.svg?v=2#user"></use></svg> Identitas Voter *</label>
        <input type="text" id="vfKey" value="" placeholder="Email atau No. HP Anda" autocomplete="username" autocapitalize="none" spellcheck="false">
        <span class="hint">1 identitas + 1 device hanya boleh memilih sekali (anti ganda).</span>
      </div>`;

    el.innerHTML = `
      ${idBlock}
      <div class="divider"></div>
      ${dO.length ? group('Pilih Tanggal', 'calendar', dO, dR, selDate) : ''}
      ${tO.length ? group('Pilih Jam Pelaksanaan', 'clock', tO, tR, selTime) : ''}
      <div class="vote-meta">
        <span>Total suara tanggal: ${dR.total} • jam: ${tR.total}</span>
        ${dR.voted ? '<span class="gold">✓ Tanggal sudah tercatat</span>' : ''}
        ${tR.voted ? '<span class="gold">✓ Jam sudah tercatat</span>' : ''}
      </div>
      <button class="btn btn-block" id="vfBtn"><svg class="ico"><use href="assets/icons.svg?v=2#check"></use></svg> Kirim Suara Saya</button>
      <p class="hint center">Suara terbanyak jadi referensi panitia menetapkan jadwal final.</p>`;

    el.querySelectorAll('.vgroup').forEach(g => {
      const type = g.dataset.vtype;
      const locked = type === 'date' ? dR.voted : tR.voted;   /* sudah tercatat -> kunci */
      g.querySelectorAll('.vote-option').forEach(item => {
        if (locked) {
          item.classList.add('is-plain');
          item.onclick = null;
          return;
        }
        const pick = () => {
          if (type === 'date') selDate = item.dataset.id; else selTime = item.dataset.id;
          g.querySelectorAll('.vote-option').forEach(x => x.classList.remove('selected'));
          item.classList.add('selected');
        };
        item.onclick = pick;
        item.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
      });
    });

    el.querySelector('#vfBtn').onclick = async () => {
      const inp = el.querySelector('#vfKey');
      const idKey = (key || (inp ? inp.value : '') || '').trim();
      /* kirim HANYA bagian yang belum tercatat — suara lama tidak dikirim ulang,
         sehingga vote jam (waktu) tetap tersimpan walau tanggal sudah pernah dipilih */
      const needDate = dO.length > 0 && !dR.voted;
      const needTime = tO.length > 0 && !tR.voted;
      if (!needDate && !needTime) return toast('Suara Anda sudah tercatat semua. Terima kasih!', 'ok');
      if (needDate && !selDate) return toast('Pilih dulu tanggalnya.', 'err');
      if (needTime && !selTime) return toast('Pilih dulu jam pelaksanaannya.', 'err');
      if (!idKey) return toast('Identitas voter belum tersedia — silakan masuk dengan akun kapten dulu.', 'err');
      if (needDate) {
        const r1 = await Store.addVote(selDate, idKey, 'date');
        if (r1.error) return toast(r1.error, 'err');
      }
      if (needTime) {
        const r2 = await Store.addVote(selTime, idKey, 'time');
        if (r2.error) return toast(r2.error, 'err');
      }
      toast('Suara Anda tercatat. Terima kasih!', 'ok');
      if (cfg.onDone) cfg.onDone();
    };
  }

  /* ==========================================================
     FOTO / LOGO TIM — diproses RINGAN di browser:
     gambar dikecilkan jadi maksimum 256px lalu dikompres (WebP),
     sehingga halaman tetap lancar & tidak patah-patah.
     ========================================================== */
  async function compressImage(file, opts) {
    opts = opts || {};
    const max = opts.max || 256;
    const quality = opts.quality || 0.82;
    if (!file) throw new Error('Pilih gambar dulu.');
    if (file.type && !/^image\//.test(file.type)) throw new Error('File harus berupa gambar (JPG / PNG / WebP).');
    if (file.size > 5 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 5 MB.');

    let src;
    if (window.createImageBitmap) {
      src = await createImageBitmap(file);
    } else {
      src = await new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => {
          const img = new Image();
          img.onload = () => res(img);
          img.onerror = () => rej(new Error('Gambar tidak bisa dibaca.'));
          img.src = fr.result;
        };
        fr.onerror = () => rej(new Error('Gambar tidak bisa dibaca.'));
        fr.readAsDataURL(file);
      });
    }

    const w = src.naturalWidth || src.width;
    const h = src.naturalHeight || src.height;
    if (!w || !h) throw new Error('Gambar tidak bisa dibaca.');

    const scale = Math.min(1, max / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(src, 0, 0, cw, ch);
    if (src.close) src.close();

    let out = '';
    try { out = cv.toDataURL('image/webp', quality); } catch (e) { out = ''; }
    if (!out || out.indexOf('data:image/webp') !== 0) {
      try { out = cv.toDataURL('image/jpeg', quality); } catch (e) { throw new Error('Gambar gagal diproses.'); }
    }
    /* bila masih terlalu besar, turunkan kualitas sekali lagi */
    if (out.length > 90000) {
      try { out = cv.toDataURL('image/jpeg', 0.6); } catch (e) { /* biarkan */ }
    }
    return out;
  }

  /* ---------- init global ---------- */
  /* ===== performa: prefetch halaman tujuan saat hover / sentuh link navigasi
         -> pindah menu terasa cepat (browser sudah mengunduh halamannya) ===== */
  const PREFETCHED = new Set();
  function prefetchPage(href) {
    if (!href || PREFETCHED.has(href)) return;
    PREFETCHED.add(href);
    const l = document.createElement('link');
    l.rel = 'prefetch'; l.as = 'document'; l.href = href;
    document.head.appendChild(l);
  }
  function setupPrefetch() {
    const pick = e => {
      const a = e.target && e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#' || /^(https?:|mailto:|tel:)/.test(href)) return;
      prefetchPage(href.split('#')[0]);
    };
    document.addEventListener('mouseover', pick, { passive: true });
    document.addEventListener('touchstart', pick, { passive: true });
  }

  function boot(active) {
    Store.init();
    Store.startLive();
    renderNav(active);
    renderAuthArea();
    setupPrefetch();
    Store.onStoreChange(() => renderAuthArea());
    /* ikon tab + nama website ikut berubah saat admin menyimpan setelan */
    Store.onStoreChange(() => syncSiteIdentity());
    syncSiteIdentity();
    /* teks biaya pendaftaran (gratis / bayar per tim) ikut berubah */
    Store.onStoreChange(() => syncEntryInfo());
    syncEntryInfo();
    if (Store.mode === 'demo') {
      let b = $('#demoBanner');
      if (!b) {
        b = document.createElement('div');
        b.className = 'demo-banner';
        b.id = 'demoBanner';
        b.textContent = 'MODE DEMO LOKAL — data tersimpan di browser ini saja. Isi SUPABASE_URL di js/config.js untuk data cloud.';
        document.body.prepend(b);
      }
    }
  }

  window.App = {
    $, $$, esc, fmtDate, fmtRupiah, toast, countdown,
    waLink, waAdmin, waGroup,
    boot, renderNav, renderAuthArea, requireLogin, requireAdmin,
    payBadge, matchBadge, PAY_LABEL, MATCH_STATUS,
    renderVoteResults, renderVoteForm,
    applySiteIdentity, syncSiteIdentity, DEFAULT_FAVICON, SITE_NAME_DEFAULT,
    applyEntryInfo, syncEntryInfo, compressImage,
    openProfileModal, renderBottomNav,
    /* tutup skeleton loading (dipanggil tiap halaman setelah data tampil) */
    skeletonDone: () => { if (window.Motion && window.Motion.skeletonDone) window.Motion.skeletonDone(); }
  };
})();
