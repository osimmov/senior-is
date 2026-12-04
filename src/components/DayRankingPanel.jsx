import { useEffect, useRef, useState } from 'react'
import { DndContext, MouseSensor, TouchSensor, KeyboardSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useTasks } from '../context/TaskContext'
import { dayRankingSnapshot, sameSnapshot, buildRankingContext, loadRankingDraft, saveRankingDraft } from '../utils/taskRanking'
                                           
                                                                        
import { fetchTaskRanking } from '../utils/rankingClient'

const buttonClass = 'rounded-lg border border-newton-border px-3 py-2 text-xs font-medium text-newton-text hover:bg-newton-border transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
const inputClass = 'w-full rounded-lg border border-newton-border bg-newton-charcoal px-3 py-2 text-sm text-newton-text placeholder:text-newton-muted focus:outline-none focus:ring-1 focus:ring-newton-muted'

function formatTime(minutes) {
  if (minutes === 1440) return 'Midnight'
  const hour = Math.floor(minutes / 60)
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

function RankingRow({ task, reason, index, disabled }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, disabled })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, position: 'relative', zIndex: isDragging ? 10 : undefined }}
      className={`rounded-lg border border-newton-border bg-newton-charcoal px-3 py-3 ${isDragging ? 'shadow-lg' : ''}`}>
      <div className="flex items-start gap-2">
        <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners} disabled={disabled} aria-label={`Drag ${task.title}`} style={{ touchAction: 'none' }}
          className="mt-0.5 cursor-grab text-newton-muted hover:text-newton-text active:cursor-grabbing disabled:opacity-40">
          <svg className="h-4 w-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            {[4, 8, 12].map(y => <g key={y}><circle cx="5" cy={y} r="1" /><circle cx="11" cy={y} r="1" /></g>)}
          </svg>
        </button>
        <span className="text-sm font-medium text-newton-today">{index + 1}.</span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-medium text-newton-text">{task.title}</p>
          {Number.isFinite(task.startTime) && <p className="mt-1 text-xs text-newton-muted">Scheduled {formatTime(task.startTime)} – {formatTime(task.endTime ?? Math.min(1440, task.startTime + 60))}</p>}
          <p className="mt-1.5 break-words text-xs leading-relaxed text-newton-muted">{reason}</p>
        </div>
      </div>
    </li>
  )
}

export default function DayRankingPanel({ dayId }) {
  const { tasks, changeLog, applyDayPrioritization, prioritizationResult } = useTasks()
  const [draft, setDraft] = useState(() => loadRankingDraft(dayId))
                                                                   
  const [instructions, setInstructions] = useState(() => draft?.instructions ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [storageError, setStorageError] = useState('')
  const request = useRef(null)
  const pendingApply = useRef(null)
  const snapshot = dayRankingSnapshot(tasks, dayId)
  const eligible = snapshot.filter(t => !t.completed)
  const stale = !!draft && !sameSnapshot(snapshot, draft.snapshot)
  const guidanceChanged = !!draft && instructions !== (draft.instructions ?? '')
  const edited = !!draft && !sameSnapshot(draft.order, draft.suggestion.items.map(item => item.taskId))
  const applied = !!draft && !stale && sameSnapshot(draft.order, draft.appliedOrder)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  useEffect(() => () => { request.current?.abort(); request.current = null }, [dayId])
  useEffect(() => {
    if (!draft) return
    try { saveRankingDraft(dayId, draft); setStorageError('') }
    catch { setStorageError('This browser could not save the ranking draft.') }
  }, [dayId, draft])

  useEffect(() => {
    if (!pendingApply.current || prioritizationResult?.requestId !== pendingApply.current) return
    pendingApply.current = null
    if (!prioritizationResult.success) {
      setError('Tasks changed. Refresh to apply.')
      return
    }
    setDraft(previous => previous && ({ ...previous, snapshot: prioritizationResult.snapshot, appliedOrder: [...previous.order] }))
    setError('')
  }, [prioritizationResult])

  function makeDraft(source, suggestion) {
    return { version: 1, snapshot: source, suggestion, instructions, order: suggestion.items.map(item => item.taskId), generatedAt: new Date().toISOString(), appliedOrder: null }
  }

  async function generate() {
    if (request.current || !eligible.length) return
    setError('')
    if (eligible.length === 1) {
      setDraft(makeDraft(snapshot, { summary: 'One unfinished task remains.', items: [{ taskId: eligible[0].id, reason: 'This is the only unfinished task on this day.' }] }))
      return
    }
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    let timedOut = false
    const timeout = setTimeout(() => { timedOut = true; controller.abort() }, 90_000)
    try {
      const context = buildRankingContext({ tasks, dayId, changeLog,                    instructions,
        draftOrder: draft && !stale ? draft.order : null })
      const suggestion = await fetchTaskRanking(context, controller.signal)
      if (request.current !== controller) return
      setDraft(makeDraft(snapshot, suggestion))
    } catch (err) {
      if (request.current !== controller) return
      setError(timedOut ? 'Ranking timed out. Please try again.' : err.message || 'Could not rank tasks.')
    } finally {
      clearTimeout(timeout)
      if (request.current === controller) { request.current = null; setLoading(false) }
    }
  }

  function move(from, to) {
    if (loading || stale || !draft || to < 0 || to >= draft.order.length) return
    setDraft(previous => ({ ...previous, order: arrayMove(previous.order, from, to) }))
  }

  const shownDraft = draft || (eligible.length === 1 ? makeDraft(snapshot, {
    summary: 'One unfinished task remains.', items: [{ taskId: eligible[0].id, reason: 'This is the only unfinished task on this day.' }],
  }) : null)
  const draftTasks = new Map((shownDraft?.snapshot || []).map(t => [t.id, t]))
  const reasons = new Map((shownDraft?.suggestion.items || []).map(item => [item.taskId, item.reason]))

  return (
    <div id="day-ranking-panel" role="tabpanel" aria-labelledby="day-ranking-tab" className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {                                           
                                                                                                     
                  
          }
        <label className="block text-sm text-newton-text">
          {draft ? 'Adjust priorities' : 'What matters today?'}
          <textarea aria-label="Ranking guidance" value={instructions} onChange={e => setInstructions(e.target.value)} disabled={loading} rows={2}
            placeholder="Optional guidance" className={`${inputClass} mt-1.5`} />
        </label>
        {storageError && <p role="status" className="text-xs text-newton-muted">{storageError}</p>}
        {!eligible.length && <p className="text-sm text-newton-muted">No unfinished tasks.</p>}
        {stale && eligible.length > 0 && <p role="status" className="rounded-lg border border-newton-border p-3 text-xs text-newton-today">Tasks changed. Refresh to apply.</p>}
        {error && <div role="alert" className="rounded-lg border border-red-800/50 bg-red-900/20 p-3 text-sm text-red-200">{error} <button type="button" onClick={generate} disabled={loading || !eligible.length} className="underline disabled:opacity-40">Retry</button></div>}
        {loading && <p role="status" className="text-sm text-newton-muted">Ranking…</p>}
        {!!eligible.length && shownDraft && <>
          {edited && <p className="text-xs text-newton-today">Order edited</p>}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
            if (over && active.id !== over.id) move(shownDraft.order.indexOf(active.id), shownDraft.order.indexOf(over.id))
          }}>
            <SortableContext items={shownDraft.order} strategy={verticalListSortingStrategy}>
              <ol className="space-y-2" aria-label="Suggested task priorities">
                {shownDraft.order.map((id, index) => <RankingRow key={id} task={draftTasks.get(id)} reason={reasons.get(id)} index={index} disabled={loading || stale || eligible.length < 2} />)}
              </ol>
            </SortableContext>
          </DndContext>
        </>}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-newton-border px-4 py-3">
        {eligible.length > 1 && (!draft || stale || guidanceChanged) && <button type="button" onClick={generate} disabled={loading} className={buttonClass}>{guidanceChanged ? 'Rank again' : stale ? 'Refresh' : 'Rank tasks'}</button>}
        {stale && eligible.length === 1 && <button type="button" onClick={generate} className={buttonClass}>Refresh</button>}
        {draft && eligible.length > 1 && <>
          <button type="button" disabled={loading || stale || !edited} onClick={() => setDraft(previous => ({ ...previous, order: previous.suggestion.items.map(item => item.taskId) }))} className={buttonClass}>Reset</button>
          <button type="button" disabled={loading || stale || applied} onClick={() => { pendingApply.current = applyDayPrioritization(dayId, draft.order, draft.snapshot) }}
            className={`${buttonClass.replace('text-newton-text', 'text-newton-surface')} ml-auto bg-newton-text hover:bg-newton-text/90`}>Apply to day</button>
        </>}
        {applied && <p role="status" className="w-full text-xs text-newton-today">Applied</p>}
      </div>
    </div>
  )
}
