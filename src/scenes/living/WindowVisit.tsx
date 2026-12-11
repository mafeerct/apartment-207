/**
 * The cat's window visit: she stands on the windowsill (behind the tree, seen from the back)
 * and her head turns to follow what happens outside, like a pigeon flying past.
 * Her head is the top part of the back sprite, turned around her neck.
 */
import { motion, useTransform, type MotionValue } from 'motion/react'
import { useState } from 'react'
import { useSound } from '../../lib/audio'
import { CAT_SIZE, SILL_CAT } from './roomLayout'

const FRAME = { w: 228, h: 176 } // cat.json frame
// the head on back.png (frame px): everything above the neck, between the ears
const HEAD = { left: 84, right: 144, bottom: 90 }
const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`
const HEAD_BOX = `${pct(HEAD.left, FRAME.w)} 0, ${pct(HEAD.right, FRAME.w)} 0, ${pct(HEAD.right, FRAME.w)} ${pct(HEAD.bottom, FRAME.h)}, ${pct(HEAD.left, FRAME.w)} ${pct(HEAD.bottom, FRAME.h)}`

export function SillCat({ gaze, onPet }: { gaze: MotionValue<number>; onPet: () => void }) {
  const w = Math.round(CAT_SIZE * SILL_CAT.scale)
  const h = Math.round((w * FRAME.h) / FRAME.w)
  // whole degrees and whole pixels, so the pixel art stays crisp
  const rotate = useTransform(gaze, (g) => Math.round(g * 9))
  const shift = useTransform(gaze, (g) => Math.round(g * 2))
  const [hearts, setHearts] = useState(0)
  const sound = useSound()
  return (
    <motion.button
      type="button"
      className="sill-cat"
      style={{ left: SILL_CAT.x - w / 2, top: SILL_CAT.bottom - h, width: w, height: h }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      aria-label="The cat is looking out of the window — pet her"
      onClick={() => {
        sound.play('meow')
        setHearts((n) => n + 1)
        onPet()
      }}
    >
      {/* body: the whole sprite except the head */}
      <span className="sill-cat-layer" style={{ clipPath: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${HEAD_BOX})` }} />
      {/* head: turns around the neck */}
      <motion.span
        className="sill-cat-layer"
        style={{ clipPath: `polygon(${HEAD_BOX})`, rotate, x: shift, originX: (HEAD.left + HEAD.right) / 2 / FRAME.w, originY: HEAD.bottom / FRAME.h }}
      />
      {hearts > 0 && (
        <motion.span key={hearts} className="sill-cat-heart" initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: -40 }} transition={{ duration: 1.2 }} aria-hidden>
          ♥
        </motion.span>
      )}
    </motion.button>
  )
}

/** a little pixel pigeon crossing the window, behind the bars (glass coordinates) */
export function Pigeon({ progress, dir, width, height }: { progress: MotionValue<number>; dir: 1 | -1; width: number; height: number }) {
  const left = useTransform(progress, (p) => Math.round(p * width))
  // a gentle up-and-down as it flies
  const top = useTransform(progress, (p) => Math.round(height * 0.3 + Math.sin(p * Math.PI * 3) * 14))
  return (
    <motion.span className="pigeon" style={{ x: left, y: top, scaleX: dir }} aria-hidden>
      <svg viewBox="0 0 12 8" width="66" height="44" shapeRendering="crispEdges">
        <g className="pigeon-up">
          <rect x="3" y="0" width="4" height="1" fill="#5e6470" />
          <rect x="4" y="1" width="4" height="2" fill="#7a8190" />
        </g>
        <g className="pigeon-down">
          <rect x="4" y="5" width="4" height="2" fill="#5e6470" />
          <rect x="3" y="7" width="3" height="1" fill="#4a4f5a" />
        </g>
        <rect x="1" y="3" width="8" height="3" fill="#8a91a0" />
        <rect x="9" y="2" width="2" height="2" fill="#6a7080" />
        <rect x="11" y="3" width="1" height="1" fill="#d9a441" />
        <rect x="10" y="2" width="1" height="1" fill="#111" />
        <rect x="0" y="4" width="2" height="1" fill="#5e6470" />
        <rect x="5" y="4" width="3" height="1" fill="#6f8f7f" />
      </svg>
    </motion.span>
  )
}
