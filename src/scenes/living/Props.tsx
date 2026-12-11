/** Small interactive props: the framed photo of you two (the post-it board lives in PostItBoard.tsx). */
import { ROOM } from './roomLayout'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useHome } from '../../data/HomeData'
import { useSound } from '../../lib/audio'

/**
 * The couple portrait, leaning on the bottom shelf over the painted art prints.
 * The photo is private: it comes from home.couplePhoto (a short-lived signed link
 * from the private Supabase bucket), never
 * from /public. Without one, an empty frame hangs there: tap it to hang your photo
 * (made smaller in the browser, saved in your own private folder).
 */
export function CouplePortrait() {
  const home = useHome()
  const sound = useSound()
  const [hearts, setHearts] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [viewing, setViewing] = useState(false)
  const p = ROOM.portrait
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [oops, setOops] = useState<string | null>(null)
  const picker = (
    <input
      ref={fileRef}
      type="file"
      accept="image/*"
      hidden
      onChange={async (e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (!f) return
        setBusy(true)
        setOops(null)
        try {
          await home.setCouplePhoto(f)
          setLoaded(false)
          setViewing(false)
          sound.play('chime')
        } catch (err) {
          setOops(err instanceof Error ? err.message : 'That photo did not work. Try another one?')
        } finally {
          setBusy(false)
        }
      }}
    />
  )
  if (!home.couplePhoto)
    return (
      <div className="couple-portrait" style={{ left: p.left, top: p.top, width: p.width, height: p.height }}>
        <button
          type="button"
          className="hotspot couple-portrait-empty"
          aria-label={busy ? 'Hanging your photo…' : 'An empty frame: hang a photo of you two'}
          title={oops ?? undefined}
          disabled={busy || !home.me}
          onClick={() => fileRef.current?.click()}
        >
          <span aria-hidden>{busy ? '…' : '+'}</span>
        </button>
        {picker}
      </div>
    )
  return (
    <div className="couple-portrait" style={{ left: p.left, top: p.top, width: p.width, height: p.height, visibility: loaded ? 'visible' : 'hidden' }}>
      <motion.button
        type="button"
        className="hotspot couple-portrait-button"
        aria-label="Look at the photo of you two"
        whileHover={{ rotate: -1.5, y: -2 }}
        transition={{ duration: 0.2 }}
        onClick={() => {
          sound.play('chime')
          setHearts((h) => h + 1)
          setViewing(true)
        }}
      >
        <img src={home.couplePhoto} alt="" draggable={false} onLoad={() => setLoaded(true)} referrerPolicy="no-referrer" />
      </motion.button>
      <AnimatePresence>
        {hearts > 0 && (
          <motion.span
            key={hearts}
            className="couple-portrait-heart"
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: [0, 1, 1, 0], y: -60 }}
            transition={{ duration: 1.6, ease: 'easeOut' }}
            aria-hidden
          >
            ♥
          </motion.span>
        )}
      </AnimatePresence>
      {createPortal(
        <AnimatePresence>
          {viewing && <PortraitView src={home.couplePhoto} busy={busy} onChange={() => fileRef.current?.click()} onClose={() => setViewing(false)} />}
        </AnimatePresence>,
        document.body,
      )}
      {picker}
    </div>
  )
}

/** the photo, taken off the shelf: bigger, in its wooden frame, with a few hearts floating up */
function PortraitView({ src, busy, onChange, onClose }: { src: string; busy: boolean; onChange: () => void; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <motion.div className="portrait-view app" role="dialog" aria-modal="true" aria-label="you two" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="portrait-view-backdrop" onClick={onClose} />
      <motion.figure
        className="portrait-view-frame"
        initial={{ scale: 0.6, rotate: -4, y: 40 }}
        animate={{ scale: 1, rotate: -1, y: 0 }}
        exit={{ scale: 0.7, opacity: 0, y: 30 }}
        transition={{ type: 'spring', stiffness: 220, damping: 20 }}
        style={{ margin: 0 }}
      >
        <img src={src} alt="you two" draggable={false} referrerPolicy="no-referrer" />
        <div className="portrait-view-hearts" aria-hidden>
          {[8, 30, 62, 84].map((x, i) => (
            <span key={x} style={{ left: `${x}%`, bottom: 40, animationDelay: `${-i * 0.85}s` }}>
              ♥
            </span>
          ))}
        </div>
        <button ref={closeRef} type="button" className="portrait-view-close" onClick={onClose} aria-label="Put the photo back on the shelf">
          ✕
        </button>
        <button type="button" className="portrait-view-change" onClick={onChange} disabled={busy}>
          {busy ? 'hanging…' : 'change photo'}
        </button>
      </motion.figure>
    </motion.div>
  )
}
