-- Undangan: daftar tamu, konfirmasi hadir, dan ucapan.
-- Jalankan sekali di Supabase → SQL Editor → New query → Run. Aman dijalankan ulang.
--
-- Keamanan: tabel tidak bisa dibaca/diubah langsung dari website (RLS tanpa kebijakan).
-- Website hanya memanggil fungsi di bawah, yang membatasi apa yang boleh dilihat dan diisi:
--   guest_name   : nama untuk satu kode tamu (daftar tamu tidak bisa diintip)
--   my_rsvp      : konfirmasi milik kode tamu itu sendiri
--   submit_rsvp  : isi/ubah konfirmasi & ucapan untuk kode tamu yang terdaftar
--   list_wishes  : ucapan terbaru (nama + isi), untuk papan ucapan
--   rsvp_summary : jumlah yang hadir

create table if not exists public.guests (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table if not exists public.rsvp (
  guest_slug text primary key references public.guests (slug) on delete cascade,
  attending text not null check (attending in ('hadir', 'ragu', 'tidak')),
  people smallint not null default 1 check (people between 1 and 10),
  message text check (char_length(message) <= 500),
  updated_at timestamptz not null default now()
);

alter table public.guests enable row level security;
alter table public.rsvp enable row level security;
revoke all on public.guests, public.rsvp from anon, authenticated;

create or replace function public.guest_name(p_slug text)
returns text language sql stable security definer set search_path = public as $$
  select name from guests where slug = lower(trim(p_slug));
$$;

create or replace function public.my_rsvp(p_slug text)
returns table (attending text, people smallint, message text)
language sql stable security definer set search_path = public as $$
  select attending, people, message from rsvp where guest_slug = lower(trim(p_slug));
$$;

create or replace function public.submit_rsvp(p_slug text, p_attending text, p_people int, p_message text)
returns void language plpgsql security definer set search_path = public as $$
declare s text := lower(trim(p_slug));
begin
  if not exists (select 1 from guests where slug = s) then
    raise exception 'kode tamu tidak terdaftar';
  end if;
  insert into rsvp (guest_slug, attending, people, message, updated_at)
  values (s, p_attending, greatest(1, least(coalesce(p_people, 1), 10)), nullif(left(trim(coalesce(p_message, '')), 500), ''), now())
  on conflict (guest_slug) do update
    set attending = excluded.attending, people = excluded.people, message = excluded.message, updated_at = now();
end;
$$;

create or replace function public.list_wishes(p_limit int default 60)
returns table (name text, attending text, message text, at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.name, r.attending, r.message, r.updated_at
  from rsvp r join guests g on g.slug = r.guest_slug
  where coalesce(r.message, '') <> ''
  order by r.updated_at desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$$;

create or replace function public.rsvp_summary()
returns table (hadir bigint, orang bigint, ragu bigint, ucapan bigint)
language sql stable security definer set search_path = public as $$
  select count(*) filter (where attending = 'hadir'),
         coalesce(sum(people) filter (where attending = 'hadir'), 0),
         count(*) filter (where attending = 'ragu'),
         count(*) filter (where coalesce(message, '') <> '')
  from rsvp;
$$;

revoke all on function public.guest_name(text), public.my_rsvp(text), public.submit_rsvp(text, text, int, text), public.list_wishes(int), public.rsvp_summary() from public;
grant execute on function public.guest_name(text), public.my_rsvp(text), public.submit_rsvp(text, text, int, text), public.list_wishes(int), public.rsvp_summary() to anon, authenticated;

-- Tamu contoh. Tambah tamu lewat Table Editor → guests, atau baris insert seperti ini.
-- Kode (slug): huruf kecil, angka, tanda minus. Tambahkan akhiran acak agar tidak mudah ditebak.
insert into public.guests (slug, name) values
  ('contoh-tamu-x7k2', 'Tamu Contoh'),
  ('keluarga-besar-q9m4', 'Keluarga Besar')
on conflict (slug) do nothing;
