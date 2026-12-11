/**
 * Motion laid over the painted room, without repainting anything:
 *  - FireFlicker: the painted fire breathes (stepped glow) and sends up pixel embers
 *  - TreeTwinkles: lights that twinkle across the painted tree (living/tree.png)
 * Everything moves in stepped, sprite-like frames.
 */
import { useEffect, useMemo, useState } from 'react'
import { useSound } from '../../lib/audio'
import { ROOM } from './roomLayout'

const rnd = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}
const grid = (v: number) => Math.round(v / 4) * 4

export function FireFlicker({ reduced }: { reduced: boolean }) {
  const f = ROOM.flames
  const embers = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        x: grid(f.width * (0.2 + rnd(i) * 0.6)),
        dur: 1.6 + rnd(i + 20) * 1.6,
        delay: -rnd(i + 40) * 3,
        drift: grid((rnd(i + 60) - 0.5) * 40),
        size: rnd(i + 80) > 0.6 ? 8 : 4,
      })),
    [f.width],
  )
  if (reduced) return null
  return (
    <>
    <div className="fire-reflection" style={ROOM.fireReflection} aria-hidden />
    <div className="fire-flicker" style={f} aria-hidden>
      <div className="fire-breath" />
      <div className="fire-breath fire-breath-2" />
      {embers.map((e, i) => (
        <span
          key={i}
          className="fire-ember"
          style={
            {
              left: e.x,
              width: e.size,
              height: e.size,
              animationDuration: `${e.dur}s`,
              animationDelay: `${e.delay}s`,
              '--drift': `${e.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
    </>
  )
}

/** fairy lights scattered inside the tree's silhouette (a cone, narrow at the top) */
export function TreeTwinkles({ reduced }: { reduced: boolean }) {
  const t = ROOM.tree
  const lights = useMemo(() => {
    const colors = ['#ffe6a8', '#ffd27a', '#ffb36b', '#fff4d6', '#ff9a8a', '#a8d8ff']
    return Array.from({ length: 64 }, (_, i) => {
      const v = 0.12 + rnd(i + 5) * 0.72 // down the tree
      const half = 0.06 + v * 0.42 // cone half-width as a share of the tree box
      const u = 0.5 + (rnd(i + 105) * 2 - 1) * half * 0.85
      return {
        x: grid(t.width * u),
        y: grid(t.height * v),
        c: colors[i % colors.length],
        // every bulb keeps its own slow, uneven rhythm
        dur: 2.4 + rnd(i + 405) * 4.2,
        d: -rnd(i + 205) * 6,
        variant: i % 3,
        s: rnd(i + 305) > 0.75 ? 8 : 4,
      }
    })
  }, [t.width, t.height])
  return (
    <div className="tree-twinkles" style={t} aria-hidden>
      {lights.map((l, i) => (
        <span
          key={i}
          className={reduced ? 'tree-light' : `tree-light is-live tw-${l.variant}`}
          style={{ left: l.x, top: l.y, width: l.s, height: l.s, background: l.c, color: l.c, animationDelay: `${l.d}s`, animationDuration: `${l.dur}s` }}
        />
      ))}
    </div>
  )
}

/** Snow outside the window: three depths of small soft flakes with varied sizes, speeds and drift. */
export function WindowSnow({ width, height }: { width: number; height: number }) {
  const layers = useMemo(
    () =>
      [
        // small, soft flakes: tiny and slow far away, a little bigger and driftier close to the glass
        { n: 60, size: 2, speed: [18, 28], drift: 24, opacity: 0.4, cls: 'far' },
        { n: 36, size: 3, speed: [11, 17], drift: 40, opacity: 0.6, cls: 'mid' },
        { n: 16, size: 4, speed: [8, 12], drift: 60, opacity: 0.8, cls: 'near' },
      ].map((L, li) =>
        Array.from({ length: L.n }, (_, i) => {
          const k = li * 100 + i
          return {
            cls: L.cls,
            left: grid(rnd(k + 1) * width),
            size: L.size * (0.8 + rnd(k + 6) * 0.4),
            dur: L.speed[0] + rnd(k + 2) * (L.speed[1] - L.speed[0]),
            delay: -rnd(k + 3) * L.speed[1],
            sway: grid((rnd(k + 4) - 0.5) * L.drift) || 4,
            wind: grid(L.drift * (0.2 + rnd(k + 5) * 0.4)),
            opacity: L.opacity,
          }
        }),
      ).flat(),
    [width],
  )
  return (
    <div className="window-snow" style={{ width, height }} aria-hidden>
      {layers.map((f, i) => (
        <span
          key={i}
          className={`wsnow wsnow-${f.cls}`}
          style={
            {
              left: f.left,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.dur}s`,
              animationDelay: `${f.delay}s`,
              '--sway': `${f.sway}px`,
              '--wind': `${f.wind}px`,
              '--fall': `${height + 16}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}

export type LampId = keyof typeof ROOM.lamps
const LAMP_KEY = 'apt222:lamps'

/** which painted lamps are switched on (remembered in this browser) */
export function useLamps() {
  const [on, setOn] = useState<Record<LampId, boolean>>(() => {
    try {
      return { lantern: true, table: true, ...JSON.parse(localStorage.getItem(LAMP_KEY) ?? '{}') }
    } catch {
      return { lantern: true, table: true }
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(LAMP_KEY, JSON.stringify(on))
    } catch {
      /* private browsing */
    }
  }, [on])
  return { on, toggle: (id: LampId) => setOn((o) => ({ ...o, [id]: !o[id] })) }
}

/** The lamps: a click switches one off (the painted light fades out along the lamp's own shape) or back on. */
export function Lamps({ on, onToggle, reduced }: { on: Record<LampId, boolean>; onToggle: (id: LampId) => void; reduced: boolean }) {
  const sound = useSound()
  return (
    <>
      {(Object.keys(ROOM.lamps) as LampId[]).map((id) => {
        const L = ROOM.lamps[id]
        const lit = on[id]
        return (
          <div key={id} className="lamp">
            {/* the painting already shows the lamp lit: "off" multiplies its own light away
                (white = untouched), "lit" adds a faint warm breath while it is on */}
            <img className={`lamp-off ${lit ? '' : 'is-off'}`} src={`/art/living/lamps/off-${id}.png`} style={L.light} alt="" aria-hidden draggable={false} />
            <img className={`lamp-lit ${lit && !reduced ? 'is-live' : ''} ${lit ? '' : 'is-off'}`} src={`/art/living/lamps/lit-${id}.png`} style={L.light} alt="" aria-hidden draggable={false} />
            <button
              type="button"
              className="hotspot lamp-hit"
              style={L.hit}
              aria-pressed={lit}
              aria-label={`${lit ? 'Switch off' : 'Switch on'} the ${L.label}`}
              title={L.label}
              onClick={() => {
                sound.play('click')
                onToggle(id)
              }}
            />
          </div>
        )
      })}
    </>
  )
}
