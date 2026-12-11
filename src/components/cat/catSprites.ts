/**
 * Painted cat sprites (optional upgrade over the SVG cat).
 *
 * If /public/art/cat/cat.json exists, each pose listed in it is drawn from a
 * horizontal sprite strip instead of the SVG drawing. Poses not listed keep
 * using the SVG. See ASSETS.md → "The cat".
 *
 * cat.json example (frame size in ART pixels; one art pixel = 4 stage px):
 * {
 *   "frameWidth": 48, "frameHeight": 42,
 *   "poses": {
 *     "sit":     { "file": "sit.png",     "frames": 12, "fps": 8 },
 *     "walk":    { "file": "walk.png",    "frames": 8,  "fps": 12 },
 *     "stretch": { "file": "stretch.png", "frames": 10, "fps": 10, "loop": false }
 *   }
 * }
 * Every frame shares one canvas: the cat faces RIGHT, its paws stand on the
 * bottom edge, and its body is centred horizontally. Strips are native-size
 * pixel art (no upscaling); the site shows them at 4× with crisp pixels.
 */
import { createElement, useEffect, useRef, useState } from 'react'
import type { CatPose } from './Cat'

export interface SpritePose {
  file: string
  frames: number
  fps?: number
  loop?: boolean
  /** walk strips: how far (sprite px per second) a planted paw travels — move the cat at this speed */
  groundSpeed?: number
}
export interface CatSpriteSheet {
  frameWidth: number
  frameHeight: number
  poses: Partial<Record<CatPose, SpritePose>>
}

let promise: Promise<CatSpriteSheet | null> | null = null
let resolved: CatSpriteSheet | null | undefined

export function loadCatSprites(): Promise<CatSpriteSheet | null> {
  promise ??= fetch('/art/cat/cat.json', { cache: 'no-cache' })
    .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null))
    .then((j: CatSpriteSheet | null) => {
      if (!j?.poses || !j.frameWidth || !j.frameHeight) return null
      // warm the browser cache so pose changes don't flash
      for (const p of Object.values(j.poses)) if (p) new Image().src = `/art/cat/${p.file}`
      return j
    })
    .catch(() => null)
    .then((j) => (resolved = j))
  return promise
}

/** true once the sprite sheet has loaded or definitely failed (only then may the drawn fallback cat show) */
export const catSpritesSettled = () => resolved !== undefined

export function useCatSprites(): CatSpriteSheet | null {
  const [sheet, setSheet] = useState<CatSpriteSheet | null>(resolved ?? null)
  const [, settle] = useState(resolved !== undefined)
  useEffect(() => {
    if (resolved !== undefined) return
    let alive = true
    void loadCatSprites().then((s) => {
      if (!alive) return
      setSheet(s)
      settle(true) // re-render even when loading failed (then the drawn fallback cat may show)
    })
    return () => {
      alive = false
    }
  }, [])
  return sheet
}

const images = new Map<string, HTMLImageElement>()
function image(file: string) {
  let img = images.get(file)
  if (!img) {
    img = new Image()
    img.src = `/art/cat/${file}`
    images.set(file, img)
  }
  return img
}

/** world/stage px per second the cat should move while walking, so its paws don't slide */
export function walkSpeed(sheet: CatSpriteSheet | null, size: number, fallback: number) {
  const g = sheet?.poses.walk?.groundSpeed
  return g && sheet ? (g * size) / sheet.frameWidth : fallback
}

/** draws one sprite strip into a native-resolution canvas (frame-exact, crisp, no CSS offsets) */
export function SpriteCanvas({ sheet, pose, still }: { sheet: CatSpriteSheet; pose: SpritePose; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    const { frameWidth: fw, frameHeight: fh } = sheet
    const img = image(pose.file)
    const fps = pose.fps ?? 10
    let frame = 0
    let raf = 0
    let last = -1
    const t0 = performance.now()
    const draw = (i: number) => {
      if (!img.complete || !img.naturalWidth) return false
      ctx.clearRect(0, 0, fw, fh)
      ctx.drawImage(img, i * fw, 0, fw, fh, 0, 0, fw, fh)
      return true
    }
    const tick = (now: number) => {
      const n = Math.floor(((now - t0) / 1000) * fps)
      frame = pose.loop === false ? Math.min(n, pose.frames - 1) : n % pose.frames
      if (frame !== last && draw(frame)) last = frame
      raf = requestAnimationFrame(tick)
    }
    if (still || pose.frames < 2) {
      if (!draw(0)) img.addEventListener('load', () => draw(0), { once: true })
      return
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [sheet, pose, still])
  return createElement('canvas', { ref, className: 'cat-sprite', width: sheet.frameWidth, height: sheet.frameHeight })
}
