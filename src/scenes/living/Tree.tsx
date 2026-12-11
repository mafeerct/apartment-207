/** The Christmas tree with lights, ornaments, bead garlands, star and presents. Stage box: 560..1040 × 80..800 */
import { useMemo } from 'react'

const CX = 240
const TIERS: [number, number, number][] = [
  [40, 190, 74],
  [110, 300, 114],
  [200, 410, 156],
  [290, 520, 192],
  [380, 630, 222],
]

const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function tierPath(top: number, bottom: number, w: number) {
  const n = Math.round(w / 26)
  const seg = (w * 2) / n
  let d = `M${CX} ${top} C ${CX + w * 0.3} ${top + (bottom - top) * 0.45} ${CX + w * 0.8} ${bottom - 30} ${CX + w} ${bottom}`
  for (let i = 0; i < n; i++) {
    const x = CX + w - seg * (i + 1)
    d += ` Q ${x + seg / 2} ${bottom - 18 - (i % 2) * 6} ${x} ${bottom + (i % 3) * 3}`
  }
  d += ` C ${CX - w * 0.8} ${bottom - 30} ${CX - w * 0.3} ${top + (bottom - top) * 0.45} ${CX} ${top} Z`
  return d
}

function widthAt(y: number) {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    const [t, b, w] = TIERS[i]
    if (y >= t && y <= b) return ((y - t) / (b - t)) * w * 0.92
  }
  return 0
}

export function Tree({ box }: { box: { left: number; top: number; width: number; height: number } }) {
  const lights = useMemo(() => {
    const out: { x: number; y: number; c: string; d: number }[] = []
    const colors = ['#ffe3a0', '#ffd27a', '#ffb36b', '#fff1c9', '#ff9a8a']
    for (let i = 0; i < 70; i++) {
      const y = 70 + rnd(i) * 550
      const w = widthAt(y)
      const x = CX + (rnd(i + 99) * 2 - 1) * w * 0.9
      out.push({ x, y, c: colors[i % colors.length], d: rnd(i + 7) * 4 })
    }
    return out
  }, [])
  const ornaments = useMemo(() => {
    const out: { x: number; y: number; r: number; c: string }[] = []
    const colors = ['#8e1f2c', '#c99a45', '#efe2c6', '#8e1f2c', '#2f5a3a', '#b3202f']
    for (let i = 0; i < 26; i++) {
      const y = 110 + rnd(i + 300) * 500
      const w = widthAt(y)
      out.push({ x: CX + (rnd(i + 500) * 2 - 1) * w * 0.85, y, r: 7 + rnd(i + 700) * 5, c: colors[i % colors.length] })
    }
    return out
  }, [])

  return (
    <svg className="tree" viewBox="0 0 480 720" width={box.width} height={box.height} style={{ left: box.left, top: box.top }} aria-hidden>
      <defs>
        <radialGradient id="treeGlow">
          <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffcf7a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="needles" x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor="#2f5c3a" />
          <stop offset="0.5" stopColor="#1f4229" />
          <stop offset="1" stopColor="#11261a" />
        </linearGradient>
        <radialGradient id="ballShine" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </radialGradient>
      </defs>
      <ellipse className="tree-glow" cx={CX} cy="380" rx="300" ry="360" fill="url(#treeGlow)" />
      <ellipse cx={CX} cy="672" rx="230" ry="18" fill="#000" opacity="0.35" />
      <rect x={CX - 18} y="610" width="36" height="60" fill="#4a2a14" />
      {/* stand */}
      <path d={`M${CX - 46} 660 h 92 l -8 22 h -76 z`} fill="#8e1f2c" />
      <path d={`M${CX - 46} 660 h 92`} stroke="#c99a45" strokeWidth="3" />

      {TIERS.map(([t, b, w], i) => (
        <g key={i}>
          <path d={tierPath(t + 6, b + 6, w)} fill="#0c1b12" opacity="0.5" />
          <path d={tierPath(t, b, w)} fill="url(#needles)" filter="url(#paint)" />
          {Array.from({ length: 9 }, (_, k) => {
            const yy = t + ((b - t) * (k + 1)) / 10
            const ww = ((yy - t) / (b - t)) * w
            const x0 = CX - ww * 0.6 + rnd(i * 10 + k) * ww * 0.4
            return <path key={k} d={`M${x0} ${yy} q 12 -6 26 2`} stroke="#4f8a5c" strokeWidth="2" fill="none" opacity="0.5" />
          })}
        </g>
      ))}

      {/* bead garlands */}
      {[
        [150, 70],
        [260, 120],
        [370, 160],
        [480, 196],
        [580, 214],
      ].map(([y, w], i) => (
        <path key={i} d={`M${CX - w} ${y - 30} Q ${CX} ${y + 26} ${CX + w} ${y - 10}`} stroke="#e6c27a" strokeWidth="2.6" strokeDasharray="1 6" strokeLinecap="round" fill="none" />
      ))}

      {ornaments.map((o, i) => (
        <g key={i}>
          <path d={`M${o.x} ${o.y - o.r - 6} v 6`} stroke="#c99a45" strokeWidth="1" />
          <circle cx={o.x} cy={o.y} r={o.r} fill={o.c} />
          <circle cx={o.x} cy={o.y} r={o.r} fill="url(#ballShine)" />
          <rect x={o.x - 2.5} y={o.y - o.r - 2} width="5" height="3" fill="#c99a45" />
        </g>
      ))}

      {lights.map((l, i) => (
        <g key={i} className="bulb" style={{ animationDelay: `${-l.d}s` }}>
          <circle cx={l.x} cy={l.y} r="10" fill={l.c} opacity="0.28" filter="url(#softGlow)" />
          <circle cx={l.x} cy={l.y} r="3" fill={l.c} />
        </g>
      ))}

      {/* star */}
      <g className="tree-star" style={{ transformOrigin: `${CX}px 34px` }}>
        <circle cx={CX} cy="34" r="46" fill="#ffd88a" opacity="0.35" filter="url(#bigGlow)" />
        <path d={`M${CX} 0 l 9 22 h 24 l -19 15 l 7 23 l -21 -14 l -21 14 l 7 -23 l -19 -15 h 24 z`} fill="#e6b54f" />
        <path d={`M${CX} 10 l 5 14 h 14 l -11 9 l 4 13 l -12 -8 l -12 8 l 4 -13 l -11 -9 h 14 z`} fill="#fff2c4" />
      </g>

      {/* presents */}
      <g>
        <g transform="translate(60 610)">
          <rect width="110" height="78" fill="#8e1f2c" />
          <rect x="0" y="0" width="110" height="78" fill="url(#ballShine)" opacity="0.4" />
          <rect x="48" width="14" height="78" fill="#e6b54f" />
          <rect y="30" width="110" height="12" fill="#e6b54f" />
          <path d="M55 0 c -20 -24 -44 -10 -24 2 z M55 0 c 20 -24 44 -10 24 2 z" fill="#e6b54f" />
        </g>
        <g transform="translate(300 600)">
          <rect width="96" height="88" fill="#2f5a3a" />
          <rect width="96" height="88" fill="url(#ballShine)" opacity="0.35" />
          <rect x="40" width="14" height="88" fill="#efe2c6" />
          <path d="M47 0 c -18 -22 -40 -8 -22 2 z M47 0 c 18 -22 40 -8 22 2 z" fill="#efe2c6" />
          {[10, 30, 70, 84].map((x) => (
            <circle key={x} cx={x} cy={20 + (x % 3) * 20} r="3" fill="#efe2c6" opacity="0.6" />
          ))}
        </g>
        <g transform="translate(160 640)">
          <rect width="80" height="56" fill="#efe2c6" />
          <rect width="80" height="56" fill="url(#ballShine)" opacity="0.3" />
          {[8, 24, 40, 56, 72].map((x) => (
            <path key={x} d={`M${x} 0 l -8 56`} stroke="#b3202f" strokeWidth="5" opacity="0.7" />
          ))}
          <rect x="34" width="12" height="56" fill="#2f5a3a" />
          <path d="M40 0 c -14 -18 -32 -6 -18 2 z M40 0 c 14 -18 32 -6 18 2 z" fill="#2f5a3a" />
        </g>
        <g transform="translate(386 650)">
          <rect width="56" height="46" fill="#c99a45" />
          <rect width="56" height="46" fill="url(#ballShine)" opacity="0.35" />
          <rect x="22" width="10" height="46" fill="#8e1f2c" />
          <path d="M27 0 c -10 -14 -24 -4 -14 2 z M27 0 c 10 -14 24 -4 14 2 z" fill="#8e1f2c" />
        </g>
        <g transform="translate(14 660)">
          <rect width="50" height="38" fill="#6d1f2a" />
          <rect x="20" width="9" height="38" fill="#efe2c6" />
        </g>
      </g>
    </svg>
  )
}
