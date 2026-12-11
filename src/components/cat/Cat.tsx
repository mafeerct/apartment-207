/**
 * The little cat — a layered SVG character.
 * Separate layers (tail, legs, body, head, eyes, ears) are animated
 * independently so the cat can sit, walk, stretch, sleep, blink and react.
 */
import { motion, AnimatePresence } from 'motion/react'
import { catSpritesSettled, SpriteCanvas, useCatSprites } from './catSprites'
import { useId, useState, type CSSProperties } from 'react'

/**
 * sitFront = sitting, looking at the viewer · standFront = standing, three-quarter view ·
 * back = seen from behind (walking through a door) · lie = lying down, awake.
 * Without sprites the SVG cat draws these as its nearest pose.
 */
export type CatPose =
  | 'sit'
  | 'sitFront'
  | 'stand'
  | 'standFront'
  | 'walk'
  | 'stretch'
  | 'sleep'
  | 'lie'
  | 'back'
  | 'backWalk'
  | 'dance'
  | 'danceStand'
  | 'danceStep'
const SVG_POSE: Record<CatPose, 'sit' | 'stand' | 'walk' | 'stretch' | 'sleep'> = {
  sit: 'sit',
  sitFront: 'sit',
  back: 'sit',
  stand: 'stand',
  standFront: 'stand',
  walk: 'walk',
  stretch: 'stretch',
  sleep: 'sleep',
  lie: 'sleep',
  backWalk: 'sit',
  dance: 'sit',
  danceStand: 'stand',
  danceStep: 'stand',
}

interface Props {
  pose: CatPose
  facing?: 'left' | 'right'
  /** width in stage pixels */
  size?: number
  onPet?: () => void
  label?: string
  reduced?: boolean
  style?: CSSProperties
  className?: string
}

const FUR = '#141017'
const FUR_FAR = '#0c090e'

function Head({ x, y, eyes, closed, ids, tilt = 0 }: { x: number; y: number; eyes: string; closed?: boolean; ids: Ids; tilt?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <g className="cat-ear cat-ear-l" style={{ transformOrigin: '-12px -12px' }}>
        <path d="M-18 -8 L -21 -36 L -3 -20 Z" fill={FUR} />
        <path d="M-15.5 -12 L -17.5 -29 L -7 -19 Z" fill="#3d2531" />
      </g>
      <g className="cat-ear cat-ear-r" style={{ transformOrigin: '12px -14px' }}>
        <path d="M5 -20 L 21 -38 L 21 -8 Z" fill={FUR} />
        <path d="M9 -19 L 18.5 -31 L 18.5 -12 Z" fill="#3d2531" />
      </g>
      <path d="M-22 4 C -24 -12 -14 -22 0 -22 C 14 -22 24 -12 22 4 C 21 16 12 22 0 22 C -12 22 -21 16 -22 4 Z" fill={`url(#${ids.head})`} />
      {/* warm rim light from the fire */}
      <path d="M-21 0 C -21 -12 -13 -20 -2 -21" stroke="#f0a35e" strokeOpacity="0.35" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {closed ? (
        <g stroke="#6d5a4a" strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M-13 1 Q -8.5 4.5 -4 1" />
          <path d="M5 1 Q 9.5 4.5 14 1" />
        </g>
      ) : (
        <g className={eyes}>
          <ellipse cx="-8.5" cy="0" rx="5.4" ry="4.6" fill={`url(#${ids.eye})`} />
          <ellipse cx="9.5" cy="0" rx="5.4" ry="4.6" fill={`url(#${ids.eye})`} />
          <ellipse cx="-8" cy="0" rx="1.5" ry="3.8" fill="#070707" />
          <ellipse cx="10" cy="0" rx="1.5" ry="3.8" fill="#070707" />
          <circle cx="-9.8" cy="-1.8" r="1.1" fill="#fff8e0" />
          <circle cx="8.2" cy="-1.8" r="1.1" fill="#fff8e0" />
        </g>
      )}
      <path d="M-1.2 8 L 3.2 8 L 1 10.6 Z" fill="#6b4651" />
      <path d="M1 10.6 Q 1 13 -2 13.5 M1 10.6 Q 1 13 4 13.5" stroke="#3a2a30" strokeWidth="0.8" fill="none" />
      <g stroke="#d9cfc2" strokeOpacity="0.45" strokeWidth="0.6" strokeLinecap="round">
        <path d="M-5 10 L -30 6" />
        <path d="M-5 11.5 L -30 13" />
        <path d="M7 10 L 32 6" />
        <path d="M7 11.5 L 32 13" />
      </g>
    </g>
  )
}

interface Ids {
  body: string
  head: string
  eye: string
}

function Collar({ x, y, r = 0 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <path d="M-14 -2 Q 0 5 14 -2" stroke="#8e1f2c" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <circle cx="0" cy="4.6" r="3.2" fill="#e6b54f" />
      <circle cx="-0.9" cy="3.6" r="1" fill="#fff1bf" />
    </g>
  )
}

function Leg({ hipX, hipY, len, far, cls, delay }: { hipX: number; hipY: number; len: number; far?: boolean; cls?: string; delay?: number }) {
  const fill = far ? FUR_FAR : FUR
  return (
    <g className={cls} style={{ transformOrigin: `${hipX}px ${hipY}px`, animationDelay: delay ? `${delay}s` : undefined }}>
      <path
        d={`M${hipX - 6} ${hipY} C ${hipX - 6} ${hipY + len * 0.5} ${hipX - 4.5} ${hipY + len * 0.8} ${hipX - 4.5} ${hipY + len}
            Q ${hipX + 1} ${hipY + len + 3.5} ${hipX + 6} ${hipY + len}
            C ${hipX + 5} ${hipY + len * 0.7} ${hipX + 6} ${hipY + len * 0.4} ${hipX + 6} ${hipY} Z`}
        fill={fill}
      />
    </g>
  )
}

const SIT_TAIL = [
  'M60 130 C 36 134 18 128 16 112 C 15 104 20 98 26 100',
  'M60 130 C 36 134 16 126 18 108 C 19 98 28 94 32 98',
  'M60 130 C 36 134 18 128 16 112 C 15 104 20 98 26 100',
  'M60 130 C 36 134 22 132 13 118 C 8 108 12 100 18 100',
  'M60 130 C 36 134 18 128 16 112 C 15 104 20 98 26 100',
]
const STAND_TAIL = [
  'M40 76 C 22 70 14 52 22 34',
  'M40 76 C 20 74 8 56 14 38',
  'M40 76 C 24 66 22 48 32 32',
  'M40 76 C 22 70 14 52 22 34',
]

export function Cat({ pose: requested, facing = 'right', size = 130, onPet, label = 'The little cat', reduced, style, className }: Props) {
  const uid = useId().replace(/:/g, '')
  const ids: Ids = { body: `catb${uid}`, head: `cath${uid}`, eye: `cate${uid}` }
  const [hearts, setHearts] = useState<number[]>([])
  const [hop, setHop] = useState(0)
  const [says, setSays] = useState<string | null>(null)
  const sheet = useCatSprites()
  const sprite = sheet?.poses[requested]
  const pose = SVG_POSE[requested]

  const pet = () => {
    if (!onPet) return
    onPet()
    setHop((h) => h + 1)
    // a little speech bubble, so the meow shows even with the sound off
    setSays(requested === 'sleep' || requested === 'lie' ? 'mrrp?' : ['meow!', 'mrrp ♥', 'prrr…', 'meow?'][Math.floor(Math.random() * 4)])
    window.setTimeout(() => setSays(null), 1500)
    const id = Date.now()
    setHearts((hs) => [...hs, id])
    window.setTimeout(() => setHearts((hs) => hs.filter((h) => h !== id)), 1800)
  }

  const walking = pose === 'walk'
  const standingLike = pose === 'walk' || pose === 'stand' || pose === 'stretch'
  // painted sprites: `size` is the width of the shared sprite frame (every pose uses the same canvas)
  const width = size
  const height = sprite && sheet ? Math.round((size * sheet.frameHeight) / sheet.frameWidth) : size * (140 / 160)
  const tailTransition = { duration: walking ? 1.4 : 5, repeat: Infinity, ease: 'easeInOut' as const }

  return (
    <div
      className={`cat ${className ?? ''} ${walking ? 'is-walking' : ''} ${reduced ? 'is-reduced' : ''}`}
      style={{ width, height, ...style }}
    >
      <AnimatePresence>
        {hearts.map((h) => (
          <motion.span
            key={h}
            className="cat-heart"
            initial={{ opacity: 0, y: 0, scale: 0.4 }}
            animate={{ opacity: [0, 1, 1, 0], y: -70, scale: 1, x: [0, 6, -6, 4] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.7, ease: 'easeOut' }}
          >
            <svg viewBox="0 0 24 22" width="26" height="24" aria-hidden>
              <path d="M12 21 C 4 15 0 11 0 6.5 C 0 3 2.6 0.5 6 0.5 C 8.4 0.5 10.6 1.8 12 4 C 13.4 1.8 15.6 0.5 18 0.5 C 21.4 0.5 24 3 24 6.5 C 24 11 20 15 12 21 Z" fill="#d6455a" />
              <path d="M5 4 Q 3 6 3.6 8.6" stroke="#ffd1d6" strokeWidth="1.3" fill="none" strokeLinecap="round" />
            </svg>
          </motion.span>
        ))}
      </AnimatePresence>
      {says && (
        <span className="cat-says" aria-hidden>
          {says}
        </span>
      )}
      {pose === 'sleep' && !reduced && (
        <div className="cat-zzz" aria-hidden>
          <span>z</span>
          <span>z</span>
          <span>z</span>
        </div>
      )}
      <motion.button
        type="button"
        className="cat-hit"
        onClick={pet}
        aria-label={label}
        key={hop}
        animate={hop ? { y: [0, -12, 0] } : undefined}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        disabled={!onPet}
      >
        {!sheet && !catSpritesSettled() ? (
          // the real sprites are still on their way: show nothing rather than the drawn stand-in cat
          <div style={{ width: size, height }} aria-hidden />
        ) : sprite && sheet ? (
          // one canvas at the strip's native size, scaled with nearest-neighbour: every frame
          // samples the same pixel grid (no sub-pixel offsets, no eye flicker). Turning is an
          // instant flip, like a sprite game — no squashed in-between frames.
          <div className="cat-sprite-flip" style={{ width, height, transform: facing === 'left' ? 'scaleX(-1)' : undefined }} aria-hidden>
            <SpriteCanvas sheet={sheet} pose={sprite} still={reduced} />
          </div>
        ) : (
        <motion.svg
          viewBox="0 0 160 140"
          width={size}
          height={height}
          style={{ overflow: 'visible', originX: 0.5, originY: 1 }}
          initial={false}
          animate={{ scaleX: facing === 'left' ? -1 : 1 }}
          transition={reduced ? { duration: 0 } : { duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
          aria-hidden
        >
          <defs>
            <radialGradient id={ids.body} cx="0.45" cy="0.25" r="0.85">
              <stop offset="0" stopColor="#2c2532" />
              <stop offset="0.6" stopColor="#16121a" />
              <stop offset="1" stopColor="#0b090d" />
            </radialGradient>
            <radialGradient id={ids.head} cx="0.4" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#2e2735" />
              <stop offset="1" stopColor="#100d13" />
            </radialGradient>
            <radialGradient id={ids.eye} cx="0.5" cy="0.6" r="0.7">
              <stop offset="0" stopColor="#f3e36b" />
              <stop offset="1" stopColor="#9db23a" />
            </radialGradient>
          </defs>
          {/* soft contact shadow */}
          <ellipse cx="80" cy="137" rx={pose === 'sleep' ? 64 : standingLike ? 56 : 42} ry="4.5" fill="#000" opacity="0.35" />

          {pose === 'sit' && (
            <g>
              <motion.path
                d={SIT_TAIL[0]}
                animate={reduced ? undefined : { d: SIT_TAIL }}
                transition={tailTransition}
                stroke={FUR}
                strokeWidth="9"
                strokeLinecap="round"
                fill="none"
              />
              <path d="M46 136 C 34 118 40 86 64 72 C 78 64 96 66 104 80 C 112 96 112 118 114 136 Z" fill={`url(#${ids.body})`} />
              <path d="M44 136 C 38 116 50 100 68 104 C 82 108 84 126 80 136 Z" fill="#1c1720" />
              <path d="M47 120 C 44 104 52 84 66 74" stroke="#f0a35e" strokeOpacity="0.28" strokeWidth="1.8" fill="none" strokeLinecap="round" />
              <Leg hipX={99} hipY={94} len={40} far />
              <Leg hipX={108} hipY={96} len={38} />
              <g className={reduced ? '' : 'cat-breathe'} style={{ transformOrigin: '108px 76px' }}>
                <Collar x={106} y={72} />
                <Head x={108} y={50} eyes="cat-eyes" ids={ids} />
              </g>
            </g>
          )}

          {standingLike && (
            <g className={pose === 'stretch' ? 'cat-stretch' : ''}>
              <motion.path
                d={STAND_TAIL[0]}
                animate={reduced ? undefined : { d: STAND_TAIL }}
                transition={tailTransition}
                stroke={FUR}
                strokeWidth="8.5"
                strokeLinecap="round"
                fill="none"
              />
              <g className={walking ? 'cat-bob' : ''}>
                <Leg hipX={50} hipY={86} len={48} far cls={walking ? 'cat-leg-a' : ''} />
                <Leg hipX={112} hipY={86} len={48} far cls={walking ? 'cat-leg-b' : 'cat-front-far'} />
                <path
                  className="cat-torso"
                  d="M36 80 C 34 64 54 58 80 60 C 104 61 122 62 128 74 C 132 86 122 98 100 98 C 80 99 56 100 44 96 C 38 92 36 86 36 80 Z"
                  fill={`url(#${ids.body})`}
                />
                <path d="M40 74 C 52 62 84 60 110 63" stroke="#f0a35e" strokeOpacity="0.28" strokeWidth="1.8" fill="none" strokeLinecap="round" />
                <Leg hipX={60} hipY={88} len={46} cls={walking ? 'cat-leg-b' : ''} />
                <Leg hipX={120} hipY={88} len={46} cls={walking ? 'cat-leg-a' : 'cat-front-near'} />
                <g className="cat-headgroup" style={{ transformOrigin: '126px 70px' }}>
                  <Collar x={128} y={74} r={-20} />
                  <Head x={138} y={54} eyes="cat-eyes" ids={ids} />
                </g>
              </g>
            </g>
          )}

          {pose === 'sleep' && (
            <g>
              <g className={reduced ? '' : 'cat-breathe-sleep'} style={{ transformOrigin: '80px 136px' }}>
                <path d="M22 136 C 18 110 44 94 80 94 C 116 94 140 108 138 136 Z" fill={`url(#${ids.body})`} />
                <path d="M30 112 C 42 98 70 92 96 96" stroke="#f0a35e" strokeOpacity="0.25" strokeWidth="1.8" fill="none" strokeLinecap="round" />
              </g>
              <path d="M26 133 C 50 142 100 142 122 133" stroke={FUR} strokeWidth="9" strokeLinecap="round" fill="none" />
              <Head x={116} y={114} eyes="" closed ids={ids} tilt={-8} />
            </g>
          )}
        </motion.svg>
        )}
      </motion.button>
    </div>
  )
}
