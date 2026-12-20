/**
 * ExploreStage — the living room's camera, like a 2D game.
 *
 *  - Screens narrower than the painting (phones, portrait tablets): the room is drawn at the
 *    screen's full height and the screen is a camera that slides left/right over it. Swipe to
 *    look around (with a little glide when you let go); it always stops at the room's edges,
 *    so there is never empty space, and the page itself never scrolls.
 *  - Wider screens (desktop): the whole room, as large as the window's height allows.
 *
 * Gestures: a horizontal swipe moves the camera and never counts as a tap, so swiping over an
 * envelope doesn't open it. A tap goes to whatever is under the finger (an object, the cat,
 * or the floor). The camera is not reset by anything else (opening/closing panels, etc.).
 */
import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { PX } from '../lib/pixel'
import { useViewport } from './Stage'

interface Camera {
  /** left edge of the view, in stage px */
  x: MotionValue<number>
  /** how much of the stage is visible horizontally, in stage px */
  viewW: number
  scale: number
  exploring: boolean
  /** true while a finger is dragging the camera */
  dragging: () => boolean
  /** glide so that `x` (stage px) is in the middle of the view */
  centerOn: (x: number, opts?: { instant?: boolean }) => void
  clampX: (left: number) => number
}

const CameraCtx = createContext<Camera | null>(null)
export function useCamera() {
  const c = useContext(CameraCtx)
  if (!c) throw new Error('useCamera outside ExploreStage')
  return c
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** the tallest screen shape (height ÷ width) the room is zoomed to fill */
const MAX_TALL = 1.75
const DRAG_START = 8 // px of horizontal movement before a touch becomes a swipe

export function ExploreStage({
  width: SW,
  height: SH,
  startX,
  children,
}: {
  width: number
  height: number
  /** stage x the camera is centred on at first */
  startX: number
  children: ReactNode
}) {
  const { w, h } = useViewport()
  const dpr = window.devicePixelRatio || 1
  const exploring = w / h < SW / SH
  // fill the height exactly (a whole-pixel zoom when that trims only a sliver). On very tall screens
  // (an iPhone app from the Home Screen has no browser bars) that would zoom in too much, so the room
  // is never drawn taller than a screen 1.75× as tall as it is wide: the rest is a quiet dark wall.
  const roomH = Math.min(h, w * MAX_TALL)
  const exact = exploring ? roomH / SH : Math.min(w / SW, h / SH)
  const crisp = Math.floor(exact * PX * dpr + 0.01) / (PX * dpr)
  const scale = exploring ? exact : crisp > 0 && crisp / exact > 0.97 ? crisp : exact
  const viewW = exploring ? w / scale : SW
  const maxX = Math.max(0, SW - viewW)
  const clampX = useCallback((left: number) => clamp(left, 0, maxX), [maxX])

  const cam = useMotionValue(clampX(startX - viewW / 2))
  const glide = useRef<AnimationPlaybackControls | null>(null)
  const drag = useRef<{ id: number; x0: number; y0: number; cam0: number; on: boolean; samples: { t: number; x: number }[] } | null>(null)
  const swallowClick = useRef(false)
  const root = useRef<HTMLDivElement>(null)

  // keep the camera inside the room when the screen size changes (rotation, browser bars)
  useLayoutEffect(() => {
    cam.set(clampX(exploring ? cam.get() : 0))
  }, [cam, clampX, exploring])

  const centerOn = useCallback(
    (x: number, opts?: { instant?: boolean }) => {
      if (!exploring) return
      glide.current?.stop()
      const to = clampX(x - viewW / 2)
      if (opts?.instant) cam.set(to)
      else glide.current = animate(cam, to, { type: 'spring', stiffness: 60, damping: 18 })
    },
    [cam, clampX, exploring, viewW],
  )

  const onPointerDown = (e: React.PointerEvent) => {
    if (!exploring || !e.isPrimary || e.button > 0) return
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, cam0: cam.get(), on: false, samples: [{ t: e.timeStamp, x: e.clientX }] }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x0
    if (!d.on) {
      if (Math.abs(dx) < DRAG_START || Math.abs(dx) < Math.abs(e.clientY - d.y0)) return
      d.on = true
      glide.current?.stop()
      d.cam0 = cam.get() + dx / scale // no jump at the moment the swipe is recognised
      root.current?.setPointerCapture(e.pointerId)
    }
    cam.set(clampX(d.cam0 - dx / scale))
    d.samples.push({ t: e.timeStamp, x: e.clientX })
    if (d.samples.length > 6) d.samples.shift()
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.on) return
    swallowClick.current = true // the click that follows a swipe must not open or walk anything
    window.setTimeout(() => (swallowClick.current = false), 0)
    const a = d.samples[0]
    const b = d.samples[d.samples.length - 1]
    const v = b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0 // screen px / s
    glide.current = animate(cam, cam.get(), {
      type: 'inertia',
      velocity: -v / scale,
      min: 0,
      max: maxX,
      power: 0.3,
      timeConstant: 260,
      bounceStiffness: 400,
      bounceDamping: 40,
    })
  }

  // keyboard: arrow keys look around too
  useEffect(() => {
    if (!exploring) return
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        glide.current?.stop()
        glide.current = animate(cam, clampX(cam.get() + (e.key === 'ArrowLeft' ? -1 : 1) * viewW * 0.4), { type: 'spring', stiffness: 80, damping: 20 })
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [cam, clampX, exploring, viewW])

  // whole device pixels, so the pixel art never shimmers while the camera glides
  const tx = useTransform(cam, (v) => Math.round(-v * scale * dpr) / dpr)
  const left = exploring ? 0 : Math.round((w - SW * scale) / 2)
  const top = Math.round((h - SH * scale) / 2)

  const api = useMemo<Camera>(
    () => ({ x: cam, viewW, scale, exploring, dragging: () => !!drag.current?.on, centerOn, clampX }),
    [cam, viewW, scale, exploring, centerOn, clampX],
  )

  return (
    <CameraCtx.Provider value={api}>
      <div
        ref={root}
        className={`explore-root ${exploring ? 'is-exploring' : 'is-whole'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          if (swallowClick.current) {
            e.stopPropagation()
            e.preventDefault()
          }
        }}
      >
        <div className="explore-frame" style={{ left, top, width: exploring ? w : SW * scale, height: SH * scale }}>
          <motion.div
            className="stage-canvas"
            style={{ width: SW, height: SH, position: 'absolute', left: 0, top: 0, x: tx, scale, transformOrigin: '0 0' }}
          >
            {children}
          </motion.div>
        </div>
      </div>
    </CameraCtx.Provider>
  )
}
