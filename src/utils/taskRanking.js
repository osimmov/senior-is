import { accountStorage } from './accountStorage.js'
import { isDayScopedTask } from './taskBuckets.js'

export function dayRankingSnapshot(tasks, dayId) {
  return tasks.filter(t => isDayScopedTask(t) && t.dayId === dayId)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.createdAt).localeCompare(String(b.createdAt)) || a.id.localeCompare(b.id))
    .map(t => ({ id: t.id, dayId: t.dayId, title: t.title, description: t.description || '', completed: !!t.completed,
      order: t.order ?? 0, createdAt: t.createdAt ?? '', startTime: t.startTime ?? null, endTime: t.endTime ?? null }))
}

export const sameSnapshot = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export function exactTaskOrder(ids, tasks) {
  return Array.isArray(ids) && ids.length === tasks.length && new Set(ids).size === ids.length
    && ids.every(id => typeof id === 'string' && tasks.some(t => t.id === id))
}

export function validateRanking(result, eligibleTasks) {
  if (!result || typeof result.summary !== 'string' || !result.summary.trim() || !Array.isArray(result.items)
      || !exactTaskOrder(result.items.map(item => item?.taskId), eligibleTasks)
      || result.items.some(item => typeof item.reason !== 'string' || !item.reason.trim())) {
    throw new Error('Claude returned an incomplete ranking. Please try again.')
  }
  return { summary: result.summary.trim(), items: result.items.map(({ taskId, reason }) => ({ taskId, reason: reason.trim() })) }
}

export function applyRankingOrder(tasks, dayId, orderedIds, expectedSnapshot) {
  const current = dayRankingSnapshot(tasks, dayId)
  if (!sameSnapshot(current, expectedSnapshot) || !exactTaskOrder(orderedIds, current.filter(t => !t.completed))) return null
  let openIndex = 0
  const order = new Map(current.map((task, index) => [task.completed ? task.id : orderedIds[openIndex++], index]))
  return tasks.map(t => order.has(t.id) ? { ...t, order: order.get(t.id) } : t)
}

export function buildRankingContext({ tasks, dayId, changeLog, preferences = '', instructions = '', draftOrder = null, now = new Date() }) {
  const snapshot = dayRankingSnapshot(tasks, dayId)
  const nowMs = now.getTime()
  const activity = changeLog.filter(e => {
    const timestamp = new Date(e.timestamp).getTime()
    return timestamp <= nowMs && timestamp >= nowMs - 7 * 24 * 60 * 60 * 1000
  }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 120)
    .map(({ action, taskName, timestamp, message, metadata }) => ({ action, taskName, timestamp, message, metadata }))
  return { dayId, currentLocalTime: now.toString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    tasks: snapshot.filter(t => !t.completed), completedTasks: snapshot.filter(t => t.completed),
    activity, preferences, instructions, draftOrder }
}

const PRIORITIES_KEY = 'newton_ranking_priorities'
const draftKey = dayId => `newton_day_ranking:${dayId}`
export function loadPriorities() {
  try { return accountStorage.getItem(PRIORITIES_KEY) || '' } catch { return '' }
}
export function savePriorities(value) { accountStorage.setItem(PRIORITIES_KEY, value) }
export function saveRankingDraft(dayId, draft) { accountStorage.setItem(draftKey(dayId), JSON.stringify(draft)) }
export function loadRankingDraft(dayId) {
  try {
    const draft = JSON.parse(accountStorage.getItem(draftKey(dayId)))
    if (draft?.version !== 1 || !Array.isArray(draft.snapshot) || draft.snapshot.some(t => t.dayId !== dayId)) return null
    const eligible = draft.snapshot.filter(t => !t.completed)
    validateRanking(draft.suggestion, eligible)
    if (!exactTaskOrder(draft.order, eligible)) return null
    return draft
  } catch { return null }
}
