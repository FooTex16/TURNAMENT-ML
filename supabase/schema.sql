-- ============================================================
-- SKEMA DATABASE SUPABASE — Turnamen Mobile Legends
-- Jalankan di: Supabase Dashboard > SQL Editor > New query > Run
-- (Dipakai SETELAH desain website clear dan mau di-hosting)
-- ============================================================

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

-- ---------- PROFIL (kapten & admin) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'captain' check (role in ('captain','admin')),
  created_at timestamptz default now()
);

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
create policy "profiles_select" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles_insert" on public.profiles
  for insert with check (id = auth.uid());
create policy "profiles_update" on public.profiles
  for update using (id = auth.uid() or public.is_admin());

-- teams: semua orang bisa lihat (untuk papan publik);
-- kapten hanya boleh membuat tim miliknya sendiri
create policy "teams_select" on public.teams for select using (true);
create policy "teams_insert" on public.teams
  for insert with check (captain_uid = auth.uid());
create policy "teams_update" on public.teams
  for update using (captain_uid = auth.uid() or public.is_admin());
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
create policy "vote_options_select" on public.vote_options for select using (true);
create policy "vote_options_manage" on public.vote_options
  for all using (public.is_admin()) with check (public.is_admin());
create policy "votes_select" on public.votes for select using (true);
create policy "votes_insert" on public.votes for insert with check (true);

-- matches: publik hanya membaca; admin yang menulis
create policy "matches_select" on public.matches for select using (true);
create policy "matches_manage" on public.matches
  for all using (public.is_admin()) with check (public.is_admin());

-- room code: tampil bila sudah dipublikasikan ATAU kapten tim yang bertanding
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
create policy "rooms_manage" on public.match_rooms
  for all using (public.is_admin()) with check (public.is_admin());

-- pengumuman: publik baca, admin tulis
create policy "announcements_select" on public.announcements for select using (true);
create policy "announcements_manage" on public.announcements
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- REALTIME (agar papan pertandingan & voting update otomatis)
-- ============================================================
alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.votes;
alter publication supabase_realtime add table public.announcements;
alter publication supabase_realtime add table public.teams;

-- ============================================================
-- MEMBUAT AKUN ADMIN:
-- 1. Daftar lewat website (masuk.html) memakai email Anda
-- 2. Jalankan perintah berikut di SQL Editor (ganti email):
--    update public.profiles
--      set role = 'admin'
--      where id = (select id from auth.users where email = 'email-anda@contoh.com');
-- ============================================================
