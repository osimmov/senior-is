import { useLayoutEffect } from 'react'
import { measureHorizon, resizedHorizonOffset } from '../utils/horizonLayout'

                                                                                    
export default function useHorizonLayout(scrollRef) {
  useLayoutEffect(() => {
    const container = scrollRef.current
    if (!container) return
    const mobile = window.matchMedia('(max-width: 639px)')
    let previous

    function resize() {
      if (!container.clientWidth) return
      const scrollLeft = container.scrollLeft
      const rail = measureHorizon(container).rail
      const width = mobile.matches ? Math.max(1, container.clientWidth - rail) : 280
      container.style.setProperty('--horizon-column-width', `${width}px`)
      const next = measureHorizon(container)
      if (previous && (previous.width !== next.width || previous.viewport !== next.viewport || previous.rail !== next.rail)) {
        container.scrollLeft = Math.max(0, Math.min(
          container.scrollWidth - container.clientWidth,
          resizedHorizonOffset(scrollLeft, previous, next),
        ))
      }
      previous = next
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    mobile.addEventListener('change', resize)
    return () => {
      observer.disconnect()
      mobile.removeEventListener('change', resize)
    }
  }, [scrollRef])
}
