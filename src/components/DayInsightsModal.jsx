import DayRankingPanel from './DayRankingPanel'
import { useEffect, useRef, useState } from 'react'
import { BUCKET_KIND } from '../utils/taskBuckets'
import { INSIGHTS_PROVIDER } from '../utils/constants'
import MarkdownContent from './MarkdownContent'

const TITLE = {
  [BUCKET_KIND.DAY]: 'Day',
  [BUCKET_KIND.WEEK]: 'Week',
  [BUCKET_KIND.MONTH]: 'Month',
  [BUCKET_KIND.YEAR]: 'Year',
}

const EMPTY_COPY = {
  [BUCKET_KIND.DAY]: 'No tasks on this day.',
  [BUCKET_KIND.WEEK]: 'No tasks on the days of this week or on the week column.',
  [BUCKET_KIND.MONTH]: 'No tasks on the days of this month or on the month column.',
  [BUCKET_KIND.YEAR]: 'No tasks in this year.',
}

const BILLING_HINT_RE = /credit|balance|billing|too low|purchase credits|plans?\s*&?\s*billing/i
const AUTH_HINT_RE = /invalid x-api-key|authentication_error|api key/i

                                                             
function insightErrorDisplay(error) {
  if (!error || typeof error !== 'string') return error
  const t = error.trim()
  if (!t.startsWith('{')) return error
  try {
    const j = JSON.parse(t)
    const msg = j?.error?.message
    if (typeof msg === 'string' && msg.trim()) return msg.trim()
  } catch {
                
  }
  return error
}

function ClaudeErrorHint({ message }) {
  if (BILLING_HINT_RE.test(message)) {
    return (
      <>
        Add credits or a paid plan in{' '}
        <a
          href="https://console.anthropic.com/settings/plans"
          target="_blank"
          rel="noopener noreferrer"
          className="text-newton-text underline hover:no-underline"
        >
          Anthropic Plans &amp; billing
        </a>
        . The API key is fine; this is an account balance limit.
      </>
    )
  }
  if (AUTH_HINT_RE.test(message)) {
    return (
      <>
        Check <code className="bg-newton-surface px-1 rounded">ANTHROPIC_API_KEY</code> in{' '}
        <code className="bg-newton-surface px-1 rounded">.env</code> (full key starting with{' '}
        <code className="bg-newton-surface px-1 rounded">sk-ant-</code>).
      </>
    )
  }
  return (
    <>
      Run <code className="bg-newton-surface px-1 rounded">npm run dev:coach-proxy</code> (or{' '}
      <code className="bg-newton-surface px-1 rounded">npm run dev:full</code>), restart{' '}
      <code className="bg-newton-surface px-1 rounded">npm run dev</code> after changing{' '}
      <code className="bg-newton-surface px-1 rounded">VITE_*</code>, and see{' '}
      <code className="bg-newton-surface px-1 rounded">.env.example</code>.
    </>
  )
}

export default function DayInsightsModal({
  horizonKind = BUCKET_KIND.DAY,
  dateLabel,
  dayId,
  onClose,
  response,
  error,
  loading,
  onRegenerate,
  modelName,
  entryCount,
}) {
  const popupRef = useRef(null)
  const insightsTabRef = useRef(null)
  const rankingTabRef = useRef(null)
  const titleWord = TITLE[horizonKind] || 'Horizon'
  const emptyCopy = EMPTY_COPY[horizonKind] || EMPTY_COPY[BUCKET_KIND.DAY]
  const errorDisplay = insightErrorDisplay(error)
  const isDay = horizonKind === BUCKET_KIND.DAY

  const [activeTab, setActiveTab] = useState('insights')
  useEffect(() => {
    function handleClickOutside(e) {
      if (popupRef.current && !popupRef.current.contains(e.target)) onClose()
    }
    function handleEscape(e) {
      if (e.key !== 'Escape') return
      onClose()
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [onClose])

  const selectTab = (tab) => {
    setActiveTab(tab)
  }

  const handleTabKeyDown = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const tabs = ['insights', 'ranking']
    const direction = event.key === 'ArrowRight' ? 1 : -1
    const nextTab = tabs[(tabs.indexOf(activeTab) + direction + tabs.length) % tabs.length]
    selectTab(nextTab)
    const refs = { insights: insightsTabRef, ranking: rankingTabRef }
    refs[nextTab].current?.focus()
  }

  const isEmpty = entryCount === 0

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <div
        ref={popupRef}
        className="responsive-dialog w-full max-w-lg max-h-[85vh] flex flex-col bg-newton-surface border border-newton-border rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="horizon-insights-title"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-newton-border flex-shrink-0">
          <h2 id="horizon-insights-title" className="text-base font-semibold text-newton-text truncate min-w-0">
            {isDay ? `${titleWord} · ${dateLabel}` : `${titleWord} insights · ${dateLabel}`}
          </h2>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-newton-charcoal text-newton-muted hover:text-newton-text transition-colors"
              aria-label="Close"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {isDay && (
          <div
            className="flex border-b border-newton-border px-4 flex-shrink-0"
            role="tablist"
            aria-label="Day tools"
          >
            <button
              ref={insightsTabRef}
              type="button"
              id="day-insights-tab"
              role="tab"
              aria-selected={activeTab === 'insights'}
              aria-controls="day-insights-panel"
              tabIndex={activeTab === 'insights' ? 0 : -1}
              onClick={() => selectTab('insights')}
              onKeyDown={handleTabKeyDown}
              className={`border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === 'insights'
                  ? 'border-newton-today text-newton-text'
                  : 'border-transparent text-newton-muted hover:text-newton-text'
              }`}
            >
              Insights
            </button>
            <button
              ref={rankingTabRef}
              type="button"
              id="day-ranking-tab"
              role="tab"
              aria-selected={activeTab === 'ranking'}
              aria-controls="day-ranking-panel"
              tabIndex={activeTab === 'ranking' ? 0 : -1}
              onClick={() => selectTab('ranking')}
              onKeyDown={handleTabKeyDown}
              className={`border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === 'ranking'
                  ? 'border-newton-today text-newton-text'
                  : 'border-transparent text-newton-muted hover:text-newton-text'
              }`}
            >
              Ranking
            </button>
          </div>
        )}

        {(!isDay || activeTab === 'insights') && (
          <div
            id={isDay ? 'day-insights-panel' : undefined}
            role={isDay ? 'tabpanel' : undefined}
            aria-labelledby={isDay ? 'day-insights-tab' : undefined}
            className="flex-1 min-h-0 overflow-y-auto px-4 py-3"
          >
            {isEmpty && <p className="text-newton-muted text-sm">{emptyCopy}</p>}

            {!isEmpty && error && (
              <div className="rounded-lg bg-red-900/20 border border-red-800/50 text-red-200 text-sm p-3">
                {errorDisplay}
                <p className="mt-2 text-newton-muted text-xs">
                  {INSIGHTS_PROVIDER === 'claude' ? (
                    <ClaudeErrorHint message={errorDisplay} />
                  ) : (
                    <>
                      Make sure Ollama is running and the model is pulled:{' '}
                      <code className="bg-newton-surface px-1 rounded">ollama pull {modelName}</code>
                    </>
                  )}
                </p>
              </div>
            )}

            {!isEmpty && response && (
              <MarkdownContent>{response}</MarkdownContent>
            )}

            {!isEmpty && loading && !response && !error && (
              <p className="text-newton-muted text-sm">Generating…</p>
            )}

            {!isEmpty && !loading && !response && !error && (
              <p className="text-newton-muted text-sm">Preparing insights…</p>
            )}
          </div>
        )}

        {isDay && activeTab === 'ranking' && (
          <DayRankingPanel key={dayId} dayId={dayId} />
        )}

        {!isEmpty && (!isDay || activeTab === 'insights') && (
          <div className="px-4 py-3 border-t border-newton-border flex-shrink-0">
            <button
              type="button"
              onClick={onRegenerate}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-newton-charcoal hover:bg-newton-border text-newton-text text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Generating…' : 'Regenerate'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
