/**
 * The retro clock on the bottom shelf (living/clock.webp) counts down to
 * midnight on 25 December 2026 in your timezone (see lib/time.ts).
 * The digits are real text drawn on the clock's screen. It is the ONLY countdown in the
 * apartment: tapping it shows the same numbers bigger (ClockZoom), then goes away again.
 */
import { ROOM } from './roomLayout'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { CHRISTMAS_TARGET_MS, clockNow, remainingUntil } from '../../lib/time'
import { usePainted } from '../../components/PaintedLayer'

const pad = (n: number) => String(n).padStart(2, '0')

/** the live countdown, recomputed from the real clock each second and whenever the tab wakes up */
function useRemaining() {
  // recomputed from the real clock every tick (never counted down by hand), so a sleeping
  // laptop or a background tab is right again the moment it comes back
  const [now, setNow] = useState(clockNow)
  useEffect(() => {
    let t = 0
    const tick = () => {
      setNow(clockNow())
      // land each tick just after the next whole second
      t = window.setTimeout(tick, 1000 - (clockNow() % 1000) + 15)
    }
    tick()
    const wake = () => document.visibilityState === 'visible' && setNow(clockNow())
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
    }
  }, [])
  return remainingUntil(CHRISTMAS_TARGET_MS, now)
}

const label = (r: ReturnType<typeof remainingUntil>) =>
  r.done ? 'Merry Christmas, my love.' : `${r.days} days, ${r.hours} hours, ${r.minutes} minutes and ${r.seconds} seconds until Christmas`

export function Countdown({ onOpen }: { onOpen: () => void }) {
  const r = useRemaining()
  const c = ROOM.clock
  const painted = usePainted('living/clock.webp')
  const screen = {
    left: c.width * c.screen.left,
    top: c.height * c.screen.top,
    width: c.width * c.screen.width,
    height: c.height * c.screen.height,
  }

  return (
    <button
      type="button"
      className="retro-clock hotspot"
      style={{ left: c.left, top: c.top, width: c.width, height: c.height }}
      onClick={onOpen}
      aria-label={`${label(r)}. Tap to read it bigger.`}
      title="Until Christmas"
    >
      {painted !== false ? <img src="/art/living/clock.webp" alt="" draggable={false} width={c.width} height={c.height} /> : <div className="retro-clock-missing" />}
      <div className="retro-clock-screen" style={screen}>
        {r.done ? (
          <span className="retro-clock-merry">
            Merry Christmas,
            <br />
            my love.
          </span>
        ) : (
          <>
            <span className="retro-clock-days">
              {r.days}
              <small>{r.days === 1 ? 'DAY' : 'DAYS'}</small>
            </span>
            <span className="retro-clock-time">
              {pad(r.hours)}:{pad(r.minutes)}
              <span className="retro-clock-sec">:{pad(r.seconds)}</span>
            </span>
          </>
        )}
      </div>
    </button>
  )
}

/** the clock, read up close: the same live numbers, big. Tap anywhere (or Esc) to put it back. */
export function ClockZoom({ onClose }: { onClose: () => void }) {
  const r = useRemaining()
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <motion.div className="clock-zoom" role="dialog" aria-label="Countdown to Christmas" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="clock-zoom-screen" role="timer" aria-live="off" aria-label={label(r)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 28 }}>
        {r.done ? (
          <span className="clock-zoom-merry">Merry Christmas, my love.</span>
        ) : (
          <>
            <div className="clock-zoom-row">
              {([
                [r.days, r.days === 1 ? 'day' : 'days'],
                [r.hours, 'hrs'],
                [r.minutes, 'min'],
                [r.seconds, 'sec'],
              ] as const).map(([n, u], i) => (
                <span key={u} className="clock-zoom-cell">
                  <b>{i === 0 ? n : pad(n)}</b>
                  <small>{u}</small>
                </span>
              ))}
            </div>
            <span className="clock-zoom-until">until Christmas</span>
          </>
        )}
        <button type="button" className="clock-zoom-close" onClick={onClose} aria-label="Put the clock back">
          ✕
        </button>
      </motion.div>
    </motion.div>
  )
}
