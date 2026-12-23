/**
 * The first-visit tour of the living room: a few steps, each one slides the camera to a thing
 * (letters, stocking, presents, post-it board, record player), lights it with a gold pixel frame,
 * and says in one line what it's for. Skippable, shown once per person per browser
 * (`apt222:tour:<person>`). Dev switch: `?tour` shows it again.
 *
 * <TourSpot> lives inside the room (it pans with the camera); <TourCard> is fixed on the screen.
 */
import { OPENS_LABEL } from '../../lib/time'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { useCamera } from '../../components/ExploreStage'
import type { Person } from '../../data/types'
import { PEOPLE } from '../../data/types'
import { PRESENTS_AREA, STOCKING_BOX } from './Presents'
import { ROOM, ROOM_H, ROOM_W } from './roomLayout'

type Box = { left: number; top: number; width: number; height: number }
export type TourStep = { box: Box | null; title: string; text: string }

const KEY = (p: Person) => `apt222:tour:${p}`
const forceTour = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('tour')

export function tourDone(p: Person) {
  if (forceTour) return false
  try {
    return !!localStorage.getItem(KEY(p))
  } catch {
    return true
  }
}
export function markTourDone(p: Person) {
  try {
    localStorage.setItem(KEY(p), '1')
  } catch {
    /* private mode: it just shows again next time */
  }
}

const pad = (b: Box, p: number): Box => ({ left: b.left - p, top: b.top - p, width: b.width + 2 * p, height: b.height + 2 * p })

export function useTourSteps(me: Person | null): TourStep[] {
  return useMemo(() => {
    if (!me) return []
    const other = PEOPLE[PEOPLE[me].other].name
    const letters = Object.values(ROOM.letters) as { x: number; y: number; width: number }[]
    const lx0 = Math.min(...letters.map((l) => l.x - l.width / 2))
    const lx1 = Math.max(...letters.map((l) => l.x + l.width / 2))
    const ly0 = Math.min(...letters.map((l) => l.y))
    const ly1 = Math.max(...letters.map((l) => l.y + l.width * 1.25))
    const e = ROOM.envelope
    return [
      {
        box: pad({ left: lx0, top: ly0, width: lx1 - lx0, height: ly1 - ly0 }, 18),
        title: 'Letters to Santa',
        text: `Yours and ${other}’s hang on the tree. Tap yours to write your wishes, tap theirs to read them.`,
      },
      {
        box: pad(STOCKING_BOX, 14),
        title: `${other}’s stocking`,
        text: 'Put a present in it: a link, a photo or a little note. It goes under the tree with your name on it.',
      },
      {
        box: pad(PRESENTS_AREA, 10),
        title: 'Under the tree',
        text: `Presents from ${other} show up here. Nobody can open anything until ${OPENS_LABEL}.`,
      },
      {
        box: pad({ left: e.left, top: e.top - 8, width: 88 * e.scale, height: 72 * e.scale }, 16),
        title: 'The post-it board',
        text: `Leave ${other} a post-it or a polaroid. A little “new” pin shows up when they leave you one.`,
      },
      {
        box: pad(ROOM.recordPlayer, 16),
        title: 'The record player',
        text: 'Tap it to play your shared Spotify playlist.',
      },
      {
        box: null,
        title: 'Welcome home!',
        text: `Tap the floor and the cat walks there. Everything you leave here, ${other} sees too.`,
      },
    ]
  }, [me])
}

/** the gold frame around the current thing; also slides the camera to it (phones) */
export function TourSpot({ step }: { step: TourStep }) {
  const cam = useCamera()
  const { centerOn } = cam
  const b = step.box
  useEffect(() => {
    centerOn(b ? b.left + b.width / 2 : ROOM_W / 2)
  }, [b, centerOn])
  if (!b) return null
  return (
    <motion.div
      key={`${b.left},${b.top}`}
      className="tour-spot"
      style={{ left: b.left, top: b.top, width: b.width, height: b.height }}
      initial={{ opacity: 0, scale: 1.15 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      aria-hidden
    />
  )
}

export function TourCard({ step, index, count, onNext, onSkip }: { step: TourStep; index: number; count: number; onNext: () => void; onSkip: () => void }) {
  const last = index === count - 1
  // keep the card away from what it points at: measure the gold frame on screen (the camera may still be
  // gliding) and put the card in the half of the screen that doesn't have it
  const [low, setLow] = useState(!!step.box && step.box.top + step.box.height / 2 > ROOM_H * 0.55)
  useEffect(() => {
    if (!step.box) return setLow(false)
    let n = 0
    const id = window.setInterval(() => {
      const r = document.querySelector('.tour-spot')?.getBoundingClientRect()
      if (r) setLow(r.top + r.height / 2 > window.innerHeight * 0.5)
      if (++n > 12) window.clearInterval(id)
    }, 100)
    return () => window.clearInterval(id)
  }, [step.box])
  return (
    <motion.div
      key={index}
      className={`tour-card ${low ? 'is-top' : 'is-bottom'}`}
      role="dialog"
      aria-label={step.title}
      initial={{ opacity: 0, y: low ? -12 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <p className="tour-count">
        {index + 1} / {count}
      </p>
      <p className="tour-title">{step.title}</p>
      <p className="tour-text">{step.text}</p>
      <div className="tour-actions">
        {!last && (
          <button type="button" className="avatar-btn is-quiet" onClick={onSkip}>
            skip
          </button>
        )}
        <button type="button" className="avatar-btn" onClick={onNext} autoFocus>
          {last ? 'let’s go' : 'next'}
        </button>
      </div>
    </motion.div>
  )
}
