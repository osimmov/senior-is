import { pointerWithin, closestCorners } from '@dnd-kit/core'

                                                                                                              
export function pointerWithinThenClosestCorners(args) {
  const within = pointerWithin(args)
  if (within.length > 0) return within
  return closestCorners(args)
}
