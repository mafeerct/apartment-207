/**
 * Optional fine-tuning file: /public/art/layout.json
 *
 * Lets the painted artwork be lined up with the animated layers without
 * touching code or rebuilding. Every key is optional.
 * {
 *   "glows":   [{ "x": 78, "y": 268, "r": 34, "kind": "candle" }, { "x": 700, "y": 300, "r": 12, "kind": "twinkle", "color": "#ffd27a" }],
 *   "letters": { "one": { "x": 664, "y": 352, "string": 48 }, "two": { "x": 856, "y": 420, "string": 58 } }
 * }
 * Coordinates are stage pixels on the 1600 × 900 stage.
 */
import { useEffect, useState } from 'react'
import type { Person } from '../data/types'

export interface Glow {
  x: number
  y: number
  r?: number
  color?: string
  kind?: 'candle' | 'twinkle' | 'lamp'
}
export interface ArtLayout {
  glows?: Glow[]
  letters?: Partial<Record<Person, { x: number; y: number; string?: number }>>
}

let cached: ArtLayout | undefined
let pending: Promise<ArtLayout> | undefined

export function useArtLayout(): ArtLayout {
  const [layout, setLayout] = useState<ArtLayout>(cached ?? {})
  useEffect(() => {
    if (cached) return
    pending ??= fetch('/art/layout.json', { cache: 'no-cache' })
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? (r.json() as Promise<ArtLayout>) : {}))
      .catch(() => ({}))
      .then((l) => (cached = l))
    let alive = true
    void pending.then((l) => alive && setLayout(l))
    return () => {
      alive = false
    }
  }, [])
  return layout
}

/** Flickering light glows painted over the artwork (candles, lanterns, tree lights). */
export function GlowLayer({ glows, reduced }: { glows: Glow[]; reduced: boolean }) {
  if (!glows.length) return null
  return (
    <div className="glow-layer" aria-hidden>
      {glows.map((g, i) => {
        const r = g.r ?? (g.kind === 'twinkle' ? 10 : 30)
        return (
          <span
            key={i}
            className={`glow glow-${g.kind ?? 'candle'} ${reduced ? '' : 'is-live'}`}
            style={{
              left: g.x - r,
              top: g.y - r,
              width: r * 2,
              height: r * 2,
              background: `radial-gradient(circle, ${g.color ?? '#ffd88a'} 0%, transparent 70%)`,
              animationDelay: `${-((i * 0.73) % 3)}s`,
            }}
          />
        )
      })}
    </div>
  )
}
