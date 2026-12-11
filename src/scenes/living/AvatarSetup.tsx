/**
 * Onboarding: each person picks a photo of themselves once. It is cropped to a small square
 * (256×256, made right here in the browser); only that small copy is saved, the original photo
 * never leaves the device. The other person sees it in the "… is home" tag.
 */
import { motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useHome } from '../../data/HomeData'
import { PEOPLE, type Person } from '../../data/types'

/** size of the saved portrait (a real photo, just small) */
export const AVATAR_PX = 256
const LATER_KEY = (p: Person) => `apt222:avatarLater:${p}`

export function avatarPostponed(p: Person) {
  try {
    return !!localStorage.getItem(LATER_KEY(p))
  } catch {
    return false
  }
}

/** draw the chosen crop into the square canvas */
function paint(canvas: HTMLCanvasElement, img: HTMLImageElement, zoom: number, ox: number, oy: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const side = Math.min(img.naturalWidth, img.naturalHeight) / zoom
  const maxX = (img.naturalWidth - side) / 2
  const maxY = (img.naturalHeight - side) / 2
  const sx = img.naturalWidth / 2 - side / 2 + Math.max(-1, Math.min(1, ox)) * maxX
  const sy = img.naturalHeight / 2 - side / 2 + Math.max(-1, Math.min(1, oy)) * maxY
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.clearRect(0, 0, AVATAR_PX, AVATAR_PX)
  ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_PX, AVATAR_PX)
}

export function AvatarSetup({ onDone }: { onDone: () => void }) {
  const home = useHome()
  const me = home.me
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1.4)
  const [off, setOff] = useState({ x: 0, y: -0.3 })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)

  useEffect(() => {
    if (img && canvas.current) paint(canvas.current, img, zoom, off.x, off.y)
  }, [img, zoom, off])

  const later = useCallback(() => {
    if (me)
      try {
        localStorage.setItem(LATER_KEY(me), '1')
      } catch {
        /* private browsing */
      }
    onDone()
  }, [me, onDone])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && later()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [later])

  if (!me) return null
  const other = PEOPLE[PEOPLE[me].other].name
  const current = home.avatars[me]

  const pick = (file: File | undefined) => {
    if (!file) return
    setError(null)
    const url = URL.createObjectURL(file)
    const i = new Image()
    i.onload = () => {
      setImg(i)
      setZoom(1.4)
      setOff({ x: 0, y: -0.3 })
    }
    i.onerror = () => setError('That file isn’t a photo I can read. Try a JPG or PNG.')
    i.src = url
  }

  const save = () => {
    const c = canvas.current
    if (!c) return
    setBusy(true)
    setError(null)
    c.toBlob(async (blob) => {
      try {
        if (!blob) throw new Error('Couldn’t make the portrait. Try another photo.')
        await home.setAvatar(blob)
        onDone()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Couldn’t save it. Try again.')
      } finally {
        setBusy(false)
      }
    }, 'image/jpeg', 0.86)
  }

  // drag the preview to move the crop
  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as Element).setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const k = 2 / 160 / zoom
    setOff({ x: Math.max(-1, Math.min(1, d.ox - (e.clientX - d.x) * k)), y: Math.max(-1, Math.min(1, d.oy - (e.clientY - d.y) * k)) })
  }

  return (
    <motion.div className="avatar-root" role="dialog" aria-modal="true" aria-label="Your portrait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="avatar-backdrop" onClick={later} />
      <motion.div className="avatar-card" initial={{ y: 20, scale: 0.95 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
        <p className="avatar-title">Welcome home, {PEOPLE[me].name}!</p>
        <p className="avatar-text">
          Pick a photo of yourself. It becomes your little portrait, and {other} sees it whenever you’re home.
        </p>

        <div className="avatar-stage">
          {img ? (
            <canvas
              ref={canvas}
              width={AVATAR_PX}
              height={AVATAR_PX}
              className="avatar-canvas"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => (drag.current = null)}
              aria-label="Your portrait: drag to move it"
            />
          ) : current ? (
            <img src={current} alt="Your current portrait" className="avatar-canvas" />
          ) : (
            <button type="button" className="avatar-empty" onClick={() => fileRef.current?.click()}>
              + photo
            </button>
          )}
        </div>

        {img && (
          <label className="avatar-zoom">
            <span>zoom</span>
            <input type="range" min={1} max={4} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
        )}
        {img && <p className="avatar-hint">drag the picture to centre your face</p>}
        {error && <p className="avatar-error">{error}</p>}

        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <div className="avatar-actions">
          <button type="button" className="avatar-btn is-quiet" onClick={later}>
            {current ? 'close' : 'later'}
          </button>
          <button type="button" className="avatar-btn is-quiet" onClick={() => fileRef.current?.click()}>
            {img || current ? 'other photo' : 'choose photo'}
          </button>
          {img && (
            <button type="button" className="avatar-btn" disabled={busy} onClick={save}>
              {busy ? 'saving…' : 'save'}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
