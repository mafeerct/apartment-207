/**
 * Spotify sign-in for the record player: Authorization Code with PKCE, entirely in the browser.
 *
 *  - No client secret exists anywhere (PKCE doesn't use one). The client ID is public by design
 *    and comes from VITE_SPOTIFY_CLIENT_ID in the git-ignored .env.local.
 *  - Each person connects their OWN Spotify Premium account. Tokens are kept only in this browser:
 *      · Supabase mode: under that person's Supabase user id (`apt222:spotify:user:<id>`),
 *        so they follow the real, authenticated sign-in and are removed on sign-out.
 *      · Demo mode: under "this browser" (`apt222:spotify:browser`), deliberately NOT tied to the
 *        insecure demo name picker (`?as=` / "home as …").
 *  - Access tokens last an hour and are refreshed automatically with the refresh token;
 *    Spotify only asks again when the refresh token stops working (revoked or expired).
 *  - Nothing else from Spotify is stored: no songs, no listening history, no copy of the playlist.
 *
 * Redirect URI = this page's origin + /callback. It must match one registered in the Spotify
 * Developer Dashboard exactly, e.g. http://127.0.0.1:5173/callback (this computer) or
 * https://your-site.vercel.app/callback (your published site).
 */
export const CLIENT_ID = ((import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined) ?? '').trim()

/** streaming + user-read-email + user-read-private are what the Web Playback SDK needs;
 *  the playback scopes let the apartment start the playlist, shuffle and repeat;
 *  the playlist scopes let it read the songs of your (collaborative) playlist. */
const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
].join(' ')

const PENDING = 'apt222:spotify:pending'
const ACCOUNTS = 'https://accounts.spotify.com'
const API = 'https://api.spotify.com/v1'

export const redirectUri = () => `${location.origin}/callback`
/** PKCE needs crypto.subtle and the player needs encrypted media: both only exist on a secure
 *  address (https://…, or http://127.0.0.1 on this computer) */
export const canUseSpotifyHere = () => window.isSecureContext && !!crypto?.subtle

interface Tokens {
  access: string
  refresh: string
  /** ms since epoch */
  expiresAt: number
}

export class SpotifyAuthError extends Error {}

const read = (key: string): Tokens | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as Tokens | null
  } catch {
    return null
  }
}
const write = (key: string, t: Tokens) => localStorage.setItem(key, JSON.stringify(t))

export const ownerKey = (supabaseUserId: string | null, mode: 'demo' | 'supabase') =>
  mode === 'supabase' ? (supabaseUserId ? `apt222:spotify:user:${supabaseUserId}` : null) : 'apt222:spotify:browser'

export const hasTokens = (key: string) => !!read(key)
export const forget = (key: string) => localStorage.removeItem(key)

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
const randomString = (n: number) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => chars[v % chars.length]).join('')
}

/** go to Spotify's own consent page; it comes back to /callback */
export async function startLogin(key: string) {
  const verifier = randomString(64)
  const state = randomString(24)
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
  sessionStorage.setItem(PENDING, JSON.stringify({ verifier, state, key, at: Date.now() }))
  const q = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
    state,
  })
  location.assign(`${ACCOUNTS}/authorize?${q}`)
}

async function tokenRequest(body: Record<string, string>): Promise<Tokens & { refreshGiven: boolean }> {
  const res = await fetch(`${ACCOUNTS}/api/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...body }),
  })
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string }
  if (!res.ok || !j.access_token) throw new SpotifyAuthError(j.error_description || j.error || `Spotify said ${res.status}`)
  return { access: j.access_token, refresh: j.refresh_token ?? '', expiresAt: Date.now() + (j.expires_in ?? 3600) * 1000, refreshGiven: !!j.refresh_token }
}

let callbackOnce: Promise<{ ok: boolean; error?: string } | null> | null = null
/** If this page load is Spotify sending us back, finish the sign-in. Runs once per page load. */
export function finishLoginIfReturning(): Promise<{ ok: boolean; error?: string } | null> {
  callbackOnce ??= (async () => {
    if (location.pathname !== '/callback') return null
    const p = new URLSearchParams(location.search)
    history.replaceState(null, '', '/')
    let pending: { verifier: string; state: string; key: string } | null = null
    try {
      pending = JSON.parse(sessionStorage.getItem(PENDING) ?? 'null')
    } catch {
      /* ignore */
    }
    sessionStorage.removeItem(PENDING)
    if (p.get('error')) return { ok: false, error: p.get('error') === 'access_denied' ? 'Spotify wasn’t connected.' : p.get('error')! }
    if (!pending || pending.state !== p.get('state') || !p.get('code')) return { ok: false, error: 'That sign-in expired. Try connecting again.' }
    try {
      const t = await tokenRequest({ grant_type: 'authorization_code', code: p.get('code')!, redirect_uri: redirectUri(), code_verifier: pending.verifier })
      write(pending.key, { access: t.access, refresh: t.refresh, expiresAt: t.expiresAt })
      return { ok: true }
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  })()
  return callbackOnce
}

const refreshing = new Map<string, Promise<string>>()
/** a valid access token, refreshed when it is about to expire; throws SpotifyAuthError if the
 *  connection is gone (then the person has to connect again) */
export function accessToken(key: string, force = false): Promise<string> {
  const t = read(key)
  if (!t) return Promise.reject(new SpotifyAuthError('Not connected'))
  if (!force && t.expiresAt - Date.now() > 60_000) return Promise.resolve(t.access)
  let p = refreshing.get(key)
  if (!p) {
    p = tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh })
      .then((n) => {
        write(key, { access: n.access, refresh: n.refreshGiven ? n.refresh : t.refresh, expiresAt: n.expiresAt })
        return n.access
      })
      .catch((e) => {
        if (e instanceof SpotifyAuthError) forget(key)
        throw e
      })
      .finally(() => refreshing.delete(key))
    refreshing.set(key, p)
  }
  return p
}

/** Spotify Web API call with automatic refresh-and-retry once on 401 */
export async function api<T = unknown>(key: string, path: string, init: RequestInit = {}): Promise<T | null> {
  const go = async (force: boolean) =>
    fetch(path.startsWith('http') ? path : `${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${await accessToken(key, force)}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
    })
  let res = await go(false)
  if (res.status === 401) res = await go(true)
  if (res.status === 204 || res.status === 202) return null
  const text = await res.text()
  // some player commands answer with a bare snapshot id instead of JSON: that's a success
  let json: (T & { error?: { message?: string } }) | null = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  if (!res.ok) throw new Error(json?.error?.message || `Spotify said ${res.status}`)
  return json
}
