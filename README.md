# 🏆 Website Turnamen Mobile Legends

Website lengkap untuk mengelola turnamen Mobile Legends online:
pendaftaran, konfirmasi keikutsertaan, voting tanggal, jadwal + kode room,
papan pertandingan real-time, klasemen, pengumuman juara, dan panel admin —
termasuk export data ke Excel.

## 📁 Struktur

```
index.html        Beranda (info, countdown, hadiah rahasia, pengumuman)
voting.html       Voting tanggal (suara terbanyak menang)
daftar.html       Pendaftaran tim (kapten isi 5 anggota)
masuk.html        Masuk / buat akun kapten
dashboard.html    Dashboard kapten: status bayar, jadwal, KODE ROOM
bracket.html      Papan pertandingan publik (pohon + klasemen + juara)
pengumuman.html   Semua pengumuman resmi
admin.html        Panel admin: verifikasi bayar, skor, room, export Excel
css/style.css     Tema tampilan
js/config.js      ⭐ SEMUA PENGATURAN EVENT (ubah file ini saja)
js/store.js       Lapisan data (demo lokal / Supabase)
js/app.js         Helper bersama
supabase/schema.sql  Skema database (untuk tahap hosting)
DEPLOY.md            🚀 Panduan deploy: GitHub + Supabase + Vercel
.gitignore           File yang tidak ikut ter-commit ke GitHub
```

## ▶️ Menjalankan secara LOKAL (langkah Anda sekarang)

Cara termudah di Windows — buka **PowerShell** di folder ini, lalu:

```powershell
python -m http.server 8000
```

Lalu buka browser ke: **http://localhost:8000**

> Tidak ada Python? Gunakan VS Code: buka folder ini →
> Extensions "Live Server" → klik Go Live di pojok kanan bawah.

### Mode DEMO (otomatis)
Selama `SUPABASE_URL` di `js/config.js` masih kosong, website berjalan
**mode demo**: semua data (tim, voting, skor) disimpan di browser laptop Anda.
Enak untuk mencoba seluruh alur sebelum go-live.

**Akun demo:**

| Peran | Email | Password |
|---|---|---|
| Admin | `admin@turnamen.id` | `admin123` |
| Kapten | `kapten@turnamen.id` | `kapten123` |

## 🧪 Alur yang bisa dicoba (demo)

1. **Voting** → pilih tanggal, isi email, kirim. Lihat persentase langsung berubah.
2. **Masuk sebagai kapten** → dashboard menampilkan tim contoh RRQ Santri.
3. **Daftar tim baru** → buat akun baru di masuk.html, isi 5 anggota.
4. **Masuk sebagai admin** → Panel Admin:
   - Setujui / tolak pendaftaran tim
   - Buat bracket otomatis (min. 2 tim terverifikasi)
   - Isi jadwal, skor (pemenang otomatis maju ke babak berikutnya!), kode room
   - Publikasikan kode room → kapten langsung melihatnya di dashboard
   - Terbitkan pengumuman / pengumuman juara
   - Export data ke Excel (.xlsx)
5. **Papan Pertandingan** → pohon bracket, klasemen, banner juara,
   tombol **Unduh PNG** untuk diposting ke Instagram.

## ☁️ Tahap HOSTING (setelah desain clear)

> **Panduan lengkap & langkah-demi-langkah** (termasuk kunci yang dibutuhkan,
> SQL tambahan wajib, dan cara supaya setiap push otomatis ter-deploy):
> buka **[DEPLOY.md](DEPLOY.md)**.

### 1. Supabase (database + login)
1. Buat akun di [supabase.com](https://supabase.com) → **New Project**
2. Buka **SQL Editor** → paste isi `supabase/schema.sql` → **Run**
3. Di **Authentication → Providers → Email**, matikan "Confirm email"
   (agar peserta tidak perlu verifikasi email)
4. Ambil **Project URL** dan **anon key** dari Settings → API
5. Isi di `js/config.js`:
   ```js
   SUPABASE_URL: 'https://xxxx.supabase.co',
   SUPABASE_ANON_KEY: 'eyJhbGciOi...',
   ```

### 2. Buat akun admin
1. Daftar lewat website memakai email Anda
2. Jalankan di SQL Editor:
   ```sql
   update public.profiles
     set role = 'admin'
     where id = (select id from auth.users where email = 'email-anda@contoh.com');
   ```

### 3. GitHub + Vercel (hosting)
1. Buat repository baru di GitHub → upload seluruh folder ini
2. Di [vercel.com](https://vercel.com) → **Add New Project** → import repo GitHub
3. Framework preset: **Other** (website statis, tanpa build) → **Deploy**
4. Selesai — website bisa dibuka semua peserta dari HP

### 4. Isi kontak & jadwal asli
Di `js/config.js` isi:
- `WA_ADMIN` → nomor panitia format `628xxxxxxxxxx`
- `WA_GROUP` → link grup WhatsApp
- `EVENT_DATE` → tanggal turnamen
- `VOTE_OPTIONS` → daftar tanggal pilihan voting
- `MAX_TEAMS`, `PRIZE_HIDDEN` (hadiah dirahasiakan; biaya pendaftaran diatur di **Panel Admin → Setelan Situs**: gratis atau bayar per tim)

## ✅ Checklist hari-H (untuk admin)

- [ ] Voting ditutup → umumkan tanggal di pengumuman + WA
- [ ] Pendaftaran ditutup → setujui semua pendaftaran tim
- [ ] Buat bracket → cek susunan adil
- [ ] Isi jadwal tiap pertandingan
- [ ] H-1: umumkan jadwal lengkap ke grup WA
- [ ] Saat pertandingan: masukkan kode room → publikasikan
- [ ] Minta screenshot skor ke kedua kapten → input skor
- [ ] Final selesai → buat pengumuman juara (centang "JUARA")
- [ ] Unduh PNG papan & banner juara → post ke Instagram
- [ ] Export Excel sebagai arsip data
