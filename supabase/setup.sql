-- ============================================================================
-- Apartment 222: the whole database setup, in one go.
-- Supabase → SQL Editor → New query → paste ALL of this file → Run. Run it once.
--
-- Before you run it, ONE thing to change: search for  America/New_York  (it appears once,
-- in christmas_has_come below) and replace it with your timezone if you want, e.g.
-- 'Europe/Paris', 'Europe/London', 'America/Mexico_City', 'America/Los_Angeles'.
-- That's the moment presents can be opened: midnight on Christmas there.
-- ============================================================================


-- ---------------------------------------------------------------- christmas_home
-- ════════════════════════════════════════════════════════════════════
-- Apartment 222 — database, security rules and storage
--
-- Privacy model:
--   • Exactly two members (person "one" and person "two"), linked to Supabase Auth users
--     by hand. There is no public sign-up.
--   • Members can read both wishlists. Each member can only create,
--     change or delete wishes in their own letter.
--   • Love notes can be read only by their author and their recipient.
--   • Music is NOT stored here: the record player plays the shared
--     Spotify playlist straight from Spotify (the playlist is the source of truth).
--   • Photos live in PRIVATE storage buckets. Members can read them
--     (through short-lived signed links), and each member can only
--     upload into their own folder.
--   • Anonymous visitors (the public entrance) can read nothing.
-- All of this is enforced by Postgres row-level security, not by the UI.
-- ════════════════════════════════════════════════════════════════════

-- ─── Members ─────────────────────────────────────────────────────────
create table public.members (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  person       text not null unique check (person in ('one', 'two')),
  display_name text not null,
  created_at   timestamptz not null default now()
);

-- Helpers used by the policies. SECURITY DEFINER so they can read
-- members without recursing through members' own policies.
create or replace function public.my_person()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.person from public.members m where m.user_id = auth.uid()
$$;

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.members m where m.user_id = auth.uid())
$$;

revoke all on function public.my_person() from public;
revoke all on function public.is_member() from public;
grant execute on function public.my_person() to authenticated;
grant execute on function public.is_member() to authenticated;

alter table public.members enable row level security;

create policy "members can see both members"
  on public.members for select to authenticated
  using (public.is_member());

-- Members are read-only from the app (they are created by hand in the dashboard).
revoke all on public.members from anon, authenticated;
grant select on public.members to authenticated;

-- ─── Wishes ──────────────────────────────────────────────────────────
create table public.wishes (
  id          uuid primary key default gen_random_uuid(),
  owner       text not null check (owner in ('one', 'two')),
  title       text not null check (char_length(btrim(title)) between 1 and 140),
  description text check (description is null or char_length(description) <= 600),
  url         text check (url is null or (url ~* '^https?://' and char_length(url) <= 2000)),
  preferences text check (preferences is null or char_length(preferences) <= 300), -- size, colour…
  photo_path  text check (photo_path is null or photo_path like owner || '/%'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index wishes_owner_created_idx on public.wishes (owner, created_at);

alter table public.wishes enable row level security;

create policy "members read both wishlists"
  on public.wishes for select to authenticated
  using (public.is_member());

create policy "members add wishes to their own letter"
  on public.wishes for insert to authenticated
  with check (owner = public.my_person());

create policy "members edit their own wishes"
  on public.wishes for update to authenticated
  using (owner = public.my_person())
  with check (owner = public.my_person());

create policy "members remove their own wishes"
  on public.wishes for delete to authenticated
  using (owner = public.my_person());

revoke all on public.wishes from anon, authenticated;
grant select, delete on public.wishes to authenticated;
grant insert (owner, title, description, url, preferences, photo_path) on public.wishes to authenticated;
grant update (title, description, url, preferences, photo_path) on public.wishes to authenticated;

-- Timestamps are set by the database, never by the browser.
create or replace function public.touch_wish()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
  else
    new.created_at := old.created_at;
    new.owner := old.owner;
  end if;
  new.updated_at := now();
  return new;
end
$$;

create trigger wishes_touch
  before insert or update on public.wishes
  for each row execute function public.touch_wish();

-- ─── Love notes ("Open when you miss me") ────────────────────────────
create table public.love_notes (
  id          uuid primary key default gen_random_uuid(),
  from_person text not null check (from_person in ('one', 'two')),
  to_person   text not null check (to_person in ('one', 'two')),
  body        text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at  timestamptz not null default now(),
  check (from_person <> to_person)
);
create index love_notes_to_created_idx on public.love_notes (to_person, created_at);

alter table public.love_notes enable row level security;

create policy "a note is read only by its author and recipient"
  on public.love_notes for select to authenticated
  using (public.my_person() in (from_person, to_person));

create policy "members write notes signed with their own name"
  on public.love_notes for insert to authenticated
  with check (from_person = public.my_person() and public.is_member());

revoke all on public.love_notes from anon, authenticated;
grant select on public.love_notes to authenticated;
grant insert (from_person, to_person, body) on public.love_notes to authenticated;

create or replace function public.stamp_note()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := now();
  return new;
end
$$;

create trigger love_notes_stamp
  before insert on public.love_notes
  for each row execute function public.stamp_note();

-- ─── "Seen" markers (letter glows until opened) ──────────────────────
create table public.seen_markers (
  person  text not null check (person in ('one', 'two')),
  kind    text not null check (kind in ('letter:one', 'letter:two', 'notes')),
  seen_at timestamptz not null default now(),
  primary key (person, kind)
);

alter table public.seen_markers enable row level security;

create policy "members manage their own seen markers"
  on public.seen_markers for all to authenticated
  using (person = public.my_person())
  with check (person = public.my_person());

revoke all on public.seen_markers from anon, authenticated;
grant select, insert, update on public.seen_markers to authenticated;

-- ─── Real-time sync ──────────────────────────────────────────────────
-- Realtime respects the row-level security above: each person only
-- receives changes to rows they are allowed to read.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.wishes, public.love_notes;
  end if;
end
$$;

-- ─── Private photo storage ───────────────────────────────────────────
-- wish-photos/<person>/<file>   — gift photos
-- portraits/<person>/<file>     — the two framed portraits
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('wish-photos', 'wish-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('portraits', 'portraits', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "members view private photos"
  on storage.objects for select to authenticated
  using (bucket_id in ('wish-photos', 'portraits') and public.is_member());

create policy "members upload photos into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('wish-photos', 'portraits')
    and (storage.foldername(name))[1] = public.my_person()
  );

create policy "members replace photos in their own folder"
  on storage.objects for update to authenticated
  using (bucket_id in ('wish-photos', 'portraits') and (storage.foldername(name))[1] = public.my_person())
  with check (bucket_id in ('wish-photos', 'portraits') and (storage.foldername(name))[1] = public.my_person());

create policy "members delete photos in their own folder"
  on storage.objects for delete to authenticated
  using (bucket_id in ('wish-photos', 'portraits') and (storage.foldername(name))[1] = public.my_person());

-- ─── Who's home (Realtime Presence) ──────────────────────────────────
-- The site joins the PRIVATE channel "apartment-222:presence". With
-- "Allow public access" switched off in Realtime settings, Supabase checks
-- these policies before letting anyone join, listen or announce themselves,
-- so only you two can ever appear (or see each other) as "home".
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute $p$
      create policy "members see who is home"
        on realtime.messages for select to authenticated
        using (realtime.topic() = 'apartment-222:presence' and extension = 'presence' and public.is_member())
    $p$;
    execute $p$
      create policy "members say they are home"
        on realtime.messages for insert to authenticated
        with check (realtime.topic() = 'apartment-222:presence' and extension = 'presence' and public.is_member())
    $p$;
  end if;
end
$$;

-- ---------------------------------------------------------------- board_photos_and_presents
-- Apartment 222 — part 2: photos on the post-it board + the presents under the tree.
-- As before, every rule lives here in the database (row-level security), not in the website.

-- ─── Photos on the post-it board ─────────────────────────────────────
-- The picture lives in the private wish-photos bucket, in the author's own folder
-- (wish-photos/<person>/board-<id>.jpg); the storage rules from part 1 already say
-- only members can see it and only the owner can upload there.
alter table public.love_notes add column photo_path text
  check (photo_path is null or (photo_path like from_person || '/board-%' and char_length(photo_path) < 200));

-- a polaroid may have no caption
alter table public.love_notes drop constraint love_notes_body_check;
alter table public.love_notes add constraint love_notes_body_check
  check (char_length(body) <= 1000 and (char_length(btrim(body)) >= 1 or photo_path is not null));

grant insert (photo_path) on public.love_notes to authenticated;

-- ─── Presents under the tree ─────────────────────────────────────────
-- Each present is something one of you really sent the other: a link, a photo and/or a note.
-- Both of you can see THAT a present is there and who it's from (presents_under_tree()),
-- but only the sender can see what's inside until Christmas morning
-- (25 Dec 2026, 00:00 in New York = 05:00 UTC).
create or replace function public.christmas_has_come()
returns boolean
language sql
stable
set search_path = ''
as $$
  -- presents open at midnight on Christmas in YOUR timezone: change 'America/New_York' below
  -- to yours (e.g. 'Europe/Paris', 'America/Mexico_City') and set the same VITE_TIMEZONE in Vercel
  select now() >= (timestamp '2026-12-25 00:00:00' at time zone 'America/New_York')
$$;
revoke all on function public.christmas_has_come() from public;
grant execute on function public.christmas_has_come() to authenticated;

create table public.presents (
  id          uuid primary key default gen_random_uuid(),
  from_person text not null check (from_person in ('one', 'two')),
  to_person   text not null check (to_person in ('one', 'two')),
  art         text not null check (art in ('bag-1', 'bag-2', 'bag-3', 'box-1', 'box-2', 'box-3')),
  link        text check (link is null or (link ~* '^https?://[^[:space:]]+$' and char_length(link) <= 600)),
  note        text check (note is null or char_length(note) <= 600),
  photo_path  text check (photo_path is null or (photo_path like from_person || '/present-%' and char_length(photo_path) < 200)),
  created_at  timestamptz not null default now(),
  check (from_person <> to_person),
  check (link is not null or nullif(btrim(note), '') is not null or photo_path is not null)
);

alter table public.presents enable row level security;

create policy "the sender sees what's inside; the other only from Christmas morning"
  on public.presents for select to authenticated
  using (
    from_person = public.my_person()
    or (to_person = public.my_person() and public.christmas_has_come())
  );

create policy "members send presents in their own name"
  on public.presents for insert to authenticated
  with check (from_person = public.my_person() and public.is_member());

create policy "the sender can take a present back before Christmas"
  on public.presents for delete to authenticated
  using (from_person = public.my_person() and not public.christmas_has_come());

revoke all on public.presents from anon, authenticated;
grant select, delete on public.presents to authenticated;
grant insert (from_person, to_person, art, link, note, photo_path) on public.presents to authenticated;

create trigger presents_stamp
  before insert on public.presents
  for each row execute function public.stamp_note();

-- What's under the tree: who each present is from and its wrapping, never what's inside.
create or replace function public.presents_under_tree()
returns table (id uuid, from_person text, to_person text, art text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.from_person, p.to_person, p.art, p.created_at
  from public.presents p
  where public.is_member()
  order by p.created_at
$$;
revoke all on function public.presents_under_tree() from public;
grant execute on function public.presents_under_tree() to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.presents;
  end if;
end
$$;

-- Photos inside presents get their OWN private bucket: the sender can see theirs,
-- the other person only from Christmas morning (the wish-photos rule "all members can
-- see everything" would let a peek happen early).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('present-photos', 'present-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "present photos: the sender, or both from Christmas morning"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'present-photos'
    and ((storage.foldername(name))[1] = public.my_person() or (public.is_member() and public.christmas_has_come()))
  );

create policy "present photos: upload into your own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'present-photos' and (storage.foldername(name))[1] = public.my_person());

create policy "present photos: delete your own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'present-photos' and (storage.foldername(name))[1] = public.my_person());

-- ---------------------------------------------------------------- private_live_updates
-- Apartment 222 — part 3: live updates on a PRIVATE channel.
-- The site listens for new notes, wishes and presents on the private Realtime channel "little-home".
-- With "Allow public access" switched off, Supabase only lets someone join if this policy says yes:
-- only you two. (The rows themselves are still filtered by each table's own rules.)
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute $p$
      create policy "members get live updates"
        on realtime.messages for select to authenticated
        using (realtime.topic() = 'little-home' and public.is_member())
    $p$;
  end if;
end
$$;

-- ---------------------------------------------------------------- letter_signatures
-- Apartment 222 — part 4: a personal signature at the bottom of each "Dear Santa" letter.
-- Both of you can read both signatures; each of you can only change your own (and only that one field).
alter table public.members add column if not exists signature text
  check (signature is null or char_length(signature) <= 80);

create policy "members sign their own letter"
  on public.members for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant update (signature) on public.members to authenticated;

-- the other person sees a new signature without reloading
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'members') then
    alter publication supabase_realtime add table public.members;
  end if;
end
$$;


-- ════════ Phone notifications ════════
-- Phone notifications (Web Push), sent by the Edge Function "notify".
--
-- push_subscriptions: one row per browser/phone that said "yes, notify me".
--   Each person sees, adds and removes only their own devices (RLS). The other person's devices
--   are invisible to them; only the notify function (service role) reads them to send.
-- notify_log: every notification's key, so nothing is ever sent twice. Service role only.
-- push_keys: the server's own signing key pair, made by the function on first use. Service role only.

create table public.push_subscriptions (
  endpoint   text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  person     text not null references public.members (person) on delete cascade,
  p256dh     text not null check (char_length(p256dh) between 40 and 200),
  auth       text not null check (char_length(auth) between 10 and 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_person_idx on public.push_subscriptions (person);

alter table public.push_subscriptions enable row level security;

create policy "members manage only their own devices"
  on public.push_subscriptions for all to authenticated
  using (person = public.my_person())
  with check (person = public.my_person());

revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

create table public.notify_log (
  key     text primary key check (char_length(key) <= 200),
  sent_at timestamptz not null default now()
);
alter table public.notify_log enable row level security;
revoke all on public.notify_log from anon, authenticated;

create table public.push_keys (
  id          int primary key check (id = 1),
  public_key  text not null,
  private_jwk jsonb not null,
  created_at  timestamptz not null default now()
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;

-- the function asks the database whether it's Christmas yet (same rule as the presents)
grant execute on function public.christmas_has_come() to service_role;

-- the notify function (service role) needs these, and only these (new projects don't grant them by default)
grant select, delete on public.push_subscriptions to service_role;
grant select, insert, delete on public.notify_log to service_role;
grant select, insert on public.push_keys to service_role;
grant select on public.members, public.love_notes, public.presents, public.wishes to service_role;
