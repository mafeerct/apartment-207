/**
 * An envelope ornament hanging on the tree (living/letter-<owner>.webp):
 * blue = the first person's letter to Santa, cream with a red heart = the second's.
 * It sways gently; it glows when something new was added.
 */
import { forwardRef } from 'react'
import { usePainted } from '../../../components/PaintedLayer'
import { PEOPLE, type Person } from '../../../data/types'

/** the envelope images are 420×441 (the hanging loop included) */
const RATIO = 441 / 420

interface Props {
  owner: Person
  /** centre of the envelope, top of its hanging loop, width (room px) */
  x: number
  y: number
  width: number
  hidden: boolean
  news: boolean
  delay?: number
  onOpen: () => void
}

export const HangingLetter = forwardRef<HTMLButtonElement, Props>(function HangingLetter({ owner, x, y, width, hidden, news, delay = 0, onOpen }, ref) {
  const name = PEOPLE[owner].name
  const src = `living/letter-${owner}.webp`
  const painted = usePainted(src)
  const height = Math.round(width * RATIO)
  return (
    <div className="hanging-letter" style={{ left: x - width / 2, top: y, width, height, animationDelay: `${delay}s` }}>
      <button
        ref={ref}
        type="button"
        className={`letter-button hotspot ${news ? 'has-news' : ''}`}
        style={{ visibility: hidden ? 'hidden' : 'visible', width, height }}
        onClick={onOpen}
        title={`Dear Santa, from ${name}`}
        aria-label={`Open the letter “Dear Santa, from ${name}”${news ? ' — something new was added' : ''}`}
      >
        {painted !== false ? (
          <img className="letter-ornament" src={`/art/${src}`} alt="" draggable={false} width={width} height={height} />
        ) : (
          <span className={`letter-ornament-missing is-${owner}`} />
        )}
        <span className="letter-ornament-name" aria-hidden>
          {name}
        </span>
      </button>
    </div>
  )
})
