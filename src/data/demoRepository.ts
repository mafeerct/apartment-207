/**
 * DEMO backend — stores everything in this browser's localStorage.
 * Two tabs on the same computer sync with each other (via the `storage`
 * event), which lets us rehearse the real-time behaviour before Supabase.
 *
 * This is NOT secure and NOT shared between devices: it is the preview you see before
 * Supabase is connected (and the public demo). Connect Supabase for your real, private home.
 */
import { blobToDataUrl, compressImage } from '../lib/image'
import { CHRISTMAS_TARGET_MS, clockNow } from '../lib/time'
import { PEOPLE, type HomeRepository, type LoveNote, type Present, type Person, type Prefs, type Wish, type WishInput } from './types'

const KEY = 'apt222:preview-data'
const prefsKey = (me: Person) => `olch:v1:prefs:${me}`
// v2: portraits saved as smooth photos. Older (pixelated) ones under olch:v1:avatar:* are left
// untouched but no longer shown, so onboarding asks for the photo again.
const avatarKey = (p: Person) => `olch:v2:avatar:${p}`
const COUPLE_KEY = 'apt207:couple-photo'

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function writeJSON(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* storage unavailable (private browsing) — the room still works */
  }
}

interface Stored {
  wishes: Wish[]
  notes: LoveNote[]
  presents?: Present[]
  signatures?: Partial<Record<Person, string>>
}

/**
 * The preview (no Supabase connected) starts with a few examples so you can see how the room works.
 * They live only in this browser; delete or rewrite them freely.
 */
function examples(): Stored {
  const at = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString()
  const wish = (id: string, owner: Person, title: string, description: string, preferences?: string): Wish => ({
    id, owner, title, description, preferences, createdAt: at(3), updatedAt: at(3),
  })
  return {
    wishes: [
      wish('ex-w1', 'one', 'A wool scarf', 'The soft kind, for the cold walks.', 'forest green'),
      wish('ex-w2', 'one', 'A film camera', 'To take pictures of us next time.'),
      wish('ex-w3', 'two', 'A tiny snow globe', 'From your city, so I have a piece of it.'),
    ],
    notes: [
      { id: 'ex-n1', from: 'one', to: 'two', body: 'Counting the days until I see you ♥', createdAt: at(1) },
      { id: 'ex-n2', from: 'two', to: 'one', body: 'Open the record player tonight, I added our song.', createdAt: at(1) },
    ],
    presents: [
      { id: 'ex-p1', from: 'one', to: 'two', art: 'box-1', createdAt: at(2), inside: { link: null, note: 'A weekend away, just us two. Pack light!', photo: null } },
      { id: 'ex-p2', from: 'two', to: 'one', art: 'bag-2', createdAt: at(2), inside: { link: null, note: 'Look under your pillow next time you visit.', photo: null } },
    ],
  }
}

function read(): Stored {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Stored
  } catch {
    /* unreadable: start again */
  }
  const first = examples()
  write(first)
  return first
}

function write(s: Stored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch (e) {
    throw new Error('This browser ran out of room for demo photos. Try a smaller picture.', { cause: e })
  }
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2))

async function photoFrom(input: WishInput, previous?: string) {
  if (input.removePhoto) return undefined
  if (input.photoFile) return blobToDataUrl(await compressImage(input.photoFile, 700, 0.78))
  return previous
}

function clean(input: WishInput) {
  const title = input.title.trim()
  if (!title) throw new Error('Every wish needs a name.')
  let url = input.url?.trim() || undefined
  if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`
  return {
    title: title.slice(0, 140),
    description: input.description?.trim().slice(0, 600) || undefined,
    url,
    preferences: input.preferences?.trim().slice(0, 300) || undefined,
  }
}

export function createDemoRepository(): HomeRepository {
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((l) => l())
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key?.startsWith('olch:v2:avatar:')) notify()
  })

  return {
    async load() {
      return read()
    },
    async addWish(owner, input) {
      const s = read()
      const now = new Date().toISOString()
      const wish: Wish = { id: uid(), owner, ...clean(input), photo: await photoFrom(input), createdAt: now, updatedAt: now }
      s.wishes.push(wish)
      write(s)
      notify()
      return wish
    },
    async updateWish(owner, id, input) {
      const s = read()
      const i = s.wishes.findIndex((w) => w.id === id)
      if (i < 0) throw new Error('That wish no longer exists.')
      // mirrors the database rule: only the owner may change their wishes
      if (s.wishes[i].owner !== owner) throw new Error(`Only ${PEOPLE[s.wishes[i].owner].name} can edit this letter.`)
      const next: Wish = { ...s.wishes[i], ...clean(input), photo: await photoFrom(input, s.wishes[i].photo), updatedAt: new Date().toISOString() }
      s.wishes[i] = next
      write(s)
      notify()
      return next
    },
    async deleteWish(owner, id) {
      const s = read()
      const w = s.wishes.find((x) => x.id === id)
      if (!w) return
      if (w.owner !== owner) throw new Error(`Only ${PEOPLE[w.owner].name} can edit this letter.`)
      s.wishes = s.wishes.filter((x) => x.id !== id)
      write(s)
      notify()
    },
    async addNote(from: Person, body: string, photo?: File | null) {
      const text = body.trim()
      if (!text && !photo) throw new Error('Write a few words first.')
      const s = read()
      const pic = photo ? await blobToDataUrl(await compressImage(photo, 700, 0.78)) : undefined
      const note: LoveNote = { id: uid(), from, to: PEOPLE[from].other, body: text.slice(0, 1000), photo: pic, createdAt: new Date().toISOString() }
      s.notes.push(note)
      write(s)
      notify()
      return note
    },
    async signatures() {
      return read().signatures ?? {}
    },
    async setSignature(me, text) {
      const s = read()
      const t = text.trim().slice(0, 80)
      const sig = { ...(s.signatures ?? {}) }
      if (t) sig[me] = t
      else delete sig[me]
      write({ ...s, signatures: sig })
    },
    async getPrefs(me) {
      return readJSON<Prefs>(prefsKey(me), { seen: {} })
    },
    async markSeen(me, kind, at) {
      const p = readJSON<Prefs>(prefsKey(me), { seen: {} })
      writeJSON(prefsKey(me), { ...p, seen: { ...p.seen, [kind]: at } })
    },
    async presents(me) {
      // demo only (not secure): the real rule lives in the database (see the migration)
      const christmas = clockNow() >= CHRISTMAS_TARGET_MS
      return (read().presents ?? []).map(({ inside, ...p }) => ({ ...p, inside: p.from === me || christmas ? inside : null }))
    },
    async sendPresent(me, input) {
      const link = input.link?.trim() || null
      const note = input.note?.trim().slice(0, 600) || null
      if (!link && !note && !input.photo) throw new Error('Add a link, a photo or a note.')
      if (link && !/^https?:\/\/\S+$/i.test(link)) throw new Error('The link should start with https://')
      const photo = input.photo ? await blobToDataUrl(await compressImage(input.photo, 700, 0.78)) : null
      const s = read()
      s.presents = [...(s.presents ?? []), { id: uid(), from: me, to: PEOPLE[me].other, art: input.art, createdAt: new Date(clockNow()).toISOString(), inside: { link, note, photo } }]
      write(s)
      notify()
    },
    async takeBackPresent(me, id) {
      if (clockNow() >= CHRISTMAS_TARGET_MS) throw new Error('Christmas is here: it can be opened now.')
      const s = read()
      s.presents = (s.presents ?? []).filter((p) => !(p.id === id && p.from === me))
      write(s)
      notify()
    },
    async avatars() {
      const out: Partial<Record<Person, string>> = {}
      for (const p of ['one', 'two'] as Person[]) {
        const url = readJSON<string | null>(avatarKey(p), null)
        if (url) out[p] = url
      }
      return out
    },
    async setAvatar(me, png) {
      writeJSON(avatarKey(me), await blobToDataUrl(png))
      notify()
    },
    async couplePhoto() {
      // preview: the photo you hung stays in this browser only
      return readJSON<string | null>(COUPLE_KEY, null)
    },
    async setCouplePhoto(_me, jpg) {
      writeJSON(COUPLE_KEY, await blobToDataUrl(jpg))
      notify()
    },
    presence(me, onChange) {
      // demo: tabs of this browser tell each other they're open (a real heartbeat, nothing faked)
      if (typeof BroadcastChannel === 'undefined') return () => {}
      const ch = new BroadcastChannel('apt222-presence')
      const seen = new Map<Person, number>()
      const report = () => {
        const now = Date.now()
        for (const [p, t] of seen) if (now - t > 7000) seen.delete(p)
        onChange([...seen.keys()])
      }
      const beat = () => ch.postMessage({ person: me, at: Date.now() })
      ch.onmessage = (e: MessageEvent<{ person: Person; leaving?: boolean }>) => {
        if (e.data.leaving) seen.delete(e.data.person)
        else seen.set(e.data.person, Date.now())
        report()
      }
      seen.set(me, Date.now())
      beat()
      report()
      const t = window.setInterval(() => {
        seen.set(me, Date.now())
        beat()
        report()
      }, 2500)
      const leave = () => ch.postMessage({ person: me, leaving: true })
      window.addEventListener('pagehide', leave)
      return () => {
        clearInterval(t)
        window.removeEventListener('pagehide', leave)
        leave()
        ch.close()
      }
    },
    subscribe(fn, onConnection) {
      listeners.add(fn)
      onConnection?.('live')
      return () => {
        listeners.delete(fn)
      }
    },
  }
}
