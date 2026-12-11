/**
 * The living room is the illustration (public/art/living/room-base.webp,
 * 1254 × 1672). The room stage uses the illustration's own pixel coordinates, so
 * every anchor below is "where it is in the painting". Measured from the image.
 * Nothing here redesigns the room: the code only adds the interactive objects.
 *
 * There is ONE composition: every object stays where it is painted. Phones see the room at
 * full height through a camera you swipe left/right (Stage mode "explore"); desktop sees it whole.
 */
export const ROOM_W = 1254
export const ROOM_H = 1672

/** the tree you chose (VITE_TREE): classic, golden, snowy, handmade or dark (public/art/living/trees) */
export const TREE_STYLES = ['classic', 'golden', 'snowy', 'handmade', 'dark'] as const
export type TreeStyle = (typeof TREE_STYLES)[number]
const chosen = ((import.meta.env.VITE_TREE as string | undefined) ?? '').trim().toLowerCase()
export const TREE_STYLE: TreeStyle = (TREE_STYLES as readonly string[]).includes(chosen) ? (chosen as TreeStyle) : 'classic'
export const TREE_SRC = `living/trees/${TREE_STYLE}.webp`

/** the 16 window panes (cut out of the room so animated snow can fall behind the window bars) */
const COLS = [
  [428, 515],
  [530, 620],
  [633, 723],
  [736, 824],
] as const
const ROWS = [
  [425, 550],
  [562, 688],
  [704, 829],
  [842, 967],
] as const
export const PANES = ROWS.flatMap(([y0, y1]) => COLS.map(([x0, x1]) => ({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 })))

const TREE_H = 820
const TREE_BOTTOM = 1398 // the stand sits in the middle of the round rug
const TREE_X = 627
const TREE = { left: TREE_X - Math.round((TREE_H * 652) / 1081 / 2), top: TREE_BOTTOM - TREE_H, width: Math.round((TREE_H * 652) / 1081), height: TREE_H }
const onTree = (u: number, v: number) => ({ x: Math.round(TREE.left + TREE.width * u), y: Math.round(TREE.top + TREE.height * v) })

export const ROOM = {
  floorY: 1154,
  window: {
    glass: { left: 428, top: 425, width: 397, height: 543 }, // bounding box of the panes
    sill: { left: 380, top: 987, width: 493, height: 23 },
  },
  fireplace: { firebox: { left: 148, top: 965, width: 119, height: 254 }, mantelTop: 824, hearth: { left: 44, top: 1161, width: 327, height: 131 } },
  shelves: { left: 970, width: 247, planks: [624, 755, 881, 1016, 1139] },
  rug: { cx: 627, cy: 1364 },

  // the tree (652×1081 canvas) stands on the round rug: the room's focal point
  tree: TREE,
  /** envelope ornaments hanging on the tree: x = centre, y = top of the hanging loop (placed as a share of the tree box) */
  letters: {
    one: { x: onTree(0.34, 0).x, y: onTree(0, 0.46).y, width: 74 },
    two: { x: onTree(0.66, 0).x, y: onTree(0, 0.6).y, width: 74 },
  },

  // interactive objects placed into the painting
  /** living/clock.webp (600×514) stands on the bottom shelf, left of the painted mantel clock; `screen` = its display, as a share of the image */
  clock: { left: 1001, top: 1033, width: 119, height: 102, screen: { left: 79 / 600, top: 125 / 514, width: 398 / 600, height: 235 / 514 } },
  recordPlayer: { left: 1013, top: 948, width: 125, height: 70 }, // the painted turntable on the third shelf
  envelope: { left: 160, top: 664, scale: 1 }, // the post-it board, on the wall above the mantel
  /** the framed photo of you two hangs on the wall between the window and the bookcase */
  portrait: { left: 880, top: 723, width: 78, height: 78 },
  frostText: { left: 470, top: 440, width: 320 },
  fireOffset: { x: 1, y: 510 }, // places the code-drawn placeholder fire in the painted firebox
  /** where the painted flames are: the code adds a flicker and rising embers on top */
  flames: { left: 149, top: 1016, width: 87, height: 167 },

  /** warm light glows over the painted fire (stepped flicker) */
  glows: [{ x: 206, y: 1103, r: 152, kind: 'candle', color: '#ff9a3c' }],
  /** the two painted lamps you can switch on and off. `light` = the box of the layers in
   *  public/art/living/lamps (off-*.png takes the painted light away, lit-*.png makes it breathe). */
  lamps: {
    lantern: { label: 'paper lantern', hit: { left: 131, top: 386, width: 171, height: 174 }, light: { left: 33, top: 290, width: 363, height: 363 } },
    table: { label: 'table lamp', hit: { left: 868, top: 880, width: 107, height: 163 }, light: { left: 782, top: 798, width: 276, height: 276 } },
  },
  /** warm firelight reflected on the hearth and the floor boards */
  fireReflection: { left: 0, top: 1132, width: 479, height: 290 },
} as const

/** cat spots (paw positions) she likes to go to on her own */
export const CAT_SPOTS = {
  tree: { x: 868, y: 1440 }, // on the rug at the front-right corner of the presents
  rug: { x: 300, y: 1450 },
  hearth: { x: 240, y: 1330 }, // in front of the hearth, by the fire
  shelves: { x: 1100, y: 1215 },
  front: { x: 700, y: 1580 },
} as const
export const CAT_ENTRY = { x: -160, y: 1500 } // walks in from the left edge
/** where she waits to say hello when the other person comes home (the side the front door is on) */
export const CAT_GREET = { x: 110, y: 1480 }
/** the window visit: she hops from SILL_FLOOR (back wall, right of the tree) onto the windowsill
 *  and stands there looking out (drawn behind the tree, smaller because she's further back) */
export const SILL_FLOOR = { x: 880, y: 1185 }
export const SILL_CAT = { x: 820, bottom: 992, scale: 0.6 }
export const CAT_SIZE = 250 // the sprite frame width in room px

/**
 * The floor she can walk on (her paw position), measured on the painting:
 *  - left of the presents: from the hearth's front edge down to the bottom of the room;
 *  - in front of the presents: only the strip below them (she never walks through the tree);
 *  - right of the presents: from the shelf cabinet's foot down.
 */
const FLOOR = { left: 60, right: 1200, bottom: 1640 }
const PRESENTS = { left: 368, right: 887, front: 1407 } // the tree + presents block, and its front edge
const backWall = (x: number) => (x < 380 ? 1300 : x > 960 ? 1200 : 1172)

/** the nearest point she can actually stand on */
export function toFloor(p: { x: number; y: number }) {
  const x = Math.min(FLOOR.right, Math.max(FLOOR.left, p.x))
  let y = Math.min(FLOOR.bottom, Math.max(backWall(x), p.y))
  if (x > PRESENTS.left && x < PRESENTS.right && y < PRESENTS.front) y = PRESENTS.front
  return { x, y }
}

/**
 * A walking route from a to b that goes around the tree: if the straight line would cross
 * the presents, she first walks down to the strip in front of them, along it, and back up.
 */
export function floorPath(a: { x: number; y: number }, b: { x: number; y: number }) {
  const lane = PRESENTS.front + 30
  const crosses = (p: { x: number; y: number }, q: { x: number; y: number }) => {
    for (let t = 0; t <= 1; t += 0.02) {
      const x = p.x + (q.x - p.x) * t
      const y = p.y + (q.y - p.y) * t
      if (x > PRESENTS.left - 30 && x < PRESENTS.right + 30 && y < PRESENTS.front - 4) return true
    }
    return false
  }
  if (!crosses(a, b)) return [b]
  const route: { x: number; y: number }[] = []
  if (a.y < lane) route.push({ x: a.x, y: lane })
  if (b.y < lane) route.push({ x: b.x, y: lane })
  route.push(b)
  return route
}
