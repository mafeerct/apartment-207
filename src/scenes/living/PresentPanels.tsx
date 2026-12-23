/**
 * The two little cards for the presents under the tree:
 *  - SendPresentPanel (from the stocking on the mantel): pick a wrapping, add a link, a photo and/or a note.
 *  - PresentPanel (tap a present): the sender sees what's inside (and can take it back before
 *    Christmas); the recipient sees who it's from, and what's inside from Christmas morning.
 * The "not before Christmas" rule is enforced by the database, not by this UI.
 */
import { motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useHome } from '../../data/HomeData'
import { GIFT_ARTS, PEOPLE, type GiftArt, type Present } from '../../data/types'
import { CHRISTMAS_TARGET_MS, GREETING, OPENS_LABEL, clockNow } from '../../lib/time'
import { Gift } from './Presents'

function useChristmas() {
  const [yes, setYes] = useState(() => clockNow() >= CHRISTMAS_TARGET_MS)
  useEffect(() => {
    const t = window.setInterval(() => setYes(clockNow() >= CHRISTMAS_TARGET_MS), 30_000)
    return () => window.clearInterval(t)
  }, [])
  return yes
}

function Card({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <motion.div className="avatar-root" role="dialog" aria-modal="true" aria-label={label} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="avatar-backdrop" onClick={onClose} />
      <motion.div className="avatar-card present-card" initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
        <button type="button" className="board-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        {children}
      </motion.div>
    </motion.div>
  )
}

const shortLink = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'the link'
  }
}

function Inside({ inside }: { inside: NonNullable<Present['inside']> }) {
  return (
    <div className="present-inside">
      {inside.photo && <img className="present-photo" src={inside.photo} alt="The photo inside the present" />}
      {inside.note && <p className="present-note">{inside.note}</p>}
      {inside.link && (
        <a className="avatar-btn present-link" href={inside.link} target="_blank" rel="noopener noreferrer">
          open {shortLink(inside.link)} ↗
        </a>
      )}
    </div>
  )
}

export function PresentPanel({ present, onClose }: { present: Present; onClose: () => void }) {
  const home = useHome()
  const christmas = useChristmas()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!home.me) return null
  const mine = present.from === home.me
  const sent = new Date(present.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'long' })

  const takeBack = async () => {
    setBusy(true)
    setError(null)
    try {
      await home.takeBackPresent(present.id)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t take it back.')
      setBusy(false)
    }
  }

  return (
    <Card label={mine ? 'Your present' : 'A present for you'} onClose={onClose}>
      <div className="present-hero">
        <Gift art={present.art} w={86} />
      </div>
      {mine ? (
        <>
          <p className="avatar-title">Your present for {PEOPLE[present.to].name}</p>
          <p className="avatar-text">
            {christmas ? `${PEOPLE[present.to].name} can open it now.` : `${PEOPLE[present.to].name} sees it’s from you, and can open it on ${OPENS_LABEL}.`}
          </p>
          {present.inside && <Inside inside={present.inside} />}
          {error && <p className="postit-error">{error}</p>}
          {!christmas && (
            <button type="button" className="present-takeback" onClick={takeBack} disabled={busy}>
              {busy ? 'taking it back…' : 'take it back'}
            </button>
          )}
        </>
      ) : present.inside ? (
        <>
          <p className="avatar-title">From {PEOPLE[present.from].name}</p>
          <p className="avatar-text">Sent on {sent}. {GREETING.replace(',', '!')}</p>
          <Inside inside={present.inside} />
        </>
      ) : (
        <>
          <p className="avatar-title">From {PEOPLE[present.from].name}</p>
          <p className="avatar-text">
            {PEOPLE[present.from].name} sent you this on {sent}. It opens on {OPENS_LABEL}. No peeking!
          </p>
        </>
      )}
    </Card>
  )
}

export function SendPresentPanel({ onClose }: { onClose: () => void }) {
  const home = useHome()
  const [art, setArt] = useState<GiftArt>(GIFT_ARTS[home.presents.length % GIFT_ARTS.length])
  const [link, setLink] = useState('')
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!photo) return setPreview(null)
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])
  if (!home.me) return null
  const other = PEOPLE[PEOPLE[home.me].other].name
  const ready = !!(link.trim() || note.trim() || photo)

  const send = async () => {
    setBusy(true)
    setError(null)
    try {
      await home.sendPresent({ art, link, note, photo })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The present couldn’t be wrapped. Try again.')
      setBusy(false)
    }
  }

  return (
    <Card label={`Wrap a present for ${other}`} onClose={onClose}>
      <p className="avatar-title">A present for {other}</p>
      <p className="avatar-text">
        Share your present, whatever it is! {other} will see it’s from you and can open it on {OPENS_LABEL}.
      </p>
      <div className="present-wraps" role="radiogroup" aria-label="Wrapping">
        {GIFT_ARTS.map((a) => (
          <button key={a} type="button" role="radio" aria-checked={art === a} className={art === a ? 'is-on' : ''} onClick={() => setArt(a)} aria-label={a}>
            <Gift art={a} w={a.startsWith('bag') ? 34 : 42} />
          </button>
        ))}
      </div>
      <label className="present-field">
        <span>link (optional)</span>
        <input type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" maxLength={600} />
      </label>
      <label className="present-field">
        <span>note</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={600} placeholder={`something for ${other} to read when it opens`} />
      </label>
      {preview && (
        <span className="postit-preview">
          <img src={preview} alt="The photo you're putting inside" />
          <button type="button" onClick={() => setPhoto(null)} aria-label="Remove the photo">
            ✕
          </button>
        </span>
      )}
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
      {error && <p className="postit-error">{error}</p>}
      <div className="present-actions">
        <button type="button" className="avatar-btn is-quiet" onClick={() => fileRef.current?.click()}>
          {photo ? 'other photo' : '+ photo'}
        </button>
        <button type="button" className="avatar-btn" disabled={busy || !ready} onClick={send}>
          {busy ? 'wrapping…' : 'put it under the tree'}
        </button>
      </div>
    </Card>
  )
}
