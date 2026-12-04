import { createPortal } from 'react-dom'
import { useDraggable } from '@dnd-kit/core'
import { useHoursDrag, scrollAtPointer } from './HoursDndProvider'
import { blockEnd, layoutTimeBlocks, snapTo15, MIN_DURATION } from '../utils/timeBlocks'
import { useState, useRef, useEffect } from 'react'
import { useTasks } from '../context/TaskContext'
import { DAYS } from '../utils/constants'
import { isDayScopedTask } from '../utils/taskBuckets'
import TaskPopUp from './TaskPopUp'

const HOURS = Array.from({ length: 24 }, (_, i) => i)

function formatMinutes(mins) {
  const h = Math.floor(mins / 60) % 24
  const m = mins % 60
  const period = h < 12 ? 'AM' : 'PM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return m === 0 ? `${hour} ${period}` : `${hour}:${String(m).padStart(2, '0')} ${period}`
}

function TaskTimeBlock({ task, hourHeight, lane, lanes }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })
  const { lastDragEndAtRef, scrollRef } = useHoursDrag()
  const resizeCleanup = useRef(null)
  useEffect(() => () => resizeCleanup.current?.(), [])
  const { toggleTask, rescheduleTimedTask, deleteTask } = useTasks()
  const [popUpOpen, setPopUpOpen] = useState(false)
  const [localEndTime, setLocalEndTime] = useState(blockEnd(task))
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const menuButtonRef = useRef(null)
  const [menuPosition, setMenuPosition] = useState({})
  const isResizingRef = useRef(false)

                                                                   
  useEffect(() => {
    if (!isResizingRef.current) {
      setLocalEndTime(blockEnd(task))
    }
  }, [task.endTime, task.startTime])

  useEffect(() => {
    if (!menuOpen) return
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target) && !menuButtonRef.current?.contains(e.target)) setMenuOpen(false)
    }
    function closeMenu(e) {
      if (e.type === 'scroll' || e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', handleClickOutside)
    document.addEventListener('keydown', closeMenu)
    window.addEventListener('scroll', closeMenu, true)
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside)
      document.removeEventListener('keydown', closeMenu)
      window.removeEventListener('scroll', closeMenu, true)
    }
  }, [menuOpen])

  const startMin = task.startTime ?? 0
  const endMin = localEndTime
  const top = (startMin / 60) * hourHeight
  const height = Math.max(((endMin - startMin) / 60) * hourHeight, hourHeight / 2)

  function handleResizeStart(e) {
    e.preventDefault()
    e.stopPropagation()
    if (e.button !== 0) return
    isResizingRef.current = true
    const startY = e.clientY
    const initialScroll = scrollRef.current.scrollTop
    const initialEnd = blockEnd(task)
    let current = initialEnd
    let point = { x: e.clientX, y: e.clientY }
    let frame
    function tick() {
      scrollAtPointer(scrollRef.current, point, true)
      const delta = point.y - startY + scrollRef.current.scrollTop - initialScroll
      current = Math.max(task.startTime + MIN_DURATION, Math.min(1440, snapTo15(initialEnd + delta / hourHeight * 60)))
      setLocalEndTime(current)
      frame = requestAnimationFrame(tick)
    }
    function move(ev) { if (ev.pointerId === e.pointerId) point = { x: ev.clientX, y: ev.clientY } }
    function cleanup() {
      cancelAnimationFrame(frame)
      isResizingRef.current = false
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerup', up)
      document.removeEventListener('pointercancel', cancel)
      document.removeEventListener('keydown', key)
      resizeCleanup.current = null
      lastDragEndAtRef.current = Date.now()
    }
    function up(ev) {
      if (ev.pointerId !== e.pointerId) return
      const delta = ev.clientY - startY + scrollRef.current.scrollTop - initialScroll
      current = Math.max(task.startTime + MIN_DURATION, Math.min(1440, snapTo15(initialEnd + delta / hourHeight * 60)))
      setLocalEndTime(current)
      cleanup()
      rescheduleTimedTask(task.id, { dayId: task.dayId, startTime: task.startTime, endTime: current })
    }
    function cancel() { cleanup(); setLocalEndTime(initialEnd) }
    function key(ev) { if (ev.key === 'Escape') { ev.stopPropagation(); cancel() } }
    resizeCleanup.current = cleanup
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', up)
    document.addEventListener('pointercancel', cancel)
    document.addEventListener('keydown', key)
    frame = requestAnimationFrame(tick)
  }

  function handleBlockClick(e) {
    if (Date.now() - lastDragEndAtRef.current < 350) return
    if (e.target.closest('[data-resize]') || e.target.closest('button')) return
    setPopUpOpen(true)
  }

  const isCompleted = task.completed

  return (
    <>
      <div
        ref={setNodeRef}
        {...listeners}
        onMouseDown={(e) => { if (!e.target.closest('button, [data-resize]')) listeners?.onMouseDown?.(e) }}
        onTouchStart={(e) => { if (!e.target.closest('button, [data-resize]')) listeners?.onTouchStart?.(e) }}
        data-task-block="true"
        role="button"
        tabIndex={0}
        onClick={handleBlockClick}
        onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); handleBlockClick(e) } }}
        style={{ top, height, left: `calc(${lane / lanes * 100}% + 4px)`, width: `calc(${100 / lanes}% - 8px)`, position: 'absolute', opacity: isDragging ? 0.35 : undefined }}
        className={`group rounded-lg border flex flex-col overflow-hidden cursor-pointer select-none z-10 transition-opacity ${
          isCompleted
            ? 'bg-newton-surface/40 border-newton-border/50 opacity-60'
            : 'bg-newton-surface border-newton-border hover:border-newton-muted'
        }`}
      >
        {                  }
        <div className="flex-1 min-h-0 flex items-start gap-1.5 px-2 pt-1.5 pb-1 overflow-hidden">
          {              }
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); toggleTask(task.id) }}
            className="flex-shrink-0 mt-0.5 w-4 h-4 rounded border border-newton-border bg-transparent hover:border-newton-muted flex items-center justify-center transition-colors"
            aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
          >
            {task.completed && (
              <svg className="w-2.5 h-2.5 text-newton-text" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            )}
          </button>

          <div className="flex-1 min-w-0 overflow-hidden">
            <p className={`text-xs font-medium leading-tight truncate ${isCompleted ? 'line-through text-newton-muted' : 'text-newton-text'}`}>
              {task.title}
            </p>
            <p className="text-[10px] text-newton-muted leading-tight mt-0.5">
              {formatMinutes(startMin)} – {formatMinutes(endMin)}
            </p>
          </div>

          {                  }
          <div className="hour-block-actions relative flex-shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100" >
            <button
              type="button"
              ref={menuButtonRef}
              aria-label="Task options"
              onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setMenuPosition({ top: Math.min(r.bottom + 4, window.innerHeight - 60), left: Math.max(8, Math.min(r.right - 130, window.innerWidth - 138)) }); setMenuOpen(!menuOpen) }}
              className="p-0.5 rounded hover:bg-newton-charcoal text-newton-muted hover:text-newton-text transition-colors"
              title="Options"
            >
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
              </svg>
            </button>
            {menuOpen && createPortal(
              <div ref={menuRef} style={menuPosition} className="fixed py-1 min-w-[130px] bg-newton-surface border border-newton-border rounded-lg shadow-lg z-[100]">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); deleteTask(task.id); setMenuOpen(false) }}
                  className="w-full px-3 py-2 text-left text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  Delete task
                </button>
              </div>, document.body
            )}
          </div>
        </div>

        {                   }
        <div
          data-resize="true"
          onPointerDown={handleResizeStart}
          style={{ touchAction: 'none' }}
          className="h-2 flex-shrink-0 cursor-ns-resize flex items-center justify-center hover:bg-newton-border/30 rounded-b-lg"
          title="Drag to resize"
        >
          <div className="w-6 h-0.5 rounded-full bg-newton-border/60" />
        </div>
      </div>

      {popUpOpen && <TaskPopUp task={task} onClose={() => setPopUpOpen(false)} />}
    </>
  )
}

                                                                                 

function HourColumn({ dayId, date, isToday, hourHeight }) {
  const { tasks, addTimedTask } = useTasks()
  const { preview } = useHoursDrag()
  const dayName = DAYS[date.getDay()]
  const dateStr = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })

  const timedTasks = tasks
    .filter((t) => isDayScopedTask(t) && t.dayId === dayId && Number.isFinite(t.startTime))
    .sort((a, b) => a.startTime - b.startTime)

  const layout = layoutTimeBlocks(timedTasks)

                          
  const [addingAtHour, setAddingAtHour] = useState(null)                             
  const [addingTitle, setAddingTitle] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    if (addingAtHour !== null && inputRef.current) {
      inputRef.current.focus()
    }
  }, [addingAtHour])

  function handleSlotClick(h, e) {
                                                                        
    if (e.target.closest('[data-resize]') || e.target.closest('[data-task-block]')) return
    setAddingAtHour(h)
    setAddingTitle('')
  }

  function handleAddKeyDown(e) {
    if (e.key === 'Enter') {
      const title = addingTitle.trim()
      if (title) {
        const startTime = addingAtHour * 60
        const endTime = startTime + 60
        addTimedTask(dayId, title, startTime, Math.min(endTime, 1440))
      }
      cancelAdd()
    } else if (e.key === 'Escape') {
      cancelAdd()
    }
  }

  function cancelAdd() {
    setAddingAtHour(null)
    setAddingTitle('')
  }

  return (
    <div
      className={`horizon-column flex-shrink-0 border-r border-newton-border ${isToday ? 'bg-newton-surface/10' : ''}`}
      data-day-id={dayId}
    >
      {                          }
      <div
        className={`sticky top-0 z-30 flex items-start justify-between gap-2 px-4 py-4 border-b border-newton-border ${
          isToday ? 'bg-newton-surface/80' : 'bg-newton-charcoal'
        } backdrop-blur-sm`}
      >
        <div className="min-w-0">
          <h2 className={`text-lg font-semibold leading-tight ${isToday ? 'text-newton-today' : 'text-newton-text'}`}>
            {dayName}
          </h2>
          <p className={`text-sm mt-0.5 ${isToday ? 'text-newton-today' : 'text-newton-muted'}`}>
            {dateStr}
          </p>
        </div>
      </div>

      {               }
      <div
        data-hour-grid={dayId}
        style={{ height: 24 * hourHeight, position: 'relative' }}
      >
        {                                               }
        {HOURS.map((h) => (
          <div
            key={h}
            style={{ top: h * hourHeight, height: hourHeight, position: 'absolute', width: '100%' }}
            className="border-b border-newton-border/30"
            onClick={(e) => handleSlotClick(h, e)}
          >
            {                           }
            {addingAtHour === h && (
              <div
                style={{ position: 'absolute', top: 4, left: 4, right: 4, zIndex: 20 }}
                onClick={(e) => e.stopPropagation()}
              >
                <input
                  ref={inputRef}
                  value={addingTitle}
                  onChange={(e) => setAddingTitle(e.target.value)}
                  onKeyDown={handleAddKeyDown}
                  onBlur={cancelAdd}
                  placeholder={`Add… ${formatMinutes(h * 60)}`}
                  className="w-full px-2 py-1 text-xs bg-newton-surface border border-newton-border rounded-lg text-newton-text placeholder-newton-muted focus:outline-none focus:border-newton-muted"
                />
              </div>
            )}
          </div>
        ))}

        {preview?.dayId === dayId && (
          <div className="absolute left-1 right-1 z-20 pointer-events-none rounded-lg border-2 border-newton-today bg-newton-surface/80 px-2 text-xs text-newton-text"
            style={{ top: preview.startTime / 60 * hourHeight, height: (preview.endTime - preview.startTime) / 60 * hourHeight }}>
            {formatMinutes(preview.startTime)} – {formatMinutes(preview.endTime)}
          </div>
        )}
        {                      }
        {timedTasks.map((task) => (
          <TaskTimeBlock key={task.id} task={task} hourHeight={hourHeight} {...layout.get(task.id)} />
        ))}
      </div>
    </div>
  )
}

export default HourColumn
