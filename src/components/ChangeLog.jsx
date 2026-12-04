
import { useTasks } from '../context/TaskContext'
import { activityDate, activityTime, activityDateLabel, activityActionText } from '../utils/activityLog'

const HORIZON_LABEL = {
  day: 'Days',
  week: 'Weeks',
  month: 'Months',
  year: 'Years',
}

function kindToLabel(kind) {
  return HORIZON_LABEL[kind] || kind
}

                                                                                               
function horizonBadgeText(entry) {
  const m = entry.metadata
  if (!m) {
    if (entry.action === 'rescheduled' && (entry.fromDay != null || entry.toDay != null)) return HORIZON_LABEL.day
    return null
  }
  if (m.from?.kind && m.to?.kind) {
    if (m.from.kind === m.to.kind) return kindToLabel(m.to.kind)
    return `${kindToLabel(m.from.kind)} → ${kindToLabel(m.to.kind)}`
  }
  if (m.horizonPanel && HORIZON_LABEL[m.horizonPanel]) {
    return HORIZON_LABEL[m.horizonPanel]
  }
  if (m.fromDay != null || m.toDay != null) return HORIZON_LABEL.day
  return null
}

function getActionIcon(action) {
  switch (action) {
    case 'completed':
      return (
        <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
      )
    case 'uncompleted':
      return (
        <svg className="w-4 h-4 text-newton-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      )
    case 'created':
    case 'rescheduled':
      return (
        <span className="text-newton-muted text-lg leading-none">✳</span>
      )
    case 'deleted':
      return (
        <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      )
    case 'edited':
    default:
      return (
        <svg className="w-4 h-4 text-newton-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
      )
  }
}

function ChangeLog({ fullView }) {
  const { changeLog } = useTasks()

                                       
  const grouped = changeLog.reduce((acc, entry) => {
    const date = activityDate(entry)
    if (!acc[date]) acc[date] = []
    acc[date].push(entry)
    return acc
  }, {})

  for (const entries of Object.values(grouped)) entries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))

  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  return (
    <aside
      className={`min-h-0 flex flex-col bg-newton-charcoal ${
        fullView ? 'flex-1 min-w-0 max-w-4xl' : 'w-[340px] flex-shrink-0 border-r border-newton-border'
      }`}
    >
      {                                         }
      <div className="px-4 py-4 border-b border-newton-border">
        <h2 className="text-xl font-semibold text-newton-text">Progress</h2>
      </div>

      {                 }
      <div className="min-h-0 flex-1 overflow-y-auto hide-scrollbar px-4 py-3">
        {sortedDates.length === 0 ? (
          <p className="text-sm text-newton-muted">No activity yet</p>
        ) : (
          sortedDates.map((date) => (
            <div key={date} className="mb-4">
              <h3 className="text-sm font-medium text-newton-text mb-2">
                {activityDateLabel(date)}
              </h3>
              <div className="space-y-2">
                {grouped[date].map((entry) => {
                  const horizon = horizonBadgeText(entry)
                  return (
                    <div
                      key={entry.id}
                      className="flex gap-2 items-start text-sm"
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        {getActionIcon(entry.action)}
                      </div>
                      <div className="flex-1 min-w-0 break-words">
                        <span className="text-newton-muted">{activityTime(entry)}</span>
                        {horizon ? (
                          <span className="ml-1 text-[10px] uppercase tracking-wide text-newton-muted/90 border border-newton-border rounded px-1 py-px align-middle">
                            {horizon}
                          </span>
                        ) : null}
                        <span className="text-newton-muted ml-1">
                          <span className="bg-newton-surface px-1.5 py-0.5 rounded text-newton-text">
                            {entry.taskName}
                          </span>
                          {' '}{activityActionText(entry)}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  )
}

export default ChangeLog
