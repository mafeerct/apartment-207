/**
 * The music engine of the apartment: ONE official Spotify Web Playback SDK player
 * ("Apartment 207" in Spotify's device list), mounted once at the top of the app.
 *
 * It is separate from the record-player panel: the panel is only a remote control. Closing it,
 * opening letters, petting the cat, switching lamps or swiping the camera never touches the
 * player, so the song keeps playing and the panel reopens at the current position.
 *
 * Source of truth = the shared Spotify playlist (PLAYLIST_URI). The apartment asks Spotify to
 * play that playlist on this device; Spotify then plays the songs one after another itself.
 * The song list is read fresh from Spotify every time the panel opens, so whatever you two
 * change in Spotify shows up here. Nothing is copied or stored.
 *
 * Requirements (Spotify's, not ours): a Spotify Premium account, a secure address
 * (https:// or http://127.0.0.1), and a browser with protected-media (EME) support.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSound } from '../lib/audio'
import { useAuth } from './Auth'
import { PLAYLIST_ID, PLAYLIST_URI } from './music'
import { notifyOther } from './push'
import { api, canUseSpotifyHere, CLIENT_ID, finishLoginIfReturning, forget, hasTokens, accessToken, ownerKey, SpotifyAuthError, startLogin } from './spotify'

// ——— the bits of the SDK we use ———
interface SdkImage { url: string; width?: number | null }
interface SdkTrack { uri: string; id: string | null; name: string; duration_ms: number; artists: { name: string }[]; album: { name: string; uri: string; images: SdkImage[] } }
interface SdkState {
  paused: boolean
  position: number
  duration: number
  shuffle: boolean
  repeat_mode: 0 | 1 | 2
  context: { uri: string | null }
  track_window: { current_track: SdkTrack | null }
}
interface SdkPlayer {
  connect(): Promise<boolean>
  disconnect(): void
  addListener(ev: string, cb: (x: never) => void): void
  togglePlay(): Promise<void>
  nextTrack(): Promise<void>
  previousTrack(): Promise<void>
  activateElement(): Promise<void>
  getCurrentState(): Promise<SdkState | null>
}
declare global {
  interface Window {
    Spotify?: { Player: new (o: { name: string; getOAuthToken: (cb: (t: string) => void) => void; volume?: number }) => SdkPlayer }
    onSpotifyWebPlaybackSDKReady?: () => void
  }
}

let sdkLoading: Promise<void> | null = null
function loadSdk() {
  sdkLoading ??= new Promise<void>((resolve, reject) => {
    if (window.Spotify) return resolve()
    window.onSpotifyWebPlaybackSDKReady = () => resolve()
    const s = document.createElement('script')
    s.src = 'https://sdk.scdn.co/spotify-player.js'
    s.async = true
    s.onerror = () => {
      sdkLoading = null
      reject(new Error('Couldn’t reach Spotify. Check the internet and try again.'))
    }
    document.head.appendChild(s)
  })
  return sdkLoading
}

export type MusicStatus = 'unconfigured' | 'insecure' | 'needsSignIn' | 'disconnected' | 'connected' | 'starting' | 'ready' | 'error'
export interface Track { uri: string; name: string; artists: string; duration: number }
export interface NowPlaying {
  uri: string
  name: string
  artists: string
  album: string
  art: string | null
  /** link back to the song on Spotify (required attribution) */
  url: string
  duration: number
  position: number
  /** when `position` was measured (ms since epoch) */
  at: number
  paused: boolean
  shuffle: boolean
  repeat: 0 | 1 | 2
}
interface MusicApi {
  status: MusicStatus
  error: string | null
  account: string | null
  now: NowPlaying | null
  /** null while unknown or when Spotify doesn't share the list with this account */
  tracks: Track[] | null
  playlistName: string | null
  /** the panel was opened: make sure the player is loaded (never starts music by itself) */
  wake: () => void
  connect: () => void
  disconnect: () => void
  playTrack: (uri?: string) => void
  toggle: () => void
  next: () => void
  prev: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  refreshPlaylist: () => void
  /** the other person added a song to the playlist since you last opened the record player */
  hasNewSongs: boolean
  /** the record player was opened: the new songs count as seen */
  markSongsSeen: () => void
  /** Spotify just sent us back after a sign-in (the panel opens by itself) */
  justReturned: boolean
}

const Ctx = createContext<MusicApi | null>(null)
export const useMusic = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useMusic must be used inside SpotifyPlayerProvider')
  return v
}

const trackUrl = (uri: string) => `https://open.spotify.com/track/${uri.split(':').pop()}`
const pickArt = (imgs: SdkImage[]) => [...imgs].sort((a, b) => (a.width ?? 0) - (b.width ?? 0)).find((i) => (i.width ?? 300) >= 200)?.url ?? imgs[0]?.url ?? null

export function SpotifyPlayerProvider({ children }: { children: ReactNode }) {
  const { mode, userId } = useAuth()
  const sound = useSound()
  const key = ownerKey(userId, mode)
  const keyRef = useRef(key)
  keyRef.current = key

  const base: MusicStatus = !CLIENT_ID || !PLAYLIST_ID ? 'unconfigured' : !canUseSpotifyHere() ? 'insecure' : !key ? 'needsSignIn' : 'disconnected'
  const [status, setStatus] = useState<MusicStatus>(() => (base === 'disconnected' && key && hasTokens(key) ? 'connected' : base))
  const [error, setError] = useState<string | null>(null)
  const [account, setAccount] = useState<string | null>(null)
  const [now, setNow] = useState<NowPlaying | null>(null)
  const [tracks, setTracks] = useState<Track[] | null>(null)
  const [playlistName, setPlaylistName] = useState<string | null>(null)
  const [newestFromOther, setNewestFromOther] = useState<string | null>(null)
  const [songsSeenAt, setSongsSeenAt] = useState<string | null>(null)
  const myId = useRef<string | null>(null)
  const [justReturned, setJustReturned] = useState(() => location.pathname === '/callback')
  const player = useRef<SdkPlayer | null>(null)
  const deviceId = useRef<string | null>(null)
  /** only one player is ever created, even if the panel asks twice at once */
  const startingRef = useRef(false)

  // the person (or the browser) changed: start again from what is stored for them
  useEffect(() => {
    player.current?.disconnect()
    player.current = null
    deviceId.current = null
    setNow(null)
    setAccount(null)
    setStatus(base === 'disconnected' && key && hasTokens(key) ? 'connected' : base)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, base])

  // never leave an orphaned player behind (e.g. when the dev server swaps this file)
  useEffect(
    () => () => {
      player.current?.disconnect()
      player.current = null
    },
    [],
  )

  // coming back from Spotify's consent page
  useEffect(() => {
    void finishLoginIfReturning().then((r) => {
      if (!r) return
      setJustReturned(true)
      const k = keyRef.current
      if (r.ok && k && hasTokens(k)) {
        setError(null)
        setStatus('connected')
      } else setError(r.error ?? 'Spotify wasn’t connected.')
    })
  }, [])

  // room sounds go quiet while a song plays (Spotify's audio may not be mixed with other audio)
  const playing = !!now && !now.paused
  useEffect(() => sound.setMusicPlaying(playing), [playing, sound])

  const lost = useCallback((msg: string) => {
    const k = keyRef.current
    if (k) forget(k)
    player.current?.disconnect()
    player.current = null
    deviceId.current = null
    setNow(null)
    setStatus('disconnected')
    setError(msg)
  }, [])

  const run = useCallback(
    (p: Promise<unknown>) =>
      p.catch((e: Error) => {
        if (e instanceof SpotifyAuthError) lost('Spotify needs you to connect again.')
        else setError(e.message)
      }),
    [lost],
  )

  const start = useCallback(async () => {
    const k = keyRef.current
    if (!k || player.current || startingRef.current) return
    startingRef.current = true
    setStatus('starting')
    setError(null)
    try {
      const me = await api<{ display_name?: string; id?: string }>(k, '/me')
      setAccount(me?.display_name || me?.id || null)
      await loadSdk()
      if (keyRef.current !== k) return
      const p = new window.Spotify!.Player({
        name: 'Apartment 207',
        volume: 0.8,
        getOAuthToken: (cb) => {
          accessToken(k)
            .then(cb)
            .catch(() => lost('Spotify needs you to connect again.'))
        },
      })
      player.current = p
      p.addListener('ready', (({ device_id }: { device_id: string }) => {
        deviceId.current = device_id
        setStatus('ready')
      }) as (x: never) => void)
      p.addListener('not_ready', (() => {
        deviceId.current = null
      }) as (x: never) => void)
      p.addListener('player_state_changed', ((s: SdkState | null) => {
        const t = s?.track_window.current_track
        if (!s || !t) return setNow(null)
        setNow({
          uri: t.uri,
          name: t.name,
          artists: t.artists.map((a) => a.name).join(', '),
          album: t.album.name,
          art: pickArt(t.album.images),
          url: trackUrl(t.uri),
          duration: s.duration,
          position: s.position,
          at: Date.now(),
          paused: s.paused,
          shuffle: s.shuffle,
          repeat: s.repeat_mode,
        })
      }) as (x: never) => void)
      p.addListener('initialization_error', (() => {
        setStatus('error')
        setError('This browser can’t play Spotify here (it needs protected-media support).')
      }) as (x: never) => void)
      p.addListener('authentication_error', (() => lost('Spotify needs you to connect again.')) as (x: never) => void)
      p.addListener('account_error', (() => {
        setStatus('error')
        setError('Full songs here need Spotify Premium on the connected account.')
      }) as (x: never) => void)
      p.addListener('playback_error', (({ message }: { message: string }) => setError(message || 'Spotify couldn’t play that.')) as (x: never) => void)
      p.addListener('autoplay_failed', (() => setError('Tap play once more to start the music.')) as (x: never) => void)
      const ok = await p.connect()
      if (!ok) {
        setStatus('error')
        setError('Couldn’t start the player. Try again in a moment.')
      }
    } catch (e) {
      if (e instanceof SpotifyAuthError) lost('Spotify needs you to connect again.')
      else {
        player.current = null
        setStatus('connected')
        setError((e as Error).message)
      }
    } finally {
      startingRef.current = false
    }
  }, [lost])

  // ─── "new" on the record player: when did the OTHER person last add a song? ─────────
  // Reads only the playlist's add dates and who added each song (Spotify Web API), with this
  // browser's own Spotify connection. The "seen" moment is remembered per Spotify connection.
  const seenKey = key ? `apt222:music:seen:${key}` : null
  useEffect(() => {
    setSongsSeenAt(seenKey ? localStorage.getItem(seenKey) : null)
    setNewestFromOther(null)
  }, [seenKey])
  const checkNewSongs = useCallback(async () => {
    const k = keyRef.current
    if (!k || !PLAYLIST_ID || !hasTokens(k)) return
    try {
      if (!myId.current) myId.current = (await api<{ id?: string }>(k, '/me').catch(() => null))?.id ?? null
      const head = await api<{ total?: number }>(k, `/playlists/${PLAYLIST_ID}/items?limit=1&fields=total`)
      const total = head?.total ?? 0
      if (!total) return
      // new songs are added at the end: the last 50 are enough
      const page = await api<{ items?: { added_at?: string; added_by?: { id?: string } | null }[] }>(
        k,
        `/playlists/${PLAYLIST_ID}/items?limit=50&offset=${Math.max(0, total - 50)}&fields=items(added_at,added_by(id))`,
      )
      const newest = (page?.items ?? [])
        .filter((it) => it.added_at && it.added_by?.id && it.added_by.id !== myId.current)
        .map((it) => it.added_at as string)
        .sort()
        .pop()
      // a song I added (in Spotify) since last time → let the other person know (once; first check = baseline)
      const mine = (page?.items ?? [])
        .filter((it) => it.added_at && it.added_by?.id === myId.current)
        .map((it) => it.added_at as string)
        .sort()
        .pop()
      if (mine && seenKey) {
        const told = localStorage.getItem(`${seenKey}:told`)
        if (told && mine > told) notifyOther('song', { at: mine })
        if (!told || mine > told) localStorage.setItem(`${seenKey}:told`, mine)
      }
      if (!newest) return
      setNewestFromOther(newest)
      // the very first check only sets the starting point (old songs aren't "new")
      if (seenKey && !localStorage.getItem(seenKey)) {
        localStorage.setItem(seenKey, newest)
        setSongsSeenAt(newest)
      }
    } catch {
      /* offline or Spotify busy: try again later */
    }
  }, [seenKey])
  useEffect(() => {
    if (!(status === 'connected' || status === 'starting' || status === 'ready')) return
    void checkNewSongs()
    const t = window.setInterval(() => void checkNewSongs(), 2 * 60_000)
    const onFocus = () => void checkNewSongs()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(t)
      window.removeEventListener('focus', onFocus)
    }
  }, [status, checkNewSongs])
  const hasNewSongs = !!newestFromOther && !!songsSeenAt && newestFromOther > songsSeenAt
  const markSongsSeen = useCallback(() => {
    if (!seenKey || !newestFromOther) return
    localStorage.setItem(seenKey, newestFromOther)
    setSongsSeenAt(newestFromOther)
  }, [seenKey, newestFromOther])

  const refreshPlaylist = useCallback(() => {
    const k = keyRef.current
    if (!k || !PLAYLIST_ID) return
    void (async () => {
      try {
        const meta = await api<{ name?: string }>(k, `/playlists/${PLAYLIST_ID}?fields=name`).catch(() => null)
        if (meta?.name) setPlaylistName(meta.name)
        const all: Track[] = []
        let url: string | null = `/playlists/${PLAYLIST_ID}/items?limit=50`
        while (url && all.length < 500) {
          type Item = { uri?: string; name?: string; duration_ms?: number; is_local?: boolean; artists?: { name: string }[]; type?: string }
          const page: { items?: { item?: Item | null; track?: Item | null }[]; next?: string | null } | null = await api(k, url)
          for (const it of page?.items ?? []) {
            const t = it.item ?? it.track
            if (!t?.uri || t.is_local || !t.uri.startsWith('spotify:track:')) continue
            all.push({ uri: t.uri, name: t.name ?? '', artists: (t.artists ?? []).map((a) => a.name).join(', '), duration: t.duration_ms ?? 0 })
          }
          url = page?.next ?? null
        }
        setTracks(all)
      } catch (e) {
        if (e instanceof SpotifyAuthError) lost('Spotify needs you to connect again.')
        else setTracks(null)
      }
    })()
  }, [lost])

  const wake = useCallback(() => {
    if (status === 'connected') void start()
    if (status === 'connected' || status === 'starting' || status === 'ready') refreshPlaylist()
  }, [status, start, refreshPlaylist])

  const connect = useCallback(() => {
    const k = keyRef.current
    if (!k) return
    setError(null)
    void startLogin(k)
  }, [])

  const disconnect = useCallback(() => {
    const k = keyRef.current
    player.current?.disconnect()
    player.current = null
    deviceId.current = null
    if (k) forget(k)
    setNow(null)
    setAccount(null)
    setTracks(null)
    setError(null)
    setStatus('disconnected')
  }, [])

  /** start the playlist on this device (at a song, or wherever Spotify's shuffle starts) */
  const playTrack = useCallback(
    (uri?: string) => {
      const k = keyRef.current
      const p = player.current
      if (!k || !p || !deviceId.current || !PLAYLIST_URI) return setError('The record player is still warming up…')
      void p.activateElement() // must happen inside the tap (iPhone/Safari)
      setError(null)
      void run(api(k, `/me/player/play?device_id=${deviceId.current}`, { method: 'PUT', body: JSON.stringify({ context_uri: PLAYLIST_URI, ...(uri ? { offset: { uri } } : {}) }) }))
    },
    [run],
  )

  const toggle = useCallback(() => {
    const p = player.current
    if (!p) return
    if (!now) return playTrack()
    void p.activateElement()
    void run(p.togglePlay())
  }, [now, playTrack, run])

  const next = useCallback(() => void (player.current && run(player.current.nextTrack())), [run])
  const prev = useCallback(() => void (player.current && run(player.current.previousTrack())), [run])
  const toggleShuffle = useCallback(() => {
    const k = keyRef.current
    if (!k || !now || !deviceId.current) return
    void run(api(k, `/me/player/shuffle?state=${!now.shuffle}&device_id=${deviceId.current}`, { method: 'PUT' }))
  }, [now, run])
  const cycleRepeat = useCallback(() => {
    const k = keyRef.current
    if (!k || !now || !deviceId.current) return
    const nextMode = (['context', 'track', 'off'] as const)[now.repeat]
    void run(api(k, `/me/player/repeat?state=${nextMode}&device_id=${deviceId.current}`, { method: 'PUT' }))
  }, [now, run])

  const value = useMemo<MusicApi>(
    () => ({ status, error, account, now, tracks, playlistName, wake, connect, disconnect, playTrack, toggle, next, prev, toggleShuffle, cycleRepeat, refreshPlaylist, hasNewSongs, markSongsSeen, justReturned }),
    [status, error, account, now, tracks, playlistName, wake, connect, disconnect, playTrack, toggle, next, prev, toggleShuffle, cycleRepeat, refreshPlaylist, hasNewSongs, markSongsSeen, justReturned],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
