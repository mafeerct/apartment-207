/** Reusable atmospheric layers: falling snow, fairy-light strings, painterly grain. */
import { useMemo } from 'react'

const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280
  return x - Math.floor(x)
}

export function Snowfall({ count = 70, width = 1600, height = 900, className = '' }: { count?: number; width?: number; height?: number; className?: string }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: rand(i + 1) * width,
        size: rand(i + 11) > 0.65 ? 8 : 4, // whole art pixels
        dur: 7 + rand(i + 21) * 9,
        delay: -rand(i + 31) * 16,
        drift: (rand(i + 41) - 0.5) * 80,
        blur: 0,
        opacity: 0.5 + rand(i + 61) * 0.5,
      })),
    [count, width],
  )
  return (
    <div className={`snowfall ${className}`} style={{ width, height }} aria-hidden>
      {flakes.map((f, i) => (
        <span
          key={i}
          style={
            {
              left: f.left,
              width: f.size,
              height: f.size,
              animationDuration: `${f.dur}s`,
              animationDelay: `${f.delay}s`,
              filter: f.blur ? `blur(${f.blur}px)` : undefined,
              opacity: f.opacity,
              '--drift': `${f.drift}px`,
              '--fall': `${height + 40}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}

const BULB_COLORS = ['#ffd27a', '#ff8f6b', '#ffe6a8', '#9fe0a8', '#ffd27a', '#f6a6b8']

/** A drooping string of fairy lights between points, drawn in SVG coordinates. */
export function LightString({ points, sag = 40, bulbs = 12, seed = 1, wire = '#2a1d14' }: { points: [number, number][]; sag?: number; bulbs?: number; seed?: number; wire?: string }) {
  const segs = []
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i]
    const [x2, y2] = points[i + 1]
    const cx = (x1 + x2) / 2
    const cy = Math.max(y1, y2) + sag
    const path = `M${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`
    const dots = Array.from({ length: bulbs }, (_, k) => {
      const t = (k + 0.5) / bulbs
      const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2
      const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2
      return { x, y, c: BULB_COLORS[Math.floor(rand(seed * 100 + i * 17 + k) * BULB_COLORS.length)], d: rand(seed * 7 + i * 13 + k) * 4 }
    })
    segs.push({ path, dots })
  }
  return (
    <g className="light-string">
      {segs.map((s, i) => (
        <g key={i}>
          <path d={s.path} stroke={wire} strokeWidth="1.6" fill="none" />
          {s.dots.map((d, k) => (
            <g key={k} className="bulb" style={{ animationDelay: `${-d.d}s` }}>
              <circle cx={d.x} cy={d.y + 5} r="11" fill={d.c} opacity="0.22" filter="url(#softGlow)" />
              <rect x={d.x - 1.6} y={d.y - 1} width="3.2" height="3.5" fill="#3b2a1c" />
              <ellipse cx={d.x} cy={d.y + 5.5} rx="3.2" ry="4.6" fill={d.c} />
              <ellipse cx={d.x - 1} cy={d.y + 4} rx="1" ry="1.6" fill="#fff8e6" opacity="0.8" />
            </g>
          ))}
        </g>
      ))}
    </g>
  )
}

/** Shared SVG filter definitions (glows, paper grain). Render once per scene. */
export function SharedDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        <filter id="softGlow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <filter id="bigGlow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
        <filter id="paint" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n" />
          <feColorMatrix in="n" type="saturate" values="0" result="g" />
          <feComponentTransfer in="g" result="g2">
            <feFuncA type="linear" slope="0.18" />
          </feComponentTransfer>
          <feComposite in="g2" in2="SourceGraphic" operator="in" result="grain" />
          <feBlend in="SourceGraphic" in2="grain" mode="multiply" />
        </filter>
        <filter id="woodGrain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.25" numOctaves="3" seed="8" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.12  0 0 0 0 0.07  0 0 0 0 0.03  0 0 0 0.55 0" result="tint" />
          <feComposite in="tint" in2="SourceGraphic" operator="in" result="grain" />
          <feBlend in="grain" in2="SourceGraphic" mode="multiply" />
        </filter>
        <filter id="chalk" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
        </filter>
      </defs>
    </svg>
  )
}

/** Film grain + vignette over the whole screen for a hand-painted feel. */
export function Grain() {
  return <div className="grain" aria-hidden />
}
