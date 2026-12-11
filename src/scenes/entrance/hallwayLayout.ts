/**
 * Anchors of the hallway intro, measured on the illustration
 * (public/art/hallway/background.png, 896×379 art px).
 *
 * The hallway is drawn at HALL_SCALE stage px per art pixel, so the world is
 * 3584×1568 stage px. The screen is a camera onto it (900 stage px tall, as wide as the
 * screen's shape allows: narrow on phones): it follows the cat as a close-up and never
 * shows the whole corridor at once.
 * `art()` converts art pixels (what you'd read in an image editor) to world px.
 */
export const HALL_SCALE = 4
export const ART_W = 896
export const ART_H = 379
export const HALL_W = ART_W * HALL_SCALE
export const HALL_H = ART_H * HALL_SCALE
/** the camera's height in stage px; its width follows the screen (portrait phones get a tall, narrow camera) */
export const VIEW_H = 900
export const viewWidth = (screenW: number, screenH: number) => Math.round(Math.min(1600, Math.max(400, (VIEW_H * screenW) / Math.max(1, screenH))))

const art = (v: number) => v * HALL_SCALE

export const HALL = {
  /** door 207's leaf (the part that swings open), cut out as hallway/door-207.png */
  door: { left: art(650), top: art(77), width: art(98), height: art(228) },
  /** the other doors, for reference (painted into the background) */
  doors: { d205: art(195), d206: art(448), d207: art(699) },
  floorY: art(306),
  cat: {
    startX: art(232), // just past door 205: it is in frame as the walk begins, 206 slides by
    sitX: art(699), // on the doormat, centred on 207
    y: art(326), // paws on the doormat
    thresholdY: art(308),
    /** sprite frame width in world px (the same size all the way down the hall) */
    size: art(70),
  },
  /** camera: the cat's paws sit this far below the camera centre (share of the visible height) while walking */
  cam: {
    catBelowCentre: 0.22,
    doorY: art(200), // the door, the mat and the cat
  },
} as const

export const DOOR_CENTER = { x: HALL.door.left + HALL.door.width / 2, y: HALL.door.top + HALL.door.height / 2 }
