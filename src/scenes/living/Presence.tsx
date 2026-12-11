/**
 * Who's home: a small pixel tag in the corner, shown only while the other person's
 * browser is actually connected to the apartment (Supabase Realtime Presence).
 */
import { AnimatePresence, motion } from 'motion/react'
import { useHome } from '../../data/HomeData'
import { PEOPLE } from '../../data/types'

/** a portrait in a little pixel frame (or a pixel silhouette when none was chosen yet) */
export function Face({ src, size = 36 }: { src?: string; size?: number }) {
  return (
    <span className="face" style={{ width: size, height: size }} aria-hidden>
      {src ? (
        <img src={src} alt="" draggable={false} />
      ) : (
        <svg viewBox="0 0 10 10" width={size} height={size} shapeRendering="crispEdges">
          <rect width="10" height="10" fill="#3a2a22" />
          <rect x="3" y="2" width="4" height="4" fill="#8a7468" />
          <rect x="2" y="7" width="6" height="3" fill="#8a7468" />
        </svg>
      )}
    </span>
  )
}

export function PresenceTag({ onEditMe }: { onEditMe: () => void }) {
  const { me, here, avatars } = useHome()
  const others = me ? here.filter((p) => p !== me) : []
  return (
    <div className="presence" role="status" aria-live="polite">
      {me && (
        <button type="button" className="presence-me" onClick={onEditMe} aria-label={avatars[me] ? 'Change your portrait' : 'Add your portrait'} title={avatars[me] ? 'your portrait' : 'add your photo'}>
          <Face src={avatars[me]} size={28} />
          {!avatars[me] && <span className="presence-plus">+</span>}
        </button>
      )}
      <AnimatePresence>
        {others.map((p) => (
          <motion.span
            key={p}
            className="presence-who"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3 }}
          >
            <Face src={avatars[p]} />
            <span className="presence-dot" aria-hidden />
            {PEOPLE[p].name} is home
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  )
}

/** a little mirrored disco ball hanging on the tree: tap it and the cat dances */
export function DiscoOrnament({ x, y, on, onToggle, reduced }: { x: number; y: number; on: boolean; onToggle: () => void; reduced: boolean }) {
  return (
    <button
      type="button"
      className={`disco-ornament ${on ? 'is-on' : ''} ${reduced ? '' : 'is-live'}`}
      style={{ left: x - 18, top: y }}
      aria-pressed={on}
      aria-label={on ? 'Stop the cat dancing' : 'Make the cat dance'}
      title={on ? 'stop the dance' : 'dance!'}
      onClick={onToggle}
    >
      <svg viewBox="0 0 9 13" width="36" height="52" shapeRendering="crispEdges" aria-hidden>
        <rect x="4" y="0" width="1" height="3" fill="#c9a477" />
        <rect x="3" y="3" width="3" height="1" fill="#b88a52" />
        <rect x="2" y="4" width="5" height="1" fill="#9aa3b8" />
        <rect x="1" y="5" width="7" height="5" fill="#7d8599" />
        <rect x="2" y="10" width="5" height="1" fill="#5d6478" />
        <rect x="1" y="5" width="2" height="1" fill="#d9e0f0" />
        <rect x="4" y="6" width="2" height="1" fill="#eef2ff" />
        <rect x="2" y="7" width="1" height="1" fill="#c4cbe0" />
        <rect x="5" y="8" width="2" height="1" fill="#d9e0f0" />
        <rect x="3" y="9" width="1" height="1" fill="#aab2c8" />
        <rect className="disco-sparkle" x="7" y="4" width="1" height="1" fill="#fff6c8" />
        <rect className="disco-sparkle" x="0" y="8" width="1" height="1" fill="#ffd2e6" />
      </svg>
    </button>
  )
}
