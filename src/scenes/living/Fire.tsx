import { ROOM } from './roomLayout'

/** Animated fireplace flames, logs and floating embers (drawn for the old firebox, shifted by ROOM.fireOffset). */
export function Fire({ reduced }: { reduced: boolean }) {
  return (
    <svg
      className={`layer fire ${reduced ? 'is-reduced' : ''}`}
      viewBox="0 0 1600 900"
      width="1600"
      height="900"
      style={{ transform: `translate(${ROOM.fireOffset.x}px, ${ROOM.fireOffset.y}px)` }}
      aria-hidden
    >
      <defs>
        <radialGradient id="fireCore" cx="0.5" cy="0.85" r="0.75">
          <stop offset="0" stopColor="#fff4c2" />
          <stop offset="0.35" stopColor="#ffc35a" />
          <stop offset="0.75" stopColor="#ff7a2e" />
          <stop offset="1" stopColor="#c23a12" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="flameOuter" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff8a2e" />
          <stop offset="0.7" stopColor="#e2461a" />
          <stop offset="1" stopColor="#a8250c" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="flameInner" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff1b8" />
          <stop offset="0.6" stopColor="#ffc24d" />
          <stop offset="1" stopColor="#ff8a2e" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse className="fire-glow" cx="240" cy="660" rx="200" ry="120" fill="url(#fireCore)" opacity="0.55" filter="url(#bigGlow)" />
      <g>
        {[
          { x: 200, h: 120, w: 38, d: 0 },
          { x: 240, h: 150, w: 46, d: -0.4 },
          { x: 282, h: 110, w: 36, d: -0.8 },
          { x: 222, h: 90, w: 30, d: -1.1 },
          { x: 262, h: 96, w: 30, d: -0.2 },
        ].map((f, i) => (
          <g key={i} className="flame" style={{ animationDelay: `${f.d}s`, transformOrigin: `${f.x}px 672px` }}>
            <path
              d={`M${f.x - f.w} 672 C ${f.x - f.w} ${672 - f.h * 0.5} ${f.x - f.w * 0.2} ${672 - f.h * 0.6} ${f.x} ${672 - f.h} C ${f.x + f.w * 0.3} ${672 - f.h * 0.6} ${f.x + f.w} ${672 - f.h * 0.45} ${f.x + f.w} 672 Z`}
              fill="url(#flameOuter)"
            />
            <path
              d={`M${f.x - f.w * 0.55} 672 C ${f.x - f.w * 0.5} ${672 - f.h * 0.35} ${f.x - f.w * 0.1} ${672 - f.h * 0.4} ${f.x} ${672 - f.h * 0.68} C ${f.x + f.w * 0.15} ${672 - f.h * 0.4} ${f.x + f.w * 0.55} ${672 - f.h * 0.3} ${f.x + f.w * 0.55} 672 Z`}
              fill="url(#flameInner)"
            />
          </g>
        ))}
      </g>
      {/* logs */}
      <g>
        <path d="M150 668 L 330 652 L 334 676 L 154 692 Z" fill="#4a2a16" />
        <ellipse cx="332" cy="664" rx="8" ry="12" fill="#a0703e" />
        <path d="M170 690 L 320 676 L 326 700 L 168 706 Z" fill="#3a2010" />
        <path d="M180 694 L 300 684" stroke="#ff7a2e" strokeWidth="3" opacity="0.8" className="ember-line" />
        <path d="M190 676 L 300 664" stroke="#ffb35a" strokeWidth="2" opacity="0.7" className="ember-line" />
      </g>
      {!reduced &&
        Array.from({ length: 9 }, (_, i) => (
          <circle
            key={i}
            className="ember"
            cx={190 + ((i * 37) % 110)}
            cy={640}
            r={1.6 + (i % 3) * 0.6}
            fill="#ffc35a"
            style={{ animationDelay: `${-i * 0.55}s`, animationDuration: `${3 + (i % 4) * 0.7}s` }}
          />
        ))}
    </svg>
  )
}
