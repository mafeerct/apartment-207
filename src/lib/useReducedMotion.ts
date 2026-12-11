import { useReducedMotion as useMotionReduced } from 'motion/react'

/** True when the visitor asked their device for less motion. */
export function useReducedMotion(): boolean {
  return Boolean(useMotionReduced())
}
