/**
 * The Stage is a fixed-size "canvas" every illustration is drawn on (1600×900 by
 * default; the living room uses the square size of the illustration).
 * It is scaled to the screen like a film camera:
 *  - landscape screens: the scene fills the screen (cover, cropped around a focus point)
 *    or, with fit="contain", shows whole inside a soft backdrop, like a game window
 *  - portrait phones (mode "pan"): the scene keeps a readable size and the visitor
 *    looks around by swiping left/right, with gentle snap points.
 */
import { PX } from '../lib/pixel'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

export const STAGE_W = 1600
export const STAGE_H = 900

export function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    window.visualViewport?.addEventListener('resize', on)
    return () => {
      window.removeEventListener('resize', on)
      window.visualViewport?.removeEventListener('resize', on)
    }
  }, [])
  return vp
}

interface StageInfo {
  scale: number
  panning: boolean
  scrollTo: (x: number) => void
}
const StageCtx = createContext<StageInfo>({ scale: 1, panning: false, scrollTo: () => {} })
export const useStage = () => useContext(StageCtx)

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export interface StageStop {
  x: number
  label: string
}

interface Props {
  mode: 'cover' | 'pan'
  /** stage size in stage pixels */
  width?: number
  height?: number
  /** how a non-panning screen is filled */
  fit?: 'cover' | 'contain'
  /** pan (swipe) when the screen's width/height ratio is below this */
  panBelow?: number
  /** painted behind the stage in screen space (for fit="contain") */
  backdrop?: ReactNode
  focusX?: number
  focusY?: number
  stops?: StageStop[]
  initialStop?: number
  children: ReactNode
  className?: string
  /** Rendered above the stage, in screen space (not scaled). */
  overlay?: ReactNode
}

export function Stage({
  mode,
  width: SW = STAGE_W,
  height: SH = STAGE_H,
  fit = 'cover',
  panBelow = 1.2,
  backdrop,
  focusX = SW / 2,
  focusY = SH / 2,
  stops,
  initialStop = 0,
  children,
  className,
  overlay,
}: Props) {
  const { w, h } = useViewport()
  const scroller = useRef<HTMLDivElement>(null)
  const panning = mode === 'pan' && w / h < panBelow
  const [active, setActive] = useState(initialStop)

  let scale: number
  let left = 0
  let top = 0
  // round the zoom up so one art pixel covers a whole number of screen pixels (crisp pixel art)
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  const crisp = (s: number) => Math.ceil(s * PX * dpr - 0.01) / (PX * dpr)
  const crispDown = (s: number) => Math.max(0.05, Math.floor(s * PX * dpr + 0.01) / (PX * dpr))
  if (panning) {
    // round DOWN so the whole height (the floor, the presents, the cat) always fits on the phone
    scale = crispDown(h / SH)
    top = Math.max(0, Math.round((h - SH * scale) / 2))
  } else if (fit === 'contain') {
    scale = crispDown(Math.min(w / SW, h / SH))
    left = Math.round((w - SW * scale) / 2)
    top = Math.round((h - SH * scale) / 2)
  } else {
    // whole-pixel zoom when it only trims a sliver; otherwise fill exactly (a phone must never lose
    // the top of the room to rounding)
    const exact = Math.max(w / SW, h / SH)
    scale = crisp(exact) / exact < 1.03 ? crisp(exact) : exact
    left = clamp(w / 2 - focusX * scale, w - SW * scale, 0)
    top = clamp(h / 2 - focusY * scale, h - SH * scale, 0)
  }

  const scrollTo = (x: number, smooth = true) => {
    const el = scroller.current
    if (!el) return
    el.scrollTo({ left: x * scale - w / 2, behavior: smooth ? 'smooth' : 'auto' })
  }

  useLayoutEffect(() => {
    if (panning && stops?.length) scrollTo(stops[initialStop].x, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panning, scale])

  const onScroll = () => {
    const el = scroller.current
    if (!el || !stops) return
    const center = (el.scrollLeft + w / 2) / scale
    let best = 0
    stops.forEach((s, i) => {
      if (Math.abs(s.x - center) < Math.abs(stops[best].x - center)) best = i
    })
    setActive(best)
  }

  const canvasStyle: CSSProperties = {
    width: SW,
    height: SH,
    transform: `scale(${scale})`,
    transformOrigin: '0 0',
    position: 'absolute',
    left: panning ? 0 : left,
    top,
  }

  return (
    <StageCtx.Provider value={{ scale, panning, scrollTo }}>
      <div className={`stage-root ${className ?? ''}`}>
        {!panning && fit === 'contain' && backdrop}
        <div
          ref={scroller}
          className={panning ? 'stage-scroller' : 'stage-fixed'}
          onScroll={panning ? onScroll : undefined}
        >
          <div style={{ width: panning ? SW * scale : '100%', height: '100%', position: 'relative' }}>
            {panning &&
              stops?.map((s) => (
                <span key={s.label} className="stage-snap" style={{ left: s.x * scale }} aria-hidden />
              ))}
            <div style={canvasStyle} className="stage-canvas">
              {children}
            </div>
          </div>
        </div>
        {panning && stops && (
          <nav className="stage-nav" aria-label="Look around the room">
            {stops.map((s, i) => (
              <button
                key={s.label}
                className={`stage-nav-dot ${i === active ? 'is-active' : ''}`}
                onClick={() => scrollTo(s.x)}
                aria-label={`Look at the ${s.label}`}
              >
                <span>{s.label}</span>
              </button>
            ))}
          </nav>
        )}
        {overlay}
      </div>
    </StageCtx.Provider>
  )
}
