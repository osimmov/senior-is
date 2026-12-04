import { useEffect, useMemo, useRef, useState } from 'react'
import { useTasks } from '../context/TaskContext'
import TaskPopUp from './TaskPopUp'
import {
  isoWeekNumber,
  monthIdFromDate,
  startOfISOWeek,
  toDayIdLocal,
} from '../utils/calendarHorizon'

const WEEKDAY_SHORT = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const MONTH_TASK_PREVIEW_COUNT = 4

function sameCalendarDay(a, b) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate()
}

function monthDates(anchor) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
  const start = startOfISOWeek(first)
  const lastWeekStart = startOfISOWeek(last)
  const end = new Date(lastWeekStart)
  end.setDate(end.getDate() + 6)

  const dates = []
  for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    dates.push(new Date(cursor))
  }
  return dates
}

function Chevron({ direction }) {
  return (
    <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
        d={direction === 'left' ? 'M15 18l-6-6 6-6' : 'M9 6l6 6-6 6'}
      />
    </svg>
  )
}

function PeriodCard({ title, sideLabel, children, controls }) {
  return (
    <section className="relative min-h-[118px] overflow-visible rounded-xl border border-newton-border bg-newton-surface/35 pr-11">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <h2 className="text-xl font-semibold tracking-tight text-newton-text">{title}</h2>
        <div className="flex items-center gap-1">{controls}</div>
      </div>
      <div className="px-4 pb-4">{children}</div>
      <div className="absolute inset-y-0 right-0 flex w-11 items-start justify-center rounded-r-xl border-l border-newton-border bg-newton-charcoal/30 pt-4">
        <span className="text-sm font-medium text-newton-muted [writing-mode:vertical-rl] rotate-180">
          {sideLabel}
        </span>
      </div>
    </section>
  )
}

function SmallControl({ label, onClick, children, strong = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 rounded-md px-1.5 py-1 transition-colors hover:bg-newton-charcoal hover:text-newton-text ${
        strong ? 'text-sm font-semibold text-newton-text' : 'text-newton-muted'
      }`}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}

function CompactTask({ task, onToggle, onDelete, menuAbove = false }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [popUpOpen, setPopUpOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return

    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  return (
    <>
      <div className="group flex w-full items-center gap-1 rounded-md px-1 py-1 hover:bg-newton-charcoal/70">
        <button
          type="button"
          onClick={() => onToggle(task.id)}
          className="flex h-4 w-4 flex-none items-center justify-center rounded border border-newton-muted/70"
          aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
          aria-pressed={task.completed}
          title={task.completed ? 'Mark incomplete' : 'Mark complete'}
        >
            {task.completed && (
              <svg className="h-3 w-3 text-newton-text" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 011.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z" clipRule="evenodd" />
              </svg>
            )}
        </button>
        <button
          type="button"
          onClick={() => setPopUpOpen(true)}
          className="ml-1 flex min-w-0 flex-1 items-center gap-1.5 text-left"
          aria-label={`Open task: ${task.title}`}
        >
          <span className={`truncate text-xs text-newton-text ${task.completed ? 'text-newton-muted line-through' : ''}`}>
            {task.title}
          </span>
          {task.description && (
            <span className="flex-shrink-0 text-newton-muted" title="Has description">
              <svg aria-label="Has description" role="img" className="h-4 w-4" viewBox="0 0 16 12" fill="currentColor">
                <rect x="2" y="1" width="6" height="1.5" rx="0.5" />
                <rect x="2" y="5" width="10" height="1.5" rx="0.5" />
                <rect x="2" y="9" width="12" height="1.5" rx="0.5" />
              </svg>
            </span>
          )}
        </button>

        <div ref={menuRef} className="relative flex-none">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className={`flex h-5 w-5 items-center justify-center rounded-full text-newton-muted transition-colors hover:bg-newton-surface hover:text-newton-text focus:opacity-100 ${menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
            aria-label={`Options for ${task.title}`}
            aria-expanded={menuOpen}
            title="Options"
          >
            <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
            </svg>
          </button>

          {menuOpen && (
            <div className={`absolute right-0 z-30 min-w-[120px] rounded-lg border border-newton-border bg-newton-surface py-1 shadow-lg ${menuAbove ? 'bottom-full mb-1' : 'top-full mt-1'}`}>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  setPopUpOpen(true)
                }}
                className="w-full px-3 py-2 text-left text-sm text-newton-text transition-colors hover:bg-newton-charcoal"
              >
                Edit task
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(task.id)
                  setMenuOpen(false)
                }}
                className="w-full px-3 py-2 text-left text-sm text-red-400 transition-colors hover:bg-red-500/10"
              >
                Delete task
              </button>
            </div>
          )}
        </div>
      </div>

      {popUpOpen && <TaskPopUp task={task} onClose={() => setPopUpOpen(false)} />}
    </>
  )
}

export default function CalendarPanel() {
  const { tasks, addTask, toggleTask, deleteTask } = useTasks()
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [addingDayId, setAddingDayId] = useState(null)
  const [draft, setDraft] = useState('')
  const [monthTasksExpanded, setMonthTasksExpanded] = useState(false)
  const today = new Date()
  const dates = useMemo(() => monthDates(visibleMonth), [visibleMonth])
  const monthId = monthIdFromDate(visibleMonth)
  useEffect(() => {
    setMonthTasksExpanded(false)
  }, [monthId])
                                                      
  const rows = dates.length / 7

  const dayTasks = useMemo(() => {
    const grouped = new Map()
    tasks.forEach((task) => {
      if (!task.dayId || task.weekId || task.monthId || task.yearId) return
      if (!grouped.has(task.dayId)) grouped.set(task.dayId, [])
      grouped.get(task.dayId).push(task)
    })
    grouped.forEach((items) => items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)))
    return grouped
  }, [tasks])

  const monthTasks = tasks.filter((task) => task.monthId === monthId)
                                                                     

  function shiftMonth(delta) {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1))
    setAddingDayId(null)
    setDraft('')
  }

  function goToday() {
    const now = new Date()
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1))
  }

  function startAdding(dayId) {
    setAddingDayId(dayId)
    setDraft('')
  }

  function commitTask(event) {
    event.preventDefault()
    const title = draft.trim()
    if (title && addingDayId) addTask(addingDayId, title)
    setDraft('')
    setAddingDayId(null)
  }

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto hide-scrollbar bg-newton-charcoal p-3 sm:p-4">
      <div className="mb-3 grid max-w-5xl gap-3">
        {                                      
        
          }

        <PeriodCard
          title={visibleMonth.toLocaleDateString('en-US', { month: 'long' })}
          sideLabel={new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1).toLocaleDateString('en-US', { month: 'long' })}
          controls={(
            <>
              <SmallControl label="Go to today" onClick={goToday} strong>Today</SmallControl>
              <SmallControl label="Previous month" onClick={() => shiftMonth(-1)}><Chevron direction="left" /></SmallControl>
              <SmallControl label="Next month" onClick={() => shiftMonth(1)}><Chevron direction="right" /></SmallControl>
            </>
          )}
        >
          {monthTasks.length ? (
            <>
              <div id="calendar-month-tasks" className="grid max-w-md gap-1">
                {(monthTasksExpanded ? monthTasks : monthTasks.slice(0, MONTH_TASK_PREVIEW_COUNT)).map((task) => (
                  <CompactTask key={task.id} task={task} onToggle={toggleTask} onDelete={deleteTask} />
                ))}
              </div>
              {monthTasks.length > MONTH_TASK_PREVIEW_COUNT && (
                <button
                  type="button"
                  aria-expanded={monthTasksExpanded}
                  aria-controls="calendar-month-tasks"
                  onClick={() => setMonthTasksExpanded((expanded) => !expanded)}
                  className="mt-2 rounded px-2 py-1 text-xs font-medium text-newton-muted transition-colors hover:bg-newton-border hover:text-newton-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-newton-muted"
                >
                  {monthTasksExpanded ? 'Show less' : `Show ${monthTasks.length - MONTH_TASK_PREVIEW_COUNT} more`}
                </button>
              )}
            </>
          ) : (
            <p className="text-xs text-newton-muted/60">Monthly tasks will appear here.</p>
          )}
        </PeriodCard>
      </div>

      <section className="calendar-section min-h-[560px] flex-1 overflow-auto hide-scrollbar rounded-xl border border-newton-border bg-newton-surface/20" aria-label={`${visibleMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} calendar`}>
        <div className="calendar-grid grid min-h-full min-w-[780px] grid-cols-[repeat(7,minmax(0,1fr))_64px]" style={{ gridTemplateRows: `repeat(${rows}, minmax(112px, auto))` }}>
          {Array.from({ length: rows }, (_, weekIndex) => {
            const weekDates = dates.slice(weekIndex * 7, weekIndex * 7 + 7)
            return (
              <div key={toDayIdLocal(weekDates[0])} className="contents">
                {weekDates.map((date, dayIndex) => {
                  const dayId = toDayIdLocal(date)
                  const items = dayTasks.get(dayId) || []
                  const inMonth = date.getMonth() === visibleMonth.getMonth()
                  const isToday = sameCalendarDay(date, today)
                  return (
                    <article
                      key={dayId}
                      className={`calendar-day group relative min-h-0 overflow-visible border-newton-border p-2 ${
                        dayIndex < 6 ? 'border-r' : ''
                      } ${weekIndex < rows - 1 ? 'border-b' : ''} ${inMonth ? '' : 'bg-newton-charcoal/35'}`}
                    >
                      <header className="mb-2 flex h-6 items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-sm font-semibold ${
                            isToday ? 'bg-newton-today text-white' : inMonth ? 'text-newton-text' : 'text-newton-muted/55'
                          }`}>
                            {inMonth
                              ? date.getDate()
                              : date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                          </span>
                          <span className={`truncate text-[11px] font-medium ${inMonth ? 'text-newton-muted' : 'text-newton-muted/45'}`}>
                            {WEEKDAY_SHORT[dayIndex]}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => startAdding(dayId)}
                          className="flex h-5 w-5 items-center justify-center rounded-full border border-newton-muted/70 text-newton-muted opacity-0 transition-opacity hover:border-newton-text hover:text-newton-text focus:opacity-100 group-hover:opacity-100"
                          aria-label={`Add task on ${date.toLocaleDateString()}`}
                        >
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 20 20" stroke="currentColor"><path strokeLinecap="round" strokeWidth="1.7" d="M10 4v12M4 10h12" /></svg>
                        </button>
                      </header>

                      <div className="space-y-0.5 overflow-visible">
                        {addingDayId === dayId && (
                          <form onSubmit={commitTask}>
                            <input
                              autoFocus
                              value={draft}
                              onChange={(event) => setDraft(event.target.value)}
                              onBlur={() => { if (!draft.trim()) setAddingDayId(null) }}
                              onKeyDown={(event) => { if (event.key === 'Escape') setAddingDayId(null) }}
                              className="mb-1 w-full rounded-md border border-newton-muted bg-newton-charcoal px-2 py-1 text-xs text-newton-text outline-none focus:ring-1 focus:ring-newton-muted"
                              placeholder="Add a task…"
                              aria-label="Task title"
                            />
                          </form>
                        )}
                        {items.map((task) => <CompactTask key={task.id} task={task} onToggle={toggleTask} onDelete={deleteTask} menuAbove={weekIndex === rows - 1} />)}
                      </div>
                    </article>
                  )
                })}
                <aside className={`calendar-week p-2.5 ${weekIndex < rows - 1 ? 'border-b' : ''}`} aria-label={`Week ${isoWeekNumber(weekDates[0])}`}>
                  <span className="text-sm font-semibold text-newton-text">W{isoWeekNumber(weekDates[0])}</span>
                </aside>
              </div>
            )
          })}
        </div>
      </section>
    </main>
  )
}
