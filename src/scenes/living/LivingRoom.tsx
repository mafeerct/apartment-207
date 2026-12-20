/**
 * Scene 3 — the living room of Apartment 207 (the illustration).
 * Layered back to front: snowy NYC window → room → fire flicker → tree + twinkles →
 * glows → props, shelf clock, record player → letters → cat → light.
 */
import { AnimatePresence, motion, useAnimationFrame, useTransform } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Cat } from '../../components/cat/Cat'
import { useCatBrain } from '../../components/cat/useCatBrain'
import { PaintedLayer } from '../../components/PaintedLayer'
import { PaperOverlay } from '../../components/PaperOverlay'
import { ExploreStage, useCamera } from '../../components/ExploreStage'
import { useHome } from '../../data/HomeData'
import { snap } from '../../lib/pixel'
import { GlowLayer, useArtLayout } from '../../components/ArtLayout'
import type { Person } from '../../data/types'
import { PEOPLE } from '../../data/types'
import { useSound } from '../../lib/audio'
import { useReducedMotion } from '../../lib/useReducedMotion'
import { ClockZoom, Countdown } from './Countdown'
import { Fire } from './Fire'
import { HangingLetter } from './letters/HangingLetter'
import { WishLetter } from './letters/WishLetter'
import { BoardProp, PostItBoard } from './PostItBoard'
import { CouplePortrait } from './Props'
import { RoomArt, ROOM_ART } from './RoomArt'
import { CAT_SIZE, CAT_SPOTS, ROOM, ROOM_H, ROOM_W, TREE_SRC } from './roomLayout'
import { usePainted } from '../../components/PaintedLayer'
import { Tree } from './Tree'
import { WindowView } from './WindowView'
import { SillCat } from './WindowVisit'
import { Presents, Stocking } from './Presents'
import { PresentPanel, SendPresentPanel } from './PresentPanels'
import type { Present } from '../../data/types'
import { FireFlicker, Lamps, TreeTwinkles, useLamps } from './RoomMotion'
import { PresenceTag } from './Presence'
import { AvatarSetup, avatarPostponed } from './AvatarSetup'
import { RecordPlayerHotspot, RecordPlayerPanel } from './RecordPlayer'
import { useMusic } from '../../data/SpotifyPlayer'
import { markTourDone, tourDone, TourCard, TourSpot, useTourSteps } from './RoomTour'


type Open = { kind: 'letter'; owner: Person; rect: DOMRect } | { kind: 'notes' } | null

export function LivingRoom({ intro }: { intro: boolean }) {
  const reduced = useReducedMotion()
  const sound = useSound()
  const home = useHome()
  const layout = useArtLayout()
  const cat = useCatBrain({ reduced, intro, size: CAT_SIZE })
  // keep the cat on the art-pixel grid while it walks
  const catX = useTransform(cat.x, snap)
  const catY = useTransform(cat.y, snap)
  const [open, setOpen] = useState<Open>(null)
  const roomPainted = usePainted(ROOM_ART)
  const treePainted = usePainted(TREE_SRC)
  // the hi-fi panel is only a remote: closing it never stops the music (SpotifyPlayer owns that).
  // Coming straight back from Spotify's sign-in, it opens by itself.
  const music = useMusic()
  const [hifi, setHifi] = useState(music.justReturned)
  const [clockOpen, setClockOpen] = useState(false)
  const closeHifi = useCallback(() => setHifi(false), [])
  const lamps = useLamps()
  const letterRefs = { one: useRef<HTMLButtonElement>(null), two: useRef<HTMLButtonElement>(null) }
  const closeBoard = useCallback(() => setOpen(null), [])
  // onboarding: once the room has settled, ask for your portrait if you haven't chosen one (or said "later")
  const [faceOpen, setFaceOpen] = useState(false)
  const [present, setPresent] = useState<Present | null>(null)
  const [wrapping, setWrapping] = useState(false)
  const closePresent = useCallback(() => setPresent(null), [])
  const closeWrapping = useCallback(() => setWrapping(false), [])
  const closeFace = useCallback(() => setFaceOpen(false), [])
  const needsFace = !!home.me && home.status === 'ready' && !home.avatars[home.me] && !avatarPostponed(home.me)
  useEffect(() => {
    if (!needsFace) return
    const t = window.setTimeout(() => setFaceOpen(true), intro ? 7000 : 2000)
    return () => window.clearTimeout(t)
  }, [needsFace, intro])

  // first visit: a short tour of the room, once the portrait question is out of the way and nothing is open
  const tourSteps = useTourSteps(home.me)
  const [tour, setTour] = useState<number | null>(null)
  const somethingOpen = !!open || !!present || wrapping || hifi || clockOpen || faceOpen
  const tourCanStart = !!home.me && home.status === 'ready' && !needsFace && !somethingOpen && tourDone(home.me) === false
  useEffect(() => {
    if (!tourCanStart || tour !== null) return
    const t = window.setTimeout(() => setTour(0), intro ? 9000 : 1500)
    return () => window.clearTimeout(t)
  }, [tourCanStart, tour, intro])
  const endTour = useCallback(() => {
    if (home.me) markTourDone(home.me)
    setTour(-1)
  }, [home.me])
  const nextTour = useCallback(() => setTour((i) => (i === null || i + 1 >= tourSteps.length ? (endTour(), -1) : i + 1)), [tourSteps.length, endTour])
  const tourStep = tour !== null && tour >= 0 ? tourSteps[tour] : null

  // when the other person comes home while you're here: a soft ding, and the cat goes to say hello
  const other = home.me ? (home.me === 'one' ? 'two' : 'one') : null
  const otherHere = !!other && home.here.includes(other)
  const wasHere = useRef<boolean | null>(null)
  useEffect(() => {
    if (wasHere.current === null) {
      // whoever was already here when you walked in doesn't count as arriving; settle for a moment first
      const t = window.setTimeout(() => (wasHere.current = otherHere), 4000)
      return () => window.clearTimeout(t)
    }
    if (otherHere && !wasHere.current) {
      sound.play('chime')
      window.setTimeout(() => sound.play('meow'), 900)
      cat.greet()
    }
    wasHere.current = otherHere
  }, [otherHere, sound, cat.greet])

  useEffect(() => {
    // the fire crackles while you're inside (only if the room sounds are on); never any music
    sound.setAmbience({ fire: true })
    return () => sound.setAmbience({ fire: false })
  }, [sound])

  const openLetter = (owner: Person) => {
    const el = letterRefs[owner].current
    if (!el) return
    setOpen({ kind: 'letter', owner, rect: el.getBoundingClientRect() })
  }

  return (
    <div className="scene scene-living">
      <ExploreStage width={ROOM_W} height={ROOM_H} startX={intro && !reduced ? 0 : CAMERA_HOME}>
        <CatCamera cat={cat} paused={!!tourStep} />
        <div className="camera" style={{ width: ROOM_W, height: ROOM_H }}>
          <WindowView reduced={reduced} bird={cat.bird} birdDir={cat.birdDir} />
          <RoomArt />
          {/* the illustration has its own painted fire: the code only makes it flicker.
              The full code-drawn fire is just for when the illustration is missing. */}
          {roomPainted === false && <Fire reduced={reduced} />}
          {roomPainted && <FireFlicker reduced={reduced} />}
          {/* the floor: tap it and the cat walks there (objects above it take their own taps) */}
          <FloorHit onTap={cat.goTo} />
          {/* on the windowsill she is behind the tree (further back in the room) */}
          {cat.onSill && <SillCat gaze={cat.gaze} onPet={cat.pet} />}
          <Presents layer="back" onOpen={setPresent} />
          <PaintedLayer src={TREE_SRC} box={ROOM.tree} fallback={<Tree box={ROOM.tree} />} style={{ pointerEvents: 'none' }} />
          {treePainted && <TreeTwinkles reduced={reduced} />}
          <Presents layer="front" onOpen={setPresent} />
          <GlowLayer glows={[...(roomPainted ? ROOM.glows : []), ...(layout.glows ?? [])]} reduced={reduced} />
          {roomPainted && <Lamps on={lamps.on} onToggle={lamps.toggle} reduced={reduced} />}
          <CouplePortrait />
          <Stocking onOpen={() => setWrapping(true)} />
          <BoardProp hasNews={home.notesHaveNews} onOpen={() => setOpen({ kind: 'notes' })} />
          <Countdown onOpen={() => setClockOpen(true)} />
          <RecordPlayerHotspot
            onOpen={() => {
              sound.play('chime')
              setHifi(true)
            }}
          />
          <HangingLetter
            ref={letterRefs.one}
            owner="one"
            {...ROOM.letters.one}
            hidden={open?.kind === 'letter' && open.owner === 'one'}
            news={home.letterHasNews('one')}
            onOpen={() => openLetter('one')}
          />
          <HangingLetter
            ref={letterRefs.two}
            owner="two"
            {...ROOM.letters.two}
            delay={-1.7}
            hidden={open?.kind === 'letter' && open.owner === 'two'}
            news={home.letterHasNews('two')}
            onOpen={() => openLetter('two')}
          />
          <motion.div className="living-cat" style={{ x: catX, y: catY, visibility: cat.onSill ? 'hidden' : 'visible' }}>
            <Cat
              pose={cat.pose}
              facing={cat.facing}
              size={CAT_SIZE}
              reduced={reduced}
              label="The little cat — pet her"
              onPet={() => {
                sound.play('meow')
                cat.pet()
              }}
            />
          </motion.div>
          {/* optional painted foreground (e.g. rug edge, garland) that passes in front of the cat for depth */}
          <PaintedLayer src="living/foreground.png" box={{ left: 0, top: 0, width: ROOM_W, height: ROOM_H }} fallback={null} style={{ pointerEvents: 'none' }} />
          <div className={!lamps.on.lantern && !lamps.on.table ? 'room-light is-dim' : 'room-light'} aria-hidden />
          {tourStep && !somethingOpen && <TourSpot step={tourStep} />}
        </div>
      </ExploreStage>

      <AnimatePresence>
        {tourStep && !somethingOpen && <TourCard step={tourStep} index={tour!} count={tourSteps.length} onNext={nextTour} onSkip={endTour} />}
      </AnimatePresence>
      <PresenceTag onEditMe={() => setFaceOpen(true)} />
      <AnimatePresence>{faceOpen && <AvatarSetup key="face" onDone={closeFace} />}</AnimatePresence>
      {hifi && <RecordPlayerPanel onClose={closeHifi} />}
      <AnimatePresence>{clockOpen && <ClockZoom onClose={() => setClockOpen(false)} />}</AnimatePresence>
      {open?.kind === 'letter' && (
        <PaperOverlay key={`letter-${open.owner}`} from={open.rect} label={`Dear Santa, from ${PEOPLE[open.owner].name}`} onClosed={() => setOpen(null)}>
          {(close) => <WishLetter owner={open.owner} onClose={close} />}
        </PaperOverlay>
      )}
      <AnimatePresence>{present && <PresentPanel key="present" present={present} onClose={closePresent} />}</AnimatePresence>
      <AnimatePresence>{wrapping && <SendPresentPanel key="wrap" onClose={closeWrapping} />}</AnimatePresence>
      <AnimatePresence>{open?.kind === 'notes' && <PostItBoard key="board" onClose={closeBoard} />}</AnimatePresence>
    </div>
  )
}

/** where the camera rests: the tree, with room for the cat sitting at its right */
const CAMERA_HOME = 627

/** the invisible floor: a tap becomes a destination for the cat (with a little paw mark) */
function FloorHit({ onTap }: { onTap: (p: { x: number; y: number }) => void }) {
  const [mark, setMark] = useState<{ x: number; y: number; id: number } | null>(null)
  const top = ROOM.floorY
  return (
    <>
      <div
        className="floor-hit"
        style={{ left: 0, top, width: ROOM_W, height: ROOM_H - top }}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          const k = ROOM_W / r.width
          const p = { x: (e.clientX - r.left) * k, y: top + (e.clientY - r.top) * k }
          setMark({ ...p, id: Date.now() })
          onTap(p)
        }}
        aria-hidden
      />
      <AnimatePresence>
        {mark && (
          <motion.span
            key={mark.id}
            className="floor-mark"
            style={{ left: mark.x, top: mark.y }}
            initial={{ opacity: 0.9, scale: 0.6 }}
            animate={{ opacity: 0, scale: 1.25 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            onAnimationComplete={() => setMark((m) => (m?.id === mark.id ? null : m))}
            aria-hidden
          />
        )}
      </AnimatePresence>
    </>
  )
}

/**
 * The camera follows the cat while she arrives and while she walks where you sent her:
 * it only moves when she gets near the edge of the screen (a dead zone), and never while
 * you are swiping. Afterwards it stays where it is — it is never reset.
 */
function CatCamera({ cat, paused }: { cat: ReturnType<typeof useCatBrain>; paused: boolean }) {
  const cam = useCamera()
  const last = useRef<number | null>(null)
  const wasFollowing = useRef(false)
  const framedArrival = useRef(false)
  useAnimationFrame((time) => {
    const dt = last.current === null ? 16 : Math.min(100, time - last.current)
    last.current = time
    if (!cam.exploring || cam.dragging()) return
    if (paused) {
      framedArrival.current = true // the tour moves the camera; don't snap back to the tree afterwards
      return
    }
    if (!cat.following.current) {
      // the first time she stops by the tree, frame the tree with her next to it
      if (wasFollowing.current && !framedArrival.current && Math.abs(cat.x.get() - CAT_SPOTS.tree.x) < 20) {
        framedArrival.current = true
        cam.centerOn(CAMERA_HOME)
      }
      wasFollowing.current = false
      return
    }
    wasFollowing.current = true
    const margin = Math.min(200, cam.viewW * 0.3)
    const x = cat.x.get()
    const left = cam.x.get()
    let target = left
    if (x < left + margin) target = x - margin
    else if (x > left + cam.viewW - margin) target = x - cam.viewW + margin
    target = cam.clampX(target)
    if (Math.abs(target - left) < 0.5) return
    cam.x.set(left + (target - left) * (1 - Math.exp(-dt / 220)))
  })
  return null
}
