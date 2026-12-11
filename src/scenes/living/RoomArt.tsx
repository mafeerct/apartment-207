/**
 * the illustration, used exactly as painted. The only change is
 * done live in the browser: the 16 window panes are masked out so the chosen
 * window view (Brooklyn, as painted) shows through.
 */
import { usePainted } from '../../components/PaintedLayer'
import { PANES, ROOM_H, ROOM_W } from './roomLayout'

export const ROOM_ART = 'living/room-base.webp'

const holes = PANES.map((p) => `M${p.x} ${p.y}h${p.w}v${p.h}h${-p.w}z`).join('')
const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ROOM_W} ${ROOM_H}" preserveAspectRatio="none"><path fill-rule="evenodd" d="M0 0h${ROOM_W}v${ROOM_H}H0z${holes}"/></svg>`
const MASK = `url("data:image/svg+xml,${encodeURIComponent(maskSvg)}")`

export function RoomArt() {
  const ok = usePainted(ROOM_ART)
  if (!ok) return <div className="room-missing" aria-hidden />
  return (
    <img
      src={`/art/${ROOM_ART}`}
      alt=""
      aria-hidden
      draggable={false}
      className="painted room-art"
      style={{ position: 'absolute', left: 0, top: 0, width: ROOM_W, height: ROOM_H, maskImage: MASK, WebkitMaskImage: MASK, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' }}
    />
  )
}

/** the painted Brooklyn view, cut from the same illustration, for the window */
export function BrooklynView({ glass }: { glass: { left: number; top: number } }) {
  return (
    <img
      src={`/art/${ROOM_ART}`}
      alt=""
      aria-hidden
      draggable={false}
      className="painted"
      style={{ position: 'absolute', left: -glass.left, top: -glass.top, width: ROOM_W, height: ROOM_H, maxWidth: 'none' }}
    />
  )
}
