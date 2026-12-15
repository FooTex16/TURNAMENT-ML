# 🚀 PANDUAN DEPLOY — GitHub + Supabase + Vercel

Panduan langkah-demi-langkah supaya website ini **online**, **database cloud**, dan
**setiap kali kode diperbarui → otomatis ter-deploy** tanpa proses manual.

> Baca dari atas ke bawah. Bagian **B1–B3** wajib; bagian lain bisa dilewati dulu.

---

## 0. Ringkasan alur otomatis

```
  kode di laptop  ──git push──▶  GitHub (repo utama)
                                     │
                                     ▼  Vercel Git Integration (otomatis, tanpa token)
                                 vercel.app  →  domain Anda
```

* **GitHub** = rumah kode.
* **Supabase** = database + login (kunci diisi di `js/config.js`).
* **Vercel** = hosting yang menarik kode dari GitHub **otomatis setiap push**.

---

## 1. 🗝️ Daftar kunci yang dibutuhkan

| # | Kunci | Diambil dari | Dipasang di mana | Rahasia? |
|---|---|---|---|---|
| 1 | `GITHUB_TOKEN` (Personal Access Token) | GitHub → *Settings → Developer settings → Personal access tokens* | Environment variable di laptop (untuk push otomatis) | ✅ **RAHASIA** — jangan pernah di-commit |
| 2 | `SUPABASE_URL` | Supabase → *Project Settings → API → Project URL* | `js/config.js` | ❌ Publik (aman) |
| 3 | `SUPABASE_ANON_KEY` | Supabase → *Project Settings → API → anon public* | `js/config.js` | ❌ Publik (aman — dibatasi RLS) |
| 4 | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → *Project Settings → API → service_role* | **TIDAK dipakai website ini** | ✅ **RAHASIA JANGAN** — jangan taruh di frontend |
| 5 | `VERCEL_TOKEN` | vercel.com → *Settings → Tokens* | Environment variable (untuk deploy via CLI) | ✅ **RAHASIA** |
| 6 | `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` | otomatis dibuat saat `vercel link` | `.vercel/project.json` | ❌ Bukan rahasia |

**Penting:**
* Website ini **hanya butuh kunci #2 dan #3** untuk menyala. sisanya untuk otomasi.
* Kalau `SUPABASE_URL` masih kosong, website tetap jalan tetapi tetap di **mode demo**
  (data tersimpan di browser masing-masing, bukan di cloud).

---

## 2. LANGKAH A — GitHub (rumah kode)

### A1. Siapkan git (sudah terpasang, tinggal konfigurasi)

Buka **PowerShell**:

```powershell
git --version                     # harus muncul git version 2.x
git config --global user.email "email-anda@contoh.com"
git config --global user.name  "Nama Anda"
```

> `user.name` wajib diisi — kalau kosong, `git commit` akan menolak.

### A2. Buat Personal Access Token (PAT)

1. Buka **github.com → avatar → Settings → Developer settings**
2. **Personal access tokens → Tokens (classic) → Generate new token (classic)**
3. Centang skop: **`repo`** (penuh)
4. Setel *Expiration* (mis. 90 hari) → **Generate token**
5. **Salin token sekali saja** (`ghp_...`) — setelah itu tidak bisa dilihat lagi.

*(Alternatif fine-grained token: Repository access → **Only select repositories** →
Permissions → **Contents: Read and write**. Cukup untuk push.)*

### A3. Buat repository & push (sekali jalan)

```powershell
cd "D:\WORK\TURNAMENT E-SPORT"

git init -b main
git add .
git commit -m "Initial commit: website turnamen Mobile Legends"

# buat repo kosong dulu di github.com (New repository, JANGAN centang README)
git remote add origin https://github.com/USERNAME-NAMA-REPO.git
git push -u origin main
```

Saat `git push`, Windows akan memunculkan **Git Credential Manager** —
isi **Username** = username GitHub, **Password** = **token PAT** (bukan password akun).

### A4. Supaya asisten AI bisa push sendiri (otomatis)

Pilih **salah satu**:

**Opsi 1 — install `gh` CLI (paling praktis):**
```powershell
winget install --id GitHub.cli -e --accept-source-agreements --accept-package-agreements
gh auth login            # pilih GitHub.com → HTTPS → Login with a web browser
```

**Opsi 2 — hanya lewat environment variable:**
```powershell
setx GITHUB_TOKEN "ghp_tempel_token_disini"
```
(lalu **tutup dan buka ulang** aplikasi supaya variabel terbaca.)

Setelah salah satu terpasang, asisten bisa menjalankan sendiri:
`git add .` → `git commit` → `git push` (atau `gh repo create`) tanpa Anda mengetik.
Asisten tetap akan meminta izin dulu sebelum menjalankan perintah.

### A5. `.gitignore`

File `.gitignore` sudah disertakan di folder ini supaya file berikut tidak ikut ter-commit:
`node_modules/`, `.vercel/`, `.env*`, log, dan file sistem.

---

## 3. LANGKAH B — Supabase (database + login)

### B1. Buat project

1. Buka **supabase.com → New project**
2. Isi *Project name*, *Database password* (simpan!), pilih region **Southeast Asia (Singapore)**
3. Tunggu ±2 menit sampai *All migrations completed*

### B2. Jalankan `supabase/schema.sql`

> **Cara tercepat:** pakai **`supabase/INSTALL.sql`** — sudah berisi `schema.sql`
> **ditambah** blok SQL wajib bagian B3, urutannya sudah diperbaiki, dan idempoten
> (boleh dijalankan ulang). Cukup paste **satu file** ini lalu **Run**.
> Langkah di bawah ini tetap berlaku bila ingin menjalankan terpisah.

1. Buka **SQL Editor → New query**
2. Paste **seluruh isi** `supabase/schema.sql`
3. Klik **Run** → muncul `Success. No rows returned`

### B3. ⚠️ Jalankan SQL TAMBAHAN (wajib!)

`supabase/schema.sql` adalah **versi awal** skema. Fitur terbaru website
(multi-event, voting jam, survey, ikon & nama website, kode room per-event,
statistik pemain, tim berkehalangan) membutuhkan tabel & kolom tambahan.

Buka **SQL Editor → New query** lagi, paste blok di bawah ini, lalu **Run**:

```sql
-- ============================================================
-- TAMBAHAN WAJIB — jalankan SETELAH supabase/schema.sql
-- Supabase Dashboard > SQL Editor > New query > Run
-- ============================================================

-- ---------- 1. TABEL SETELAN ----------
-- Isinya: event aktif, ikon & nama website, survey, daftar blokir voter, jadwal resmi.
create table if not exists public.settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);
alter table public.settings enable row level security;

drop policy if exists "settings_select" on public.settings;
create policy "settings_select" on public.settings for select using (true);

drop policy if exists "settings_manage" on public.settings;
-- publik boleh MENULIS supaya halaman "Pilih Event" (event.html) jalan untuk pengunjung biasa
create policy "settings_manage" on public.settings
  for all using (true) with check (true);

-- ---------- 2. KOLOM BARU: TIM ----------
alter table public.teams add column if not exists event_id uuid;
alter table public.teams add column if not exists survey jsonb not null default '{}'::jsonb;
alter table public.teams add column if not exists absent boolean not null default false;
alter table public.teams add column if not exists absent_note text default '';
alter table public.teams add column if not exists absent_at timestamptz;
alter table public.teams add column if not exists name_last_edit timestamptz;
alter table public.teams add column if not exists name_edit_log jsonb not null default '[]'::jsonb;
alter table public.teams add column if not exists logo text;   -- logo tim (foto sudah dikompres di browser)

-- ---------- 3. KOLOM BARU: OPSI VOTING ----------
-- vote_date dibuat nullable karena opsi tipe 'time' (jam) tidak punya tanggal
alter table public.vote_options alter column vote_date drop not null;
alter table public.vote_options add column if not exists type text not null default 'date';
alter table public.vote_options add column if not exists event_id uuid;

-- ---------- 4. KOLOM BARU: SUARA VOTING ----------
alter table public.votes add column if not exists type text not null default 'date';
alter table public.votes add column if not exists event_id uuid;
alter table public.votes add column if not exists fp text;

-- 1 orang boleh memberi 2 suara: 1 untuk tanggal + 1 untuk jam.
-- unique lama pada voter_key akan MEMBLOKIR suara kedua, jadi dilepas
-- dan diganti dengan gabungan (event, tipe, voter).
alter table public.votes drop constraint if exists votes_voter_key_key;
create unique index if not exists votes_once_per_type
  on public.votes (
    coalesce(event_id, '00000000-0000-0000-0000-000000000000'::uuid),
    type, voter_key
  );

-- ---------- 5. KOLOM BARU: PERTANDINGAN ----------
alter table public.matches add column if not exists event_id uuid;
alter table public.matches add column if not exists bye boolean not null default false;
alter table public.matches add column if not exists stats jsonb;

-- unique lama (round_index, match_index) bentrok antar-event
alter table public.matches drop constraint if exists matches_round_index_match_index_key;
create unique index if not exists matches_slot_per_event
  on public.matches (
    coalesce(event_id, '00000000-0000-0000-0000-000000000000'::uuid),
    round_index, match_index
  );

-- ---------- 6. KOLOM BARU: KODE ROOM & PENGUMUMAN ----------
alter table public.match_rooms add column if not exists event_id uuid;
alter table public.announcements add column if not exists event_id uuid;

-- ---------- 7. REALTIME (supaya tab lain ikut update) ----------
do $$
declare t text;
begin
  foreach t in array array['settings','match_rooms','vote_options'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
```

> Blok ini **idempoten** — boleh dijalankan berulang tanpa error.

### B4. Setelan autentikasi

**Authentication → Sign In / Providers → Email** → matikan **Confirm email**
(supaya peserta tidak perlu verifikasi email dulu).

Opsional: **Authentication → URL Configuration → Site URL** = domain Vercel Anda.

### B5. Ambil kunci → isi `js/config.js`

**Project Settings → API** → salin:

```js
// js/config.js
SUPABASE_URL: 'https://xxxxxxxxxxxx.supabase.co',
SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
```

Simpan file ini, lalu refresh website — **banner "MODE DEMO LOKAL" harus hilang.**

> `anon key` memang dirancang untuk dibuka ke publik. Yang **tidak boleh** ada di
> frontend adalah `service_role` key.

### B6. Buat akun admin

1. Daftar lewat website (`masuk.html`) memakai email Anda.
2. SQL Editor → Run:
```sql
update public.profiles
   set role = 'admin'
 where id = (select id from auth.users where email = 'email-anda@contoh.com');
```

### B7. Data awal

Mode Supabase **tidak** memindahkan data demo. Setelah konek, lakukan sekali lewat
Panel Admin:

1. **Event & Agenda** → Tambah Event (nama, jadwal, hadiah, WA panitia) → *Jadikan Aktif*
2. **Voting** → tambah opsi **tanggal** (wajib isi tanggal) dan opsi **jam**
3. **Tim** akan terisi otomatis saat peserta mendaftar

---

## 4. LANGKAH C — Vercel (hosting otomatis)

### C1. Hubungkan GitHub (cara utama — deploy otomatis)

1. Buka **vercel.com → Add New → Project**
2. Pilih repository Anda → **Import**
3. Isi setelan berikut (kalau ada, kosongkan yang lain):

   | Field | Nilai |
   |---|---|
   | Framework Preset | **Other** |
   | Build Command | *(kosongkan)* |
   | Output Directory | **.** (titik = root folder) |
   | Install Command | *(kosongkan)* |
   | Root Directory | **.** |

4. **Environment Variables**: *tidak perlu apa pun* (kunci Supabase sudah di `js/config.js`)
5. Klik **Deploy**

**Selesai.** Mulai sekarang setiap `git push` ke `main` → Vercel deploy sendiri.

### C2. Supaya TIDAK terblokir

| Masalah | Penyebab | Solusi |
|---|---|---|
| Repo private tidak muncul di Vercel | Aplikasi Vercel belum diizinkan akses repo | GitHub → *Settings → Applications → Vercel* → **Install** → beri akses ke repo itu |
| Pengunjung diminta login | *Deployment Protection* aktif | Vercel → Project → **Settings → Deployment Protection** → matikan *Standard Protection* (Vercel Authentication) |
| Deploy berhenti / "Ignored Build Step" | Pengaturan build terlanjur diisi | Kosongkan Build & Install Command seperti tabel di atas |
| 404 setelah deploy | Output Directory salah | Setel ke **.** (titik) |
| Website tetap "MODE DEMO" | `SUPABASE_URL` belum diisi / CDN `supabase-js` diblokir | Isi `js/config.js`; cek apakah `cdn.jsdelivr.net` bisa diakses |

### C3. Alternatif: deploy lewat CLI (untuk asisten)

```powershell
npm install -g vercel
vercel login                 # atau: vercel login --token <VERCEL_TOKEN>
cd "D:\WORK\TURNAMENT E-SPORT"
vercel link                  # pilih Scope & Project (sekali saja)
vercel --prod                # deploy sekarang
```

`vercel link` otomatis membuat `.vercel/project.json` (berisi `projectId` + `orgId`).
Token diambil dari **vercel.com → Settings → Tokens**.

> Untuk alur harian, **C1 (Git Integration) lebih baik** — asisten cukup `git push`,
> Vercel yang deploy. CLI dipakai hanya bila ingin deploy manual/tanpa Git.

---

## 5. ✅ Checklist verifikasi setelah deploy

- [ ] Buka URL Vercel → beranda tampil, **banner mode demo hilang**
- [ ] Judul tab = `Beranda • TURNAMEN ML` (nama sesuai Panel Admin → Setelan Situs)
- [ ] Ikon tab menampilkan gambar yang Anda unggah
- [ ] Masuk sebagai admin → semua tab panel terbuka tanpa error
- [ ] **Setelan Situs** → ganti nama/ikon → buka halaman lain → langsung berubah
- [ ] Pendaftaran tim baru muncul di Supabase → *Table Editor* → `teams`
- [ ] Voting **tanggal** berhasil, lalu voting **jam** juga berhasil (dua-duanya)
- [ ] Buat bracket → kode room bisa dipublikasikan → kapten melihatnya
- [ ] Console browser (`F12`) → tab **Console** → **0 error merah**
- [ ] Buka dari HP → nav hamburger, tabel jadi kartu, tombol ≥44px

---

## 6. 🔧 Troubleshooting cepat

| Gejala | Penyebab | Solusi |
|---|---|---|
| `relation "public.settings" does not exist` | SQL tambahan (B3) belum dijalankan | Jalankan blok di B3 |
| `null value in column "vote_date" violates not-null` | B3 langkah 3 belum jalan | Jalankan ulang B3 |
| `duplicate key value violates unique constraint "votes_voter_key_key"` | B3 langkah 4 belum jalan | Jalankan ulang B3 |
| `new row violates row-level security policy` | Policy hilang/kurang | Jalankan ulang `schema.sql` + B3 |
| Kode asisten menolak push | Belum ada kunci GitHub | Selesaikan **A4** |
| `gh: command not found` | CLI belum terpasang | `winget install --id GitHub.cli -e` lalu buka ulang terminal |
| `vercel: command not found` | CLI belum terpasang | `npm install -g vercel` |
| Data lama hilang setelah konek Supabase | Bukan hilang — cuma pindah modus | Data demo tetap ada di browser; buat ulang event di panel admin (B7) |

---

## 7. ⚠️ Batasan yang sudah diketahui

1. **Lupa Password hanya jalan di mode demo.** Di mode Supabase, kode sengaja
   menolak permintaan reset (website tidak menyimpan/mengirim ulang password) —
   peserta diarahkan chat WhatsApp panitia. Panel notifikasi admin ikut nonaktif.
   **Syarat verifikasi:** username ketua harus terdaftar (nama kapten tampil saat
   diketik) dan email / no. WA harus *sama persis* dengan data pendaftaran — jika
   tidak, muncul pesan *"Nama / Email / No. WhatsApp salah — coba ulang kembali."*
2. **`settings` bisa ditulis publik** (syarat halaman *Pilih Event* untuk pengunjung).
   Konsekuensinya pengunjung bisa mengganti event aktif. Kalau nanti mau diperketat,
   pemilihan event harus dipindah ke tabel/baris terpisah — perubahan kode.
3. **Nama sandi admin/kapten**: di mode demo tersimpan apa adanya (hanya untuk
   percobaan lokal); di mode Supabase dihandle oleh Supabase Auth (ter-hash) dan
   tombol *Lihat Sandi* otomatis tidak muncul.
4. **Nama website & ikon** disimpan di tabel `settings` → berlaku untuk semua
   halaman dan semua pengunjung. Di mode demo, tersimpan di browser masing-masing.

---

## 8. 📁 Ringkasan file

| File | Isi |
|---|---|
| `js/config.js` | Kunci Supabase + pengaturan event (WA, tanggal, kuota) |
| `supabase/schema.sql` | Skema dasar — jalankan dulu |
| blok SQL di **B3** | Skema tambahan — jalankan kedua (**wajib**) |
| `.gitignore` | File yang tidak boleh ikut ter-commit |
| `DEPLOY.md` | Dokumen ini |
