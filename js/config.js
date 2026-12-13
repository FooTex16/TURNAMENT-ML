/* ============================================================
   KONFIGURASI WEBSITE TURNAMEN
   Ubah isi file ini saja untuk menyesuaikan event Anda.
   SUPABASE dikosongkan dulu = website jalan mode DEMO (lokal).
   ============================================================ */
window.APP_CONFIG = {

  /* --- Supabase (diisi NANTI setelah desain clear) --- */
  SUPABASE_URL: '',            // contoh: 'https://xxxx.supabase.co'
  SUPABASE_ANON_KEY: '',       // contoh: 'eyJhbGciOi...'

  /* --- Info Event: FUN TOURNAMENT (tanpa biaya, tanpa taruhan) --- */
  EVENT_NAME: 'FUN TURNAMEN MOBILE LEGENDS',
  EVENT_TAGLINE: 'Fun Tournament • Komunitas Santri',
  EVENT_DATE: '2026-12-20T09:00:00+07:00',   // waktu mulai (countdown di beranda)
  ENTRY_FEE: 0,               // cadangan lama — biaya resmi diatur di Panel Admin > Setelan Situs
  MAX_TEAMS: 32,
  PRIZE_HIDDEN: true,         // hadiah disiapkan panitia, diumumkan RAHASIA saat hari-H

  /* --- Kontak (ganti nomor & link asli Anda) --- */
  WA_ADMIN: '628123456789000',          // nomor panitia, format 62xxx
  WA_ADMIN_NAME: 'Panitia Turnamen',
  WA_GROUP: 'https://chat.whatsapp.com/GANTI_DENGAN_LINK_GROUP',  // link grup WA

  /* --- Opsi tanggal untuk VOTING (tambah/kurangi sesuai jadwal kepulangan) --- */
  VOTE_OPTIONS: [
    { label: 'Sabtu, 20 Des 2026',  vote_date: '2026-12-20' },
    { label: 'Minggu, 21 Des 2026', vote_date: '2026-12-21' },
    { label: 'Senin, 22 Des 2026',  vote_date: '2026-12-22' },
    { label: 'Rabu, 24 Des 2026',   vote_date: '2026-12-24' },
    { label: 'Jumat, 26 Des 2026',  vote_date: '2026-12-26' }
  ]
};
