/**
 * The intro — the hallway outside apartment 207 (the illustration), played like a
 * side-scroller. The screen is a camera onto the wide hallway: on a phone it is a tall,
 * narrow camera, so the corridor is never shown all at once.
 *
 *  1. Close-up: the little cat walks right; the camera eases after it (cat near the
 *     centre, a little room ahead), so doors 220 and 221 slide past.
 *  2. On the mat of 207 it stops, sits and waits; the camera settles on the door.
 *  3. Tap the door (or "Knock."): three soft knocks shake the door a pixel.
 *  4. The blue door swings in on its left hinges; warm light from the room.
 *  5. The cat turns to the doorway and walks in; the camera moves gently closer;
 *     a short fade to black → the living room, where the same cat walks in from the left.
 *
 * Only the "skip intro" link (returning visitors) skips anything. Sound is a separate
 * system: turning it on or off never touches this scene.
 * (Private house: in Supabase mode with nobody signed in, a note slides out at step 3.)
 */
import { AnimatePresence, animate as animateValue, motion, useAnimate, useAnimationFrame, useMotionValue, useTransform, type AnimationPlaybackControls } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Cat, type CatPose } from '../../components/cat/Cat'
import { loadCatSprites, walkSpeed } from '../../components/cat/catSprites'
import { Stage, useViewport } from '../../components/Stage'
import { useSound } from '../../lib/audio'
import { useReducedMotion } from '../../lib/useReducedMotion'
import { PaintedLayer } from '../../components/PaintedLayer'
import { stepped } from '../../lib/pixel'
import { DoorNote } from '../../components/DoorNote'
import { useAuth } from '../../data/Auth'
import { DOOR_CENTER, HALL, HALL_H, HALL_SCALE, HALL_W, VIEW_H, viewWidth } from './hallwayLayout'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const D = HALL.door
const VISITED = 'apt222:visited'
const EASE = [0.45, 0, 0.25, 1] as const

type Phase = 'walking' | 'idle' | 'running' | 'asking'

/** camera zoom for the walk (close-up) and for the door, for a camera VW × 900 stage px */
const walkZoom = (vw: number) => Math.min(1, vw / 540)
const doorZoom = (vw: number) => Math.min(0.8, vw / 640, VIEW_H / 1260)

export function Entrance({ onEnter }: { onEnter: () => void }) {
  const [scope, animate] = useAnimate()
  const reduced = useReducedMotion()
  const auth = useAuth()
  const sound = useSound()
  const vp = useViewport()
  const VW = viewWidth(vp.w, vp.h)
  const vwRef = useRef(VW)
  vwRef.current = VW

  const [phase, setPhase] = useState<Phase>(reduced ? 'idle' : 'walking')
  const [catPose, setCatPose] = useState<CatPose>(reduced ? 'sitFront' : 'walk')
  const [returning] = useState(() => {
    try {
      return localStorage.getItem(VISITED) === '1'
    } catch {
      return false
    }
  })

  // the cat (world px, paws)
  const catX = useMotionValue<number>(reduced ? HALL.cat.sitX : HALL.cat.startX)
  const catY = useMotionValue<number>(HALL.cat.y)
  const catOpacity = useMotionValue(1)
  const catXs = useTransform(catX, Math.round)
  const catYs = useTransform(catY, Math.round)

  // the camera: centre (world px) + zoom
  const z0 = reduced ? doorZoom(VW) : walkZoom(VW)
  const walkCamY = (z: number) => HALL.cat.y - (VIEW_H / z) * HALL.cam.catBelowCentre
  const camX = useMotionValue<number>(reduced ? DOOR_CENTER.x : HALL.cat.startX)
  const camY = useMotionValue<number>(reduced ? HALL.cam.doorY : walkCamY(z0))
  const camS = useMotionValue<number>(z0)
  const following = useRef(!reduced)

  // while walking the camera eases after the cat (critically damped follow, a little lead ahead)
  const lastFrame = useRef(0)
  useAnimationFrame((time) => {
    // real elapsed time (the frame loop caps its own delta when a phone drops frames)
    const delta = lastFrame.current ? Math.min(1000, time - lastFrame.current) : 16
    lastFrame.current = time
    if (!following.current) return
    const z = camS.get()
    const lead = (vwRef.current / z) * 0.08
    const target = catX.get() + lead
    const k = 1 - Math.exp(-(delta / 1000) * 3.2)
    camX.set(camX.get() + (target - camX.get()) * k)
    camY.set(camY.get() + (walkCamY(z) - camY.get()) * k)
  })

  const worldX = useTransform([camX, camS], ([x, s]: number[]) => {
    const half = vwRef.current / (2 * s)
    return Math.round(vwRef.current / 2 - clamp(x, half, HALL_W - half) * s)
  })
  const worldY = useTransform([camY, camS], ([y, s]: number[]) => {
    const half = VIEW_H / (2 * s)
    return Math.round(VIEW_H / 2 - clamp(y, half, HALL_H - half) * s)
  })

  const walk = useRef<AnimationPlaybackControls | null>(null)

  useEffect(() => {
    sound.setAmbience({ fire: false })
  }, [sound])

  const frameTheDoor = (instant = false) => {
    following.current = false
    const t = { duration: instant ? 0 : 1.6, ease: EASE }
    animateValue(camX, DOOR_CENTER.x, t)
    animateValue(camY, HALL.cam.doorY, t)
    animateValue(camS, doorZoom(vwRef.current), t)
  }

  // 1 + 2: the walk down the hallway, then sit and wait
  useEffect(() => {
    if (reduced) return
    let alive = true
    let steps = 0
    const run = async () => {
      const sheet = await loadCatSprites()
      await wait(500)
      if (!alive) return
      const speed = walkSpeed(sheet, HALL.cat.size, 160) // paws match the floor: no sliding
      const dist = HALL.cat.sitX - catX.get()
      // soft paw steps (only audible when the room sounds are on)
      steps = window.setInterval(() => sound.play('step'), 220)
      walk.current = animateValue(catX, HALL.cat.sitX, { duration: dist / speed, ease: 'linear' })
      await walk.current
      clearInterval(steps)
      if (!alive) return
      setCatPose('sit')
      frameTheDoor()
      await wait(900)
      if (!alive) return
      setCatPose('sitFront') // turns to look at you, waiting
      setPhase((p) => (p === 'walking' ? 'idle' : p))
    }
    void run()
    return () => {
      alive = false
      clearInterval(steps)
      walk.current?.stop()
    }
    // the walk runs once; nothing (sound, resizing) restarts it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced])

  const needsNote = () => auth.mode === 'supabase' && !auth.me

  const enter = () => {
    try {
      localStorage.setItem(VISITED, '1')
    } catch {
      /* private mode: no memory, that's fine */
    }
    onEnter()
  }

  const skipIntro = () => {
    walk.current?.stop()
    if (needsNote()) {
      catX.set(HALL.cat.sitX)
      setCatPose('sitFront')
      frameTheDoor(true)
      setPhase('asking')
      return
    }
    enter()
  }

  // 3: knock on 207
  const knock = async () => {
    if (phase !== 'idle') return
    setPhase('running')
    sound.play('knock')
    if (!reduced) {
      for (let i = 0; i < 3; i++) {
        await animate('.door-leaf', { x: [0, HALL_SCALE, 0] }, { duration: 0.12, ease: stepped(3) })
        await wait(i < 2 ? 190 : 80)
      }
      await wait(350)
    }
    if (needsNote()) {
      sound.play('paper')
      setPhase('asking')
      return
    }
    await openDoor()
  }

  // 4 + 5: the door opens, the cat walks in, a short fade
  const openDoor = async () => {
    setPhase('running')
    sound.play('creak')
    if (reduced) {
      animate('.door-leaf', { scaleX: 0.16 }, { duration: 0.01 })
      animate('.door-light', { opacity: 1 }, { duration: 0.01 })
      await animate('.flood', { opacity: 1 }, { duration: 0.8 })
      enter()
      return
    }
    // the leaf swings inward on its left hinges (seen from the front it narrows toward them, darkening)
    const swing = { duration: 1.5, ease: [0.35, 0, 0.2, 1] as const }
    animate('.door-leaf', { scaleX: 0.16 }, swing)
    animate('.door-leaf-shade', { opacity: 0.55 }, swing)
    animate('.door-light', { opacity: 1 }, { duration: 1.8, ease: 'easeOut' })
    await wait(700)
    setCatPose('standFront') // gets up
    await wait(700)
    setCatPose('back') // turns toward the doorway
    await wait(450)

    // walks in (back view), the camera moving gently closer
    setCatPose('backWalk')
    const z = doorZoom(vwRef.current)
    const push = { duration: 2.4, ease: [0.4, 0, 0.3, 1] as const }
    animateValue(camS, z * 1.22, push)
    animateValue(camY, HALL.cam.doorY + D.height * 0.12, push)
    animateValue(catY, HALL.cat.thresholdY - HALL_SCALE * 2, { duration: 1.5, ease: 'linear' })
    await wait(900)
    animateValue(catOpacity, 0, { duration: 0.6, ease: stepped(4) })
    await wait(700)
    await animate('.flood', { opacity: 1 }, { duration: 0.7, ease: 'easeIn' })
    sound.play('thud')
    await wait(350)
    enter()
  }

  const showHint = phase === 'idle'

  return (
    <div ref={scope} className="scene scene-entrance">
      <Stage mode="cover" width={VW} height={VIEW_H}>
        <div className="camera">
          <motion.div className="hall-world" style={{ x: worldX, y: worldY, scale: camS, width: HALL_W, height: HALL_H, originX: 0, originY: 0 }}>
            <PaintedLayer src="hallway/background.png" box={{ left: 0, top: 0, width: HALL_W, height: HALL_H }} fallback={<div className="hall-missing" />} />

            {/* behind the door: a warm glimpse of the living room */}
            <div className="doorway" style={{ left: D.left, top: D.top, width: D.width, height: D.height }}>
              <PaintedLayer src="hallway/doorway.png" box={{ left: 0, top: 0, width: D.width, height: D.height }} fallback={<div className="doorway-room" />} />
              <div className="doorway-glow" />
            </div>

            {/* the real door leaf, cut from the illustration, hinged on the left (the handle is on the right) */}
            <motion.div className="door-leaf" style={{ left: D.left, top: D.top, width: D.width, height: D.height }} initial={{ scaleX: 1 }}>
              <PaintedLayer src="hallway/door-207.png" box={{ left: 0, top: 0, width: D.width, height: D.height }} fallback={<div className="door-missing" />} />
              <motion.div className="door-leaf-shade" initial={{ opacity: 0 }} />
            </motion.div>

            {/* a soft warm spill on the mat, no bigger than the doorway */}
            <motion.div
              className="door-light"
              initial={{ opacity: 0 }}
              style={{ left: D.left - HALL_SCALE * 6, top: D.top + D.height - HALL_SCALE * 2, width: D.width + HALL_SCALE * 12, height: HALL_SCALE * 26 }}
              aria-hidden
            />

            <button
              type="button"
              className="door-button"
              style={{ left: D.left, top: D.top, width: D.width, height: D.height }}
              onClick={knock}
              disabled={phase !== 'idle'}
              aria-label="Knock on door 207"
            />

            <AnimatePresence>
              {showHint && (
                <motion.button
                  key="hint"
                  type="button"
                  className="knock-sign"
                  style={{ left: DOOR_CENTER.x, top: D.top + D.height * 0.5 }}
                  onClick={knock}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: stepped(4) }}
                >
                  Knock.
                </motion.button>
              )}
            </AnimatePresence>

            <motion.div className="entrance-cat" style={{ x: catXs, y: catYs, opacity: catOpacity }}>
              <div className="hall-cat">
                <Cat pose={catPose} facing="right" size={HALL.cat.size} reduced={reduced} onPet={phase === 'idle' ? () => sound.play('meow') : undefined} />
              </div>
            </motion.div>
          </motion.div>
        </div>
      </Stage>

      {returning && (phase === 'walking' || phase === 'idle') && (
        <button type="button" className="skip-intro" onClick={skipIntro}>
          skip intro ›
        </button>
      )}
      <AnimatePresence>{phase === 'asking' && <DoorNote onSignedIn={() => void openDoor()} />}</AnimatePresence>
      <motion.div className="flood" initial={{ opacity: 0 }} aria-hidden />
    </div>
  )
}
