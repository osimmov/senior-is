import { useState, useEffect } from 'react'
import DaysView from './DaysView'
import HoursView from './HoursView'
import WeeksView from './WeeksView'
import MonthsView from './MonthsView'
                                       
                                      
import { loadHorizonTab, saveHorizonTab } from '../utils/storage'

const TABS = [
  { id: 'day', label: 'Days' },
  { id: 'hours', label: 'Hours' },
  { id: 'week', label: 'Weeks' },
  { id: 'month', label: 'Months' },
                                    
]

export default function HorizonMainView() {
  const [tab, setTab] = useState(() => {
    const saved = loadHorizonTab()
    return TABS.some(({ id }) => id === saved) ? saved : 'day'
  })

  useEffect(() => {
    saveHorizonTab(tab)
  }, [tab])

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0">
      <nav
        className="flex w-full flex-shrink-0 flex-row items-stretch border-b border-newton-border bg-newton-charcoal/40"
        aria-label="Horizon scale"
      >
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex-1 min-w-0 py-2.5 text-center text-sm font-medium transition-colors ${
              tab === id
                ? 'bg-newton-surface text-newton-text'
                : 'text-newton-muted hover:text-newton-text hover:bg-newton-charcoal'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="flex-1 flex flex-col min-h-0 min-w-0">
        {tab === 'day' && <DaysView />}
        {tab === 'hours' && <HoursView />}
        {tab === 'week' && <WeeksView />}
        {tab === 'month' && <MonthsView />}
        {                                       }
      </div>
    </div>
  )
}
