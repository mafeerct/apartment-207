/**
 * Who is home?
 *  - Supabase mode: a real, persistent sign-in. Only accounts linked in the
 *    `members` table count. Anyone else is signed straight back out.
 *  - Demo mode: a simple picker, stored in this browser.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { BACKEND_MODE, supabase } from './supabaseClient'
import type { Person } from './types'
import { forget } from './spotify'
import { turnOff } from './push'

interface AuthApi {
  mode: 'demo' | 'supabase'
  ready: boolean
  me: Person | null
  /** Supabase mode only: the authenticated account id (null in demo mode or when signed out) */
  userId: string | null
  /** Supabase mode only: the visitor still has to sign in to see anything personal. */
  needsSignIn: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  /** Demo mode only. */
  pickDemo: (p: Person | null) => void
}

const Ctx = createContext<AuthApi | null>(null)
const DEMO_KEY = 'olch:v1:me'

async function memberFor(userId: string): Promise<Person | null> {
  if (!supabase) return null
  const { data } = await supabase.from('members').select('person').eq('user_id', userId).maybeSingle()
  return (data?.person as Person | undefined) ?? null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Person | null>(() => {
    if (BACKEND_MODE !== 'demo') return null
    // demo on the dev server only: ?as=one / ?as=two makes this one tab that person (for two-person tests)
    const as = import.meta.env.DEV ? new URLSearchParams(location.search).get('as') : null
    if (as === 'one' || as === 'two') return as
    try {
      return JSON.parse(localStorage.getItem(DEMO_KEY) ?? 'null') as Person | null
    } catch {
      return null
    }
  })
  const [ready, setReady] = useState(BACKEND_MODE === 'demo')
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) return
    const sb = supabase
    let alive = true
    const resolve = async (userId: string | undefined) => {
      const person = userId ? await memberFor(userId) : null
      if (!alive) return
      setMe(person)
      setUserId(person && userId ? userId : null)
      setReady(true)
    }
    void sb.auth.getSession().then(({ data }) => resolve(data.session?.user.id))
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      // never await Supabase calls directly inside this callback
      window.setTimeout(() => void resolve(session?.user.id), 0)
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      if (/invalid login/i.test(error.message)) throw new Error('That key doesn’t fit this door. Check the email and password.')
      if (/fetch|network/i.test(error.message)) throw new Error('The path to the house is snowed in. Check your internet and try again.')
      throw new Error(error.message)
    }
    const person = await memberFor(data.user.id)
    if (!person) {
      await supabase.auth.signOut()
      throw new Error('This house only opens for two people.')
    }
    setMe(person)
    setUserId(data.user.id)
  }, [])

  const signOut = useCallback(async () => {
    // a Spotify connection belongs to this signed-in person: leaving removes it from this browser
    if (userId) forget(`apt222:spotify:user:${userId}`)
    // and this device stops getting the other person's notifications
    await turnOff().catch(() => {})
    if (supabase) await supabase.auth.signOut()
    setMe(null)
    setUserId(null)
  }, [userId])

  const pickDemo = useCallback((p: Person | null) => {
    setMe(p)
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify(p))
    } catch {
      /* ignore */
    }
  }, [])

  return (
    <Ctx.Provider value={{ mode: BACKEND_MODE, ready, me, userId, needsSignIn: BACKEND_MODE === 'supabase' && ready && !me, signIn, signOut, pickDemo }}>
      {children}
    </Ctx.Provider>
  )
}

export function useAuth(): AuthApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}
