import { parseDayIdLocal } from './calendarHorizon.js'

export const MIN_DURATION = 30
export const snapTo15 = (minutes) => Math.round(minutes / 15) * 15
export const blockEnd = (task) => task.endTime ?? Math.min(1440, task.startTime + 60)

export function validSchedule({ dayId, startTime, endTime }) {
  return !!parseDayIdLocal(dayId) && Number.isInteger(startTime) && Number.isInteger(endTime)
    && startTime >= 0 && endTime <= 1440 && endTime - startTime >= MIN_DURATION
}

export function movedSchedule(task, dayId, minutes) {
  const duration = blockEnd(task) - task.startTime
  const startTime = Math.max(0, Math.min(1440 - duration, snapTo15(minutes)))
  return { dayId, startTime, endTime: startTime + duration }
}

export function layoutTimeBlocks(tasks) {
  const sorted = [...tasks].sort((a, b) => a.startTime - b.startTime || blockEnd(a) - blockEnd(b) || a.id.localeCompare(b.id))
  const result = new Map()
  let group = [], ends = [], groupEnd = -1
  function flush() {
    for (const { task, lane } of group) result.set(task.id, { lane, lanes: ends.length })
    group = []; ends = []; groupEnd = -1
  }
  for (const task of sorted) {
    if (task.startTime >= groupEnd) flush()
    let lane = ends.findIndex((end) => end <= task.startTime)
    if (lane < 0) lane = ends.length
    ends[lane] = blockEnd(task)
    groupEnd = Math.max(groupEnd, blockEnd(task))
    group.push({ task, lane })
  }
  flush()
  return result
}
