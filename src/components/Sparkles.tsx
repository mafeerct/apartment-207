import { motion } from 'motion/react'
import { useMemo } from 'react'

/** A small burst of golden sparkles — used when a wish or note is sealed. */
export function SparkleBurst({ count = 16, radius = 90 }: { count?: number; radius?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4
        const r = radius * (0.5 + Math.random() * 0.6)
        return { x: Math.cos(a) * r, y: Math.sin(a) * r, s: 0.6 + Math.random() * 0.8, d: Math.random() * 0.15 }
      }),
    [count, radius],
  )
  return (
    <div className="sparkle-burst" aria-hidden>
      {bits.map((b, i) => (
        <motion.svg
          key={i}
          viewBox="0 0 20 20"
          width={16 * b.s}
          height={16 * b.s}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.2, rotate: 0 }}
          animate={{ x: b.x, y: b.y, opacity: [0, 1, 0], scale: [0.2, 1, 0.4], rotate: 90 }}
          transition={{ duration: 1.1, delay: b.d, ease: 'easeOut' }}
        >
          <path d="M10 0 L 12 8 L 20 10 L 12 12 L 10 20 L 8 12 L 0 10 L 8 8 Z" fill={i % 3 ? '#f2c46d' : '#fff2c4'} />
        </motion.svg>
      ))}
    </div>
  )
}
