/**
 * The 16-bit grid. Pixel art is authored at 400 × 225 "art pixels"; each art
 * pixel is PX × PX stage pixels on the 1600 × 900 stage. Moving things snap to
 * this grid so sprites never land between pixels.
 */
export const PX = 4
export const ART_W = 1600 / PX
export const ART_H = 900 / PX

/** snap a stage coordinate to the art-pixel grid */
export const snap = (v: number) => Math.round(v / PX) * PX

/** a Motion easing that moves in `n` discrete jumps, like hand-animated sprite frames */
export const stepped =
  (n: number) =>
  (t: number): number =>
    t >= 1 ? 1 : Math.floor(t * n) / n
