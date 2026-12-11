/**
 * Painted-asset system.
 *
 * Every illustrated layer has a slot in /public/art/ (see ASSETS.md).
 * If the painted file exists it is shown; if not, the temporary SVG drawing
 * (the `fallback`) is shown instead. Dropping a finished painting into the
 * folder upgrades the scene with no code changes.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'

const cache = new Map<string, boolean>()

/** true once the painting at /art/<src> is known to exist, false if missing, null while checking */
export function usePainted(src: string) {
  return useImageExists(`/art/${src}`)
}

function useImageExists(src: string) {
  const [ok, setOk] = useState<boolean | null>(cache.get(src) ?? null)
  useEffect(() => {
    if (cache.has(src)) return
    const img = new Image()
    img.onload = () => {
      cache.set(src, true)
      setOk(true)
    }
    img.onerror = () => {
      cache.set(src, false)
      setOk(false)
    }
    img.src = src
  }, [src])
  return ok
}

interface Props {
  /** file name inside /public/art, e.g. "living/room-base.png" */
  src: string
  /** stage-pixel box the painting occupies */
  box: { left: number; top: number; width: number; height: number }
  fallback: ReactNode
  className?: string
  style?: CSSProperties
}

export function PaintedLayer({ src, box, fallback, className, style }: Props) {
  const url = `/art/${src}`
  const ok = useImageExists(url)
  if (ok) {
    return (
      <img
        src={url}
        alt=""
        aria-hidden
        draggable={false}
        className={`painted ${className ?? ''}`}
        style={{ position: 'absolute', ...box, ...style }}
      />
    )
  }
  // while checking (null) or missing (false) show the temporary drawing
  return <>{fallback}</>
}
