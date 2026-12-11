/**
 * Shows a real photo as chunky pixel art: the photo is drawn onto a tiny
 * canvas and scaled up with crisp pixels. The original never leaves the
 * private storage link it came from.
 */
import { useEffect, useRef } from 'react'

export function PixelPhoto({ src, cols = 20, rows = 25 }: { src: string; cols?: number; rows?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const img = new Image()
    img.onload = () => {
      const c = ref.current
      const ctx = c?.getContext('2d')
      if (!c || !ctx) return
      // cover-crop to the canvas aspect
      const target = cols / rows
      const ratio = img.width / img.height
      const sw = ratio > target ? img.height * target : img.width
      const sh = ratio > target ? img.height : img.width / target
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, cols, rows)
    }
    img.src = src
  }, [src, cols, rows])
  return <canvas ref={ref} width={cols} height={rows} className="pixel-photo" aria-hidden />
}
