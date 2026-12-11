/** The post-it board on the mantel: both of you stick notes on it, both of you see all of them.
 *  The other person's new post-its carry a "new" pin until you have opened the board. */
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useHome } from '../../data/HomeData'
import { PEOPLE, type Person } from '../../data/types'
import { useSound } from '../../lib/audio'
import { formatWishDate } from '../../lib/time'
import { ROOM } from './roomLayout'

/** each person has their own post-it colour */
const PAPER: Record<Person, string> = { two: '#f7d96b', one: '#f4a9b8' }

/** a small, stable tilt per note so the board looks hand-pinned */
function tilt(id: string) {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0
  return ((Math.abs(h) % 7) - 3) * 0.8
}

/** the little cork board standing on the mantel (the in-scene object) */
export function BoardProp({ hasNews, onOpen }: { hasNews: boolean; onOpen: () => void }) {
  const sound = useSound()
  const e = ROOM.envelope
  return (
    <motion.button
      type="button"
      className={`board-prop hotspot ${hasNews ? 'has-news' : ''}`}
      style={{ left: e.left, top: e.top - 8, scale: e.scale, originX: 0, originY: 0 }}
      aria-label={`Open the post-it board${hasNews ? ' — there is a new post-it' : ''}`}
      whileHover={{ y: -3 }}
      onClick={() => {
        sound.play('paper')
        onOpen()
      }}
    >
      <svg viewBox="0 0 22 18" width="88" height="72" shapeRendering="crispEdges" aria-hidden>
        {/* frame + cork */}
        <rect x="0" y="0" width="22" height="16" fill="#3b2418" />
        <rect x="1" y="1" width="20" height="14" fill="#a8743f" />
        <rect x="3" y="3" width="1" height="1" fill="#8d5f31" />
        <rect x="15" y="11" width="1" height="1" fill="#8d5f31" />
        <rect x="9" y="12" width="1" height="1" fill="#8d5f31" />
        {/* post-its */}
        <rect x="2" y="2" width="6" height="6" fill={PAPER.two} />
        <rect x="9" y="3" width="6" height="6" fill={PAPER.one} />
        <rect x="14" y="8" width="6" height="6" fill={PAPER.two} />
        <rect x="4" y="8" width="6" height="6" fill="#bfe3c4" />
        {/* scribbles */}
        <rect x="3" y="4" width="4" height="1" fill="#8a6a2a" />
        <rect x="10" y="5" width="4" height="1" fill="#9c4a5a" />
        <rect x="15" y="10" width="4" height="1" fill="#8a6a2a" />
        {/* pins */}
        <rect x="4" y="2" width="1" height="1" fill="#c0303a" />
        <rect x="11" y="3" width="1" height="1" fill="#2f6fb0" />
        <rect x="16" y="8" width="1" height="1" fill="#c0303a" />
        {/* legs */}
        <rect x="3" y="16" width="2" height="2" fill="#3b2418" />
        <rect x="17" y="16" width="2" height="2" fill="#3b2418" />
      </svg>
      {hasNews && <span className="board-prop-new">new</span>}
    </motion.button>
  )
}

export function PostItBoard({ onClose }: { onClose: () => void }) {
  const home = useHome()
  const sound = useSound()
  const reduced = useReducedMotion()
  const me = home.me
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [sent, setSent] = useState<'note' | 'photo' | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!photo) return setPreview(null)
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  // what counted as "new" when the board was opened (so the pins stay visible while it is open)
  const [seenBefore] = useState(() => home.notesSeenAt)

  useEffect(() => {
    home.markNotesSeen()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home.notesForMe.length])

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!me) return null
  // each of you sees only the OTHER's latest note and latest polaroid (2 at most): a new one takes the
  // old one's place. Older ones are kept (never deleted), they just come off the board.
  const notes = [...home.notes]
    .filter((n) => n.from !== me)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((n, i, all) => all.findIndex((m) => !!m.photo === !!n.photo) === i)
  const other = PEOPLE[PEOPLE[me].other].name

  const stick = async () => {
    setBusy(true)
    setError(null)
    try {
      await home.addNote(text, photo)
      setText('')
      setPhoto(null)
      setSent(photo ? 'photo' : 'note')
      sound.play('chime')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The post-it fell off. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.div
      className="board-root"
      role="dialog"
      aria-modal="true"
      aria-label="Our post-it board"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="board-backdrop" onClick={onClose} />
      <motion.div
        className="board"
        initial={reduced ? false : { scale: 0.92, y: 16 }}
        animate={{ scale: 1, y: 0 }}
        exit={reduced ? undefined : { scale: 0.95, y: 10 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      >
        <button ref={closeRef} type="button" className="board-close" onClick={onClose} aria-label="Close the board">
          ✕
        </button>
        <div className="board-scroll">
          <ul className="board-notes">
            <li className="postit postit-new-one" style={{ background: PAPER[me], rotate: '-1deg' }}>
              <span className="postit-pin" aria-hidden />
              {preview && (
                <span className="postit-preview">
                  <img src={preview} alt="The photo you're pinning" />
                  <button type="button" onClick={() => setPhoto(null)} aria-label="Remove the photo">
                    ✕
                  </button>
                </span>
              )}
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={280}
                rows={preview ? 2 : 4}
                placeholder={preview ? 'a caption (optional)' : `write something for ${PEOPLE[PEOPLE[me].other].name}…`}
                aria-label="Write a post-it"
              />
              {error && <p className="postit-error">{error}</p>}
              {sent && !error && <p className="postit-sent">{`${other} sees your new ${sent} now ♥`}</p>}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              <span className="postit-actions">
                <button type="button" className="postit-photo" onClick={() => fileRef.current?.click()}>
                  {photo ? 'other photo' : '+ photo'}
                </button>
                <button type="button" className="postit-stick" disabled={busy || (!text.trim() && !photo)} onClick={stick}>
                  {busy ? 'pinning…' : photo ? 'pin it' : 'stick it'}
                </button>
              </span>
            </li>
            <AnimatePresence initial={false}>
              {notes.map((n) => {
                const isNew = n.from !== me && n.createdAt > seenBefore
                return (
                  <motion.li
                    key={n.id}
                    className={n.photo ? 'postit polaroid' : 'postit'}
                    style={{ background: n.photo ? '#fbf7ee' : PAPER[n.from], rotate: `${tilt(n.id)}deg` }}
                    layout={!reduced}
                    initial={reduced ? false : { opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <span className="postit-pin" aria-hidden />
                    {isNew && <span className="postit-badge">new</span>}
                    {n.photo && <img className="polaroid-photo" src={n.photo} alt={n.body || `A photo from ${PEOPLE[n.from].name}`} loading="lazy" />}
                    {n.body && <p className="postit-body">{n.body}</p>}
                    <p className="postit-who">
                      {PEOPLE[n.from].name} · {formatWishDate(n.createdAt)}
                    </p>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        </div>
      </motion.div>
    </motion.div>
  )
}
