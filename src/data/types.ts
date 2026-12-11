
export type Person = 'one' | 'two'

/** your two names: set VITE_NAME_ONE and VITE_NAME_TWO (in .env.local, or in Vercel's Environment Variables) */
const nameOf = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() ? v.trim() : fallback)
export const PEOPLE: Record<Person, { name: string; other: Person }> = {
  one: { name: nameOf(import.meta.env.VITE_NAME_ONE, 'Alex'), other: 'two' },
  two: { name: nameOf(import.meta.env.VITE_NAME_TWO, 'Sam'), other: 'one' },
}

export interface Wish {
  id: string
  owner: Person
  title: string
  description?: string
  url?: string
  /** size, colour, model… */
  preferences?: string
  /** demo mode: a data URL; Supabase mode: a private storage path */
  photo?: string
  createdAt: string
  updatedAt: string
}

export type WishInput = Pick<Wish, 'title' | 'description' | 'url' | 'preferences'> & { photoFile?: File | null; removePhoto?: boolean }

export interface LoveNote {
  id: string
  from: Person
  to: Person
  body: string
  /** a photo pinned on the board (private link), if any */
  photo?: string
  createdAt: string
}

export type SeenKind = 'letter:one' | 'letter:two' | 'notes'

export interface Prefs {
  seen: Partial<Record<SeenKind, string>>
}

export type ConnectionState = 'live' | 'reconnecting'

/** the six wrappings (the bag + box drawings and their recolours, public/art/living/gifts) */
export type GiftArt = 'bag-1' | 'bag-2' | 'bag-3' | 'box-1' | 'box-2' | 'box-3'
export const GIFT_ARTS: GiftArt[] = ['box-1', 'bag-1', 'box-3', 'bag-3', 'box-2', 'bag-2']

/** a present under the tree: something one of you really sent the other */
export interface Present {
  id: string
  from: Person
  to: Person
  art: GiftArt
  createdAt: string
  /** what's inside: always for the sender, for the recipient only from Christmas morning (else null) */
  inside: { link: string | null; note: string | null; photo: string | null } | null
}

export interface PresentInput {
  art: GiftArt
  link?: string
  note?: string
  photo?: File | null
}

/** Everything the UI needs from a backend: demo (localStorage) or Supabase. */
export interface HomeRepository {
  load(): Promise<{ wishes: Wish[]; notes: LoveNote[] }>
  addWish(owner: Person, input: WishInput): Promise<Wish>
  updateWish(owner: Person, id: string, input: WishInput): Promise<Wish>
  deleteWish(owner: Person, id: string): Promise<void>
  addNote(from: Person, body: string, photo?: File | null): Promise<LoveNote>
  getPrefs(me: Person): Promise<Prefs>
  /** Everything under the tree (who from + wrapping), with what's inside when I'm allowed to see it. */
  presents(me: Person): Promise<Present[]>
  sendPresent(me: Person, input: PresentInput): Promise<void>
  /** take back a present I sent (only before Christmas) */
  takeBackPresent(me: Person, id: string): Promise<void>
  markSeen(me: Person, kind: SeenKind, at: string): Promise<void>
  /** the line each of you signs your "Dear Santa" letter with (null = the default "with love, …") */
  signatures(): Promise<Partial<Record<Person, string>>>
  setSignature(me: Person, text: string): Promise<void>
  /** The framed photo of the two of you on the shelf: a private, short-lived link (or null). */
  couplePhoto(): Promise<string | null>
  /** Hang (or replace) the photo of you two: a JPEG made in the browser, saved in my own private folder. */
  setCouplePhoto(me: Person, photo: Blob): Promise<void>
  /** Each person's little portrait photo (chosen at onboarding): private links, or missing. */
  avatars(): Promise<Partial<Record<Person, string>>>
  /** Save my own portrait (a small square JPEG made in the browser; the original photo never leaves the device). */
  setAvatar(me: Person, photo: Blob): Promise<void>
  /**
   * Who is in the apartment right now (Supabase Realtime Presence). Reports only people whose
   * browser is actually connected; someone drops off a few seconds after closing the tab.
   */
  presence(me: Person, onChange: (here: Person[]) => void): () => void
  /** Called whenever data changes elsewhere (the other person, another tab). */
  subscribe(onChange: () => void, onConnection?: (c: ConnectionState) => void): () => void
}
