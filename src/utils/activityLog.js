                                                                                        
export function taskPeriod(task) {
  if (!task) return null
  for (const kind of ['week', 'month', 'year', 'day']) {
    if (task[`${kind}Id`]) return { kind, id: task[`${kind}Id`] }
  }
  return null
}

function snapshot(task) {
  if (!task) return null
  return { title: task.title, completed: !!task.completed, period: taskPeriod(task),
    startTime: task.startTime ?? null, endTime: task.endTime ?? null }
}

function localDate(date, timezone) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const part = type => parts.find(p => p.type === type).value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function createActivityEvent({ action, before = null, after = null, userId, source = 'manual', now = new Date() }) {
  const task = after || before
  const from = taskPeriod(before)
  const to = taskPeriod(after)
  const period = to || from
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const metadata = { source, before: snapshot(before), after: snapshot(after),
    horizonPanel: period?.kind, horizonBucketId: period?.id }
  if (action === 'rescheduled') {
    metadata.from = from
    metadata.to = to
    if (from?.kind === 'day' && to?.kind === 'day') {
      Object.assign(metadata, { fromDay: from.id, toDay: to.id,
        fromStartTime: before.startTime ?? null, fromEndTime: before.endTime ?? null,
        startTime: after.startTime ?? null, endTime: after.endTime ?? null })
    }
  }
  return { schemaVersion: 2, id: `log_${globalThis.crypto.randomUUID()}`, action,
    taskId: task.id, taskName: task.title, timestamp: now.toISOString(),
    localDate: localDate(now, timezone), timezone, userId, metadata }
}

                                                                                    
export function normalizeActivityEvent(entry) {
  const m = entry.metadata || {}
  const fromDay = m.fromDay ?? entry.fromDay
  const toDay = m.toDay ?? entry.toDay
  const from = m.from ?? (fromDay ? { kind: 'day', id: fromDay } : null)
  const to = m.to ?? (toDay ? { kind: 'day', id: toDay } : null)
  const period = m.after?.period ?? m.before?.period ??
    (m.horizonPanel && m.horizonBucketId ? { kind: m.horizonPanel, id: m.horizonBucketId } : null) ?? to
  return { from, to, period, source: m.source ?? 'unknown', before: m.before ?? null, after: m.after ?? null }
}

export function activityDate(entry) {
  if (entry.localDate) return entry.localDate
  const date = new Date(entry.timestamp)
  return Number.isNaN(date.getTime()) ? 'unknown' : localDate(date, undefined)
}

export function activityTime(entry) {
  return new Date(entry.timestamp).toLocaleTimeString('en-US', {
    timeZone: entry.timezone, hour: 'numeric', minute: '2-digit', hour12: true,
    ...(entry.timezone ? { timeZoneName: 'short' } : {}),
  })
}

export function activityDateLabel(dayId) {
  if (dayId === 'unknown') return 'Unknown date'
  return new Date(`${dayId}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

function periodLabel(period) {
  if (!period) return ''
  if (period.kind === 'day') return new Date(`${period.id}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  if (period.kind === 'month') return new Date(`${period.id}-01T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  return `${period.kind === 'week' ? 'week ' : ''}${period.id}`
}

export function activityActionText(entry) {
  const { from, to, period, source } = normalizeActivityEvent(entry)
  if (entry.action === 'rescheduled' && from && to) {
    return `was ${source === 'automatic' ? 'automatically carried over' : 'moved'} from ${periodLabel(from)} to ${periodLabel(to)}`
  }
  const labels = { created: 'was created', edited: 'was edited', completed: 'was marked complete',
    uncompleted: 'was marked incomplete', deleted: 'was deleted', rescheduled: 'was rescheduled' }
  const label = labels[entry.action] || entry.action
  return `${label}${period && entry.action !== 'edited' ? ` · assigned to ${periodLabel(period)}` : ''}`
}
