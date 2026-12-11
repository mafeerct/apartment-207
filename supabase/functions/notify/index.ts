// Supabase Edge Function "notify": sends the little phone notifications (Web Push).
//
// One self-contained file (no other files, no secrets to set): it can be deployed with the
// Supabase CLI or pasted into Supabase → Edge Functions → "Deploy a new function" → "Via Editor".
// Turn "Verify JWT" OFF for it: it checks who is calling itself (the Christmas timer has no sign-in).
//
// Calls:
//   { "kind": "key" }                    → { publicKey } (the address browsers subscribe with)
//   { "kind": "note", "id": "<uuid>" }    signed in: "<name> left you a post-it"
//   { "kind": "present", "id": "<uuid>" } signed in: "<name> left a present for you under the tree"
//   { "kind": "wish", "id": "<uuid>" }    signed in: "<name> added something to their letter"
//   { "kind": "song", "at": "<iso>" }     signed in: "<name> added a song to the record player"
//   { "kind": "hello" }                  signed in: a first notification to my own devices
//   { "kind": "christmas" }               anyone (the timer): once, when christmas_has_come()
//
// Privacy: a notification never contains what was written, wished for or given; only that
// something new is waiting inside. Each push is end-to-end encrypted to the receiving browser.
// Repeats are harmless: every notification has a key in notify_log and is sent at most once.

import { createClient } from 'jsr:@supabase/supabase-js@2'

// the server-side key Supabase gives every function (new projects: SUPABASE_SECRET_KEYS, older: SERVICE_ROLE)
function serverKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>
    const k = keys.default ?? Object.values(keys)[0]
    if (k) return k
  } catch {
    /* fall back below */
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
})

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return reply({ error: 'POST only' }, 405)
  let body: { kind?: string; id?: string; at?: string }
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'bad body' }, 400)
  }
  try {
    if (body.kind === 'key') return reply({ publicKey: (await vapidKeys()).publicKey })
    if (body.kind === 'christmas') return reply(await christmas())

    // everything else: a signed-in member, telling the OTHER person about something they just did
    const me = await caller(req)
    if (!me) return reply({ error: 'not a member' }, 401)
    const other = me.person === me.people[0].person ? me.people[1] : me.people[0]
    if (!other) return reply({ sent: 0 })
    const recent = (iso: string | null | undefined) => !!iso && Date.now() - Date.parse(iso) < 10 * 60_000

    if (body.kind === 'hello') {
      // right after turning alerts on: a first notification to my own devices, so I know it works
      const key = `hello:${me.person}:${Math.floor(Date.now() / 60_000)}`
      const res = await sendOnce(key, me.person, {
        title: 'Notifications are on 🎄',
        body: `You’ll get a little note here when ${other.name} leaves something new at home.`,
        tag: 'hello',
      })
      // reached no device (e.g. it isn't saved yet): don't use up this minute, so a retry can send it
      if (!res.sent && !('duplicate' in res)) await sb.from('notify_log').delete().eq('key', key)
      return reply(res)
    }
    if (body.kind === 'note' || body.kind === 'present') {
      const table = body.kind === 'note' ? 'love_notes' : 'presents'
      const { data } = await sb.from(table).select('id, from_person, to_person, created_at').eq('id', String(body.id ?? '')).maybeSingle()
      if (!data || data.from_person !== me.person || data.to_person !== other.person || !recent(data.created_at)) return reply({ sent: 0 })
      const msg =
        body.kind === 'note'
          ? { title: `${me.name} left you a post-it 📌`, body: 'Come read it on the board above the fireplace.' }
          : { title: `${me.name} left a present for you 🎁`, body: 'It’s under the tree. No peeking before Christmas!' }
      return reply(await sendOnce(`${body.kind}:${data.id}`, other.person, { ...msg, tag: body.kind }))
    }
    if (body.kind === 'wish') {
      const { data } = await sb.from('wishes').select('id, owner, created_at').eq('id', String(body.id ?? '')).maybeSingle()
      if (!data || data.owner !== me.person || !recent(data.created_at)) return reply({ sent: 0 })
      // a few wishes in a row = one notification (one per person per half hour)
      const slot = Math.floor(Date.now() / (30 * 60_000))
      return reply(
        await sendOnce(`wish:${me.person}:${slot}`, other.person, {
          title: `${me.name} added something to their letter to Santa ✉️`,
          body: 'It’s hanging on the tree.',
          tag: 'wish',
        }),
      )
    }
    if (body.kind === 'song') {
      // songs are noticed the next time the person who added them opens the house: allow a few days
      if (!body.at || Date.now() - Date.parse(body.at) > 3 * 24 * 3600_000) return reply({ sent: 0 })
      // a few songs in a row = one notification (one per person per half hour)
      const slot = Math.floor(Date.now() / (30 * 60_000))
      return reply(
        await sendOnce(`song:${me.person}:${slot}`, other.person, {
          title: `${me.name} added a song to your playlist 🎶`,
          body: 'Put it on the record player.',
          tag: 'song',
        }),
      )
    }
    return reply({ error: 'unknown kind' }, 400)
  } catch (e) {
    console.error(e)
    return reply({ error: 'something went wrong' }, 500)
  }
})

type Member = { person: string; name: string }

/** who is calling (from their sign-in), plus both members in a fixed order */
async function caller(req: Request): Promise<(Member & { people: Member[] }) | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const { data: u } = await sb.auth.getUser(token)
  if (!u?.user) return null
  const { data: rows } = await sb.from('members').select('user_id, person, display_name').order('person')
  const people = (rows ?? []).map((r) => ({ person: r.person as string, name: (r.display_name as string) || r.person }))
  const mine = (rows ?? []).find((r) => r.user_id === u.user.id)
  if (!mine) return null
  return { person: mine.person, name: mine.display_name || mine.person, people }
}

async function christmas() {
  const { data: come } = await sb.rpc('christmas_has_come')
  if (come !== true) return { sent: 0, waiting: true }
  const { data: rows } = await sb.from('members').select('person')
  let sent = 0
  for (const r of rows ?? []) {
    const res = await sendOnce(`christmas:${new Date().getUTCFullYear()}:${r.person}`, r.person, {
      title: 'Merry Christmas! 🎄',
      body: 'Your presents can be opened now. Come home!',
      tag: 'christmas',
    })
    sent += res.sent
  }
  return { sent }
}

/** send to every device of `person`, unless this key was already sent */
async function sendOnce(key: string, person: string, msg: { title: string; body: string; tag: string }) {
  const { error: dup } = await sb.from('notify_log').insert({ key })
  if (dup) return { sent: 0, duplicate: true }
  const { data: subs } = await sb.from('push_subscriptions').select('endpoint, p256dh, auth').eq('person', person)
  const keys = await vapidKeys()
  const payload = new TextEncoder().encode(JSON.stringify({ ...msg, url: '/' }))
  let sent = 0
  for (const s of subs ?? []) {
    try {
      const status = await pushTo(s, payload, keys)
      if (status === 404 || status === 410) await sb.from('push_subscriptions').delete().eq('endpoint', s.endpoint) // that browser unsubscribed
      else if (status >= 200 && status < 300) sent++
      else console.warn('push service said', status)
    } catch (e) {
      console.warn('push failed', e)
    }
  }
  return { sent }
}

// ── Web Push (RFC 8291 encryption + RFC 8292 VAPID), with WebCrypto only ───────────────────────

type Keys = { publicKey: string; privateKey: CryptoKey }
let cachedKeys: Keys | null = null

/** the server's VAPID key pair: made once, on first use, and kept in push_keys (no secrets to set up) */
async function vapidKeys(): Promise<Keys> {
  if (cachedKeys) return cachedKeys
  let { data } = await sb.from('push_keys').select('public_key, private_jwk').eq('id', 1).maybeSingle()
  if (!data) {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
    // if two calls race, the first one wins and both read it back
    const { error } = await sb.from('push_keys').insert({ id: 1, public_key: b64u(raw), private_jwk: jwk })
    if (error && error.code !== '23505') throw new Error(`could not save the push keys: ${error.message}`)
    ;({ data } = await sb.from('push_keys').select('public_key, private_jwk').eq('id', 1).single())
  }
  const privateKey = await crypto.subtle.importKey('jwk', data!.private_jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  cachedKeys = { publicKey: data!.public_key, privateKey }
  return cachedKeys
}

async function pushTo(sub: { endpoint: string; p256dh: string; auth: string }, payload: Uint8Array, keys: Keys) {
  const body = await encrypt(payload, unb64u(sub.p256dh), unb64u(sub.auth))
  const jwt = await vapidJwt(new URL(sub.endpoint).origin, keys.privateKey)
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${keys.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(2 * 24 * 3600),
      Urgency: 'normal',
    },
    body,
  })
  await res.body?.cancel()
  return res.status
}

async function vapidJwt(audience: string, key: CryptoKey) {
  const enc = (o: unknown) => b64u(new TextEncoder().encode(JSON.stringify(o)))
  const unsigned = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:notifications@example.com' })}`
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned)))
  return `${unsigned}.${b64u(sig)}`
}

/** RFC 8291 "aes128gcm": one record, encrypted for the receiving browser's key */
async function encrypt(plaintext: Uint8Array, uaPublic: Uint8Array, authSecret: Uint8Array) {
  const eph = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey))
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256))
  const ikm = await hkdf(authSecret, shared, concat(new TextEncoder().encode('WebPush: info\0'), uaPublic, asPublic), 32)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(salt, ikm, new TextEncoder().encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, new TextEncoder().encode('Content-Encoding: nonce\0'), 12)
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, concat(plaintext, new Uint8Array([2]))))
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length)
  header.set(salt, 0)
  new DataView(header.buffer).setUint32(16, 4096)
  header[20] = asPublic.length
  header.set(asPublic, 21)
  return concat(header, cipher)
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

function concat(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of parts) {
    out.set(p, i)
    i += p.length
  }
  return out
}
function b64u(bytes: Uint8Array) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function unb64u(s: string) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}
