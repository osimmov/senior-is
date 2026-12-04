export function measureHorizon(container) {
  return {
    width: container.querySelector('.horizon-column')?.getBoundingClientRect().width || 280,
    viewport: container.clientWidth,
    rail: container.querySelector('[data-hour-rail]')?.getBoundingClientRect().width || 0,
  }
}

export function centeredHorizonOffset(index, { width, viewport, rail }) {
  return index * width + width / 2 - (viewport - rail) / 2
}

export function resizedHorizonOffset(scrollLeft, previous, next) {
  const center = (scrollLeft + (previous.viewport - previous.rail) / 2) / previous.width
  return center * next.width - (next.viewport - next.rail) / 2
}

export function horizonOffset(container, index) {
  return Math.max(0, Math.min(
    container.scrollWidth - container.clientWidth,
    centeredHorizonOffset(index, measureHorizon(container)),
  ))
}
