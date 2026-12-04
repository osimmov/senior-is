import { createContext, useContext, useRef, useState, useEffect } from 'react'
import { DndContext, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { useTasks } from '../context/TaskContext'
import { movedSchedule } from '../utils/timeBlocks'

const HoursDragContext = createContext(null)
export const useHoursDrag = () => useContext(HoursDragContext)

export function scrollAtPointer(container, point, verticalOnly = false) {
  if (!container || !point) return
  const rect = container.getBoundingClientRect()
  if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) return
  const speed = (value, min, max) => value < min + 45 ? -8 : value > max - 45 ? 8 : 0
  container.scrollBy(verticalOnly ? 0 : speed(point.x, rect.left + 56, rect.right), speed(point.y, rect.top + 69, rect.bottom))
}

export default function HoursDndProvider({ children, scrollRef, hourHeight }) {
  const { tasks, rescheduleTimedTask } = useTasks()
  const [preview, setPreview] = useState(null)
  const session = useRef(null)
  const previewRef = useRef(null)
  const lastDragEndAtRef = useRef(0)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  )
  function destination() {
    const active = session.current
    if (!active) return null
    const { x, y } = active.point
    const grid = document.elementFromPoint(x, y)?.closest('[data-hour-grid]')
    if (!grid || !scrollRef.current?.contains(grid)) return null
    const minutes = (y - grid.getBoundingClientRect().top - active.grabY) / hourHeight * 60
    return { taskId: active.task.id, ...movedSchedule(active.task, grid.dataset.hourGrid, minutes) }
  }
  useEffect(() => {
    const track = (event) => {
      const p = event.touches?.[0] || event
      if (session.current && Number.isFinite(p.clientX)) session.current.point = { x: p.clientX, y: p.clientY }
    }
    document.addEventListener('mousemove', track, true)
    document.addEventListener('mouseup', track, true)
    document.addEventListener('touchmove', track, true)
    let frame
    function tick() {
      const active = session.current
      if (active) {
        scrollAtPointer(scrollRef.current, active.point)
        const next = destination()
        if (JSON.stringify(next) !== JSON.stringify(previewRef.current)) {
          previewRef.current = next
          setPreview(next)
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('mousemove', track, true)
      document.removeEventListener('mouseup', track, true)
      document.removeEventListener('touchmove', track, true)
    }
  }, [scrollRef, hourHeight])
  function finish(commit) {
    const next = destination()
    if (commit && next) rescheduleTimedTask(next.taskId, { dayId: next.dayId, startTime: next.startTime, endTime: next.endTime })
    session.current = null
    previewRef.current = null
    setPreview(null)
    lastDragEndAtRef.current = Date.now()
  }
  return (
    <HoursDragContext.Provider value={{ preview, lastDragEndAtRef, scrollRef }}>
      <DndContext sensors={sensors} autoScroll={false}
        onDragStart={({ active, activatorEvent }) => {
          const task = tasks.find((t) => t.id === active.id)
          const p = activatorEvent.touches?.[0] || activatorEvent
          if (!task) return
          session.current = { task, point: { x: p.clientX, y: p.clientY }, grabY: p.clientY - activatorEvent.target.closest('[data-task-block]').getBoundingClientRect().top }
        }}
        onDragEnd={() => finish(true)} onDragCancel={() => finish(false)}>
        {children}
      </DndContext>
    </HoursDragContext.Provider>
  )
}
