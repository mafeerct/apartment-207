/**
 * The window: the snowy New York view painted in the illustration, always.
 * The 16 panes of the room layer are cut out, so this sits BEHIND the window bars:
 * the painted view, then a little pixel snow falling past it, then the glass sheen.
 */
import { ROOM } from './roomLayout'
import { BrooklynView } from './RoomArt'
import { WindowSnow } from './RoomMotion'
import { Pigeon } from './WindowVisit'
import type { MotionValue } from 'motion/react'

export function WindowView({ reduced, bird, birdDir = 0 }: { reduced: boolean; bird?: MotionValue<number>; birdDir?: 0 | 1 | -1 }) {
  const g = ROOM.window.glass
  return (
    <div className="window-box" style={g}>
      <BrooklynView glass={g} />
      {/* behind the room layer: the room only has holes for the glass, so snow can't fall indoors or over the tree */}
      {!reduced && <WindowSnow width={g.width} height={g.height} />}
      {bird && birdDir !== 0 && <Pigeon progress={bird} dir={birdDir} width={g.width} height={g.height} />}
      <div className="window-glass" />
    </div>
  )
}
