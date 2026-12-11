/**
 * Shared state for the living room: both wishlists, love notes, "unread"
 * glows and the portraits.
 * Who is visiting comes from Auth.tsx. The data comes from either the demo
 * repository (this browser only) or Supabase.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode, useRef } from 'react'
import { useAuth } from './Auth'
import { createDemoRepository } from './demoRepository'
import { supabase } from './supabaseClient'
import { createSupabaseRepository } from './supabaseRepository'
import type { ConnectionState, HomeRepository, LoveNote, Person, Prefs, Present, PresentInput, SeenKind, Wish, WishInput } from './types'
import { compressImage } from '../lib/image'

interface HomeApi {
  me: Person | null
  status: 'loading' | 'ready' | 'error'
  error: string | null
  connection: ConnectionState
  wishes: Wish[]
  wishesOf: (p: Person) => Wish[]
  notes: LoveNote[]
  notesForMe: LoveNote[]
  letterHasNews: (owner: Person) => boolean
  notesHaveNews: boolean
  /** when I last opened the notes board ('' = never) */
  notesSeenAt: string
  markLetterSeen: (owner: Person) => void
  markNotesSeen: () => void
  addWish: (input: WishInput) => Promise<Wish>
  updateWish: (id: string, input: WishInput) => Promise<Wish>
  deleteWish: (id: string) => Promise<void>
  addNote: (body: string, photo?: File | null) => Promise<LoveNote>
  /** what's under the tree */
  presents: Present[]
  sendPresent: (input: PresentInput) => Promise<void>
  takeBackPresent: (id: string) => Promise<void>
  /** private link to the framed photo of the two of you, or null */
  couplePhoto: string | null
  /** each person's pixel portrait (private links), when they've chosen one */
  avatars: Partial<Record<Person, string>>
  setAvatar: (png: Blob) => Promise<void>
  /** hang (or replace) the photo of you two */
  setCouplePhoto: (file: File) => Promise<void>
  /** who is in the apartment right now (only people actually connected) */
  here: Person[]
  /** how each of you signs your letter (missing = the default line) */
  signatures: Partial<Record<Person, string>>
  setSignature: (text: string) => Promise<void>
}

const Ctx = createContext<HomeApi | null>(null)
const EMPTY_PREFS: Prefs = { seen: {} }

export function HomeDataProvider({ children, repository }: { children: ReactNode; repository?: HomeRepository }) {
  const { me } = useAuth()
  const repo = useMemo(
    () => repository ?? (supabase ? createSupabaseRepository(supabase) : createDemoRepository()),
    [repository],
  )
  const [wishes, setWishes] = useState<Wish[]>([])
  const [notes, setNotes] = useState<LoveNote[]>([])
  const [status, setStatus] = useState<HomeApi['status']>('loading')
  const [error, setError] = useState<string | null>(null)
  const [connection, setConnection] = useState<ConnectionState>('live')
  const [prefs, setPrefs] = useState<Prefs>(EMPTY_PREFS)
  const [couplePhoto, setCouplePic] = useState<string | null>(null)
  const [avatars, setAvatars] = useState<Partial<Record<Person, string>>>({})
  const [presents, setPresents] = useState<Present[]>([])
  const [here, setHere] = useState<Person[]>([])
  const [signatures, setSignatures] = useState<Partial<Record<Person, string>>>({})
  const meRef = useRef(me)
  meRef.current = me

  useEffect(() => {
    if (!me) {
      setHere([])
      return
    }
    return repo.presence(me, setHere)
  }, [me, repo])

  const refresh = useCallback(async () => {
    try {
      const [data, pic, faces, sigs] = await Promise.all([repo.load(), repo.couplePhoto().catch(() => null), repo.avatars().catch(() => ({})), repo.signatures().catch(() => ({}))])
      setSignatures(sigs)
      setWishes(data.wishes)
      setNotes(data.notes)
      setCouplePic(pic)
      setAvatars(faces)
      if (meRef.current) setPresents(await repo.presents(meRef.current).catch(() => []))
      setStatus('ready')
      setError(null)
    } catch (e) {
      setStatus('error')
      setError(e instanceof Error ? e.message : 'The house could not be reached.')
    }
  }, [repo])

  // nothing personal is fetched until someone is home (Supabase refuses it anyway)
  useEffect(() => {
    if (!me) {
      setWishes([])
      setNotes([])
      setPresents([])
      setCouplePic(null)
      setPrefs(EMPTY_PREFS)
      setStatus('loading')
      return
    }
    let alive = true
    void refresh()
    void repo.getPrefs(me).then((p) => alive && setPrefs(p)).catch(() => {})
    const stop = repo.subscribe(() => void refresh(), setConnection)
    return () => {
      alive = false
      stop()
    }
  }, [me, repo, refresh])

  const wishesOf = useCallback(
    (p: Person) => wishes.filter((w) => w.owner === p).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [wishes],
  )

  const letterHasNews = useCallback(
    (owner: Person) => {
      if (!me || owner === me) return false
      const last = prefs.seen[`letter:${owner}`] ?? ''
      return wishes.some((w) => w.owner === owner && w.updatedAt > last)
    },
    [me, prefs, wishes],
  )

  const notesForMe = useMemo(
    () => (me ? notes.filter((n) => n.to === me).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []),
    [me, notes],
  )
  const notesHaveNews = useMemo(() => notesForMe.some((n) => n.createdAt > (prefs.seen.notes ?? '')), [notesForMe, prefs])

  const markSeen = useCallback(
    (kind: SeenKind, stamps: string[]) => {
      if (!me) return
      // the server clock may be ahead of this device: never mark "seen" earlier than what was shown
      const now = new Date().toISOString()
      const at = stamps.reduce((a, b) => (b > a ? b : a), now)
      setPrefs((p) => ({ ...p, seen: { ...p.seen, [kind]: at } }))
      void repo.markSeen(me, kind, at).catch(() => {})
    },
    [me, repo],
  )

  const requireMe = () => {
    if (!me) throw new Error('Tell the house who you are first.')
    return me
  }

  const api: HomeApi = {
    me,
    status,
    error,
    connection,
    wishes,
    wishesOf,
    notes,
    notesForMe,
    letterHasNews,
    notesHaveNews,
    notesSeenAt: prefs.seen.notes ?? '',
    markLetterSeen: (owner) => markSeen(`letter:${owner}`, wishesOf(owner).map((w) => w.updatedAt)),
    markNotesSeen: () => markSeen('notes', notesForMe.map((n) => n.createdAt)),
    addWish: (input) => repo.addWish(requireMe(), input),
    updateWish: (id, input) => repo.updateWish(requireMe(), id, input),
    deleteWish: (id) => repo.deleteWish(requireMe(), id),
    addNote: (body, photo) => repo.addNote(requireMe(), body, photo),
    presents,
    sendPresent: async (input) => {
      await repo.sendPresent(requireMe(), input)
      setPresents(await repo.presents(requireMe()))
    },
    takeBackPresent: async (id) => {
      await repo.takeBackPresent(requireMe(), id)
      setPresents(await repo.presents(requireMe()))
    },
    couplePhoto,
    avatars,
    setCouplePhoto: async (file) => {
      await repo.setCouplePhoto(requireMe(), await compressImage(file, 1100, 0.85))
      setCouplePic(await repo.couplePhoto().catch(() => null))
    },
    setAvatar: async (png) => {
      await repo.setAvatar(requireMe(), png)
      setAvatars(await repo.avatars().catch(() => ({})))
    },
    here,
    signatures,
    setSignature: async (text) => {
      await repo.setSignature(requireMe(), text)
      setSignatures(await repo.signatures().catch(() => ({})))
    },
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useHome(): HomeApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('useHome must be used inside HomeDataProvider')
  return v
}
