import HoursDndProvider from './HoursDndProvider'
import { toDayIdLocal as toDayId } from '../utils/calendarHorizon'
import useHorizonLayout from '../hooks/useHorizonLayout'
import { measureHorizon, horizonOffset } from '../utils/horizonLayout'
import { useState, useRef, useLayoutEffect, useEffect, useCallback } from 'react'
import HourColumn from './HourColumn'
import { loadHoursWindow, saveHoursWindow } from '../utils/storage'

const WINDOW_SIZE = 30
const EXPAND_DAYS = 14
const EDGE_THRESHOLD = 100
const COOLDOWN_MS = 0
export const HOUR_HEIGHT = 64

const HOURS = Array.from({ length: 24 }, (_, i) => i)

function formatHourLabel(h) {
  if (h === 0) return '12 AM'
  if (h < 12) return `${h} AM`
  if (h === 12) return '12 PM'
  return `${h - 12} PM`
}


function getDates(start, end) {
  const dates = []
  const d = new Date(start)
  d.setHours(0, 0, 0, 0)
  const endTime = new Date(end).getTime()
  while (d.getTime() <= endTime) {
    dates.push(new Date(d))
    d.setDate(d.getDate() + 1)
  }
  return dates
}

function HoursView() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayStr = today.toDateString()
  const todayIdStr = toDayId(today)

  const [windowStart, setWindowStart] = useState(() => {
    const saved = loadHoursWindow()
    if (saved?.start && saved?.end) {
      const s = new Date(saved.start)
      s.setHours(0, 0, 0, 0)
      const e = new Date(saved.end)
      e.setHours(0, 0, 0, 0)
      if (s.getTime() <= e.getTime()) return s
    }
    const t = new Date()
    t.setHours(0, 0, 0, 0)
    t.setDate(t.getDate() - WINDOW_SIZE)
    return t
  })

  const [windowEnd, setWindowEnd] = useState(() => {
    const saved = loadHoursWindow()
    if (saved?.start && saved?.end) {
      const s = new Date(saved.start)
      s.setHours(0, 0, 0, 0)
      const e = new Date(saved.end)
      e.setHours(0, 0, 0, 0)
      if (s.getTime() <= e.getTime()) return e
    }
    const t = new Date()
    t.setHours(0, 0, 0, 0)
    t.setDate(t.getDate() + WINDOW_SIZE)
    return t
  })

  useEffect(() => {
    saveHoursWindow(windowStart, windowEnd)
  }, [windowStart, windowEnd])

  const scrollRef = useRef(null)
  useHorizonLayout(scrollRef)
  const hasScrolledInitialRef = useRef(false)
  const lastExpandLeftRef = useRef(0)
  const lastExpandRightRef = useRef(0)
  const justExpandedLeftRef = useRef(false)

  const dates = getDates(windowStart, windowEnd)

  const expandLeft = useCallback(() => {
    const now = Date.now()
    if (now - lastExpandLeftRef.current < COOLDOWN_MS) return
    lastExpandLeftRef.current = now
    justExpandedLeftRef.current = true
    setWindowStart((prev) => {
      const next = new Date(prev)
      next.setDate(prev.getDate() - EXPAND_DAYS)
      return next
    })
  }, [])

  const expandRight = useCallback(() => {
    const now = Date.now()
    if (now - lastExpandRightRef.current < COOLDOWN_MS) return
    lastExpandRightRef.current = now
    setWindowEnd((prev) => {
      const next = new Date(prev)
      next.setDate(prev.getDate() + EXPAND_DAYS)
      return next
    })
  }, [])

  useLayoutEffect(() => {
    if (!justExpandedLeftRef.current) return
    const container = scrollRef.current
    if (container) container.scrollLeft += EXPAND_DAYS * measureHorizon(container).width
    justExpandedLeftRef.current = false
  }, [windowStart])

  useLayoutEffect(() => {
    if (dates.length === 0) return
    const hasToday = dates.some((d) => toDayId(d) === todayIdStr)
    if (hasToday) return
    const ts = new Date()
    ts.setHours(0, 0, 0, 0)
    const ws = new Date(ts)
    ws.setDate(ws.getDate() - WINDOW_SIZE)
    const we = new Date(ts)
    we.setDate(we.getDate() + WINDOW_SIZE)
    setWindowStart(ws)
    setWindowEnd(we)
    hasScrolledInitialRef.current = false
  }, [dates, todayIdStr])

  useEffect(() => {
    const container = scrollRef.current
    if (!container) return
    const onScroll = () => {
      const { scrollLeft, scrollWidth, clientWidth } = container
      const maxScroll = scrollWidth - clientWidth
      if (maxScroll <= 0) return
      if (scrollLeft < EDGE_THRESHOLD) expandLeft()
      if (scrollLeft > maxScroll - EDGE_THRESHOLD) expandRight()
    }
    container.addEventListener('scroll', onScroll, { passive: true })
    return () => container.removeEventListener('scroll', onScroll)
  }, [expandLeft, expandRight])

                                                                           
  useLayoutEffect(() => {
    if (hasScrolledInitialRef.current) return
    const container = scrollRef.current
    if (!container) return
    const todayIndex = dates.findIndex((d) => toDayId(d) === todayIdStr)
    if (todayIndex < 0) return

    const applyScroll = () => {
      const scrollLeft = horizonOffset(container, todayIndex)
      container.scrollLeft = scrollLeft

      const nowHour = new Date().getHours()
      const targetHour = Math.max(6, nowHour - 1)
      container.scrollTop = targetHour * HOUR_HEIGHT
    }

    applyScroll()
    if (container.clientWidth === 0) requestAnimationFrame(applyScroll)
    hasScrolledInitialRef.current = true
  }, [dates, todayIdStr])

  function scrollToToday() {
    const container = scrollRef.current
    if (!container) return
    const idx = dates.findIndex((d) => toDayId(d) === todayIdStr)
    if (idx < 0) return
    container.scrollTo({
      left: horizonOffset(container, idx),
      behavior: 'smooth',
    })
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0 relative">
      <HoursDndProvider scrollRef={scrollRef} hourHeight={HOUR_HEIGHT}>
      {                                        }
      <div
        ref={scrollRef}
        className="horizon-scroll flex-1 overflow-scroll hide-scrollbar min-h-0 min-w-0"
      >
        {                                                                        }
        <div className="inline-flex flex-row">
          {                                              }
          <div
            data-hour-rail
            className="sticky left-0 z-20 w-14 flex-shrink-0 bg-newton-charcoal border-r border-newton-border">
            {                                            }
            <div className="sticky top-0 z-30 h-[69px] bg-newton-charcoal border-b border-newton-border" />
            {                 }
            <div style={{ height: 24 * HOUR_HEIGHT }}>
              {HOURS.map((h) => (
                <div
                  key={h}
                  style={{ height: HOUR_HEIGHT }}
                  className="flex items-start justify-end pr-2 pt-1"
                >
                  <span className="text-[10px] text-newton-muted leading-none select-none">
                    {formatHourLabel(h)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {                 }
          {dates.map((date) => (
            <HourColumn
              key={toDayId(date)}
              dayId={toDayId(date)}
              date={date}
              isToday={date.toDateString() === todayStr}
              hourHeight={HOUR_HEIGHT}
            />
          ))}
        </div>
      </div>

      </HoursDndProvider>
      <button
        onClick={scrollToToday}
        className="timeline-today fixed bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-newton-surface border border-newton-border text-newton-text text-sm font-medium hover:bg-newton-border/50 hover:border-newton-muted transition-colors shadow-lg z-10"
      >
        Today
      </button>
    </div>
  )
}

export default HoursView
