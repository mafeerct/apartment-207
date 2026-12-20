/**
 * The presents under the tree are the real ones: each is something one of you sent the other
 * (a link, a photo and/or a note, see PresentPanels.tsx). Both of you see who every present is
 * from; what's inside opens on Christmas morning (enforced by the database: presents table +
 * presents_under_tree(), see the migration).
 *
 * They fill SLOTS in the order they were sent: the first stands in front of the trunk, the next
 * ones cluster around it. A present that arrived in the last 24 h twinkles; a tag shows who it's from.
 * Art: the bag and box drawings + recolours (public/art/living/gifts, scripts/recolor-gifts.py).
 */
import { useEffect, useState } from 'react'
import { useHome } from '../../data/HomeData'
import { PEOPLE, type GiftArt, type Present } from '../../data/types'
import { clockNow } from '../../lib/time'

/** height ÷ width of each drawing (trimmed PNGs) */
const ASPECT = { bag: 384 / 254, box: 276 / 240 }
export const giftHeight = (art: GiftArt, w: number) => Math.round(w * ASPECT[art.startsWith('bag') ? 'bag' : 'box'])

/** where presents stand, in the order they fill up. x = centre, bottom = where it stands on the rug, w = width (room px) */
const SLOTS: { x: number; bottom: number; w: number; layer: 'back' | 'front' }[] = [
  { x: 627, bottom: 1400, w: 123, layer: 'front' }, // right in front of the trunk
  { x: 531, bottom: 1409, w: 90, layer: 'front' },
  { x: 724, bottom: 1409, w: 98, layer: 'front' },
  { x: 455, bottom: 1420, w: 81, layer: 'front' },
  { x: 809, bottom: 1421, w: 81, layer: 'front' },
  { x: 411, bottom: 1347, w: 90, layer: 'back' },
  { x: 852, bottom: 1355, w: 90, layer: 'back' },
  { x: 581, bottom: 1436, w: 76, layer: 'front' },
  { x: 500, bottom: 1337, w: 83, layer: 'back' },
  { x: 762, bottom: 1337, w: 83, layer: 'back' },
  { x: 373, bottom: 1431, w: 76, layer: 'front' },
  { x: 689, bottom: 1441, w: 76, layer: 'front' },
]
/** the area under the tree where presents stand (for the first-visit tour) */
export const PRESENTS_AREA = (() => {
  const x0 = Math.min(...SLOTS.map((s) => s.x - s.w / 2))
  const x1 = Math.max(...SLOTS.map((s) => s.x + s.w / 2))
  const y1 = Math.max(...SLOTS.map((s) => s.bottom))
  const y0 = Math.min(...SLOTS.map((s) => s.bottom)) - 110
  return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 }
})()
/** where the stocking hangs on the mantel */
export const STOCKING_BOX = { left: 250, top: 846, width: 96, height: 132 }
/** bags are narrower than boxes for the same slot */
const width = (art: GiftArt, w: number) => Math.round(art.startsWith('bag') ? w * 0.82 : w)

const DAY = 24 * 60 * 60 * 1000

function useNow(everyMs = 60_000) {
  const [now, setNow] = useState(clockNow)
  useEffect(() => {
    const t = window.setInterval(() => setNow(clockNow()), everyMs)
    return () => window.clearInterval(t)
  }, [everyMs])
  return now
}

/** one present drawing; `twinkle` adds a little glint */
export function Gift({ art, w, twinkle }: { art: GiftArt; w: number; twinkle?: boolean }) {
  return (
    <>
      <img src={`/art/living/gifts/${art}.png`} alt="" draggable={false} className="gift-art" style={{ width: w, height: giftHeight(art, w) }} />
      {twinkle && <span className="gift-glint" aria-hidden />}
    </>
  )
}

export function Presents({ layer, onOpen }: { layer: 'back' | 'front'; onOpen: (p: Present) => void }) {
  const now = useNow()
  const home = useHome()
  return (
    <>
      {home.presents.slice(0, SLOTS.length).map((p, i) => {
        const slot = SLOTS[i]
        if (slot.layer !== layer) return null
        const w = width(p.art, slot.w)
        const h = giftHeight(p.art, w)
        const fresh = p.from !== home.me && now - Date.parse(p.createdAt) < DAY
        const label = p.from === home.me ? `Your present for ${PEOPLE[p.to].name}` : `A present from ${PEOPLE[p.from].name}`
        return (
          <button
            key={p.id}
            type="button"
            className="extra-gift"
            style={{ left: slot.x - w / 2, top: slot.bottom - h, width: w, height: h }}
            aria-label={label}
            title={label}
            onClick={(e) => {
              e.stopPropagation()
              onOpen(p)
            }}
          >
            <Gift art={p.art} w={w} twinkle={fresh} />
            <span className={`gift-tag is-${p.from}`} aria-hidden>
              {PEOPLE[p.from].name[0]}
            </span>
          </button>
        )
      })}
    </>
  )
}

/**
 * A Christmas stocking hanging from the mantel: it's the OTHER person's (their initial on the cuff).
 * Tap it to put a present for them under the tree.
 */
export function Stocking({ onOpen }: { onOpen: () => void }) {
  const home = useHome()
  if (!home.me) return null
  const other = PEOPLE[home.me].other
  const label = `${PEOPLE[other].name}’s stocking: put a present in it`
  const RED = '#b8303f', RED2 = '#8e1f2c', CUFF = '#f6efe0', CUFF2 = '#d9cdb4', OUT = '#1d110b', GOLD = '#e8b84a'
  // 16×22 art px, 1 art px = 6 room px
  return (
    <button
      type="button"
      className="stocking"
      style={STOCKING_BOX}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation()
        onOpen()
      }}
    >
      <span className="stocking-sway">
        <svg viewBox="0 0 16 22" width={96} height={132} shapeRendering="crispEdges" aria-hidden>
          {/* hanging loop */}
          <rect x="9" y="0" width="1" height="3" fill={OUT} />
          <rect x="10" y="0" width="2" height="1" fill={OUT} />
          <rect x="11" y="1" width="1" height="2" fill={OUT} />
          {/* outline */}
          <rect x="4" y="3" width="11" height="5" fill={OUT} />
          <rect x="5" y="8" width="9" height="7" fill={OUT} />
          <rect x="1" y="14" width="13" height="6" fill={OUT} />
          <rect x="0" y="16" width="2" height="4" fill={OUT} />
          <rect x="2" y="20" width="10" height="1" fill={OUT} />
          {/* sock */}
          <rect x="6" y="8" width="7" height="7" fill={RED} />
          <rect x="2" y="15" width="11" height="5" fill={RED} />
          <rect x="1" y="17" width="1" height="2" fill={RED} />
          <rect x="11" y="8" width="2" height="12" fill={RED2} />
          <rect x="2" y="19" width="10" height="1" fill={RED2} />
          {/* heel + toe patches */}
          <rect x="11" y="16" width="2" height="3" fill={CUFF2} />
          <rect x="1" y="17" width="2" height="2" fill={CUFF2} />
          {/* little gold stars */}
          <rect x="8" y="10" width="1" height="1" fill={GOLD} />
          <rect x="5" y="16" width="1" height="1" fill={GOLD} />
          <rect x="9" y="13" width="1" height="1" fill={GOLD} />
          {/* fluffy cuff */}
          <rect x="5" y="4" width="9" height="4" fill={CUFF} />
          <rect x="5" y="7" width="9" height="1" fill={CUFF2} />
          <rect x="13" y="4" width="1" height="4" fill={CUFF2} />
        </svg>
        <span className={`stocking-initial is-${other}`} aria-hidden>
          {PEOPLE[other].name[0]}
        </span>
      </span>
    </button>
  )
}
