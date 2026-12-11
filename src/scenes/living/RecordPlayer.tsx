/**
 * The record player on the bookshelf (painted in the illustration).
 *
 * Tapping it opens a small pixel "hi-fi" panel: the remote control for the apartment's
 * Spotify player (src/data/SpotifyPlayer.tsx). The panel does NOT own the music: ✕ only hides
 * the panel, the song keeps playing, and tapping the record player again shows it at the
 * current position. Pause is the way to stop the music.
 *
 * Spotify attribution (their rules): cover art shown unaltered with a 4px corner, the Spotify
 * mark next to the song, and links back to the song and the playlist on Spotify.
 */
import { useEffect, useState } from 'react'
import { useMusic, type NowPlaying } from '../../data/SpotifyPlayer'
import { PLAYLIST_URL } from '../../data/music'
import { ROOM } from './roomLayout'

/** the clickable turntable in the painting */
export function RecordPlayerHotspot({ onOpen }: { onOpen: () => void }) {
  const music = useMusic()
  const fresh = music.hasNewSongs
  return (
    <button
      type="button"
      className="hotspot record-player-hotspot"
      style={ROOM.recordPlayer}
      onClick={() => {
        music.markSongsSeen()
        onOpen()
      }}
      aria-label={fresh ? 'Open the record player: a new song was added to the playlist' : 'Open the record player'}
      title="The record player"
    >
      {fresh && (
        <span className="board-prop-new record-player-new" aria-hidden>
          new
        </span>
      )}
    </button>
  )
}

/** Spotify's mark (green), never smaller than 21px */
function SpotifyMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#1ED760"
        d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.52 17.34c-.24.36-.66.48-1.02.24-2.82-1.74-6.36-2.1-10.56-1.14-.42.12-.78-.18-.9-.54-.12-.42.18-.78.54-.9 4.56-1.02 8.52-.6 11.64 1.32.42.18.48.66.3 1.02zm1.44-3.3c-.3.42-.84.6-1.26.3-3.24-1.98-8.16-2.58-11.94-1.38-.48.12-1.02-.12-1.14-.6-.12-.48.12-1.02.6-1.14C9.6 9.9 15 10.56 18.72 12.84c.36.18.54.78.24 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.3c-.6.18-1.2-.18-1.38-.72-.18-.6.18-1.2.72-1.38 4.26-1.26 11.28-1.02 15.72 1.62.54.3.72 1.02.42 1.56-.3.42-1.02.6-1.56.3z"
      />
    </svg>
  )
}

/** tiny pixel glyphs for the keys (7×7) */
const GLYPHS = {
  play: ['1000000', '1100000', '1110000', '1111000', '1110000', '1100000', '1000000'],
  pause: ['1100110', '1100110', '1100110', '1100110', '1100110', '1100110', '1100110'],
  next: ['1000001', '1100001', '1110001', '1111001', '1110001', '1100001', '1000001'],
  prev: ['1000001', '1000011', '1000111', '1001111', '1000111', '1000011', '1000001'],
}
function Glyph({ name }: { name: keyof typeof GLYPHS }) {
  return (
    <svg className="hifi-glyph" viewBox="0 0 7 7" aria-hidden shapeRendering="crispEdges">
      {GLYPHS[name].flatMap((row, y) => [...row].map((c, x) => (c === '1' ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} /> : null)))}
    </svg>
  )
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function Progress({ now }: { now: NowPlaying }) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (now.paused) return
    const id = window.setInterval(() => tick((n) => n + 1), 500)
    return () => window.clearInterval(id)
  }, [now.paused])
  const pos = Math.min(now.duration, now.position + (now.paused ? 0 : Date.now() - now.at))
  return (
    <div className="hifi-progress">
      <span>{mmss(pos)}</span>
      <div className="hifi-bar" role="progressbar" aria-label="Song progress" aria-valuemin={0} aria-valuemax={Math.round(now.duration / 1000)} aria-valuenow={Math.round(pos / 1000)}>
        <i style={{ width: `${now.duration ? (pos / now.duration) * 100 : 0}%` }} />
      </div>
      <span>{mmss(now.duration)}</span>
    </div>
  )
}

export function RecordPlayerPanel({ onClose }: { onClose: () => void }) {
  const m = useMusic()
  const [list, setList] = useState(false)
  const { wake } = m

  // opening the panel (or finishing a sign-in) loads the player and reads the playlist fresh
  useEffect(() => wake(), [wake])

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  const now = m.now
  const ready = m.status === 'ready'
  const onLanHttp = location.protocol === 'http:' && location.hostname !== '127.0.0.1'

  return (
    <section className="hifi-root" aria-label="The record player">
      <div className="hifi">
        <header className="hifi-head">
          <span className={`hifi-lamp ${now && !now.paused ? 'is-on' : ''}`} aria-hidden />
          <span className="hifi-brand">APT 207 · HI-FI</span>
          <button type="button" className="hifi-key-sm" onClick={onClose} aria-label="Close (the music keeps playing)" title="close">
            <span aria-hidden>✕</span>
          </button>
        </header>

        {m.status === 'unconfigured' && <p className="hifi-note">In your own home, this plays your shared Spotify playlist.</p>}

        {m.status === 'insecure' && (
          <p className="hifi-note">
            Spotify only plays on a secure address.
            {onLanHttp && (
              <>
                {' '}
                On this computer: <a href={`http://127.0.0.1:${location.port || 5173}`}>127.0.0.1:{location.port || 5173}</a>
              </>
            )}
          </p>
        )}

        {m.status === 'needsSignIn' && <p className="hifi-note">Sign in to the apartment to connect your Spotify.</p>}

        {m.status === 'disconnected' && (
          <div className="hifi-connect">
            <button type="button" className="hifi-key hifi-key-wide" onClick={m.connect}>
              <SpotifyMark size={22} /> Connect Spotify
            </button>
            <p className="hifi-fine">Your own Premium account, once on this device.</p>
          </div>
        )}

        {(m.status === 'connected' || m.status === 'starting') && <p className="hifi-note">tuning in…</p>}

        {ready && (
          <>
            {now ? (
              <div className="hifi-now">
                <a className="hifi-art" href={now.url} target="_blank" rel="noopener noreferrer" aria-label={`${now.name} on Spotify`}>
                  {now.art ? <img src={now.art} alt={`Cover of ${now.album}`} draggable={false} /> : <span />}
                </a>
                <div className="hifi-meta">
                  <b className="hifi-title">{now.name}</b>
                  <span className="hifi-artist">{now.artists}</span>
                </div>
                <a className="hifi-mark" href={now.url} target="_blank" rel="noopener noreferrer" aria-label="Play on Spotify" title="Play on Spotify">
                  <SpotifyMark />
                </a>
              </div>
            ) : (
              <div className="hifi-now is-idle">
                <div className="hifi-meta">
                  <b className="hifi-title">{m.playlistName ?? 'apt 207'}</b>
                  <span className="hifi-artist">{m.tracks ? `${m.tracks.length} songs` : 'our playlist'}</span>
                </div>
                <a className="hifi-mark" href={PLAYLIST_URL ?? undefined} target="_blank" rel="noopener noreferrer" aria-label="Open the playlist on Spotify" title="Open Spotify">
                  <SpotifyMark />
                </a>
              </div>
            )}
            {now && <Progress now={now} />}
            <div className="hifi-keys">
              <button type="button" className={`hifi-key hifi-toggle ${now?.shuffle ? 'is-on' : ''}`} onClick={m.toggleShuffle} disabled={!now} aria-pressed={!!now?.shuffle} aria-label="Shuffle">
                shuf
              </button>
              <button type="button" className="hifi-key" onClick={m.prev} disabled={!now} aria-label="Previous song">
                <Glyph name="prev" />
              </button>
              <button type="button" className="hifi-key hifi-key-main" onClick={m.toggle} aria-label={now && !now.paused ? 'Pause' : 'Play'}>
                <Glyph name={now && !now.paused ? 'pause' : 'play'} />
              </button>
              <button type="button" className="hifi-key" onClick={m.next} disabled={!now} aria-label="Next song">
                <Glyph name="next" />
              </button>
              <button
                type="button"
                className={`hifi-key hifi-toggle ${now && now.repeat ? 'is-on' : ''}`}
                onClick={m.cycleRepeat}
                disabled={!now}
                aria-label={`Repeat: ${['off', 'playlist', 'this song'][now?.repeat ?? 0]}`}
              >
                {now?.repeat === 2 ? 'rep 1' : 'rep'}
              </button>
            </div>
            {m.tracks && m.tracks.length > 0 && (
              <>
                <button type="button" className="hifi-listtoggle" onClick={() => setList((v) => !v)} aria-expanded={list}>
                  songs {list ? '▴' : '▾'}
                </button>
                {list && (
                  <ol className="hifi-list">
                    {m.tracks.map((t) => (
                      <li key={t.uri}>
                        <button type="button" className={now?.uri === t.uri ? 'is-current' : ''} onClick={() => m.playTrack(t.uri)}>
                          <b>{t.name}</b> <span>{t.artists}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}
          </>
        )}

        {m.error && (
          <p className="hifi-error" role="status">
            {m.error}
          </p>
        )}

        {(ready || m.status === 'error' || m.status === 'connected' || m.status === 'starting') && (
          <footer className="hifi-foot">
            {PLAYLIST_URL && (
              <a href={PLAYLIST_URL} target="_blank" rel="noopener noreferrer">
                open spotify ↗
              </a>
            )}
            <span className="hifi-who">{m.account ?? ''}</span>
            <button type="button" onClick={m.disconnect}>
              disconnect
            </button>
          </footer>
        )}
      </div>
    </section>
  )
}
