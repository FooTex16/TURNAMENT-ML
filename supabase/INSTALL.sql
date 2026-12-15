-- ============================================================
-- INSTAL LENGKAP - Supabase Dashboard > SQL Editor > New query > paste > Run
-- Isi: supabase/schema.sql + blok SQL tambahan wajib (DEPLOY.md bagian B3)
-- Urutan diperbaiki (tabel profiles dibuat sebelum fungsi is_admin).
-- Aman dijalankan berulang (policy & realtime dibuat idempoten).
-- ============================================================

-- ============================================================
-- SKEMA DATABASE SUPABASE — Turnamen Mobile Legends
-- Jalankan di: Supabase Dashboard > SQL Editor > New query > Run
-- (Dipakai SETELAH desain website clear dan mau di-hosting)
-- ============================================================

-- ---------- PROFIL (kapten & admin) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'captain' check (role in ('captain','admin')),
  created_at timestamptz default now()
);

-- ---------- FUNGSI ADMIN ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;


-- ---------- TIM ----------
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  captain_uid uuid references auth.users(id) on delete set null,
  team_name text not null,
  captain_name text not null,
  captain_phone text not null,
  members jsonb not null default '[]'::jsonb,   -- [{role,nick,mlid}] x5
  logo text,                                    -- logo tim (data URL hasil kompresi browser)
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','reported','verified','rejected')),
  payment_note text,
  created_at timestamptz default now()
);

-- ---------- VOTING ----------
create table if not exists public.vote_options (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  vote_date date not null,
  sort int not null default 0,
  active boolean not null default true
);

create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.vote_options(id) on delete cascade,
  voter_key text not null unique,          -- email/no HP => 1 orang 1 suara
  created_at timestamptz default now()
);

-- ---------- PERTANDINGAN ----------
create table if not exists public.matches (
  id uuid primary key,
  round_index int not null,
  match_index int not null,
  team1_id uuid references public.teams(id) on delete set null,
  team2_id uuid references public.teams(id) on delete set null,
  score1 int,
  score2 int,
  winner_id uuid references public.teams(id) on delete set null,
  scheduled_at timestamptz,
  status text not null default 'waiting'
    check (status in ('waiting','scheduled','live','finished')),
  created_at timestamptz default now(),
  unique (round_index, match_index)
);

-- kode room terpisah supaya TIDAK tampil untuk orang asing
create table if not exists public.match_rooms (
  match_id uuid primary key references public.matches(id) on delete cascade,
  room_code text,
  published boolean not null default false,
  updated_at timestamptz default now()
);

-- ---------- PENGUMUMAN ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  is_champion boolean not null default false,
  created_at timestamptz default now()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.vote_options enable row level security;
alter table public.votes enable row level security;
alter table public.matches enable row level security;
alter table public.match_rooms enable row level security;
alter table public.announcements enable row level security;

-- profiles: baca sendiri + admin; tulis sendiri; role hanya diubah manual oleh Anda
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles_insert" on public.profiles;
create policy "profiles_insert" on public.profiles
  for insert with check (id = auth.uid());
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles
  for update using (id = auth.uid() or public.is_admin());

-- teams: semua orang bisa lihat (untuk papan publik);
-- kapten hanya boleh membuat tim miliknya sendiri
drop policy if exists "teams_select" on public.teams;
create policy "teams_select" on public.teams for select using (true);
drop policy if exists "teams_insert" on public.teams;
create policy "teams_insert" on public.teams
  for insert with check (captain_uid = auth.uid());
drop policy if exists "teams_update" on public.teams;
create policy "teams_update" on public.teams
  for update using (captain_uid = auth.uid() or public.is_admin());
drop policy if exists "teams_delete" on public.teams;
create policy "teams_delete" on public.teams
  for delete using (public.is_admin());

-- kapten TIDAK boleh mengubah status bayar sendiri
create or replace function public.protect_payment_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() and new.payment_status is distinct from old.payment_status then
    raise exception 'Status pembayaran hanya bisa diubah oleh admin';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_payment on public.teams;
create trigger trg_protect_payment
  before update on public.teams
  for each row execute function public.protect_payment_status();

-- voting: siapa pun boleh baca hasil & memilih (1 suara dijamin unique)
drop policy if exists "vote_options_select" on public.vote_options;
create policy "vote_options_select" on public.vote_options for select using (true);
drop policy if exists "vote_options_manage" on public.vote_options;
create policy "vote_options_manage" on public.vote_options
  for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "votes_select" on public.votes;
create policy "votes_select" on public.votes for select using (true);
drop policy if exists "votes_insert" on public.votes;
create policy "votes_insert" on public.votes for insert with check (true);

-- matches: publik hanya membaca; admin yang menulis
drop policy if exists "matches_select" on public.matches;
create policy "matches_select" on public.matches for select using (true);
drop policy if exists "matches_manage" on public.matches;
create policy "matches_manage" on public.matches
  for all using (public.is_admin()) with check (public.is_admin());

-- room code: tampil bila sudah dipublikasikan ATAU kapten tim yang bertanding
drop policy if exists "rooms_select" on public.match_rooms;
create policy "rooms_select" on public.match_rooms
  for select using (
    published = true
    or public.is_admin()
    or exists (
      select 1 from public.matches m
      where m.id = match_id
        and (m.team1_id in (select id from public.teams where captain_uid = auth.uid())
          or m.team2_id in (select id from public.teams where captain_uid = auth.uid()))
    )
  );
drop policy if exists "rooms_manage" on public.match_rooms;
create policy "rooms_manage" on public.match_rooms
  for all using (public.is_admin()) with check (public.is_admin());

-- pengumuman: publik baca, admin tulis
drop policy if exists "announcements_select" on public.announcements;
create policy "announcements_select" on public.announcements for select using (true);
drop policy if exists "announcements_manage" on public.announcements;
create policy "announcements_manage" on public.announcements
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- REALTIME (agar papan pertandingan & voting update otomatis)
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['matches', 'votes', 'announcements', 'teams'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ============================================================
-- MEMBUAT AKUN ADMIN:
-- 1. Daftar lewat website (masuk.html) memakai email Anda
-- 2. Jalankan perintah berikut di SQL Editor (ganti email):
--    update public.profiles
--      set role = 'admin'
--      where id = (select id from auth.users where email = 'email-anda@contoh.com');
-- ============================================================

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
