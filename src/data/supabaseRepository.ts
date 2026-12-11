/**
 * The real backend: Supabase Postgres + private Storage + Realtime.
 * Authorization lives in the database (row-level security). This file only
 * talks to it. Even if someone changed this code in their browser, the
 * database would still refuse anything they aren't allowed to do.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { compressImage } from '../lib/image'
import { notifyOther } from './push'
import type { GiftArt, HomeRepository, LoveNote, Person, Prefs, SeenKind, Wish, WishInput } from './types'

const WISH_BUCKET = 'wish-photos'
const PRESENT_BUCKET = 'present-photos'
const PORTRAIT_BUCKET = 'portraits'
/** uploaded once by hand in the Supabase dashboard (README → "Your photo") */
/** your photo, uploaded in the Supabase dashboard as portraits/couple/us.jpg (or .jpeg, .png, .webp) */
const COUPLE_PHOTOS = ['couple/us.jpg', 'couple/us.jpeg', 'couple/us.png', 'couple/us.webp']
const LINK_SECONDS = 60 * 60

interface WishRow {
  id: string
  owner: Person
  title: string
  description: string | null
  url: string | null
  preferences: string | null
  photo_path: string | null
  created_at: string
  updated_at: string
}
interface NoteRow {
  photo_path: string | null
  id: string
  from_person: Person
  to_person: Person
  body: string
  created_at: string
}

const uid = () => crypto.randomUUID()

function friendly(e: unknown): Error {
  const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  if (/row-level security|permission denied/i.test(msg)) return new Error('Only the owner of this letter can change it.')
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return new Error('The house lost its connection for a moment. Please try again.')
  if (/check constraint/i.test(msg)) return new Error('Something in that wish was too long or not quite right.')
  return new Error(msg || 'Something went wrong.')
}

function clean(input: WishInput) {
  const title = input.title.trim()
  if (!title) throw new Error('Every wish needs a name.')
  let url = input.url?.trim() || null
  if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`
  return {
    title: title.slice(0, 140),
    description: input.description?.trim().slice(0, 600) || null,
    url,
    preferences: input.preferences?.trim().slice(0, 300) || null,
  }
}

export function createSupabaseRepository(sb: SupabaseClient): HomeRepository {
  // signed links are cached so photos don't flicker every time data refreshes
  const links = new Map<string, { url: string; expires: number }>()
  const paths = new Map<string, string | null>() // wish id -> storage path

  async function signed(bucket: string, list: string[]): Promise<Record<string, string>> {
    const now = Date.now()
    const out: Record<string, string> = {}
    const missing = list.filter((p) => {
      const c = links.get(`${bucket}/${p}`)
      if (c && c.expires - now > 10 * 60 * 1000) {
        out[p] = c.url
        return false
      }
      return true
    })
    if (missing.length) {
      const { data } = await sb.storage.from(bucket).createSignedUrls(missing, LINK_SECONDS)
      for (const d of data ?? []) {
        if (d.signedUrl && d.path) {
          links.set(`${bucket}/${d.path}`, { url: d.signedUrl, expires: now + LINK_SECONDS * 1000 })
          out[d.path] = d.signedUrl
        }
      }
    }
    return out
  }

  async function toWishes(rows: WishRow[]): Promise<Wish[]> {
    const ps = rows.map((r) => r.photo_path).filter((p): p is string => !!p)
    const urls = ps.length ? await signed(WISH_BUCKET, ps) : {}
    return rows.map((r) => {
      paths.set(r.id, r.photo_path)
      return {
        id: r.id,
        owner: r.owner,
        title: r.title,
        description: r.description ?? undefined,
        url: r.url ?? undefined,
        preferences: r.preferences ?? undefined,
        photo: r.photo_path ? urls[r.photo_path] : undefined,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }
    })
  }

  const toNote = (r: NoteRow, urls: Record<string, string> = {}): LoveNote => ({
    id: r.id,
    from: r.from_person,
    to: r.to_person,
    body: r.body,
    photo: r.photo_path ? urls[r.photo_path] : undefined,
    createdAt: r.created_at,
  })
  async function toNotes(rows: NoteRow[]) {
    const ps = rows.map((r) => r.photo_path).filter((p): p is string => !!p)
    const urls = ps.length ? await signed(WISH_BUCKET, ps) : {}
    return rows.map((r) => toNote(r, urls))
  }

  async function uploadPhoto(owner: Person, file: File): Promise<string> {
    const blob = await compressImage(file, 1000, 0.82)
    const path = `${owner}/${uid()}.jpg`
    const { error } = await sb.storage.from(WISH_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false })
    if (error) throw friendly(error)
    return path
  }
  const removePhoto = async (path: string | null | undefined) => {
    if (path) await sb.storage.from(WISH_BUCKET).remove([path])
  }

  async function oneWish(id: string): Promise<Wish> {
    const { data, error } = await sb.from('wishes').select('*').eq('id', id).single()
    if (error) throw friendly(error)
    return (await toWishes([data as WishRow]))[0]
  }

  return {
    async load() {
      const [w, n] = await Promise.all([
        sb.from('wishes').select('*').order('created_at'),
        sb.from('love_notes').select('*').order('created_at'),
      ])
      if (w.error) throw friendly(w.error)
      if (n.error) throw friendly(n.error)
      return { wishes: await toWishes(w.data as WishRow[]), notes: await toNotes(n.data as NoteRow[]) }
    },

    async addWish(owner, input) {
      const fields = clean(input)
      const photo_path = input.photoFile ? await uploadPhoto(owner, input.photoFile) : null
      const { data, error } = await sb.from('wishes').insert({ owner, ...fields, photo_path }).select('*').single()
      if (error) {
        await removePhoto(photo_path)
        throw friendly(error)
      }
      notifyOther('wish', { id: (data as WishRow).id })
      return (await toWishes([data as WishRow]))[0]
    },

    async updateWish(owner, id, input) {
      const fields = clean(input)
      const previous = paths.get(id) ?? null
      let photo_path: string | null = previous
      if (input.photoFile) photo_path = await uploadPhoto(owner, input.photoFile)
      else if (input.removePhoto) photo_path = null
      const { data, error } = await sb.from('wishes').update({ ...fields, photo_path }).eq('id', id).select('id')
      if (error || !data?.length) {
        if (photo_path !== previous) await removePhoto(photo_path)
        throw error ? friendly(error) : new Error('Only the owner of this letter can change it.')
      }
      if (previous && previous !== photo_path) await removePhoto(previous)
      return oneWish(id)
    },

    async deleteWish(_owner, id) {
      const { data, error } = await sb.from('wishes').delete().eq('id', id).select('photo_path')
      if (error) throw friendly(error)
      if (!data?.length) throw new Error('Only the owner of this letter can change it.')
      await removePhoto((data[0] as { photo_path: string | null }).photo_path)
    },

    async addNote(from, body, photo) {
      const text = body.trim()
      if (!text && !photo) throw new Error('Write a few words first.')
      const to: Person = from === 'one' ? 'two' : 'one'
      let photo_path: string | null = null
      if (photo) {
        // private bucket, my own folder (storage rules): wish-photos/<me>/board-<id>.jpg
        photo_path = `${from}/board-${uid()}.jpg`
        const blob = await compressImage(photo, 1000, 0.82)
        const up = await sb.storage.from(WISH_BUCKET).upload(photo_path, blob, { contentType: 'image/jpeg', upsert: false })
        if (up.error) throw friendly(up.error)
      }
      const { data, error } = await sb.from('love_notes').insert({ from_person: from, to_person: to, body: text.slice(0, 1000), photo_path }).select('*').single()
      if (error) {
        if (photo_path) await sb.storage.from(WISH_BUCKET).remove([photo_path])
        throw friendly(error)
      }
      notifyOther('note', { id: (data as NoteRow).id })
      return (await toNotes([data as NoteRow]))[0]
    },

    async presents(me) {
      // the list (who + wrapping) comes from presents_under_tree(); the contents table only
      // returns rows I'm allowed to open: the ones I sent, and the ones for me from Christmas morning
      const [list, open] = await Promise.all([sb.rpc('presents_under_tree'), sb.from('presents').select('id, link, note, photo_path')])
      if (list.error) throw friendly(list.error)
      if (open.error) throw friendly(open.error)
      const rows = open.data as { id: string; link: string | null; note: string | null; photo_path: string | null }[]
      const urls = await signed(PRESENT_BUCKET, rows.map((r) => r.photo_path).filter((p): p is string => !!p))
      const inside = new Map(rows.map((r) => [r.id, { link: r.link, note: r.note, photo: r.photo_path ? (urls[r.photo_path] ?? null) : null }]))
      return (list.data as { id: string; from_person: Person; to_person: Person; art: GiftArt; created_at: string }[]).map((p) => ({
        id: p.id,
        from: p.from_person,
        to: p.to_person,
        art: p.art,
        createdAt: p.created_at,
        inside: inside.get(p.id) ?? (p.from_person === me ? { link: null, note: null, photo: null } : null),
      }))
    },

    async sendPresent(me, input) {
      const link = input.link?.trim() || null
      const note = input.note?.trim() || null
      if (!link && !note && !input.photo) throw new Error('Add a link, a photo or a note.')
      if (link && !/^https?:\/\/\S+$/i.test(link)) throw new Error('The link should start with https://')
      let photo_path: string | null = null
      if (input.photo) {
        // its own private bucket: present-photos/<me>/present-<id>.jpg (the other can only see it on Christmas)
        photo_path = `${me}/present-${uid()}.jpg`
        const blob = await compressImage(input.photo, 1000, 0.82)
        const up = await sb.storage.from(PRESENT_BUCKET).upload(photo_path, blob, { contentType: 'image/jpeg', upsert: false })
        if (up.error) throw friendly(up.error)
      }
      const to: Person = me === 'one' ? 'two' : 'one'
      const { data, error } = await sb
        .from('presents')
        .insert({ from_person: me, to_person: to, art: input.art, link, note: note?.slice(0, 600) ?? null, photo_path })
        .select('id')
        .single()
      if (error) {
        if (photo_path) await sb.storage.from(PRESENT_BUCKET).remove([photo_path])
        throw friendly(error)
      }
      notifyOther('present', { id: (data as { id: string }).id })
    },

    async takeBackPresent(me, id) {
      const { data, error } = await sb.from('presents').delete().eq('id', id).eq('from_person', me).select('photo_path')
      if (error) throw friendly(error)
      const paths = (data as { photo_path: string | null }[]).map((r) => r.photo_path).filter((p): p is string => !!p)
      if (paths.length) await sb.storage.from(PRESENT_BUCKET).remove(paths)
    },

    async signatures() {
      const r = await sb.from('members').select('person, signature')
      // before the part-4 migration runs the column doesn't exist yet: just use the default line
      if (r.error) return {}
      const out: Partial<Record<Person, string>> = {}
      for (const m of (r.data ?? []) as { person: Person; signature: string | null }[]) if (m.signature) out[m.person] = m.signature
      return out
    },

    async setSignature(me, text) {
      const t = text.trim().slice(0, 80)
      const r = await sb.from('members').update({ signature: t || null }).eq('person', me).select('person')
      if (r.error) throw friendly(r.error)
      if (!r.data?.length) throw new Error('The ink wouldn’t take. Try again in a moment.')
    },

    async getPrefs(me) {
      const seen = await sb.from('seen_markers').select('kind, seen_at').eq('person', me)
      const prefs: Prefs = { seen: {} }
      for (const r of (seen.data ?? []) as { kind: SeenKind; seen_at: string }[]) prefs.seen[r.kind] = r.seen_at
      return prefs
    },

    async markSeen(me, kind, at) {
      await sb.from('seen_markers').upsert({ person: me, kind, seen_at: at }, { onConflict: 'person,kind' })
    },

    async avatars() {
      // portraits/<person>/avatar.jpg — anyone in the house may look, only the owner may replace it (storage RLS)
      const people: Person[] = ['one', 'two']
      const urls = await signed(PORTRAIT_BUCKET, people.map((p) => `${p}/avatar.jpg`))
      const out: Partial<Record<Person, string>> = {}
      for (const p of people) if (urls[`${p}/avatar.jpg`]) out[p] = urls[`${p}/avatar.jpg`]
      return out
    },

    async setAvatar(me, png) {
      const path = `${me}/avatar.jpg`
      const { error } = await sb.storage.from(PORTRAIT_BUCKET).upload(path, png, { contentType: 'image/jpeg', upsert: true, cacheControl: '60' })
      if (error) throw friendly(error)
      links.delete(`${PORTRAIT_BUCKET}/${path}`) // next load signs a fresh link (no stale picture)
    },

    async couplePhoto() {
      // the newest photo either of you hung from the site (portraits/<person>/couple.jpg, own folder only),
      // else one uploaded in the Supabase dashboard (portraits/couple/us.*). Private links that expire.
      const people: Person[] = ['one', 'two']
      const hung = await Promise.all(
        people.map(async (p) => {
          const { data } = await sb.storage.from(PORTRAIT_BUCKET).list(p, { search: 'couple.jpg' })
          const f = data?.find((o) => o.name === 'couple.jpg')
          return f ? { path: `${p}/couple.jpg`, at: f.updated_at ?? f.created_at ?? '' } : null
        }),
      )
      const newest = hung.filter((h): h is { path: string; at: string } => !!h).sort((a, b) => b.at.localeCompare(a.at))[0]
      const list = newest ? [newest.path, ...COUPLE_PHOTOS] : COUPLE_PHOTOS
      const urls = await signed(PORTRAIT_BUCKET, list)
      return list.map((p) => urls[p]).find(Boolean) ?? null
    },

    async setCouplePhoto(me, jpg) {
      const path = `${me}/couple.jpg`
      const { error } = await sb.storage.from(PORTRAIT_BUCKET).upload(path, jpg, { contentType: 'image/jpeg', upsert: true, cacheControl: '60' })
      if (error) throw friendly(error)
      links.delete(`${PORTRAIT_BUCKET}/${path}`)
    },

    presence(me, onChange) {
      // a PRIVATE Realtime channel: the database only lets signed-in members join it
      // (policy on realtime.messages in the migration), so nobody else can appear "home"
      const channel = sb.channel('apartment-222:presence', { config: { private: true, presence: { key: me } } })
      const report = () => onChange(Object.keys(channel.presenceState()).filter((k): k is Person => k === 'one' || k === 'two'))
      channel
        .on('presence', { event: 'sync' }, report)
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') await channel.track({ person: me, since: new Date().toISOString() })
          else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') onChange([])
        })
      return () => {
        onChange([])
        void sb.removeChannel(channel)
      }
    },

    subscribe(onChange, onConnection) {
      let timer: number | undefined
      // coalesce bursts of changes into one refresh
      const changed = () => {
        window.clearTimeout(timer)
        timer = window.setTimeout(onChange, 150)
      }
      let wasLive = false
      const channel = sb
        .channel('little-home', { config: { private: true } })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'wishes' }, changed)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'love_notes' }, changed)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'presents' }, changed)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'members' }, changed)
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            onConnection?.('live')
            // after a reconnect, catch up on anything we missed
            if (wasLive) changed()
            wasLive = true
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            onConnection?.('reconnecting')
          }
        })
      const onVisible = () => document.visibilityState === 'visible' && changed()
      window.addEventListener('online', changed)
      document.addEventListener('visibilitychange', onVisible)
      return () => {
        window.clearTimeout(timer)
        window.removeEventListener('online', changed)
        document.removeEventListener('visibilitychange', onVisible)
        void sb.removeChannel(channel)
      }
    },
  }
}
