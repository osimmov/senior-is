import { accountStorage } from './accountStorage.js'
import { toDayIdLocal, parseDayIdLocal } from './calendarHorizon'
import { STORAGE_KEYS } from './constants'

export function loadTasks() {
  try {
    const data = accountStorage.getItem(STORAGE_KEYS.TASKS)
    return data ? JSON.parse(data) : []
  } catch {
    return []
  }
}

export function saveTasks(tasks) {
  accountStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks))
}

export function loadChangeLog() {
  try {
    const data = accountStorage.getItem(STORAGE_KEYS.CHANGE_LOG)
    return data ? JSON.parse(data) : []
  } catch {
    return []
  }
}

export function saveChangeLog(entries) {
  accountStorage.setItem(STORAGE_KEYS.CHANGE_LOG, JSON.stringify(entries))
}

export function loadUser() {
  try {
    const data = accountStorage.getItem(STORAGE_KEYS.USER)
    return data || 'Newton user'
  } catch {
    return 'Newton user'
  }
}

export function saveUser(name) {
  accountStorage.setItem(STORAGE_KEYS.USER, name)
}

export function loadDateWindow() {
  try {
    const data = accountStorage.getItem(STORAGE_KEYS.DATE_WINDOW)
    if (!data) return null
    const { start, end } = JSON.parse(data)
    if (!start || !end) return null
    const localStart = parseDayIdLocal(start)
    const localEnd = parseDayIdLocal(end)
    return localStart && localEnd ? { start: localStart, end: localEnd } : null
  } catch {
    return null
  }
}

export function saveDateWindow(start, end) {
  try {
    accountStorage.setItem(STORAGE_KEYS.DATE_WINDOW, JSON.stringify({
      start: toDayIdLocal(start),
      end: toDayIdLocal(end),
    }))
  } catch {}
}

                                                
export function loadDayInsights() {
  try {
    const data = accountStorage.getItem(STORAGE_KEYS.DAY_INSIGHTS)
    if (!data) return {}
    const parsed = JSON.parse(data)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export function saveDayInsights(map) {
  try {
    accountStorage.setItem(STORAGE_KEYS.DAY_INSIGHTS, JSON.stringify(map))
  } catch {}
}

                                                                                                        
export function loadHorizonInsights() {
  try {
    const data = accountStorage.getItem(STORAGE_KEYS.HORIZON_INSIGHTS)
    if (data) {
      const parsed = JSON.parse(data)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    }
    const legacy = accountStorage.getItem(STORAGE_KEYS.DAY_INSIGHTS)
    if (legacy) {
      const old = JSON.parse(legacy)
      if (old && typeof old === 'object' && !Array.isArray(old)) {
        const next = {}
        for (const k of Object.keys(old)) {
          next[`day:${k}`] = old[k]
        }
        return next
      }
    }
  } catch {}
  return {}
}

export function saveHorizonInsights(map) {
  try {
    accountStorage.setItem(STORAGE_KEYS.HORIZON_INSIGHTS, JSON.stringify(map))
  } catch {}
}

const INSIGHT_PROMPT_KINDS = new Set(['day', 'week', 'month', 'year'])

                                                                           
export function loadInsightSystemPrompts() {
  try {
    const data = accountStorage.getItem(STORAGE_KEYS.INSIGHT_SYSTEM_PROMPTS)
    if (!data) return {}
    const parsed = JSON.parse(data)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out = {}
    for (const k of Object.keys(parsed)) {
      if (!INSIGHT_PROMPT_KINDS.has(k)) continue
      const v = parsed[k]
      if (typeof v === 'string' && v.trim() !== '') out[k] = v.trim()
    }
    return out
  } catch {
    return {}
  }
}

export function saveInsightSystemPrompts(map) {
  try {
    accountStorage.setItem(STORAGE_KEYS.INSIGHT_SYSTEM_PROMPTS, JSON.stringify(map))
  } catch {}
}

export function loadHorizonTab() {
  try {
    const t = accountStorage.getItem(STORAGE_KEYS.HORIZON_TAB)
    if (t === 'day' || t === 'hours' || t === 'week' || t === 'month' || t === 'year') return t
  } catch {}
  return 'day'
}

export function saveHorizonTab(tab) {
  try {
    accountStorage.setItem(STORAGE_KEYS.HORIZON_TAB, tab)
  } catch {}
}

export function loadWeekWindow() {
  try {
    const d = accountStorage.getItem(STORAGE_KEYS.WEEK_WINDOW)
    if (!d) return null
    const { first, last } = JSON.parse(d)
    if (first && last) return { first, last }
  } catch {}
  return null
}

export function saveWeekWindow(firstWeekId, lastWeekId) {
  try {
    accountStorage.setItem(STORAGE_KEYS.WEEK_WINDOW, JSON.stringify({ first: firstWeekId, last: lastWeekId }))
  } catch {}
}

export function loadMonthWindow() {
  try {
    const d = accountStorage.getItem(STORAGE_KEYS.MONTH_WINDOW)
    if (!d) return null
    const { first, last } = JSON.parse(d)
    if (first && last) return { first, last }
  } catch {}
  return null
}

export function saveMonthWindow(firstMonthId, lastMonthId) {
  try {
    accountStorage.setItem(STORAGE_KEYS.MONTH_WINDOW, JSON.stringify({ first: firstMonthId, last: lastMonthId }))
  } catch {}
}

export function loadYearWindow() {
  try {
    const d = accountStorage.getItem(STORAGE_KEYS.YEAR_WINDOW)
    if (!d) return null
    const { first, last } = JSON.parse(d)
    if (first != null && last != null) return { first: String(first), last: String(last) }
  } catch {}
  return null
}

export function saveYearWindow(firstYear, lastYear) {
  try {
    accountStorage.setItem(STORAGE_KEYS.YEAR_WINDOW, JSON.stringify({ first: String(firstYear), last: String(lastYear) }))
  } catch {}
}

export function loadHoursWindow() {
  try {
    const data = accountStorage.getItem(STORAGE_KEYS.HOURS_WINDOW)
    if (!data) return null
    const { start, end } = JSON.parse(data)
    if (!start || !end) return null
    const localStart = parseDayIdLocal(start)
    const localEnd = parseDayIdLocal(end)
    return localStart && localEnd ? { start: localStart, end: localEnd } : null
  } catch {
    return null
  }
}

export function saveHoursWindow(start, end) {
  try {
    accountStorage.setItem(STORAGE_KEYS.HOURS_WINDOW, JSON.stringify({
      start: toDayIdLocal(start),
      end: toDayIdLocal(end),
    }))
  } catch {}
}
