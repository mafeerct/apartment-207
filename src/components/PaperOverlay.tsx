/**
 * A sheet of stationery that flies from an object in the room toward the viewer
 * and unfolds (tri-fold), then folds back and returns when closed.
 */
import { useAnimate } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useSound } from '../lib/audio'
import { useReducedMotion } from '../lib/useReducedMotion'

interface Props {
  from: DOMRect | null
  onClosed: () => void
  label: string
  children: (close: () => void) => ReactNode
  variant?: 'letter' | 'note'
}

const FOLDED = 'inset(33.3% 0% 33.3% 0%)'

export function PaperOverlay({ from, onClosed, label, children, variant = 'letter' }: Props) {
  const [scope, animate] = useAnimate()
  const paper = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const reduced = useReducedMotion()
  const sound = useSound()

  const flyOffset = () => {
    const el = paper.current
    if (!el || !from) return { x: 0, y: window.innerHeight * 0.3, scale: 0.2 }
    const r = el.getBoundingClientRect()
    return {
      x: from.left + from.width / 2 - (r.left + r.width / 2),
      y: from.top + from.height / 2 - (r.top + r.height / 2),
      scale: Math.max(0.08, from.width / r.width),
    }
  }

  useLayoutEffect(() => {
    const run = async () => {
      if (reduced) {
        await animate('.paper-backdrop', { opacity: 1 }, { duration: 0.25 })
        await animate('.paper', { opacity: 1 }, { duration: 0.25 })
        animate('.paper-content', { clipPath: 'inset(0% 0% 0% 0%)' }, { duration: 0 })
        animate('.flap', { opacity: 0 }, { duration: 0 })
        return
      }
      const o = flyOffset()
      animate('.paper', { x: o.x, y: o.y, scale: o.scale, rotate: -8, opacity: 1 }, { duration: 0 })
      animate('.paper-backdrop', { opacity: 1 }, { duration: 0.6 })
      sound.play('paper')
      await animate('.paper', { x: 0, y: 0, scale: 1, rotate: 0 }, { duration: 0.75, ease: [0.3, 0.1, 0.2, 1] })
      // unfold the top third…
      await animate('.flap-top-back', { rotateX: 90 }, { duration: 0.22, ease: 'easeIn' })
      animate('.paper-content', { clipPath: 'inset(0% 0% 33.3% 0%)' }, { duration: 0 })
      await animate('.flap-top-front', { rotateX: [-90, 0], opacity: [1, 0.9] }, { duration: 0.3, ease: 'easeOut' })
      animate('.flap-top-front', { opacity: 0 }, { duration: 0.3 })
      // …then the bottom third
      await animate('.flap-bottom-back', { rotateX: -90 }, { duration: 0.2, ease: 'easeIn' })
      animate('.paper-content', { clipPath: 'inset(0% 0% 0% 0%)' }, { duration: 0 })
      await animate('.flap-bottom-front', { rotateX: [90, 0], opacity: [1, 0.9] }, { duration: 0.3, ease: 'easeOut' })
      animate('.flap-bottom-front', { opacity: 0 }, { duration: 0.3 })
    }
    void run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const close = useCallback(async () => {
    if (closing.current) return
    closing.current = true
    if (reduced) {
      await animate('.paper-root', { opacity: 0 }, { duration: 0.25 })
      onClosed()
      return
    }
    sound.play('paper')
    animate('.flap-bottom-front', { opacity: 1 }, { duration: 0.12 })
    await animate('.flap-bottom-front', { rotateX: 90 }, { duration: 0.2, ease: 'easeIn' })
    animate('.paper-content', { clipPath: 'inset(0% 0% 33.3% 0%)' }, { duration: 0 })
    await animate('.flap-bottom-back', { rotateX: 0 }, { duration: 0.2, ease: 'easeOut' })
    animate('.flap-top-front', { opacity: 1 }, { duration: 0.12 })
    await animate('.flap-top-front', { rotateX: -90 }, { duration: 0.2, ease: 'easeIn' })
    animate('.paper-content', { clipPath: FOLDED }, { duration: 0 })
    await animate('.flap-top-back', { rotateX: 0 }, { duration: 0.2, ease: 'easeOut' })
    const o = flyOffset()
    animate('.paper-backdrop', { opacity: 0 }, { duration: 0.6 })
    await animate('.paper', { x: o.x, y: o.y, scale: o.scale, rotate: -6 }, { duration: 0.65, ease: [0.5, 0, 0.7, 1] })
    onClosed()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClosed, reduced])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && void close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  return (
    <div ref={scope} className={`paper-root paper-${variant}`} role="dialog" aria-modal="true" aria-label={label}>
      <div className="paper-backdrop" style={{ opacity: 0 }} onClick={() => void close()} />
      <div className="paper-stagewrap">
        <div ref={paper} className="paper" style={{ opacity: 0 }}>
          <div className="paper-content" style={{ clipPath: reduced ? undefined : FOLDED }}>
            {children(() => void close())}
          </div>
          {!reduced && (
            <>
              <div className="flap flap-bottom-back" />
              <div className="flap flap-top-back">
                <span className="flap-seal" />
              </div>
              <div className="flap flap-top-front" style={{ opacity: 0 }} />
              <div className="flap flap-bottom-front" style={{ opacity: 0 }} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
