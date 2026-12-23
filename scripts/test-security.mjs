/**
 * Security test for the database rules, run locally with `npm run test:security`.
 *
 * Starts an in-memory Postgres (PGlite), recreates the small parts of Supabase
 * that the migration relies on (auth.uid(), the anon/authenticated roles and
 * the storage tables), applies the real migration, and then checks what each
 * person — and a stranger — can and cannot do.
 */
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const db = new PGlite()

const SUPABASE_SHIM = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;
grant usage on schema storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;
grant execute on function storage.foldername(text) to anon, authenticated;
create schema realtime;
create table realtime.messages (id serial primary key, topic text not null, extension text not null, payload jsonb);
alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic', true) $$;
grant usage on schema realtime to anon, authenticated;
grant select, insert on realtime.messages to anon, authenticated;
grant usage on sequence realtime.messages_id_seq to anon, authenticated;
grant execute on function realtime.topic() to anon, authenticated;
-- PGlite runs everything as one superuser; make it not bypass RLS when we SET ROLE.
`

const ONE = '11111111-1111-1111-1111-111111111111'
const TWO = '22222222-2222-2222-2222-222222222222'
const STRANGER = '33333333-3333-3333-3333-333333333333'

let passed = 0
let failed = 0
const ok = (name) => {
  passed++
  console.log(`  ✓ ${name}`)
}
const bad = (name, detail) => {
  failed++
  console.log(`  ✗ ${name}${detail ? `\n      ${detail}` : ''}`)
}

async function as(user, fn) {
  await db.exec('reset role')
  if (user === 'anon') {
    await db.exec(`select set_config('request.jwt.claim.sub', '', false); set role anon;`)
  } else {
    await db.exec(`select set_config('request.jwt.claim.sub', '${user}', false); set role authenticated;`)
  }
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
  }
}

async function expectRows(name, user, sql, n) {
  try {
    const r = await as(user, () => db.query(sql))
    const count = r.affectedRows ?? r.rows.length
    const rows = r.rows.length || r.affectedRows || 0
    if (rows === n || count === n) ok(name)
    else bad(name, `expected ${n} rows, got ${rows}`)
  } catch (e) {
    if (n === 0) ok(`${name} (refused: ${e.message.split('\n')[0]})`)
    else bad(name, e.message)
  }
}

async function expectRefused(name, user, sql) {
  try {
    const r = await as(user, () => db.query(sql))
    if ((r.affectedRows ?? 0) === 0 && r.rows.length === 0) ok(`${name} (no rows changed)`)
    else bad(name, `was allowed (${r.affectedRows ?? r.rows.length} rows)`)
  } catch (e) {
    ok(`${name} (refused: ${e.message.split('\n')[0]})`)
  }
}

async function expectAllowed(name, user, sql) {
  try {
    const r = await as(user, () => db.query(sql))
    if ((r.affectedRows ?? 0) > 0 || r.rows.length > 0) ok(name)
    else bad(name, 'no rows were affected')
  } catch (e) {
    bad(name, e.message)
  }
}

await db.exec(SUPABASE_SHIM)
const dir = fileURLToPath(new URL('../supabase/', import.meta.url))
for (const f of readdirSync(dir).filter((n) => n === 'setup.sql')) {
  await db.exec(readFileSync(join(dir, f), 'utf8'))
  console.log(`applied ${f}`)
}
await db.exec(`
  insert into auth.users (id, email) values
    ('${ONE}', 'one@example.com'), ('${TWO}', 'two@example.com'), ('${STRANGER}', 'stranger@example.com');
  insert into public.members (user_id, person, display_name) values
    ('${ONE}', 'one', 'Alex'), ('${TWO}', 'two', 'Sam');
  insert into public.wishes (owner, title) values ('one', 'Scarf'), ('two', 'Snow globe');
  insert into public.love_notes (from_person, to_person, body) values ('one', 'two', 'I miss you');
  -- the photo of you two, uploaded by hand in the Supabase dashboard
  insert into storage.objects (bucket_id, name) values ('portraits', 'couple/us.webp');
  -- Alex's browser is in the apartment
  insert into realtime.messages (topic, extension, payload) values ('apartment-222:presence', 'presence', '{"person":"one"}');
  select set_config('realtime.topic', 'apartment-222:presence', false);
`)
// make sure the superuser-owned tables don't bypass RLS for the roles we test with
const oneWish = (await db.query(`select id from public.wishes where owner = 'one'`)).rows[0].id

console.log('\nVisitors who are not signed in')
await expectRows('cannot read wishes', 'anon', 'select * from public.wishes', 0)
await expectRows('cannot read love notes', 'anon', 'select * from public.love_notes', 0)
await expectRows('cannot read members', 'anon', 'select * from public.members', 0)
await expectRefused('cannot add a wish', 'anon', `insert into public.wishes (owner, title) values ('two', 'x')`)
await expectRows('cannot see photos', 'anon', 'select * from storage.objects', 0)
await expectRows('cannot see the photo of you two', 'anon', `select * from storage.objects where name = 'couple/us.webp'`, 0)

console.log('\nA signed-in stranger (not one of you two)')
await expectRows('cannot read wishes', STRANGER, 'select * from public.wishes', 0)
await expectRows('cannot read love notes', STRANGER, 'select * from public.love_notes', 0)
await expectRefused('cannot add a wish', STRANGER, `insert into public.wishes (owner, title) values ('two', 'x')`)
await expectRows('cannot see the photo of you two', STRANGER, `select * from storage.objects where name = 'couple/us.webp'`, 0)
await expectRefused('cannot write a note', STRANGER, `insert into public.love_notes (from_person, to_person, body) values ('one','two','hi')`)
await expectRefused('cannot upload a photo', STRANGER, `insert into storage.objects (bucket_id, name) values ('wish-photos', 'two/a.jpg')`)

console.log('\nSam')
await expectRows('can read both wishlists', TWO, 'select * from public.wishes', 2)
await expectAllowed('can add a wish to their letter', TWO, `insert into public.wishes (owner, title) values ('two', 'Film camera') returning id`)
await expectRefused('cannot add a wish to Alex’s letter', TWO, `insert into public.wishes (owner, title) values ('one', 'Fake wish')`)
await expectRefused('cannot edit Alex’s wish', TWO, `update public.wishes set title = 'hacked' where id = '${oneWish}'`)
await expectRefused('cannot delete Alex’s wish', TWO, `delete from public.wishes where id = '${oneWish}'`)
await expectRefused('cannot move their wish into Alex’s letter', TWO, `update public.wishes set owner = 'one' where owner = 'two'`)
await expectAllowed('can edit their own wish', TWO, `update public.wishes set title = 'Snow globe, the big one' where owner = 'two' and title = 'Snow globe' returning id`)
await expectRefused('cannot fake the date of a wish', TWO, `update public.wishes set created_at = '2020-01-01' where owner = 'two'`)
await expectRows('can read the note Alex wrote to them', TWO, 'select * from public.love_notes', 1)
await expectRefused('cannot sign a note with Alex’s name', TWO, `insert into public.love_notes (from_person, to_person, body) values ('one', 'two', 'fake')`)
await expectAllowed('can leave a note for Alex', TWO, `insert into public.love_notes (from_person, to_person, body) values ('two', 'one', 'Open when the snow is too quiet') returning id`)
await expectRefused('cannot rename themself into Alex', TWO, `update public.members set person = 'one' where person = 'two'`)
await expectAllowed('can upload into their own photo folder', TWO, `insert into storage.objects (bucket_id, name) values ('wish-photos', 'two/camera.jpg') returning id`)
await expectRefused('cannot upload into Alex’s photo folder', TWO, `insert into storage.objects (bucket_id, name) values ('wish-photos', 'one/x.jpg')`)
await expectAllowed('can mark a letter as seen', TWO, `insert into public.seen_markers (person, kind) values ('two', 'letter:one') returning person`)
await expectRefused('cannot write Alex’s seen markers', TWO, `insert into public.seen_markers (person, kind) values ('one', 'letter:two')`)

console.log('\nWishes: size and colour')
await expectAllowed('Sam can note a size and colour', TWO, `insert into public.wishes (owner, title, preferences) values ('two', 'Sweater', 'size M, forest green') returning id`)
await expectRefused('a size/colour note has a sensible length', TWO, `insert into public.wishes (owner, title, preferences) values ('two', 'x', repeat('a', 301))`)
await expectRefused('Alex cannot change the size on Sam’s wish', ONE, `update public.wishes set preferences = 'XXL' where owner = 'two'`)
await db.exec(`delete from public.wishes where title = 'Sweater'`)

console.log('\nWho is home (Realtime Presence, private channel)')
await expectRows('a visitor cannot see who is home', 'anon', 'select * from realtime.messages', 0)
await expectRows('a stranger cannot see who is home', STRANGER, 'select * from realtime.messages', 0)
await expectRefused('a stranger cannot pretend to be home', STRANGER, `insert into realtime.messages (topic, extension, payload) values ('apartment-222:presence', 'presence', '{"person":"two"}')`)
await expectRows('Sam can see that Alex is home', TWO, 'select * from realtime.messages', 1)
await expectAllowed('Sam can say they are home', TWO, `insert into realtime.messages (topic, extension, payload) values ('apartment-222:presence', 'presence', '{"person":"two"}') returning id`)
await db.exec(`select set_config('realtime.topic', 'some-other-room', false)`)
await expectRefused('Sam cannot use the channel for anything else', TWO, `insert into realtime.messages (topic, extension, payload) values ('some-other-room', 'broadcast', '{}')`)
await db.exec(`select set_config('realtime.topic', 'apartment-222:presence', false)`)

console.log('\nAlex')
await expectRows('sees Sam’s new wish too', ONE, `select * from public.wishes where owner = 'two'`, 2)
await expectRows('reads only notes to or from them (both)', ONE, 'select * from public.love_notes', 2)
await expectRows('can see Sam’s photo', ONE, `select * from storage.objects where name = 'two/camera.jpg'`, 1)
await expectRows('can see the photo of you two (uploaded in the dashboard)', ONE, `select * from storage.objects where bucket_id = 'portraits' and name = 'couple/us.webp'`, 1)
await expectRefused('cannot replace the photo of you two from the site', ONE, `insert into storage.objects (bucket_id, name) values ('portraits', 'couple/us.webp')`)
await expectRefused('cannot delete Sam’s photo', ONE, `delete from storage.objects where name = 'two/camera.jpg'`)

console.log('\nPhotos on the post-it board')
await expectAllowed('Sam can pin a photo from their own folder', TWO, `insert into public.love_notes (from_person, to_person, body, photo_path) values ('two', 'one', '', 'two/board-1.jpg') returning id`)
await expectRefused('Sam cannot pin a photo from Alex’s folder', TWO, `insert into public.love_notes (from_person, to_person, body, photo_path) values ('two', 'one', 'x', 'one/board-1.jpg')`)
await expectRefused('Sam cannot point a note at another kind of file', TWO, `insert into public.love_notes (from_person, to_person, body, photo_path) values ('two', 'one', 'x', 'two/camera.jpg')`)
await expectRefused('an empty post-it without a photo is refused', TWO, `insert into public.love_notes (from_person, to_person, body) values ('two', 'one', '   ')`)
await expectRefused('a stranger cannot pin a photo', STRANGER, `insert into public.love_notes (from_person, to_person, body, photo_path) values ('two', 'one', 'x', 'two/board-2.jpg')`)

console.log('\nPresents under the tree (before Christmas)')
await expectAllowed('Sam can put a present for Alex under the tree', TWO, `insert into public.presents (from_person, to_person, art, link, note) values ('two', 'one', 'box-1', 'https://example.com/scarf', 'for the cold') returning id`)
await expectAllowed('Sam can send one with just a photo', TWO, `insert into public.presents (from_person, to_person, art, photo_path) values ('two', 'one', 'bag-2', 'two/present-1.jpg') returning id`)
await expectRefused('Sam cannot send one in Alex’s name', TWO, `insert into public.presents (from_person, to_person, art, note) values ('one', 'two', 'box-1', 'fake')`)
await expectRefused('a present to yourself is refused', TWO, `insert into public.presents (from_person, to_person, art, note) values ('two', 'two', 'box-1', 'me')`)
await expectRefused('an empty present is refused', TWO, `insert into public.presents (from_person, to_person, art, note) values ('two', 'one', 'box-1', '   ')`)
await expectRefused('a link that isn’t a web address is refused', TWO, `insert into public.presents (from_person, to_person, art, link) values ('two', 'one', 'box-1', 'javascript:alert(1)')`)
await expectRefused('a photo from Alex’s folder is refused', TWO, `insert into public.presents (from_person, to_person, art, photo_path) values ('two', 'one', 'box-1', 'one/present-1.jpg')`)
await expectRefused('Sam cannot backdate a present', TWO, `update public.presents set created_at = '2020-01-01'`)
await expectRows('Sam can see what they put inside', TWO, 'select link, note from public.presents', 2)
await expectRows('Alex cannot see inside before Christmas', ONE, 'select * from public.presents', 0)
await expectRows('Alex can see 2 presents are there and who they’re from', ONE, `select * from public.presents_under_tree() where from_person = 'two'`, 2)
{
  const r = await as(ONE, () => db.query('select * from public.presents_under_tree() limit 1'))
  const cols = Object.keys(r.rows[0] ?? {})
  !cols.includes('link') && !cols.includes('note') && !cols.includes('photo_path') ? ok('the list under the tree never includes what’s inside') : bad('the list leaks contents', cols.join(','))
}
await expectRows('a stranger sees nothing under the tree', STRANGER, 'select * from public.presents_under_tree()', 0)
await expectRows('a stranger cannot open presents', STRANGER, 'select * from public.presents', 0)
await expectRows('a visitor cannot open presents', 'anon', 'select * from public.presents', 0)
await expectRefused('a stranger cannot send a present', STRANGER, `insert into public.presents (from_person, to_person, art, note) values ('two', 'one', 'box-1', 'x')`)
await expectRefused('Alex cannot throw away Sam’s present', ONE, `delete from public.presents where from_person = 'two'`)
await db.exec(`insert into storage.objects (bucket_id, name) values ('present-photos', 'two/present-1.jpg')`)
await expectRows('Sam can see the photo they put in', TWO, `select * from storage.objects where bucket_id = 'present-photos'`, 1)
await expectRows('Alex cannot peek at the photo before Christmas', ONE, `select * from storage.objects where bucket_id = 'present-photos'`, 0)
await expectRefused('Alex cannot upload into Sam’s present folder', ONE, `insert into storage.objects (bucket_id, name) values ('present-photos', 'two/present-2.jpg')`)

console.log('\nPresents under the tree (the moment you picked)')
{
  // the couple's own day, time and timezone: closed one minute before it, open one minute after
  const at = (minutes) => `create or replace function public.christmas_has_come() returns boolean language sql stable set search_path = '' as $$ select now() >= (timestamp '${new Date(Date.now() + minutes * 60_000 + 9 * 3600_000).toISOString().slice(0, 19).replace('T', ' ')}' at time zone 'Asia/Tokyo') $$`
  await db.exec(at(1))
  await expectRows('one minute before, Alex cannot open anything', ONE, `select * from public.presents where from_person = 'two'`, 0)
  await db.exec(at(-1))
  await expectRows('one minute after, Alex can', ONE, `select * from public.presents where from_person = 'two'`, 2)
}
await db.exec(`create or replace function public.christmas_has_come() returns boolean language sql stable set search_path = '' as $$ select true $$`)
await expectRows('Alex can open their presents on Christmas', ONE, 'select link, note from public.presents', 2)
await expectRows('Alex can see the photo on Christmas', ONE, `select * from storage.objects where bucket_id = 'present-photos'`, 1)
await expectRows('a stranger still cannot open them', STRANGER, 'select * from public.presents', 0)
await expectRows('a stranger still cannot see the photo', STRANGER, `select * from storage.objects where bucket_id = 'present-photos'`, 0)
await expectRefused('Sam cannot take a present back once it can be opened', TWO, `delete from public.presents where from_person = 'two'`)
await db.exec(`create or replace function public.christmas_has_come() returns boolean language sql stable set search_path = '' as $$ select now() >= timestamptz '2026-12-25 05:00:00+00' $$`)

console.log('\nLetter signatures')
await expectAllowed('Alex can sign their own letter', ONE, `update public.members set signature = 'love, Alex' where person = 'one' returning person`)
await expectRows('Sam can read Alex’s signature', TWO, `select signature from public.members where signature = 'love, Alex'`, 1)
await expectRefused('Alex cannot change Sam’s signature', ONE, `update public.members set signature = 'hacked' where person = 'two' returning person`)
await expectRefused('Alex cannot rename themself into Sam', ONE, `update public.members set person = 'two' where person = 'one' returning person`)
await expectRefused('a stranger cannot sign anything', STRANGER, `update public.members set signature = 'x' returning person`)
await expectRefused('a signature cannot be a novel', ONE, `update public.members set signature = repeat('a', 81) where person = 'one' returning person`)

console.log('\nPhone notifications')
const dev = (who, n) => `insert into public.push_subscriptions (endpoint, person, p256dh, auth) values ('https://push.example/${who}-${n}', '${who}', '${'B'.repeat(87)}', '${'a'.repeat(22)}')`
await expectAllowed('Alex can turn on notifications on their phone', ONE, dev('one', 1) + ' returning endpoint')
await expectAllowed('Sam can turn them on on theirs', TWO, dev('two', 1) + ' returning endpoint')
await expectRows('Alex sees only their own devices', ONE, 'select * from public.push_subscriptions', 1)
await expectRefused('Alex cannot register a device for Sam', ONE, dev('two', 2))
await expectRefused('Alex cannot take over Sam’s device', ONE, `update public.push_subscriptions set person = 'one' where person = 'two' returning endpoint`)
await expectRows('Alex cannot remove Sam’s device', ONE, `delete from public.push_subscriptions where person = 'two' returning endpoint`, 0)
await expectRefused('Alex cannot move their own device to Sam', ONE, `update public.push_subscriptions set person = 'two' returning endpoint`)
await expectRefused('a device address must be https', ONE, `insert into public.push_subscriptions (endpoint, person, p256dh, auth) values ('http://evil.example/x', 'one', '${'B'.repeat(87)}', '${'a'.repeat(22)}')`)
await expectRows('a stranger sees no devices', STRANGER, 'select * from public.push_subscriptions', 0)
await expectRefused('a stranger cannot register a device', STRANGER, dev('one', 9))
await expectRefused('a visitor cannot see devices', 'anon', 'select * from public.push_subscriptions')
await expectRefused('a member cannot read the notification log', ONE, 'select * from public.notify_log')
await expectRefused('a member cannot read the server’s signing key', TWO, 'select * from public.push_keys')
await expectRefused('a visitor cannot read the server’s signing key', 'anon', 'select * from public.push_keys')

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
