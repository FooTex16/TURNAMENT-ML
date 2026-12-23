/* ============================================================
   STORE = lapisan data website.
   - SUPABASE_URL kosong  -> mode DEMO (data disimpan di browser/localStorage)
   - SUPABASE_URL diisi   -> mode SUPABASE (data cloud, bisa di-hosting)
   Halaman TIDAK PERLU tahu bedanya; cukup panggil Store.*
   ============================================================ */
(function () {
  const CFG = window.APP_CONFIG || {};
  const DEMO_KEY = 'mlss_db_v1';
  const listeners = new Set();

  let mode = 'demo';
  let sb = null;
  let demo = null;
  let pollTimer = null;
  let snap = '';

  /* ---------------- util ---------------- */
  const uid = () => (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : 'id_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  const nowISO = () => new Date().toISOString();

  /* ---- identitas device (anti vote ganda / blacklist HWID) ---- */
  let FP_CACHE = null;
  function fingerprint() {
    if (FP_CACHE) return FP_CACHE;
    let saved = null;
    try { saved = localStorage.getItem('mlss_fp'); } catch (e) {}
    if (saved) { FP_CACHE = saved; return FP_CACHE; }
    const raw = [navigator.userAgent, (screen.width || 0) + 'x' + (screen.height || 0),
      new Date().getTimezoneOffset(), navigator.language || '', navigator.hardwareConcurrency || 0].join('|');
    let h = 5381;
    for (let i = 0; i < raw.length; i++) h = ((h << 5) + h + raw.charCodeAt(i)) >>> 0;
    FP_CACHE = 'fp_' + h.toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    try { localStorage.setItem('mlss_fp', FP_CACHE); } catch (e) {}
    return FP_CACHE;
  }
  const shuffle = a => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  function notify() {
    settingsCache = null;   /* data berubah -> ambil settings terbaru lagi */
    listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  }
  function onStoreChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  /* ==========================================================
     DATA DEMO (lokal)
     ========================================================== */
  function defaultEvents() {
    return [
      { id: 'ev1', name: 'FUN TURNAMEN DESEMBER', schedule: '2026-12-20T09:00:00+07:00',
        description: 'Seri Desember — fun turnamen Mobile Legends komunitas santri. Gratis, tanpa taruhan, hadiah rahasia. Pendaftaran tim, voting tanggal & jam, papan pertandingan, dan pengumuman aktif.',
        info: 'Format 5v5 single elimination — Babak 1 & semifinal BO3, final BO5. Kode room dibagikan di website sesuai jadwal. Telat lebih dari 5 menit dari jadwal = forfeit. Seluruh peserta wajib menjaga sportivitas dan keharuman komunitas santri.',
        hadiah: ['Juara 1 — Hadiah rahasia (diumumkan saat hari-H)', 'Juara 2 — Hadiah rahasia', 'Juara 3 — Hadiah rahasia'],
        wa_panitia: '', wa_group: '',
        status: 'open', created_at: nowISO() },
      { id: 'ev2', name: 'FUN TURNAMEN JANUARI', schedule: '2027-01-24T09:00:00+07:00',
        description: 'Seri lanjutan Januari. Pendaftaran belum dibuka — Anda tetap bisa melihat hasil voting, papan pertandingan, dan pengumuman sebagai pengunjung.',
        info: 'Seri lanjutan dengan format yang sama. Kuota maksimal 32 tim. Pendaftaran dibuka setelah seri Desember selesai.',
        hadiah: ['Juara 1 — Trofi + hadiah rahasia', 'Juara 2 — Merchandise komunitas', 'Juara 3 — Voucher pulsa'],
        wa_panitia: '', wa_group: '',
        status: 'closed', created_at: nowISO() }
    ];
  }
  function defaultSurvey() {
    return [
      { id: 'sq1', q: 'Dari mana Anda mengenal turnamen ini?', type: 'choice', required: true,
        options: ['Instagram / TikTok', 'Grup WhatsApp', 'Teman / squad lain', 'Lainnya'], event_id: 'ev1' },
      { id: 'sq2', q: 'Bagaimana tingkat skill tim Anda?', type: 'choice', required: true,
        options: ['Pemula (asal seru)', 'Menengah', 'Mahir (sering menang)', 'Pro / pernah juara'], event_id: 'ev1' },
      { id: 'sq3', q: 'Sudah berapa lama tim ini main bareng?', type: 'choice', required: false,
        options: ['Kurang dari 1 bulan', '1–6 bulan', 'Lebih dari 6 bulan'], event_id: 'ev1' },
      { id: 'sq4', q: 'Harapan / komentar untuk turnamen ini', type: 'text', required: false,
        options: [], event_id: 'ev1' }
    ];
  }

  function seedDemo() {
    const users = [
      { id: 'u_admin', email: 'admin@turnamen.id', password: 'admin123', full_name: 'Admin Turnamen', role: 'admin' },
      { id: 'u_kapten', email: 'kapten@turnamen.id', password: 'kapten123', full_name: 'Kapten RRQ Santri', role: 'captain' }
    ];

    const teamNames = ['RRQ Santri', 'EVOS Pesantren', 'ONIC Ulama', 'BIGETRON Fiqih',
      'Alter Ego Mufid', 'Galaxy Tauhid', 'NAVI Akidah', 'Aura Ibadah', 'Geek Santri'];

    const teams = teamNames.map((n, i) => ({
      id: 't' + (i + 1),
      event_id: 'ev1',
      captain_uid: i === 0 ? 'u_kapten' : null,
      team_name: n,
      captain_name: 'Kapten ' + n,
      captain_phone: '62812' + String(1000000 + i),
      members: Array.from({ length: 5 }, (_, j) => ({
        nick: n.split(' ')[0].toLowerCase() + '_p' + (j + 1),
        mlid: String(10000000 + i * 10 + j)
      })),
      survey: {},
      payment_status: i < 8 ? 'verified' : 'reported',
      payment_note: i < 8 ? 'Disetujui panitia' : 'Menunggu persetujuan panitia',
      created_at: nowISO()
    }));

    /* opsi voting: TANGGAL + JAM (masing-masing punya tipe) */
    const voteOptions = (CFG.VOTE_OPTIONS || []).map((o, i) => ({
      id: 'v' + (i + 1), label: o.label, vote_date: o.vote_date, sort: i, active: true,
      type: 'date', event_id: 'ev1'
    }));
    ['08.00 WIB', '13.00 WIB', '19.00 WIB'].forEach((t, i) => {
      voteOptions.push({ id: 'to' + (i + 1), label: t, vote_date: null, sort: 100 + i, active: true, type: 'time', event_id: 'ev1' });
    });

    const votes = [];
    const counts = [14, 9, 6, 11, 4];
    voteOptions.filter(o => o.type === 'date').forEach((o, i) => {
      for (let k = 0; k < counts[i]; k++) {
        votes.push({ id: 'vt_' + o.id + '_' + k, option_id: o.id, type: 'date', event_id: 'ev1',
          voter_key: 'voter' + i + '_' + k + '@mail.com', fp: 'fp_seed' + i + k, created_at: nowISO() });
      }
    });
    const timeCounts = [12, 21, 9];
    voteOptions.filter(o => o.type === 'time').forEach((o, i) => {
      for (let k = 0; k < timeCounts[i]; k++) {
        votes.push({ id: 'vt_' + o.id + '_' + k, option_id: o.id, type: 'time', event_id: 'ev1',
          voter_key: 'hp08' + i + '_' + k + '@mail.com', fp: 'fp_time' + i + k, created_at: nowISO() });
      }
    });

    /* Bracket demo: 8 tim terverifikasi, babak 1 sudah selesai */
    const ids = teams.slice(0, 8).map(t => t.id);
    const matches = [];
    const pairs = [[ids[0], ids[1]], [ids[2], ids[3]], [ids[4], ids[5]], [ids[6], ids[7]]];
    const results = [[2, 0, ids[0]], [1, 2, ids[3]], [2, 1, ids[4]], [0, 2, ids[7]]];
    pairs.forEach((p, i) => matches.push({
      id: 'm0_' + i, event_id: 'ev1', round_index: 0, match_index: i,
      team1_id: p[0], team2_id: p[1],
      score1: results[i][0], score2: results[i][1], winner_id: results[i][2],
      scheduled_at: '2026-12-20T10:00:00+07:00', status: 'finished'
    }));
    matches.push({ id: 'm1_0', event_id: 'ev1', round_index: 1, match_index: 0, team1_id: ids[0], team2_id: ids[3], score1: null, score2: null, winner_id: null, scheduled_at: '2026-12-20T13:00:00+07:00', status: 'scheduled' });
    matches.push({ id: 'm1_1', event_id: 'ev1', round_index: 1, match_index: 1, team1_id: ids[4], team2_id: ids[7], score1: null, score2: null, winner_id: null, scheduled_at: '2026-12-20T13:00:00+07:00', status: 'scheduled' });
    matches.push({ id: 'm2_0', event_id: 'ev1', round_index: 2, match_index: 0, team1_id: null, team2_id: null, score1: null, score2: null, winner_id: null, scheduled_at: null, status: 'waiting' });

    const announcements = [{
      id: 'a1',
      event_id: 'ev1',
      title: 'Fun Tournament Telah Dibuka!',
      body: 'Kuota maksimal ' + (CFG.MAX_TEAMS || 32) + ' tim. Pendaftaran GRATIS tanpa biaya dan tanpa taruhan uang — murni ajang mengasah skill. Hadiah untuk juara disiapkan panitia dan diumumkan secara rahasia saat hari-H.',
      is_champion: false,
      created_at: nowISO()
    }];

    /* ===== EVENT (pilihan turnamen) + SURVEY PENDAFTARAN ===== */
    const events = defaultEvents();
    const survey = defaultSurvey();

    return {
      users, session: null, teams, voteOptions, votes, matches, rooms: [], announcements,
      pass_requests: [],
      settings: { active_event_id: 'ev1', events, survey, blocked: [] }
    };
  }

  /* migrasi data lama agar punya event & pengaturan baru */
  function migrateDemo(db) {
    const s = db.settings = db.settings || {};
    if (!Array.isArray(s.events) || !s.events.length) s.events = defaultEvents();
    if (!s.active_event_id || !s.events.some(e => e.id === s.active_event_id)) s.active_event_id = s.events[0].id;
    if (!Array.isArray(s.survey)) s.survey = defaultSurvey();
    if (!Array.isArray(s.blocked)) s.blocked = [];
    /* field per-event: informasi, hadiah, WA panitia/grup */
    const seedHadiah = {
      ev1: ['Juara 1 — Hadiah rahasia (diumumkan saat hari-H)', 'Juara 2 — Hadiah rahasia', 'Juara 3 — Hadiah rahasia'],
      ev2: ['Juara 1 — Trofi + hadiah rahasia', 'Juara 2 — Merchandise komunitas', 'Juara 3 — Voucher pulsa']
    };
    const seedInfo = {
      ev1: 'Format 5v5 single elimination — Babak 1 & semifinal BO3, final BO5. Kode room dibagikan di website sesuai jadwal. Telat lebih dari 5 menit dari jadwal = forfeit. Seluruh peserta wajib menjaga sportivitas dan keharuman komunitas santri.',
      ev2: 'Seri lanjutan dengan format yang sama. Kuota maksimal 32 tim. Pendaftaran dibuka setelah seri Desember selesai.'
    };
    (s.events || []).forEach(e => {
      if (typeof e.info !== 'string') e.info = seedInfo[e.id] || '';
      if (!Array.isArray(e.hadiah)) e.hadiah = (seedHadiah[e.id] || []).slice();
      if (typeof e.wa_panitia !== 'string') e.wa_panitia = '';
      if (typeof e.wa_group !== 'string') e.wa_group = '';
    });
    const ev = s.active_event_id;
    const stamp = arr => (arr || []).forEach(r => { if (r && !r.event_id) r.event_id = ev; });
    stamp(db.teams); stamp(db.voteOptions); stamp(db.matches); stamp(db.announcements);
    if (!Array.isArray(db.rooms)) db.rooms = [];
    stamp(db.rooms);
    if (!Array.isArray(db.pass_requests)) db.pass_requests = [];
    const optMap = {};
    (db.voteOptions || []).forEach(o => optMap[o.id] = o);
    (db.votes || []).forEach(v => {
      if (!v.event_id) v.event_id = ev;
      if (!v.type) v.type = (optMap[v.option_id] && optMap[v.option_id].type) || 'date';
      if (!v.fp) v.fp = 'fp_legacy_' + String(v.voter_key || '').replace(/\W/g, '').slice(0, 12);
    });
    return db;
  }

  function loadDemo() {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) { const db = JSON.parse(raw); if (db && db.teams && db.users) return migrateDemo(db); }
    } catch (e) { console.warn('demo load gagal', e); }
    const db = seedDemo();
    persistDemo(db);
    return db;
  }
  function persistDemo(db) {
    demo = db;
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); } catch (e) {}
  }
  function saveDemo() { persistDemo(demo); }

  /* ==========================================================
     LOGIKA BRACKET (dipakai mode demo & supabase)
     ========================================================== */
  /* Sebar BYE (lawan kosong) MERATA di seluruh pohon — tidak menumpuk
     di satu sisi, supaya tidak ada wilayah bracket yang terlalu "mudah". */
  function spreadByes(size, byes) {
    const pairCount = size / 2;
    const chosen = new Set();
    if (byes <= 0) return chosen;
    const stride = pairCount / byes;
    let acc = 0;
    while (chosen.size < byes && chosen.size < pairCount) {
      chosen.add(Math.min(pairCount - 1, Math.floor(acc)));
      acc += stride;
      if (chosen.size < byes && stride <= 0) break;
    }
    /* pastikan tidak ada loop habis-habisan bila posisi sudah penuh */
    for (let i = 0; i < pairCount && chosen.size < byes; i++) chosen.add(i);
    return chosen;
  }

  function buildRounds(teamIds) {
    const size = Math.pow(2, Math.ceil(Math.log2(Math.max(teamIds.length, 2))));
    const seeded = shuffle(teamIds);
    const byes = Math.max(0, size - seeded.length);

    /* isi slot: satu tim per pasangan kecuali pasangan penerima bye */
    const byePairs = spreadByes(size, byes);
    const slots = new Array(size).fill(null);
    let ti = 0, byeUsed = 0;
    for (let p = 0; p < size / 2; p++) {
      if (byePairs.has(p) && byeUsed < byes) {
        slots[2 * p] = seeded[ti++] || null;   /* tim pertama tetap main? tidak — jadi bye */
        slots[2 * p + 1] = null;               /* lawan kosong = BYE */
        byeUsed++;
      } else {
        slots[2 * p] = seeded[ti++] || null;
        slots[2 * p + 1] = seeded[ti++] || null;
      }
    }
    /* sisa tim (kalau ada slot kosong tak terpakai) masuk ke pasangan tanpa bye */
    for (let s = 0; s < size && ti < seeded.length; s++) {
      if (slots[s] == null) slots[s] = seeded[ti++];
    }

    const rounds = [];
    const r0 = [];
    for (let i = 0; i < size / 2; i++) r0.push({ team1_id: slots[2 * i], team2_id: slots[2 * i + 1] });
    rounds.push(r0);
    let count = size / 2;
    while (count > 1) {
      count /= 2;
      rounds.push(Array.from({ length: count }, () => ({ team1_id: null, team2_id: null })));
    }

    const matches = [];
    rounds.forEach((round, r) => round.forEach((m, i) => {
      matches.push({
        id: uid(), round_index: r, match_index: i,
        team1_id: m.team1_id, team2_id: m.team2_id,
        score1: null, score2: null, winner_id: null,
        scheduled_at: null, status: 'waiting', bye: false
      });
    }));

    /* bye: satu tim kosong = langsung menang, tapi TIDAK auto-propagate ke babak berikutnya
       admin yang tentukan lawan manual di babak selanjutnya */
    matches.filter(m => m.round_index === 0).forEach(m => {
      if (m.team1_id && !m.team2_id) { m.winner_id = m.team1_id; m.status = 'finished'; m.bye = true; }
      if (!m.team1_id && m.team2_id) { m.winner_id = m.team2_id; m.status = 'finished'; m.bye = true; }
      // NO AUTO PROPAGATE - admin manually sets teams for each round
      // if (m.winner_id) propagate(matches, m);
    });
    return matches;
  }

  function recomputeWinner(m) {
    if (m.team1_id && m.team2_id && m.score1 != null && m.score2 != null && m.score1 !== m.score2) {
      m.winner_id = m.score1 > m.score2 ? m.team1_id : m.team2_id;
      return true;
    }
    return false;
  }

  /* Normalisasi field TERTURUN (bye & winner_id) dari kondisi tim/skor saat ini,
     supaya tidak stale:
     - 2 tim ada  -> bukan bye; pemenang dari skor (jika sudah ada), kecuali walkover
     - 1 tim di round 0 -> BYE, tim itu menang otomatis
     - 1 tim di round 1+ / tanpa tim -> menunggu, tanpa pemenang */
  function recomputeDerived(m) {
    const both = !!(m.team1_id && m.team2_id);
    if (both) {
      m.bye = false;
      if (m.score1 != null && m.score2 != null) {
        m.winner_id = m.score1 === m.score2 ? null : (m.score1 > m.score2 ? m.team1_id : m.team2_id);
      } else if (!m.walkover) {
        m.winner_id = null;
      }
    } else {
      const single = m.team1_id || m.team2_id;
      if (single && m.round_index === 0) {
        m.bye = true;
        m.winner_id = single;
        m.score1 = null; m.score2 = null;
      } else {
        m.bye = false;
        m.winner_id = null;
        m.walkover = null;
      }
    }
  }

  /* teruskan pemenang ke babak berikutnya sampai final */
  function propagate(matches, start) {
    let m = start;
    for (let guard = 0; guard < 20; guard++) {
      const nextRound = m.round_index + 1;
      const parent = matches.find(x => x.round_index === nextRound && x.match_index === Math.floor(m.match_index / 2));
      if (!parent) break;
      const slot = m.match_index % 2 === 0 ? 'team1_id' : 'team2_id';
      parent[slot] = m.winner_id;
      /* skor lama tidak berlaku lagi jika susunan tim di babak berikutnya berubah */
      if (parent.score1 != null && (!parent.team1_id || !parent.team2_id)) { parent.score1 = null; parent.score2 = null; parent.winner_id = null; parent.status = 'waiting'; }
      else if (parent.score1 != null && parent.score2 != null) {
        if (!recomputeWinner(parent)) { parent.winner_id = null; }
        else { parent.status = parent.status === 'live' ? 'live' : 'finished'; }
      } else { parent.winner_id = parent.team1_id && !parent.team2_id ? parent.team1_id : (parent.team2_id && !parent.team1_id ? parent.team2_id : null); }
      m = parent;
    }
  }

  function applyResultAndUpdate(matches, m) {
    recomputeWinner(m);
    // bye handling: jika satu tim kosong di round 0, otomatis bye
    if (m.round_index === 0) {
      if (m.team1_id && !m.team2_id) { m.winner_id = m.team1_id; m.status = 'finished'; m.bye = true; }
      else if (!m.team1_id && m.team2_id) { m.winner_id = m.team2_id; m.status = 'finished'; m.bye = true; }
      else { m.bye = false; }
    }
    // NO AUTO PROPAGATE - admin manually sets teams for each round
    // propagate(matches, m);  // DISABLED: admin manually determines matchups
  }

  /* ==========================================================
     INIT
     ========================================================== */
  function init() {
    if (CFG.SUPABASE_URL && window.supabase && window.supabase.createClient) {
      mode = 'supabase';
      sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    } else {
      mode = 'demo';
      demo = loadDemo();
      startDemoWatch();
    }
    return mode;
  }

  function startDemoWatch() {
    snap = JSON.stringify(demo);
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => {
      const cur = JSON.stringify(demo);
      if (cur !== snap) { snap = cur; notify(); }
    }, 2000);
    window.addEventListener('storage', e => {
      if (e.key === DEMO_KEY && e.newValue) {
        try { demo = JSON.parse(e.newValue); snap = JSON.stringify(demo); notify(); } catch (err) {}
      }
    });
  }

  /* realtime supabase / poll demo -> beritahu halaman untuk refresh
     - event beruntun (mis. admin menyimpan banyak baris sekaligus) dibuat
       satu notifikasi (debounce 180ms) supaya render tidak menumpuk & halaman
       tetap ringan / tidak patah-patah.
     - bila koneksi channel putus, otomatis mencoba lagi tiap 4 detik.        */
  let liveTimer = null;
  let liveChannel = null;
  let liveRetry = null;
  function liveNotify() {
    if (liveTimer) return;
    liveTimer = setTimeout(() => { liveTimer = null; notify(); }, 180);
  }
  function startLive() {
    if (mode !== 'supabase' || !sb) return;
    if (liveChannel) return;
    try {
      liveChannel = sb.channel('mlss-live');
      liveChannel
        .on('postgres_changes', { event: '*', schema: 'public' }, liveNotify)
        .subscribe(status => {
          if (status === 'SUBSCRIBED') {
            if (liveRetry) { clearTimeout(liveRetry); liveRetry = null; }
            notify(); /* segarkan sekali saat pertama tersambung */
          }
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            liveChannel = null;
            if (!liveRetry) liveRetry = setTimeout(() => { liveRetry = null; startLive(); }, 4000);
          }
        });
    } catch (e) {
      liveChannel = null;
    }
  }

  /* ==========================================================
     AUTH
     ========================================================== */
  /* ==========================================================
     IDENTITAS AKUN — bisa EMAIL atau NOMOR WHATSAPP
     - nomor dinormalkan: 0812… / +62 812… / 812… -> 62812…
     - disimpan sebagai email sintetis <nomor>@wa.turnamen.id
       supaya tetap kompatibel dengan autentikasi email (demo & Supabase)
     ========================================================== */
  const WA_SUFFIX = '@wa.turnamen.id';

  function normalizeIdent(raw) {
    const s = String(raw || '').trim().toLowerCase()
      .replace(/^whatsapp\s*[:\-]?\s*/i, '').replace(/^wa\s*[:\-]\s*/i, '');
    if (!s) return { kind: '', value: '' };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return { kind: 'email', value: s };
    const digits = s.replace(/\D/g, '');
    let n = '';
    if (/^0\d{8,13}$/.test(digits)) n = '62' + digits.slice(1);          /* 0812... */
    else if (/^628\d{8,12}$/.test(digits)) n = digits;                   /* 62812... */
    else if (/^8\d{8,12}$/.test(digits)) n = '62' + digits;              /* 812...   */
    if (n && n.length >= 11 && n.length <= 15) return { kind: 'phone', value: n };
    return { kind: '', value: '' };
  }
  function identToEmail(ident) {
    return ident.kind === 'phone' ? ident.value + WA_SUFFIX : ident.value;
  }
  /* tampilan ramah: 6281234567890 -> 0812-3456-7890 */
  function fmtPhonePretty(n) {
    const loc = '0' + String(n || '').slice(2);
    return loc.replace(/^(\d{3,4})(\d{3,4})(\d{3,4})$/, (m, a, b, c) => [a, b, c].filter(Boolean).join('-'));
  }

  const auth = {
    async signUp({ email, password, fullName }) {
      const ident = normalizeIdent(email);
      if (!ident.kind) {
        return { error: 'Masukkan email yang valid ATAU nomor WhatsApp yang benar (contoh: 081234567890 / 628123456789).' };
      }
      const em = identToEmail(ident);
      if (mode === 'demo') {
        if (demo.users.some(u => u.email === em)) {
          return { error: ident.kind === 'phone' ? 'Nomor WhatsApp ini sudah terdaftar.' : 'Email sudah terdaftar.' };
        }
        const user = {
          id: uid(), email: em,
          phone: ident.kind === 'phone' ? ident.value : '',
          login_id: ident.value,
          password, full_name: fullName, role: 'captain'
        };
        demo.users.push(user);
        demo.session = user.id;
        saveDemo(); notify();
        return { user };
      }
      const { data, error } = await sb.auth.signUp({ email: em, password, options: { data: { full_name: fullName, phone: ident.kind === 'phone' ? ident.value : '' } } });
      if (error) return { error: error.message };
      if (data.user) {
        await sb.from('profiles').upsert({ id: data.user.id, full_name: fullName, role: 'captain' });
      }
      return { user: data.user };
    },

    async signIn({ email, password }) {
      const ident = normalizeIdent(email);
      if (!ident.kind) return { error: 'Email / no. WA atau password salah.' };
      const em = identToEmail(ident);
      if (mode === 'demo') {
        const user = demo.users.find(u => (u.email === em || u.login_id === ident.value) && u.password === password);
        if (!user) return { error: 'Email / no. WA atau password salah.' };
        demo.session = user.id;
        saveDemo(); notify();
        return { user };
      }
      const { data, error } = await sb.auth.signInWithPassword({ email: em, password });
      if (error) return { error: 'Email / no. WA atau password salah.' };
      return { user: data.user };
    },

    async signOut() {
      if (mode === 'demo') { demo.session = null; saveDemo(); notify(); return; }
      await sb.auth.signOut();
      notify();
    },

    async getSession() {
      if (mode === 'demo') {
        const u = demo.users.find(x => x.id === demo.session) || null;
        return {
          user: u ? {
            id: u.id, email: u.email,
            phone: u.phone || null,
            ident: u.phone ? fmtPhonePretty(u.phone) : u.email,
            full_name: u.full_name, role: u.role
          } : null
        };
      }
      const { data } = await sb.auth.getSession();
      return { user: data.session ? data.session.user : null };
    },

    async getProfile() {
      const { user } = await auth.getSession();
      if (!user) return null;
      if (mode === 'demo') {
        const u = demo.users.find(x => x.id === user.id);
        return u ? { id: u.id, full_name: u.full_name, email: u.email, phone: u.phone || null, role: u.role } : null;
      }
      const { data } = await sb.from('profiles').select('id, full_name, role').eq('id', user.id).maybeSingle();
      return data || { id: user.id, full_name: user.user_metadata && user.user_metadata.full_name, role: 'captain' };
    },

    /* --- pengaturan akun (menu Profil) --- */
    async updateProfile({ fullName }) {
      const name = String(fullName || '').trim();
      if (name.length < 2) return { error: 'Nama tampilan minimal 2 karakter.' };
      if (name.length > 40) return { error: 'Nama tampilan maksimal 40 karakter.' };
      const { user } = await auth.getSession();
      if (!user) return { error: 'Silakan masuk akun dulu.' };
      if (mode === 'demo') {
        const u = demo.users.find(x => x.id === user.id);
        if (!u) return { error: 'Akun tidak ditemukan.' };
        u.full_name = name;
        saveDemo(); notify();
        return { ok: true };
      }
      const { error } = await sb.from('profiles').upsert({ id: user.id, full_name: name, role: (await auth.getProfile() || {}).role || 'captain' });
      if (error) return { error: error.message };
      try { await sb.auth.updateUser({ data: { full_name: name } }); } catch (e) { /* metadata ikut opsional */ }
      notify();
      return { ok: true };
    },

    async updatePassword({ password, confirm }) {
      const pw = String(password || '');
      if (pw.length < 6) return { error: 'Kata sandi baru minimal 6 karakter.' };
      if (pw.length > 72) return { error: 'Kata sandi terlalu panjang (maksimal 72 karakter).' };
      if (confirm != null && pw !== String(confirm)) return { error: 'Konfirmasi kata sandi tidak sama.' };
      const { user } = await auth.getSession();
      if (!user) return { error: 'Silakan masuk akun dulu.' };
      if (mode === 'demo') {
        const u = demo.users.find(x => x.id === user.id);
        if (!u) return { error: 'Akun tidak ditemukan.' };
        u.password = pw;
        saveDemo(); notify();
        return { ok: true };
      }
      const { error } = await sb.auth.updateUser({ password: pw });
      if (error) {
        const m = String(error.message || '');
        if (/different from the old/i.test(m)) return { error: 'Kata sandi baru harus berbeda dari kata sandi lama.' };
        if (/at least 6/i.test(m)) return { error: 'Kata sandi baru minimal 6 karakter.' };
        if (/should be a valid password/i.test(m)) return { error: 'Kata sandi tidak valid — hindari spasi di awal/akhir.' };
        if (/password recovery/i.test(m) || /session/i.test(m)) return { error: 'Sesi Anda sudah berakhir — silakan masuk ulang.' };
        return { error: m || 'Kata sandi gagal diperbarui.' };
      }
      return { ok: true };
    },

    onAuthStateChange(cb) {
      if (mode === 'demo') return onStoreChange(cb);
      sb.auth.onAuthStateChange(() => cb());
    }
  };

  /* ==========================================================
     TIM / PENDAFTARAN
     ========================================================== */
  async function listTeams() {
    const evId = await activeEventId();
    const keep = t => !t.event_id || t.event_id === evId;
    if (mode === 'demo') return demo.teams.filter(keep).slice();
    const { data, error } = await sb.from('teams').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    return (data || []).filter(keep);
  }

  async function createTeam(payload) {
    const { user } = await auth.getSession();
    if (!user) throw new Error('Anda harus masuk akun dulu.');
    const evId = await activeEventId();
    payload = Object.assign({ event_id: evId }, payload || {});
    if (mode === 'demo') {
      if (demo.teams.some(t => t.captain_uid === user.id)) return { error: 'Akun ini sudah memiliki tim.' };
      const team = Object.assign({
        id: uid(), captain_uid: user.id, payment_status: 'unpaid', payment_note: '', created_at: nowISO()
      }, payload);
      demo.teams.push(team);
      saveDemo(); notify();
      return { team };
    }
    const { data, error } = await sb.from('teams').insert(Object.assign({ captain_uid: user.id }, payload)).select().single();
    if (error) return { error: error.message };
    return { team: data };
  }

  async function myTeam() {
    const { user } = await auth.getSession();
    if (!user) return null;
    if (mode === 'demo') return demo.teams.find(t => t.captain_uid === user.id) || null;
    const { data } = await sb.from('teams').select('*').eq('captain_uid', user.id).maybeSingle();
    return data || null;
  }

  async function reportPayment(teamId, note) {
    if (mode === 'demo') {
      const t = demo.teams.find(x => x.id === teamId);
      if (t) { t.payment_status = 'reported'; t.payment_note = note || 'Lapor setor tunai'; }
      saveDemo(); notify(); return { ok: true };
    }
    const { error } = await sb.from('teams').update({ payment_status: 'reported', payment_note: note || 'Lapor setor tunai' }).eq('id', teamId);
    if (error) return { error: error.message };
    return { ok: true };
  }

  async function setPaymentStatus(teamId, status, note) {
    if (mode === 'demo') {
      const t = demo.teams.find(x => x.id === teamId);
      if (t) { t.payment_status = status; if (note != null) t.payment_note = note; }
      saveDemo(); notify(); return { ok: true };
    }
    const patch = { payment_status: status };
    if (note != null) patch.payment_note = note;
    const { error } = await sb.from('teams').update(patch).eq('id', teamId);
    if (error) return { error: error.message };
    return { ok: true };
  }

  /* ==========================================================
     ATURAN BABAK — TIM BERKEHALANGAN (tidak bisa ikut)
     - admin menandai tim tidak ikut
     - sistem otomatis: lawannya MENANG WALKOVER & maju,
       tim berkehalangan tersingkir, lawan dicari otomatis di
       babak berikutnya (bracket menyesuaikan sendiri)
     ========================================================== */
  async function setTeamAbsent(teamId, absent, note) {
    if (mode === 'demo') {
      const t = demo.teams.find(x => x.id === teamId);
      if (!t) return { error: 'Tim tidak ditemukan.' };
      t.absent = !!absent;
      t.absent_note = absent ? String(note || 'Berkehalangan / tidak dapat hadir').slice(0, 120) : '';
      t.absent_at = absent ? nowISO() : null;
      saveDemo();
      const w = await applyWalkovers();
      notify();
      return { ok: true, walkovers: w.changed || 0 };
    }
    const { error } = await sb.from('teams').update({
      absent: !!absent, absent_note: absent ? String(note || '').slice(0, 120) : '', absent_at: absent ? nowISO() : null
    }).eq('id', teamId);
    if (error) return { error: error.message };
    const w = await applyWalkovers();
    notify();
    return { ok: true, walkovers: w.changed || 0 };
  }

  /* ===== hapus tim (panel admin) — slot di bracket jadi kosong (FK SET NULL),
     akun kapten tetap ada sehingga bisa mendaftar ulang ===== */
  async function deleteTeam(id) {
    if (mode === 'demo') {
      const i = demo.teams.findIndex(x => x.id === id);
      if (i < 0) return { error: 'Tim tidak ditemukan.' };
      const name = demo.teams[i].team_name;
      demo.teams.splice(i, 1);
      (demo.matches || []).forEach(m => {
        if (m.team1_id === id) m.team1_id = null;
        if (m.team2_id === id) m.team2_id = null;
        if (m.winner_id === id) m.winner_id = null;
      });
      saveDemo();
      notify();
      return { ok: true, name: name };
    }
    try {
      const { data: t, error: e1 } = await sb.from('teams').select('team_name').eq('id', id).maybeSingle();
      if (e1) return { error: e1.message };
      const { error } = await sb.from('teams').delete().eq('id', id);
      if (error) return { error: error.message };
      notify();
      return { ok: true, name: t ? t.team_name : '' };
    } catch (e) { return { error: e.message }; }
  }

  /* kosongkan slot di babak berikutnya (bila tidak ada pengganti) */
  function clearParentSlot(matches, m) {
    const parent = matches.find(x => x.round_index === m.round_index + 1 &&
      x.match_index === Math.floor(m.match_index / 2));
    if (!parent) return;
    const slot = m.match_index % 2 === 0 ? 'team1_id' : 'team2_id';
    if (parent[slot] != null) {
      parent[slot] = null;
      if (parent.score1 != null || parent.winner_id) {
        parent.score1 = null; parent.score2 = null; parent.winner_id = null;
        parent.status = 'waiting'; parent.walkover = null;
      }
    }
  }

  /* jalankan walkover otomatis untuk semua match aktif */
  async function applyWalkovers() {
    const evId = await activeEventId();
    const allTeams = mode === 'demo' ? demo.teams : await listTeams();
    const absentIds = new Set(allTeams
      .filter(t => t.absent && (!t.event_id || t.event_id === evId))
      .map(t => t.id));
    if (!absentIds.size) return { ok: true, changed: 0 };

    const matches = mode === 'demo'
      ? demo.matches.filter(m => !m.event_id || m.event_id === evId)
      : await listMatches();

    let changed = 0;
    for (let pass = 0; pass < 10; pass++) {
      let hit = 0;
      matches.filter(m => m.status !== 'finished').forEach(m => {
        const a1 = !!(m.team1_id && absentIds.has(m.team1_id));
        const a2 = !!(m.team2_id && absentIds.has(m.team2_id));
        if (!a1 && !a2) return;
        const winner = a1 ? m.team2_id : m.team1_id;   /* hanya satu yang berkehalangan */
        if (!winner) {
          m.walkover = 'both'; m.status = 'finished'; m.winner_id = null;
          m.score1 = null; m.score2 = null;
          clearParentSlot(matches, m);
        } else {
          m.winner_id = winner;
          m.walkover = a1 ? m.team1_id : m.team2_id;   /* tim yang tersingkir */
          m.score1 = null; m.score2 = null;
          m.status = 'finished';
          // NO AUTO PROPAGATE - admin manually sets teams for each round
          // propagate(matches, m);  // DISABLED
          clearParentSlot(matches, m);
        }
        m.__dirty = true;
        hit++; changed++;
      });
      if (!hit) break;
    }

    if (changed && mode === 'demo') saveDemo();
    if (changed && mode !== 'demo') {
      for (const m of matches) {
        if (!m.__dirty) continue;
        delete m.__dirty;
        await writeMatchRow(m.id, {
          winner_id: m.winner_id, score1: m.score1, score2: m.score2,
          status: m.status, walkover: m.walkover || null
        });
      }
    }
    return { ok: true, changed };
  }

  /* ==========================================================
     VOTING — tipe 'date' (tanggal) & 'time' (jam pelaksanaan)
     Anti duplikat: 1 identitas (email/HP) + 1 device (fingerprint)
     ========================================================== */
  const normType = t => t === 'time' ? 'time' : 'date';

  async function addVoteOption(label, voteDate, type) {
    type = normType(type);
    if (!label || (type === 'date' && !voteDate)) return { error: type === 'date' ? 'Label dan tanggal wajib diisi.' : 'Jam wajib diisi.' };
    const evId = await activeEventId();
    if (mode === 'demo') {
      demo.voteOptions.push({ id: uid(), label, vote_date: voteDate || null, sort: demo.voteOptions.length, active: true, type, event_id: evId });
      saveDemo(); notify(); return { ok: true };
    }
    const { data, error } = await sb.from('vote_options').insert({ label, vote_date: voteDate || null, sort: 999, active: true, type, event_id: evId }).select().single();
    if (error) return { error: error.message };
    notify();
    return { ok: true, option: data };
  }

  async function deleteVoteOption(id) {
    if (mode === 'demo') {
      demo.voteOptions = demo.voteOptions.filter(o => o.id !== id);
      demo.votes = demo.votes.filter(v => v.option_id !== id);
      saveDemo(); notify(); return { ok: true };
    }
    const { error } = await sb.from('vote_options').delete().eq('id', id);
    if (error) return { error: error.message };
    notify();
    return { ok: true };
  }

  async function listVoteOptions(type) {
    type = type ? normType(type) : null;
    const evId = await activeEventId();
    const keep = o => (!o.event_id || o.event_id === evId) && (!type || normType(o.type) === type);
    if (mode === 'demo') return demo.voteOptions.filter(keep).sort((a, b) => a.sort - b.sort);
    const { data } = await sb.from('vote_options').select('*').order('sort', { ascending: true });
    return (data || []).filter(keep);
  }

  async function voteCounts(type) {
    type = type ? normType(type) : 'date';
    const evId = await activeEventId();
    const opts = await listVoteOptions(type);
    const counts = {};
    opts.forEach(o => counts[o.id] = 0);
    const keep = v => (!v.event_id || v.event_id === evId) && normType(v.type) === type && counts[v.option_id] !== undefined;

    if (mode === 'demo') {
      demo.votes.filter(keep).forEach(v => counts[v.option_id]++);
      const myKey = (await auth.getSession()).user;
      const myId = myKey ? myKey.id : demo.session;
      const fp = fingerprint();
      return {
        counts, total: Object.values(counts).reduce((a, b) => a + b, 0),
        voted: demo.votes.some(v => keep(v) && (v.voter_key === myId || v.voter_key === demo.session || v.fp === fp)),
        myVotes: demo.votes.filter(v => keep(v) && (v.voter_key === demo.session || v.fp === fp))
      };
    }
    const { data } = await sb.from('votes').select('option_id, voter_key, fp, type, event_id');
    const rows = (data || []).filter(keep);
    rows.forEach(v => counts[v.option_id]++);
    /* APAKAH SAYA sudah vote type ini? — identitas akun (email / WA) + device.
       Sebelumnya selalu false -> dashboard selalu bilang "Belum Voting" dan
       vote ulang ditolak, sehingga suara jam (waktu) tidak pernah tersimpan. */
    const { user } = await auth.getSession();
    const keys = [];
    if (user) {
      if (user.email) keys.push(String(user.email).toLowerCase());
      if (user.phone) keys.push(String(user.phone).toLowerCase().replace(/[^\d@.a-z]/g, ''));
      const md = user.user_metadata || {};
      if (md.phone) keys.push(String(md.phone).toLowerCase().replace(/[^\d@.a-z]/g, ''));
    }
    const myFp = fingerprint();
    const mine = rows.filter(v =>
      (v.voter_key && keys.indexOf(v.voter_key) >= 0) ||
      (v.fp && v.fp === myFp)
    );
    return {
      counts, total: Object.values(counts).reduce((a, b) => a + b, 0),
      voted: mine.length > 0, myVotes: mine
    };
  }

  /* identitas device + daftar blokir */
  async function isBlocked(key, fp) {
    const s = await getSettings();
    const list = s.blocked || [];
    return list.some(b => (b.type === 'key' && b.value === key) || (b.type === 'fp' && b.value === fp));
  }
  async function listVoters() {
    const evId = await activeEventId();
    const map = {};
    const rows = mode === 'demo' ? demo.votes : ((await sb.from('votes').select('*')).data || []);
    rows.filter(v => !v.event_id || v.event_id === evId).forEach(v => {
      const k = v.voter_key || '—';
      if (!map[k]) map[k] = { key: k, fp: v.fp || '', count: 0, last: v.created_at, types: {} };
      map[k].count++;
      map[k].types[normType(v.type)] = true;
      if (v.created_at > map[k].last) map[k].last = v.created_at;
      if (v.fp && !map[k].fp) map[k].fp = v.fp;
    });
    const s = await getSettings();
    const blocked = s.blocked || [];
    return Object.values(map).map(v => Object.assign(v, {
      blocked: blocked.some(b => (b.type === 'key' && b.value === v.key) || (b.type === 'fp' && b.value === v.fp))
    })).sort((a, b) => b.count - a.count);
  }
  async function setVoterBlock(type, value, blocked) {
    type = type === 'fp' ? 'fp' : 'key';
    const s = await getSettings();
    let list = (s.blocked || []).slice();
    list = list.filter(b => !(b.type === type && b.value === value));
    if (blocked) list.push({ type, value, at: nowISO() });
    const r = await setSettings({ blocked: list });
    if (r.error) return r;
    return { ok: true };
  }

  async function addVote(optionId, voterKey, type) {
    type = normType(type);
    voterKey = String(voterKey || '').trim().toLowerCase();
    if (!optionId) return { error: 'Opsi suara belum dipilih — pilih dulu salah satu opsi.' };
    if (!voterKey) return { error: 'Identitas voter belum tersedia — silakan masuk dengan akun kapten dulu.' };
    const fp = fingerprint();
    if (await isBlocked(voterKey, fp)) return { error: 'Identitas ini diblokir panitia dan tidak boleh voting.' };

    const evId = await activeEventId();
    const dupCheck = v => (!v.event_id || v.event_id === evId) && normType(v.type) === type &&
      (v.voter_key === voterKey || (v.fp && v.fp === fp));

    if (mode === 'demo') {
      if (demo.votes.some(dupCheck)) return { error: 'Sudah pernah voting — satu identitas / satu device hanya boleh sekali.' };
      demo.votes.push({ id: uid(), option_id: optionId, type, event_id: evId, voter_key: voterKey, fp, created_at: nowISO() });
      saveDemo(); notify();
      return { ok: true };
    }
    const { error } = await sb.from('votes').insert({ option_id: optionId, type, event_id: evId, voter_key: voterKey, fp });
    if (error) {
      const msg = String(error.message).toLowerCase();
      if (msg.includes('duplicate') || msg.includes('already')) return { error: 'Sudah pernah voting — satu identitas / satu device hanya boleh sekali.' };
      /* kolom type/fp/event_id belum dibuat di Supabase -> coba tanpa kolom baru */
      const { error: e2 } = await sb.from('votes').insert({ option_id: optionId, voter_key: voterKey });
      if (e2) return { error: e2.message };
      notify();
      return { ok: true };
    }
    notify();
    return { ok: true };
  }

  /* ==========================================================
     SURVEY PENDAFTARAN (dikelola admin, jawaban tampil di admin)
     ========================================================== */
  async function listSurvey() {
    const s = await getSettings();
    const evId = await activeEventId();
    return (s.survey || []).filter(q => !q.event_id || q.event_id === evId);
  }
  async function saveSurveyQuestion(q) {
    const s = await getSettings();
    const list = (s.survey || []).slice();
    if (q.id) {
      const i = list.findIndex(x => x.id === q.id);
      if (i < 0) return { error: 'Pertanyaan tidak ditemukan.' };
      list[i] = Object.assign({}, list[i], q);
    } else {
      list.push(Object.assign({
        id: uid(), type: 'choice', required: false, options: [], event_id: await activeEventId()
      }, q, { id: uid() }));
    }
    const r = await setSettings({ survey: list });
    if (r.error) return r;
    return { ok: true };
  }
  async function deleteSurveyQuestion(id) {
    const s = await getSettings();
    const r = await setSettings({ survey: (s.survey || []).filter(q => q.id !== id) });
    if (r.error) return r;
    return { ok: true };
  }
  /* ubah urutan pertanyaan survey: dir = -1 (naik) / +1 (turun) */
  async function reorderSurvey(id, dir) {
    dir = dir < 0 ? -1 : 1;
    const s = await getSettings();
    const evId = await activeEventId();
    const all = (s.survey || []).slice();
    /* posisi hanya dihitung antar pertanyaan yang tampil (event aktif / tanpa event) */
    const visible = all.filter(q => !q.event_id || q.event_id === evId);
    const from = visible.findIndex(q => q.id === id);
    if (from < 0) return { error: 'Pertanyaan tidak ditemukan.' };
    const to = from + dir;
    if (to < 0 || to >= visible.length) return { ok: true, noop: true }; /* sudah di batas */
    /* tukar posisi di daftar penuh (bisa saja ada pertanyaan event lain di antaranya) */
    const a = all.indexOf(visible[from]);
    const b = all.indexOf(visible[to]);
    if (a < 0 || b < 0) return { error: 'Pertanyaan tidak ditemukan.' };
    const tmp = all[a]; all[a] = all[b]; all[b] = tmp;
    const r = await setSettings({ survey: all });
    if (r.error) return r;
    return { ok: true };
  }
  /* agregat jawaban survey dari semua tim event aktif */
  async function surveyResults() {
    const qs = await listSurvey();
    const teams = await listTeams();
    return qs.map(q => {
      const answers = teams.map(t => (t.survey && t.survey[q.id]) || '').filter(a => a !== '' && a != null);
      const tally = {};
      answers.forEach(a => tally[a] = (tally[a] || 0) + 1);
      const options = (q.options || []).map(o => ({ label: o, count: tally[o] || 0 }));
      const other = Object.keys(tally).filter(k => !(q.options || []).includes(k));
      other.forEach(k => options.push({ label: k, count: tally[k] }));
      return { question: q, total: answers.length, options, texts: q.type === 'text' ? answers : [] };
    });
  }

  /* ==========================================================
     PERTANDINGAN / BRACKET
     ========================================================== */
  const matchSort = (a, b) => (a.round_index - b.round_index) || (a.match_index - b.match_index);

  async function listMatches() {
    const evId = await activeEventId();
    const keep = m => !m.event_id || m.event_id === evId;
    if (mode === 'demo') return demo.matches.filter(keep).sort(matchSort);
    const { data, error } = await sb.from('matches').select('*');
    if (error) throw error;
    return (data || []).filter(keep).sort(matchSort);
  }

  async function listRooms() {
    const evId = await activeEventId();
    const keep = r => !r.event_id || r.event_id === evId;
    if (mode === 'demo') return demo.rooms.filter(keep).slice();
    const { data } = await sb.from('match_rooms').select('*');
    return (data || []).filter(keep);
  }

  async function createBracket() {
    const teams = (await listTeams()).filter(t => t.payment_status === 'verified' && !t.absent);
    if (teams.length < 2) return { error: 'Minimal 2 tim terverifikasi pembayarannya.' };
    const evId = await activeEventId();
    const matches = buildRounds(teams.map(t => t.id));
    matches.forEach(m => m.event_id = evId);
    // status: round 0 with both teams = scheduled, bye = finished, round 1+ = waiting (admin sets manually)
    matches.forEach(m => {
      if (m.round_index === 0) {
        if (m.team1_id && m.team2_id) m.status = 'scheduled';
        else if (m.team1_id || m.team2_id) m.status = 'finished'; // bye
        else m.status = 'waiting';
      } else {
        m.status = 'waiting';
      }
    });
    if (mode === 'demo') {
      const old = demo.matches.filter(m => m.event_id && m.event_id !== evId);
      demo.matches = old.concat(matches);
      demo.rooms = [];
      saveDemo(); notify();
      return { ok: true, count: matches.length, rounds: Math.max(...matches.map(m => m.round_index)) + 1 };
    }
    await sb.from('matches').delete().eq('event_id', evId);
    /* kode room lama ikut dibuang supaya tidak menampilkan kode pairing lama */
    try { await sb.from('match_rooms').delete().eq('event_id', evId); } catch (e) { /* tabel belum dibuat — abaikan */ }
    const { error } = await sb.from('matches').insert(matches);
    if (error) return { error: error.message };
    notify();
    return { ok: true, count: matches.length };
  }

  /* Tulis SATU baris match. Beberapa instalasi DB lama belum punya kolom
     `walkover` — kalau Supabase menolak karena kolom itu, tulis ulang tanpa
     kolom tersebut supaya perbaikan lain (bye/winner/skor) tetap tersimpan. */
  async function writeMatchRow(id, row) {
    let { error } = await sb.from('matches').update(row).eq('id', id);
    if (error && error.message && error.message.indexOf('walkover') !== -1 && 'walkover' in row) {
      const alt = Object.assign({}, row);
      delete alt.walkover;
      const retry = await sb.from('matches').update(alt).eq('id', id);
      error = retry.error || null;
    }
    return { error: error || null };
  }

  async function updateMatch(id, patch) {
    if (mode === 'demo') {
      const m = demo.matches.find(x => x.id === id);
      if (!m) return { error: 'Pertandingan tidak ditemukan.' };
      const statusInPatch = 'status' in patch;
      Object.assign(m, patch);
      if (!statusInPatch && m.status !== 'live') {
        // status logic: both teams = scheduled, otherwise waiting
        m.status = (m.team1_id && m.team2_id) ? 'scheduled' : 'waiting';
      }
      /* field turunan (bye/winner) selalu konsisten dengan tim & skor sekarang */
      recomputeDerived(m);
      // NO AUTO PROPAGATE - admin manually sets teams for each round
      // applyResultAndUpdate(demo.matches, m);  // DISABLED
      saveDemo(); notify();
      return { ok: true };
    }
    const matches = await listMatches();
    const m = matches.find(x => x.id === id);
    if (!m) return { error: 'Pertandingan tidak ditemukan.' };
    const statusInPatch = 'status' in patch;
    Object.assign(m, patch);
    if (!statusInPatch && m.status !== 'live') {
      // status logic: both teams = scheduled, otherwise waiting
      m.status = (m.team1_id && m.team2_id) ? 'scheduled' : 'waiting';
    }
    /* field turunan (bye/winner) selalu konsisten dengan tim & skor sekarang */
    recomputeDerived(m);
    // NO AUTO PROPAGATE - admin manually sets teams for each round
    // applyResultAndUpdate(matches, m);  // DISABLED
    /* tulis HANYA baris match ini (bukan seluruh array) — aman, tidak mengganggu data lain */
    const up = { ...patch };
    if (!statusInPatch) up.status = m.status;
    up.bye = m.bye;
    up.winner_id = m.winner_id;
    up.walkover = m.walkover || null;
    if (m.round_index === 0 && !m.team1_id !== !m.team2_id) { up.score1 = null; up.score2 = null; }
    const { error } = await writeMatchRow(id, up);
    if (error) return { error: error.message };
    notify();
    return { ok: true };
  }

  /* Normalisasi SEMUA match aktif: bye & winner_id diturunkan ulang dari
     tim/skor/walkover saat ini — untuk memperbaiki data yang sudah stale.
     Hanya field turunan yang ditulis; input admin (skor, jadwal, status) utuh. */
  async function recomputeAll() {
    const matches = mode === 'demo' ? demo.matches.slice() : await listMatches();
    let changed = 0;
    matches.forEach(m => {
      const before = [m.bye, m.winner_id, m.score1, m.score2, m.walkover].join('|');
      recomputeDerived(m);
      if ([m.bye, m.winner_id, m.score1, m.score2, m.walkover].join('|') !== before) {
        m.__dirty = true;
        changed++;
      }
    });
    if (changed && mode === 'demo') saveDemo();
    if (changed && mode !== 'demo') {
      for (const m of matches) {
        if (!m.__dirty) continue;
        delete m.__dirty;
        const { error } = await writeMatchRow(m.id, {
          bye: m.bye, winner_id: m.winner_id,
          score1: m.score1, score2: m.score2, walkover: m.walkover || null
        });
        if (error) return { error: error.message, changed };
      }
    }
    notify();
    return { ok: true, changed };
  }

  async function setRoom(matchId, code, published) {
    const evId = await activeEventId();
    if (mode === 'demo') {
      let r = demo.rooms.find(x => x.match_id === matchId);
      if (!r) { r = { match_id: matchId, event_id: evId, room_code: null, published: false }; demo.rooms.push(r); }
      r.room_code = code; r.published = !!published; r.updated_at = nowISO();
      saveDemo(); notify();
      return { ok: true };
    }
    const { error } = await sb.from('match_rooms').upsert({
      match_id: matchId, event_id: evId, room_code: code, published: !!published, updated_at: nowISO()
    }, { onConflict: 'match_id' });
    if (error) return { error: error.message };
    notify();
    return { ok: true };
  }

  /* ==========================================================
     PENGUMUMAN
     ========================================================== */
  async function listAnnouncements() {
    const evId = await activeEventId();
    const keep = a => !a.event_id || a.event_id === evId;
    if (mode === 'demo') return demo.announcements.filter(keep).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const { data } = await sb.from('announcements').select('*').order('created_at', { ascending: false });
    return (data || []).filter(keep);
  }

  async function addAnnouncement(a) {
    const row = Object.assign({ id: uid(), is_champion: false, created_at: nowISO(), event_id: await activeEventId() }, a);
    if (mode === 'demo') { demo.announcements.unshift(row); saveDemo(); notify(); return { ok: true }; }
    const { error } = await sb.from('announcements').insert(row);
    if (error) return { error: error.message };
    notify();
    return { ok: true };
  }

  async function deleteAnnouncement(id) {
    if (mode === 'demo') { demo.announcements = demo.announcements.filter(a => a.id !== id); saveDemo(); notify(); return { ok: true }; }
    const { error } = await sb.from('announcements').delete().eq('id', id);
    if (error) return { error: error.message };
    notify();
    return { ok: true };
  }

  /* ==========================================================
     SETTINGS / AGENDA EVENT (ditetapkan admin, voting = referensi)
     Cache 8 detik + gabung request paralel -> halaman jauh lebih
     ringan & cepat saat berpindah menu (sedikit roundtrip jaringan).
     ========================================================== */
  const SETTINGS_TTL = 8000;
  let settingsCache = null;    /* { v, at } */
  let settingsPending = null;  /* request paralel digabung jadi satu */

  async function getSettings() {
    if (mode === 'demo') return Object.assign({}, demo.settings || {});
    if (settingsCache && (Date.now() - settingsCache.at) < SETTINGS_TTL) return Object.assign({}, settingsCache.v);
    if (settingsPending) return settingsPending;
    settingsPending = (async () => {
      try {
        const { data, error } = await sb.from('settings').select('value').eq('key', 'event').maybeSingle();
        if (error) return {};
        const v = (data && data.value) || {};
        settingsCache = { v: v, at: Date.now() };
        return Object.assign({}, v);
      } catch (e) { return {}; }
      finally { settingsPending = null; }
    })();
    return settingsPending;
  }

  async function setSettings(patch) {
    const value = Object.assign(await getSettings(), patch || {});
    if (mode === 'demo') { demo.settings = value; saveDemo(); notify(); return { ok: true, settings: value }; }
    try {
      const { error } = await sb.from('settings').upsert({ key: 'event', value }, { onConflict: 'key' });
      if (error) return { error: error.message };
      notify();
      settingsCache = { v: value, at: Date.now() };   /* segarkan cache setelah simpan */
      return { ok: true, settings: value };
    } catch (e) { return { error: e.message }; }
  }

  /* ==========================================================
     BIAYA PENDAFTARAN — dipilih admin di Panel Admin > Setelan Situs:
     "free" (gratis) atau "paid" (bayar per tim). Disimpan di settings
     yang sama, sehingga tidak ada perubahan skema database.
     ========================================================== */
  const ENTRY_DEFAULT_MODE = 'paid';    /* bawaan: bayar per tim */
  const ENTRY_DEFAULT_FEE = 25000;      /* bawaan: Rp 25.000 / tim */

  async function getEntry() {
    let s = {};
    try { s = await getSettings(); } catch (e) { s = {}; }
    const mode = s.entry_mode === 'free' ? 'free' : ENTRY_DEFAULT_MODE;
    let cfg = Number(s.entry_fee);
    if (!isFinite(cfg) || cfg < 0) cfg = ENTRY_DEFAULT_FEE;
    cfg = Math.round(cfg);
    const paid = mode === 'paid';
    return { mode, paid, configured: cfg, fee: paid ? cfg : 0 };
  }

  /* tanggal resmi event: jadwal EVENT AKTIF -> settings.event_date -> config */
  async function getEventDate() {
    const s = await getSettings();
    const ev = await getActiveEvent();
    if (ev && ev.schedule) return ev.schedule;
    return s.event_date || CFG.EVENT_DATE;
  }

  /* ==========================================================
     EVENT (pilihan turnamen) — event aktif menentukan data
     yang tampil di semua halaman (voting, bracket, pengumuman)
     ========================================================== */
  async function activeEventId() {
    const s = await getSettings();
    if (s.active_event_id && (s.events || []).some(e => e.id === s.active_event_id)) return s.active_event_id;
    return (s.events && s.events[0] && s.events[0].id) || null;
  }
  async function getActiveEvent() {
    const s = await getSettings();
    const id = await activeEventId();
    return (s.events || []).find(e => e.id === id) || null;
  }
  async function listEvents() {
    const s = await getSettings();
    return (s.events || []).slice().sort((a, b) => new Date(a.schedule || 0) - new Date(b.schedule || 0));
  }
  async function setActiveEvent(id) {
    const s = await getSettings();
    const ev = (s.events || []).find(e => e.id === id);
    const patch = { active_event_id: id };
    if (ev && ev.schedule) patch.event_date = ev.schedule;   /* sinkron countdown */
    const r = await setSettings(patch);
    if (r.error) return r;
    return { ok: true, event: ev };
  }
  /* admin set jam/tanggal resmi -> menempel ke event aktif + settings */
  async function setEventSchedule(iso) {
    const id = await activeEventId();
    const r = await setSettings({ event_date: iso });
    if (r.error) return r;
    if (id) {
      const r2 = await updateEvent(id, { schedule: iso });
      if (r2.error) return r2;
    }
    return { ok: true };
  }
  /* normalisasi daftar hadiah (baris per hadiah) */
  function normHadiah(v) {
    if (Array.isArray(v)) return v.map(x => String(x).trim().slice(0, 160)).filter(Boolean).slice(0, 12);
    return String(v || '').split('\n').map(x => x.trim().slice(0, 160)).filter(Boolean).slice(0, 12);
  }
  function normEventExtra(n, d) {
    if (d.info !== undefined) n.info = String(d.info || '').trim().slice(0, 1000);
    if (d.hadiah !== undefined) n.hadiah = normHadiah(d.hadiah);
    if (d.wa_panitia !== undefined) n.wa_panitia = String(d.wa_panitia || '').replace(/\D/g, '').slice(0, 20);
    if (d.wa_group !== undefined) n.wa_group = String(d.wa_group || '').trim().slice(0, 120);
    return n;
  }

  async function addEvent(data) {
    const s = await getSettings();
    const ev = {
      id: uid(), name: String(data.name || '').trim().slice(0, 60),
      schedule: data.schedule || null,
      description: String(data.description || '').trim().slice(0, 400),
      info: '', hadiah: [], wa_panitia: '', wa_group: '',
      status: data.status === 'closed' ? 'closed' : 'open',
      created_at: nowISO()
    };
    normEventExtra(ev, data);
    if (ev.name.length < 3) return { error: 'Nama event minimal 3 karakter.' };
    const events = (s.events || []).concat([ev]);
    const r = await setSettings({ events });
    if (r.error) return r;
    return { ok: true, event: ev };
  }
  async function updateEvent(id, patch) {
    const s = await getSettings();
    const active = await activeEventId();
    const events = (s.events || []).map(e => {
      if (e.id !== id) return e;
      const n = Object.assign({}, e);
      if (patch.name != null) n.name = String(patch.name).trim().slice(0, 60);
      if (patch.schedule !== undefined) n.schedule = patch.schedule;
      if (patch.description != null) n.description = String(patch.description).trim().slice(0, 400);
      if (patch.status != null) n.status = patch.status === 'closed' ? 'closed' : 'open';
      normEventExtra(n, patch);
      return n;
    });
    const next = events.find(e => e.id === id);
    const out = { events };
    if (id === active && next && next.schedule) out.event_date = next.schedule;
    const r = await setSettings(out);
    if (r.error) return r;
    return { ok: true };
  }
  async function deleteEvent(id) {
    const s = await getSettings();
    const events = (s.events || []).filter(e => e.id !== id);
    const patch = { events };
    if (s.active_event_id === id) patch.active_event_id = events.length ? events[0].id : null;
    const r = await setSettings(patch);
    if (r.error) return r;
    return { ok: true };
  }
  /* event aktif harus berstatus 'open' agar pendaftaran & voting terbuka */
  async function isRegistrationOpen() {
    const ev = await getActiveEvent();
    return !ev || ev.status === 'open';
  }

  /* baris data termasuk event aktif? (data lama tanpa event_id = selalu ikut) */
  async function inActiveEvent(row) {
    const id = await activeEventId();
    return !row || !row.event_id || row.event_id === id;
  }

  /* ==========================================================
     EDIT DATA TIM OLEH KAPTEN
     - nama tim: maks. 1x per 3 hari
     - semua data terkunci mulai 18 Des 2026 00:00 WIB
       (aturan panitia: edit data tim hanya bisa SEBELUM 18 Des 2026)
     ========================================================== */
  const NAME_COOLDOWN_MS = 3 * 24 * 3600 * 1000;   /* 3 hari */
  const TEAM_EDIT_LOCK_AT = '2026-12-18T00:00:00+07:00';   /* batas edit data tim */

  function fmtRemain(ms) {
    const d = Math.floor(ms / 86400000);
    const h = Math.floor(ms / 3600000) % 24;
    const m = Math.floor(ms / 60000) % 60;
    if (d > 0) return d + ' hari ' + h + ' jam';
    if (h > 0) return h + ' jam ' + m + ' menit';
    return Math.max(1, m) + ' menit';
  }

  /* status kunci/edit untuk ditampilkan di dashboard kapten */
  async function teamEditState(team) {
    const ev = await getEventDate();
    const lockMs = new Date(TEAM_EDIT_LOCK_AT).getTime();
    const now = Date.now();
    const last = team && team.name_last_edit ? new Date(team.name_last_edit).getTime() : 0;
    return {
      eventDate: ev,
      locked: now >= lockMs,
      lockAt: new Date(lockMs).toISOString(),
      lockRemain: Math.max(0, lockMs - now),
      nameRemain: Math.max(0, last + NAME_COOLDOWN_MS - now),
      canEditName: now >= last + NAME_COOLDOWN_MS
    };
  }

  async function updateTeamProfile(teamId, patch) {
    patch = patch || {};
    const { user } = await auth.getSession();
    if (!user) return { error: 'Masuk akun dulu.' };

    const team = mode === 'demo'
      ? demo.teams.find(t => t.id === teamId)
      : (await listTeams()).find(t => t.id === teamId);
    if (!team) return { error: 'Tim tidak ditemukan.' };
    if (team.captain_uid !== user.id) return { error: 'Hanya kapten tim ini yang boleh mengubah data.' };

    const st = await teamEditState(team);
    if (st.locked) return { error: 'Data tim terkunci — batas edit sudah lewat (' + fmtStamp(st.lockAt) + '). Silakan hubungi panitia bila ada perubahan mendesak.' };

    /* --- nama tim (cooldown 1x / 3 hari) --- */
    const newName = patch.team_name != null ? String(patch.team_name).trim() : team.team_name;
    const nameChanged = newName !== team.team_name;
    if (nameChanged) {
      if (newName.length < 3) return { error: 'Nama tim minimal 3 karakter.' };
      if (newName.length > 40) return { error: 'Nama tim maksimal 40 karakter.' };
      if (!st.canEditName) return { error: 'Nama tim hanya boleh diubah 1x dalam 3 hari — coba lagi dalam ' + fmtRemain(st.nameRemain) + '.' };
    }

    /* --- roster (nick / id / peran) --- */
    let members = team.members;
    if (patch.members) {
      if (!Array.isArray(patch.members) || patch.members.length !== 5) return { error: 'Roster harus tepat 5 pemain.' };
      for (let i = 0; i < 5; i++) {
        const m = patch.members[i] || {};
        const nick = String(m.nick || '').trim();
        const mlid = String(m.mlid || '').trim();
        if (nick.length < 2) return { error: 'Nickname pemain ke-' + (i + 1) + ' minimal 2 karakter.' };
        if (!/^\d{5,15}$/.test(mlid)) return { error: 'ID Mobile Legends pemain ke-' + (i + 1) + ' harus 5-15 digit angka.' };
      }
      members = patch.members.map((m, i) => ({
        nick: String(m.nick).trim().slice(0, 24),
        mlid: String(m.mlid).trim(),
        role: String(m.role || (team.members[i] && team.members[i].role) || '').trim().slice(0, 24)
      }));
    }

    /* --- logo tim (foto sudah dikompres jadi data URL kecil di browser) --- */
    let logo;
    if (patch.logo !== undefined && patch.logo !== null) {
      const v = String(patch.logo);
      if (v) {
        if (!/^data:image\/(webp|png|jpe?g);base64,[A-Za-z0-9+/=]+$/.test(v)) return { error: 'File logo tidak valid — pakai gambar JPG/PNG/WebP.' };
        if (v.length > 140000) return { error: 'Logo terlalu besar (maksimal sekitar 100 KB setelah diproses). Coba gambar lain.' };
      }
      logo = v;
    }

    if (mode === 'demo') {
      if (logo !== undefined) team.logo = logo;
      if (nameChanged) {
        team.name_edit_log = (team.name_edit_log || []);
        team.name_edit_log.unshift({ at: nowISO(), from: team.team_name, to: newName });
        team.name_edit_log = team.name_edit_log.slice(0, 10);
        team.team_name = newName;
        team.name_last_edit = nowISO();
      }
      if (patch.members) team.members = members;
      saveDemo(); notify();
      return { ok: true, state: await teamEditState(team) };
    }

    const row = { members };
    if (logo !== undefined) row.logo = logo;
    if (nameChanged) {
      row.team_name = newName;
      row.name_last_edit = nowISO();
      row.name_edit_log = (team.name_edit_log || []);
      row.name_edit_log.unshift({ at: nowISO(), from: team.team_name, to: newName });
      row.name_edit_log = row.name_edit_log.slice(0, 10);
    }
    const { error } = await sb.from('teams').update(row).eq('id', teamId);
    if (error) return { error: error.message };
    notify();
    return { ok: true, state: await teamEditState(team) };
  }

  /* ==========================================================
     EDIT TIM OLEH ADMIN — TANPA batasan tanggal/kunci kapten
     Bisa diubah: team_name, captain_name, captain_phone,
     members (nick/mlid/role x5), logo
     ========================================================== */
  async function adminUpdateTeam(teamId, patch) {
    patch = patch || {};
    const { user } = await auth.getSession();
    if (!user) return { error: 'Masuk akun dulu.' };
    const prof = await auth.getProfile();
    if (!prof || prof.role !== 'admin') return { error: 'Hanya admin yang bisa mengubah data tim.' };

    const team = mode === 'demo'
      ? demo.teams.find(t => t.id === teamId)
      : (await listTeams()).find(t => t.id === teamId);
    if (!team) return { error: 'Tim tidak ditemukan.' };

    const row = {};

    if (patch.team_name !== undefined) {
      const v = String(patch.team_name).trim();
      if (v.length < 3) return { error: 'Nama tim minimal 3 karakter.' };
      if (v.length > 40) return { error: 'Nama tim maksimal 40 karakter.' };
      row.team_name = v;
    }

    if (patch.captain_name !== undefined) {
      const v = String(patch.captain_name).trim();
      if (v.length < 1) return { error: 'Nama kapten tidak boleh kosong.' };
      if (v.length > 40) return { error: 'Nama kapten maksimal 40 karakter.' };
      row.captain_name = v;
    }

    if (patch.captain_phone !== undefined) {
      let v = String(patch.captain_phone).trim();
      if (v) {
        if (/^08\d/.test(v)) v = '62' + v.slice(2);   /* 08xx -> 628xx (format tersimpan) */
        if (!/^62\d{8,13}$/.test(v)) return { error: 'No. WA kapten tidak valid — contoh 0812xxxxxxxx atau 62812xxxxxxxx.' };
      }
      row.captain_phone = v;
    }

    if (patch.members !== undefined) {
      if (!Array.isArray(patch.members) || patch.members.length !== 5) return { error: 'Roster harus tepat 5 pemain.' };
      const members = [];
      for (let i = 0; i < 5; i++) {
        const m = patch.members[i] || {};
        const old = (team.members && team.members[i]) || {};
        const nick = String(m.nick != null ? m.nick : (old.nick || '')).trim().slice(0, 24);
        const mlid = String(m.mlid != null ? m.mlid : (old.mlid || '')).trim();
        const role = String(m.role != null ? m.role : (old.role || '')).trim().slice(0, 24);
        if (nick.length < 2) return { error: 'Nickname pemain ke-' + (i + 1) + ' minimal 2 karakter.' };
        if (mlid && !/^\d{5,15}$/.test(mlid)) return { error: 'ID Mobile Legends pemain ke-' + (i + 1) + ' harus 5-15 digit angka.' };
        members.push({ nick, mlid, role });
      }
      row.members = members;
    }

    if (patch.logo !== undefined) {
      const v = String(patch.logo || '');
      if (v) {
        if (!/^data:image\/(webp|png|jpe?g);base64,[A-Za-z0-9+/=]+$/.test(v)) return { error: 'File logo tidak valid — pakai gambar JPG/PNG/WebP.' };
        if (v.length > 140000) return { error: 'Logo terlalu besar (maksimal sekitar 100 KB setelah diproses). Coba gambar lain.' };
      }
      row.logo = v || null;
    }

    if (!Object.keys(row).length) return { error: 'Tidak ada perubahan untuk disimpan.' };

    if (mode === 'demo') {
      Object.assign(team, row);
      saveDemo(); notify();
      return { ok: true };
    }
    const { error } = await sb.from('teams').update(row).eq('id', teamId);
    if (error) return { error: error.message };
    notify();
    return { ok: true };
  }

  function fmtStamp(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return String(iso || '');
    const M = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return d.getDate() + ' ' + M[d.getMonth()] + ' ' + d.getFullYear() + ' ' +
      String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
  }

  /* ==========================================================
     STATISTIK PEMAIN PER PERTANDINGAN (diisi admin, bisa diedit)
     stats = { duration: 'MM:SS', players: [{team_id, slot, nick, kills, deaths, gold}] }
     ========================================================== */
  async function setMatchStats(matchId, stats) {
    if (mode === 'demo') {
      const m = demo.matches.find(x => x.id === matchId);
      if (!m) return { error: 'Pertandingan tidak ditemukan.' };
      if (stats == null) delete m.stats; else m.stats = stats;
      saveDemo(); notify();
      return { ok: true };
    }
    const { error } = await sb.from('matches').update({ stats: stats == null ? null : stats }).eq('id', matchId);
    if (error) return { error: error.message };
    notify();
    return { ok: true };
  }

  /* ==========================================================
     RESET DEMO (untuk lokal)
     ========================================================== */
  function resetDemo() {
    if (mode !== 'demo') return;
    localStorage.removeItem(DEMO_KEY);
    demo = loadDemo();
    snap = JSON.stringify(demo);
    notify();
  }

  /* ==========================================================
     LUPA PASSWORD — permintaan peserta masuk ke notifikasi admin
     ========================================================== */

  /* Cocokkan "username ketua" (email / no. WA / login_id) ke akun terdaftar.
     Dipakai halaman Lupa Password untuk menampilkan nama kapten saat diketik. */
  function matchUserByUsername(users, username) {
    const raw = String(username || '').trim();
    if (!raw) return null;
    const low = raw.toLowerCase();
    const dig = raw.replace(/\D/g, '');
    const idn = normalizeIdent(raw);
    return users.find(u => {
      const em = String(u.email || '').trim().toLowerCase();
      const li = String(u.login_id || '').trim().toLowerCase();
      const ph = String(u.phone || '').replace(/\D/g, '');
      if (em && em === low) return true;
      if (li && li === low) return true;
      if (ph && dig && ph === dig) return true;
      if (idn.kind === 'phone' && ph && ph === idn.value) return true;
      return false;
    }) || null;
  }

  /* Email / no. WA yang diketik harus SAMA PERSIS dengan data pendaftaran. */
  function identMatchesUser(u, idn) {
    if (!u || !idn || !idn.kind) return false;
    const em = String(u.email || '').trim().toLowerCase();
    const li = String(u.login_id || '').trim().toLowerCase();
    const ph = String(u.phone || '').replace(/\D/g, '');
    if (idn.kind === 'email') return em === idn.value || li === idn.value;
    return ph === idn.value || li === idn.value || em === (idn.value + WA_SUFFIX);
  }

  /* Pencarian langsung untuk form Lupa Password: {found, name, role, id} */
  async function findCaptain(username) {
    const users = await listUsers();
    const u = matchUserByUsername(users, username);
    if (!u) return { found: false };
    return { found: true, id: u.id, name: u.full_name || u.email || '', role: u.role || 'captain' };
  }

  async function listPassRequests() {
    if (mode === 'demo') {
      return (demo.pass_requests || []).slice()
        .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    }
    return [];
  }

  async function addPassRequest({ username, ident }) {
    username = String(username || '').trim();
    const raw = String(ident || '').trim();
    if (!username || !raw) return { error: 'Isi username ketua dan email / nomor telepon.' };
    const idn = normalizeIdent(raw);
    if (!idn.kind) return { error: 'Email / nomor telepon tidak valid — contoh: email@anda.com atau 0812xxxxxxxx.' };
    if (mode !== 'demo') return { error: 'Fitur lupa password hanya tersedia di mode demo.' };

    /* --- SYARAT VERIFIKASI: username harus terdaftar DAN email / no. WA
           harus sama persis dengan yang dipakai saat pendaftaran --- */
    const users = await listUsers();
    const acc = matchUserByUsername(users, username);
    if (!acc) {
      return { error: 'Username ketua tidak ditemukan — Nama / Email / No. WhatsApp salah, coba ulang kembali.' };
    }
    if (!identMatchesUser(acc, idn)) {
      return { error: 'Nama / Email / No. WhatsApp salah — coba ulang kembali.' };
    }

    const display = idn.kind === 'phone' ? fmtPhonePretty(idn.value) : idn.value;
    demo.pass_requests = demo.pass_requests || [];
    /* anti spam: permintaan aktif yang sama → perbarui waktunya saja */
    const dup = demo.pass_requests.find(r =>
      r.status !== 'done' &&
      String(r.username).toLowerCase() === username.toLowerCase() &&
      r.ident_value === idn.value);
    if (dup) {
      dup.created_at = nowISO();
      saveDemo(); notify();
      return { ok: true, request: dup, dup: true };
    }
    const row = {
      id: uid(), username, ident: display, ident_kind: idn.kind, ident_value: idn.value,
      status: 'pending', created_at: nowISO()
    };
    demo.pass_requests.unshift(row);
    saveDemo(); notify();
    return { ok: true, request: row };
  }

  async function setPassRequestStatus(id, status) {
    if (mode === 'demo') {
      const r = (demo.pass_requests || []).find(x => x.id === id);
      if (!r) return { error: 'Permintaan tidak ditemukan.' };
      r.status = status === 'done' ? 'done' : 'pending';
      saveDemo(); notify(); return { ok: true };
    }
    return { error: 'Hanya tersedia di mode demo.' };
  }

  async function deletePassRequest(id) {
    if (mode === 'demo') {
      demo.pass_requests = (demo.pass_requests || []).filter(x => x.id !== id);
      saveDemo(); notify(); return { ok: true };
    }
    return { error: 'Hanya tersedia di mode demo.' };
  }

  /* daftar akun — untuk panel admin.
     Password hanya ikut dikembalikan di mode demo (mode Supabase menyimpannya ter-hash). */
  async function listUsers() {
    if (mode === 'demo') {
      return demo.users.map(u => ({
        id: u.id, email: u.email, phone: u.phone || '', login_id: u.login_id || '',
        full_name: u.full_name, role: u.role, password: u.password || ''
      }));
    }
    try {
      const { data } = await sb.from('profiles').select('*');
      return (data || []).map(u => ({
        id: u.id, email: u.email || '', phone: u.phone || '', login_id: '',
        full_name: u.full_name || '', role: u.role || 'captain', password: ''
      }));
    } catch (e) { return []; }
  }

  /* ==========================================================
     ADMIN: BUATKAN AKUN KAPTIM + TIM SECARA MANUAL
     -------------------------------------------------------
     - Memakai client Supabase TERPISAH dengan penyimpanan
       in-memory, sehingga saat signUp kapten baru, SESI ADMIN
       tidak ikut tergantikan.
     - Semua langkah memakai aturan RLS biasa (seolah kapten
       sendiri yang mendaftar) — tanpa service_role, tanpa backend.
     ========================================================== */
  function memStorage() {
    const m = new Map();
    return {
      getItem: k => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: k => { m.delete(k); },
      clear: () => { m.clear(); }
    };
  }

  async function adminCreateCaptain(payload) {
    payload = payload || {};
    /* withTeam=false -> hanya akun login + profil kapten (tanpa tim/anggota) */
    const withTeam = payload.withTeam !== false;
    const ident = normalizeIdent(payload.ident);
    if (!ident.kind) return { error: 'Email / No. WA login kapten tidak valid (contoh: nama@email.com atau 0812xxxxxxxx).' };
    const fullName = String(payload.fullName || '').trim();
    if (fullName.length < 2 || fullName.length > 40) return { error: 'Nama kapten harus 2-40 karakter.' };
    const teamName = String(payload.teamName || '').trim();
    if (withTeam && !teamName) return { error: 'Nama tim wajib diisi.' };
    if (teamName.length > 40) return { error: 'Nama tim maksimal 40 karakter.' };
    const password = String(payload.password || '');
    if (password.length < 6) return { error: 'Kata sandi akun kapten minimal 6 karakter.' };

    /* anggota: selalu 5 slot agar tidak merusak indexing (stats, dashboard) */
    const raw = Array.isArray(payload.members) ? payload.members : [];
    const members = [];
    for (let i = 0; i < 5; i++) {
      const r = raw[i] || {};
      const nick = String(r.nick || '').trim();
      const mlid = String(r.mlid || '').replace(/\D/g, '');
      if (nick.length > 24) return { error: 'Nickname maksimal 24 karakter.' };
      if (mlid && (mlid.length < 4 || mlid.length > 15)) return { error: 'ID Mobile Legends anggota ke-' + (i + 1) + ' harus 4-15 digit angka.' };
      members.push({ role: String(r.role || ''), nick, mlid });
    }
    if (withTeam) {
      if (!members[0].nick) return { error: 'Nickname Player 1 (kapten) wajib diisi.' };
      if (!members.some(m => m.nick)) return { error: 'Isi minimal nickname 1 anggota.' };
    }

    const phoneRaw = String(payload.captainPhone || '').replace(/\D/g, '');
    let phone = '';
    if (phoneRaw) {
      if (phoneRaw.startsWith('0')) phone = '62' + phoneRaw.slice(1);
      else if (phoneRaw.startsWith('8')) phone = '62' + phoneRaw;
      else if (phoneRaw.startsWith('62')) phone = phoneRaw;
      if (!/^628\d{8,12}$/.test(phone)) return { error: 'No. WA kapten tidak valid — contoh: 081234567890.' };
    } else if (ident.kind === 'phone') {
      phone = ident.value; /* login pakai WA -> kolom WA ikut terisi */
    }

    const evId = await activeEventId();

    /* ---------------- MODE DEMO ---------------- */
    if (mode === 'demo') {
      const em = identToEmail(ident);
      if (demo.users.some(u => u.email === em)) return { error: 'Email / No. WA ini sudah terdaftar.' };
      if (withTeam && demo.teams.some(t => t.team_name.toLowerCase() === teamName.toLowerCase() && (!t.event_id || t.event_id === evId))) {
        return { error: 'Nama tim ini sudah dipakai di event aktif.' };
      }
      const user = {
        id: uid(), email: em,
        phone: ident.kind === 'phone' ? ident.value : '',
        login_id: ident.value, password, full_name: fullName, role: 'captain'
      };
      demo.users.push(user);
      if (!withTeam) {
        saveDemo(); notify();
        return { ok: true, accountOnly: true, login: ident.kind === 'phone' ? fmtPhonePretty(ident.value) : em };
      }
      const team = Object.assign({
        id: uid(), captain_uid: user.id, team_name: teamName, captain_name: fullName,
        captain_phone: phone, members, logo: payload.logo || '', survey: {},
        event_id: evId, payment_status: payload.paymentStatus || 'unpaid',
        payment_note: payload.paymentNote || '', created_at: nowISO()
      });
      demo.teams.push(team);
      saveDemo(); notify();
      return { ok: true, team, login: ident.kind === 'phone' ? fmtPhonePretty(ident.value) : em };
    }

    /* ---------------- SUPABASE ---------------- */
    if (!CFG.SUPABASE_URL || !window.supabase || !window.supabase.createClient) {
      return { error: 'Supabase belum siap di halaman ini.' };
    }
    const c = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
      auth: {
        storage: memStorage(), persistSession: true,
        autoRefreshToken: false, detectSessionInUrl: false
      }
    });
    try {
      const em = identToEmail(ident);
      const { data, error } = await c.auth.signUp({
        email: em, password,
        options: { data: { full_name: fullName, phone: ident.kind === 'phone' ? ident.value : '' } }
      });
      if (error) {
        const m = String(error.message || '');
        if (/already registered|already been registered/i.test(m)) return { error: 'Email / No. WA ini sudah terdaftar — pakai identitas lain atau minta kapten masuk sendiri.' };
        if (/rate limit/i.test(m)) return { error: 'Terlalu banyak permintaan — coba lagi beberapa menit lagi.' };
        if (/valid email|invalid format/i.test(m)) return { error: 'Email tidak valid — gunakan format nama@email.com.' };
        if (/password/i.test(m)) return { error: 'Kata sandi ditolak server: ' + m };
        return { error: m || 'Akun kapten gagal dibuat.' };
      }
      const user = data && data.user;
      if (!user) return { error: 'Akun kapten gagal dibuat (server tidak memberi balasan).' };
      if (Array.isArray(user.identities) && user.identities.length === 0) {
        return { error: 'Email / No. WA ini sudah terdaftar.' };
      }
      if (!data.session) {
        return { error: 'Akun dibuat tetapi belum terkonfirmasi otomatis — tim belum bisa diisi. Aktifkan auto-confirm di Supabase Auth.' };
      }

      /* baris profil — sama seperti pendaftaran kapten biasa */
      await c.from('profiles').upsert({ id: user.id, full_name: fullName, role: 'captain' });

      /* mode "akun saja": selesai di sini — kapten bisa login, tim menyusul sendiri */
      if (!withTeam) {
        return { ok: true, accountOnly: true, login: ident.kind === 'phone' ? fmtPhonePretty(ident.value) : em };
      }

      /* tim milik kapten baru (sesuai aturan RLS captain_uid = auth.uid()) */
      const { data: team, error: eTeam } = await c.from('teams').insert({
        captain_uid: user.id,
        team_name: teamName,
        captain_name: fullName,
        captain_phone: phone,
        members,
        logo: payload.logo || null,
        survey: {},
        event_id: evId,
        payment_status: payload.paymentStatus || 'unpaid',
        payment_note: payload.paymentNote || ''
      }).select().single();
      if (eTeam) return { error: 'Akun kapten jadi, tetapi tim gagal dibuat: ' + eTeam.message };

      notify();
      return { ok: true, team, login: ident.kind === 'phone' ? fmtPhonePretty(ident.value) : em };
    } catch (e) {
      return { error: (e && e.message) || 'Gagal membuat akun kapten.' };
    } finally {
      try { await c.auth.signOut({ scope: 'local' }); } catch (e) { /* abaikan */ }
    }
  }

  window.Store = {
    get mode() { return mode; },
    init, startLive, onStoreChange, notify,
    auth,
    adminCreateCaptain,
    listTeams, createTeam, myTeam, reportPayment, setPaymentStatus,
    listVoteOptions, voteCounts, addVote, addVoteOption, deleteVoteOption,
    listMatches, listRooms, createBracket, updateMatch, setRoom,
    listAnnouncements, addAnnouncement, deleteAnnouncement,
    resetDemo,
    getSettings, setSettings, getEntry, getEventDate,
    listEvents, getActiveEvent, setActiveEvent, addEvent, updateEvent, deleteEvent, setEventSchedule,
    isRegistrationOpen, activeEventId,
    listSurvey, saveSurveyQuestion, deleteSurveyQuestion, reorderSurvey, surveyResults,
    listVoters, setVoterBlock, fingerprint,
    setTeamAbsent, applyWalkovers, deleteTeam, recomputeAll,
    teamEditState, updateTeamProfile, adminUpdateTeam, TEAM_EDIT_LOCK_AT,
    normalizeIdent, identToEmail, fmtPhonePretty,
    findCaptain,
    listPassRequests, addPassRequest, setPassRequestStatus, deletePassRequest,
    listUsers,
    setMatchStats,
    buildRounds
  };
})();
