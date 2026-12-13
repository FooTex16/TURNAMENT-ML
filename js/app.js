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
      <span class="ne-badge"><svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg#flag"></use></svg> Event</span>
      <b class="ne-name">—</b>
      <a class="ne-out" href="event.html" title="Keluar dari event ini dan pilih event lain">
        <svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg#x"></use></svg> Ganti Event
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
      { href: 'voting.html', label: 'Voting Tanggal' },
      { href: 'daftar.html', label: 'Pendaftaran' },
      { href: 'bracket.html', label: 'Papan Pertandingan' },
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
      if (toggle && !document.getElementById('navAuthTop')) {
        toggle.insertAdjacentHTML('beforebegin', '<span class="nav-auth-top" id="navAuthTop"></span>');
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
    let mob = $('.mob-bottom');
    if (!mob) {
      mob = document.createElement('nav');
      mob.className = 'mob-bottom';
      mob.setAttribute('aria-label', 'Navigasi utama');
      document.body.appendChild(mob);
    }
    const mobLinks = [
      { href: 'index.html', label: 'Beranda', icon: 'home' },
      { href: 'voting.html', label: 'Voting', icon: 'calendar' },
      { href: 'daftar.html', label: 'Daftar', icon: 'shield' },
      { href: 'bracket.html', label: 'Papan', icon: 'trophy' },
      { href: 'pengumuman.html', label: 'Pengumuman', icon: 'megaphone' }
    ];
    mob.innerHTML = mobLinks.map(l => {
      const on = active === l.href;
      return `<a href="${l.href}" class="${on ? 'active' : ''}"${on ? ' aria-current="page"' : ''}>` +
        `<svg class="ico" aria-hidden="true" focusable="false"><use href="assets/icons.svg#${l.icon}"></use></svg>` +
        `<span>${l.label}</span></a>`;
    }).join('');
  }

  /* tampilkan tombol masuk / dashboard sesuai sesi */
  async function renderAuthArea() {
    const boxes = [$('#navAuth'), $('#navAuthTop')].filter(Boolean);
    if (!boxes.length) return;
    const { user } = await Store.auth.getSession();
    /* user login: menu "Pendaftaran" disembunyikan (nav atas, dropdown, bottom nav) */
    const logged = !!user;
    document.querySelectorAll('#navLinks a[href="daftar.html"], .mob-bottom a[href="daftar.html"]')
      .forEach(a => a.classList.toggle('hidden', logged));
    const mob = $('.mob-bottom');
    if (mob) mob.classList.toggle('four', logged);
    let html;
    if (!user) {
      html = `<a href="masuk.html" class="btn btn-sm">Masuk Akun</a>`;
    } else {
      const profile = await Store.auth.getProfile();
      const isAdmin = profile && profile.role === 'admin';
      html = `<a href="dashboard.html" class="btn btn-sm btn-ghost">Dashboard</a>` +
        (isAdmin ? `<a href="admin.html" class="btn btn-sm">Panel Admin</a>` : '') +
        `<button class="btn btn-sm btn-blue js-logout">Keluar</button>`;
    }
    boxes.forEach(b => { b.innerHTML = html; });
    document.querySelectorAll('.js-logout').forEach(btn => {
      btn.onclick = async () => {
        await Store.auth.signOut();
        toast('Anda telah keluar.');
        setTimeout(() => location.reload(), 600);
      };
    });
  }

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
      <div class="eyebrow" style="margin-top:4px"><svg class="ico"><use href="assets/icons.svg#${ico}"></use></svg> ${title}</div>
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

  /* form voting (muncul setelah pendaftaran & di dashboard kapten) */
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

    const group = (title, ico, opts, res, sel, cb) => `
      <div class="eyebrow" style="margin-bottom:4px"><svg class="ico"><use href="assets/icons.svg#${ico}"></use></svg> ${title}</div>
      <div class="form vgroup" data-vtype="${ico === 'calendar' ? 'date' : 'time'}" style="gap:10px">
        ${opts.length ? opts.map(o => voteBarHTML(o, res.counts[o.id] || 0, res.total, true, sel === o.id)).join('')
          : '<p class="muted">Belum ada opsi.</p>'}
      </div>`;

    /* identitas voter TIDAK perlu diketik: diambil dari akun kapten saat pendaftaran
       (kapten tinggal memilih tanggal & jam saja). Input hanya cadangan bila akun tak terbaca. */
    const idBlock = key ? `
      <div class="field">
        <label><svg class="ico"><use href="assets/icons.svg#user"></use></svg> Identitas Voter</label>
        <div class="voter-id">
          <span class="v-av"><svg class="ico"><use href="assets/icons.svg#user"></use></svg></span>
          <span class="v-txt">
            <b>${esc(cfg.voterName || 'Kapten Tim')}</b>
            <small>${esc(prettyIdent(key))}</small>
          </span>
          <span class="badge badge-gold">Otomatis</span>
        </div>
        <span class="hint">Diambil dari akun kapten saat pendaftaran — tidak perlu diisi. Satu akun + satu device hanya sekali memilih.</span>
      </div>` : `
      <div class="field">
        <label><svg class="ico"><use href="assets/icons.svg#user"></use></svg> Identitas Voter *</label>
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
      </div>
      <button class="btn btn-block" id="vfBtn"><svg class="ico"><use href="assets/icons.svg#check"></use></svg> Kirim Suara Saya</button>
      <p class="hint center">Suara terbanyak jadi referensi panitia menetapkan jadwal final.</p>`;

    el.querySelectorAll('.vgroup').forEach(g => {
      const type = g.dataset.vtype;
      g.querySelectorAll('.vote-option').forEach(item => {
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
      if (dO.length && !selDate) return toast('Pilih dulu tanggalnya.', 'err');
      if (tO.length && !selTime) return toast('Pilih dulu jam pelaksanaannya.', 'err');
      if (!idKey) return toast('Identitas voter belum tersedia — silakan masuk dengan akun kapten dulu.', 'err');
      const r1 = await Store.addVote(selDate, idKey, 'date');
      if (r1.error) return toast(r1.error, 'err');
      if (tO.length) {
        const r2 = await Store.addVote(selTime, idKey, 'time');
        if (r2.error) return toast(r2.error, 'err');
      }
      toast('Suara Anda tercatat. Terima kasih!', 'ok');
      if (cfg.onDone) cfg.onDone();
    };
  }

  /* ---------- init global ---------- */
  function boot(active) {
    Store.init();
    Store.startLive();
    renderNav(active);
    renderAuthArea();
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
    applyEntryInfo, syncEntryInfo
  };
})();
