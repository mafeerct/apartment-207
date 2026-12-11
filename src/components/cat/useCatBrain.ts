/**
 * The cat's little mind.
 *
 * On her own she lives a quiet life: short walks, sitting and looking around (blinks and
 * ear twitches are in her sprite loops), stretching, lying down, napping — and now and then
 * a short playful dance. The dances are fixed little routines: they never listen to music.
 *
 * You can also send her somewhere: tap the floor and she walks there (around the tree, never
 * through it), then carries on with her own life from there. Tapping her: a little reaction,
 * or she wakes up.
 *
 * Little surprises, always at random and never often: she hops onto the windowsill and watches
 * the street (her head follows a pigeon flying past), or she wanders out of the room for a while
 * and comes back later.
 *
 * Every wait is interruptible, so an order always takes over at once.
 */
import { animate, useMotionValue, type AnimationPlaybackControls } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CatPose } from './Cat'
import { loadCatSprites, walkSpeed } from './catSprites'
import { CAT_ENTRY, CAT_GREET, CAT_SPOTS, SILL_FLOOR, floorPath, toFloor } from '../../scenes/living/roomLayout'

type Facing = 'left' | 'right'
type Pt = { x: number; y: number }
type SpotName = keyof typeof CAT_SPOTS

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)]

/** a dance = 2–3 short moves; each lasts a whole number of its sprite loops */
const DANCE_MOVES: { pose: CatPose; ms: number; turn?: boolean }[] = [
  { pose: 'dance', ms: 2700 }, // head bob + paw taps (sitting, facing you)
  { pose: 'danceStep', ms: 2000 }, // stepping in place, tail up
  { pose: 'danceStand', ms: 2250, turn: true }, // tail wag, then a turn
]

class Interrupted extends Error {}

export function useCatBrain({ reduced, intro, size }: { reduced: boolean; intro: boolean; size: number }) {
  const start = intro && !reduced ? CAT_ENTRY : CAT_SPOTS.tree
  const x = useMotionValue(start.x)
  const y = useMotionValue(start.y)
  const [pose, setPose] = useState<CatPose>(intro && !reduced ? 'walk' : 'sitFront')
  const [facing, setFacing] = useState<Facing>(intro && !reduced ? 'right' : 'left')
  const [reaction, setReaction] = useState<CatPose | null>(null)
  /** on the windowsill (drawn by <SillCat> instead of the floor cat) */
  const [onSill, setOnSill] = useState(false)
  const onSillRef = useRef(false)
  /** where she looks while on the sill: -1 = left … 1 = right */
  const gaze = useMotionValue(0)
  /** the pigeon outside: 0 = left edge of the glass … 1 = right edge; `birdDir` = 0 when none is flying */
  const bird = useMotionValue(0)
  const [birdDir, setBirdDir] = useState<0 | 1 | -1>(0)
  const poseRef = useRef(pose)
  const facingRef = useRef(facing)

  /** the camera follows her while this is true (arriving, or walking where you sent her) */
  const following = useRef(intro && !reduced)
  const order = useRef<Pt | null>(null)
  /** someone just came home: she trots to the door side of the room to say hello */
  const greeting = useRef(false)
  const woken = useRef(false)
  /** pending waits: `stop` cancels the behaviour (an order), `wake` only ends a nap early */
  const waits = useRef(new Set<{ stop: () => void; wake?: () => void }>())
  const anims = useRef<AnimationPlaybackControls[]>([])
  const epoch = useRef(0)

  const interrupt = useCallback(() => {
    epoch.current++
    anims.current.forEach((a) => a.stop())
    anims.current = []
    waits.current.forEach((w) => w.stop())
  }, [])

  useEffect(() => {
    if (reduced) return
    let alive = true
    let speed = 110
    void loadCatSprites().then((sheet) => (speed = walkSpeed(sheet, size, 110)))

    /** wait ms; throws Interrupted when an order (or leaving the room) cuts it short */
    const wait = (ms: number, my: number, wakeable = false) =>
      new Promise<void>((resolve, reject) => {
        const entry = {
          stop: () => finish(),
          wake: wakeable ? () => finish() : undefined,
        }
        const t = window.setTimeout(finish, ms)
        waits.current.add(entry)
        function finish() {
          clearTimeout(t)
          waits.current.delete(entry)
          if (!alive || epoch.current !== my) reject(new Interrupted())
          else resolve()
        }
      })

    /** wait for animations to finish; an interruption ends the wait at once (a stopped animation never "finishes") */
    const play = (controls: AnimationPlaybackControls[], my: number) =>
      new Promise<void>((resolve, reject) => {
        anims.current = controls
        const entry = { stop: () => done(false) }
        waits.current.add(entry)
        let settled = false
        function done(ok: boolean) {
          if (settled) return
          settled = true
          waits.current.delete(entry)
          if (ok && alive && epoch.current === my) resolve()
          else reject(new Interrupted())
        }
        Promise.all(controls).then(() => done(true), () => done(false))
      })

    const show = (p: CatPose) => {
      poseRef.current = p
      setPose(p)
    }
    const face = async (dir: Facing, my: number) => {
      if (dir === facingRef.current) return
      facingRef.current = dir
      setFacing(dir)
      await wait(160, my)
    }

    const walkTo = async (to: Pt, my: number) => {
      for (const p of floorPath({ x: x.get(), y: y.get() }, to)) {
        const dx = p.x - x.get()
        const dist = Math.hypot(dx, p.y - y.get())
        if (dist < 4) continue
        if (poseRef.current !== 'walk' && poseRef.current !== 'stand') {
          show('stand') // get up first: never straight from sitting into a walk
          await wait(240, my)
        }
        if (Math.abs(dx) > 3) await face(dx < 0 ? 'left' : 'right', my)
        show('walk')
        const duration = dist / speed // the paws move exactly as fast as the floor: no sliding
        await play([animate(x, p.x, { duration, ease: 'linear' }), animate(y, p.y, { duration, ease: 'linear' })], my)
      }
      show('stand')
      await wait(260, my)
    }

    const sill = (on: boolean) => {
      onSillRef.current = on
      setOnSill(on)
    }

    /** a pigeon flies past the window; `follow` = she's on the sill and her head tracks it */
    const pigeon = async (my: number, follow: boolean) => {
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1
      const duration = rand(3.4, 4.8)
      bird.set(dir > 0 ? -0.08 : 1.08)
      setBirdDir(dir)
      const controls = [animate(bird, dir > 0 ? 1.08 : -0.08, { duration, ease: 'linear' })]
      if (follow) {
        // she is at the right end of the sill: the bird is mostly to her left
        gaze.set(dir > 0 ? -1 : 0.3)
        controls.push(animate(gaze, dir > 0 ? 0.4 : -1, { duration: duration * 0.95, ease: 'easeInOut' }))
      }
      try {
        await play(controls, my)
      } finally {
        setBirdDir(0)
      }
    }

    const hopDown = () => {
      sill(false)
      gaze.set(0)
      x.set(SILL_FLOOR.x)
      y.set(SILL_FLOOR.y)
    }

    /** over to the window, up onto the sill, a while watching the street, back down */
    const windowVisit = async (my: number) => {
      await walkTo(SILL_FLOOR, my)
      await face('right', my)
      await wait(400, my)
      // the hop: up and out of sight of the floor layer, then she appears on the sill
      await play([animate(y, SILL_FLOOR.y - 110, { duration: 0.22, ease: 'easeOut' })], my)
      sill(true)
      show('back')
      gaze.set(0)
      const events = 2 + Math.floor(Math.random() * 3)
      for (let i = 0; i < events; i++) {
        await wait(rand(1600, 3200), my)
        if (Math.random() < 0.45) await pigeon(my, true)
        else {
          await play([animate(gaze, rand(-1, 0.6), { duration: 0.5, ease: 'easeInOut' })], my)
        }
      }
      await play([animate(gaze, 0, { duration: 0.4 })], my)
      await wait(1200, my)
      // and down again
      hopDown()
      y.set(SILL_FLOOR.y - 110)
      show('stand')
      await play([animate(y, SILL_FLOOR.y, { duration: 0.24, ease: 'easeIn' })], my)
      await wait(600, my)
    }

    /** she wanders out of the room for a while, then comes back in from the hallway side */
    const wanderOff = async (my: number) => {
      await walkTo(CAT_SPOTS.rug, my)
      await walkTo(CAT_ENTRY, my)
      await wait(rand(18000, 40000), my)
      await walkTo(CAT_SPOTS[pick(['rug', 'hearth', 'front'] as const)], my)
      show('sitFront')
      await wait(1500, my)
    }

    const dance = async (my: number) => {
      let k = Math.floor(Math.random() * DANCE_MOVES.length)
      const moves = 2 + Math.floor(Math.random() * 2)
      for (let i = 0; i < moves; i++) {
        const m = DANCE_MOVES[k++ % DANCE_MOVES.length]
        show(m.pose)
        await wait(m.ms, my)
        if (m.turn) await face(facingRef.current === 'left' ? 'right' : 'left', my)
      }
      show('sitFront')
      await wait(1200, my)
    }

    /** sit, and now and then look the other way (blinks and ear twitches are in the sprite) */
    const sitAndLook = async (my: number) => {
      show(Math.random() < 0.5 ? 'sitFront' : 'sit')
      // now and then a pigeon passes the window while she sits: she turns to look towards it
      if (Math.random() < 0.12) {
        await wait(rand(800, 1800), my)
        await face(x.get() > 640 ? 'left' : 'right', my)
        await pigeon(my, false)
      }
      const looks = Math.floor(rand(0, 3))
      for (let i = 0; i < looks; i++) {
        await wait(rand(2200, 4200), my)
        if (Math.random() < 0.5) await face(facingRef.current === 'left' ? 'right' : 'left', my)
        else show(poseRef.current === 'sit' ? 'sitFront' : 'sit')
      }
      await wait(rand(2500, 5000), my)
    }

    const stretch = async (my: number) => {
      show('stand')
      await wait(500, my)
      show('stretch')
      await wait(3200, my)
      show(Math.random() < 0.5 ? 'stand' : 'standFront') // tail swish
      await wait(rand(1600, 3000), my)
    }

    const nap = async (my: number) => {
      woken.current = false
      show('sit')
      await wait(900, my)
      show('lie')
      await wait(rand(5000, 9000), my, true)
      if (!woken.current) {
        show('sleep')
        await wait(rand(14000, 24000), my, true)
      }
      show(woken.current ? 'sitFront' : 'lie')
      await wait(woken.current ? 1800 : 1500, my)
      show('sit')
      await wait(700, my)
      await stretch(my)
    }

    /** a short wander: a few steps somewhere near, or over to one of her favourite spots */
    const stroll = async (my: number) => {
      if (Math.random() < 0.55) await walkTo(toFloor({ x: x.get() + rand(-260, 260), y: y.get() + rand(-60, 60) }), my)
      else await walkTo(CAT_SPOTS[pick(Object.keys(CAT_SPOTS) as SpotName[])], my)
    }

    const life = async () => {
      // arriving home: in from the left, over to the tree, a first look up at it
      if (intro) {
        const my = epoch.current
        try {
          await wait(700, my)
          await walkTo(CAT_SPOTS.tree, my)
          await face('left', my)
          show('sit')
          await wait(1400, my)
        } catch {
          /* sent somewhere straight away */
        }
      }
      let sinceDance = intro ? 3 : 0
      // dev-only: ?cat=window | away | pigeon makes her do that first (for testing the surprises)
      let forced = import.meta.env.DEV ? new URLSearchParams(location.search).get('cat') : null
      while (alive) {
        const my = epoch.current
        try {
          if (onSillRef.current) hopDown() // called away from the window: she jumps straight down
          if (greeting.current) {
            greeting.current = false
            following.current = true
            await walkTo(CAT_GREET, my)
            following.current = false
            await face('left', my)
            show('standFront') // tail up: hello!
            await wait(2600, my)
            show('sitFront')
            await wait(rand(2500, 4000), my)
            continue
          }
          if (order.current) {
            const to = order.current
            order.current = null
            following.current = true
            await walkTo(to, my)
            following.current = false
            show('sit')
            await wait(rand(2500, 4000), my)
            continue
          }
          following.current = false
          if (forced) {
            const f = forced
            forced = null
            if (f === 'window') await windowVisit(my)
            else if (f === 'away') await wanderOff(my)
            else if (f === 'pigeon') await pigeon(my, false)
            continue
          }
          // a dance now and then (more likely the longer it's been), never twice in a row
          if (sinceDance >= 2 && Math.random() < 0.1 + sinceDance * 0.04) {
            sinceDance = 0
            await dance(my)
            continue
          }
          sinceDance++
          const b = Math.random()
          if (b < 0.3) await sitAndLook(my)
          else if (b < 0.48) await stroll(my)
          else if (b < 0.6) await stretch(my)
          else if (b < 0.74) await windowVisit(my)
          else if (b < 0.79) await wanderOff(my)
          else await nap(my)
        } catch (e) {
          if (!(e instanceof Interrupted)) throw e
        }
      }
    }
    void life()
    return () => {
      alive = false
      interrupt()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced])

  /** tap on the floor → she walks there */
  const goTo = useCallback(
    (p: Pt) => {
      const f = toFloor(p)
      if (reduced) {
        x.set(f.x)
        y.set(f.y)
        return
      }
      setReaction(null)
      order.current = f
      following.current = true
      interrupt()
    },
    [interrupt, reduced, x, y],
  )

  /** the other person just arrived */
  const greet = useCallback(() => {
    if (reduced) return
    setReaction(null)
    greeting.current = true
    interrupt()
  }, [interrupt, reduced])

  const reactTimer = useRef(0)
  const pet = useCallback(() => {
    const p = poseRef.current
    if (p === 'sleep' || p === 'lie') {
      woken.current = true
      waits.current.forEach((w) => w.wake?.())
      return
    }
    if (p === 'walk') return
    if (onSillRef.current) return // on the sill she only flicks an ear (<SillCat> shows hearts)
    // she turns to look at whoever petted her (hearts + a little hop come from <Cat>), then carries on
    setReaction('sitFront')
    clearTimeout(reactTimer.current)
    reactTimer.current = window.setTimeout(() => setReaction(null), 2200)
  }, [])

  const shown = reaction && pose !== 'walk' ? reaction : pose
  return { x, y, pose: shown, facing, pet, goTo, greet, following, onSill, gaze, bird, birdDir }
}
