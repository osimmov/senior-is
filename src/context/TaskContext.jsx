import { createActivityEvent, taskPeriod } from '../utils/activityLog'
import { applyRankingOrder, dayRankingSnapshot } from '../utils/taskRanking'
import { toDayIdLocal } from '../utils/calendarHorizon'
import { validSchedule } from '../utils/timeBlocks'
import { createContext, useContext, useReducer, useEffect, useCallback, useRef } from 'react'
import { loadTasks, saveTasks, loadChangeLog, saveChangeLog, loadUser } from '../utils/storage'
import { ACTIONS } from '../utils/constants'
import {
  BUCKET_KIND,
  isDayScopedTask,
  tasksInBucket,
  migrateTaskFromStorage,
} from '../utils/taskBuckets'

const TaskContext = createContext(null)

function generateId() {
  return `task_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function bucketStorageKey(task) {
  if (task.weekId) return `week:${task.weekId}`
  if (task.monthId) return `month:${task.monthId}`
  if (task.yearId) return `year:${task.yearId}`
  return `day:${task.dayId}`
}

                                                                            
function normalizeTaskOrders(tasks) {
  const byKey = new Map()
  for (const t of tasks) {
    const key = bucketStorageKey(t)
    if (!byKey.has(key)) byKey.set(key, [])
    byKey.get(key).push(t)
  }
  const idToOrder = new Map()
  for (const [, arr] of byKey) {
    const sorted = [...arr].sort((a, b) => {
      const oa = typeof a.order === 'number' ? a.order : Number.MAX_SAFE_INTEGER
      const ob = typeof b.order === 'number' ? b.order : Number.MAX_SAFE_INTEGER
      if (oa !== ob) return oa - ob
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    })
    sorted.forEach((t, i) => idToOrder.set(t.id, i))
  }
  return tasks.map((t) => ({ ...t, order: idToOrder.get(t.id) ?? 0 }))
}

function maxOrderForBucket(tasks, kind, id) {
  return tasksInBucket(tasks, kind, id).reduce((m, t) => Math.max(m, typeof t.order === 'number' ? t.order : -1), -1)
}

function sortTasksForBucket(tasks, kind, id) {
  return tasksInBucket(tasks, kind, id).sort((a, b) => {
    const oa = typeof a.order === 'number' ? a.order : 0
    const ob = typeof b.order === 'number' ? b.order : 0
    if (oa !== ob) return oa - ob
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  })
}

function todayDayId() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return toDayIdLocal(d)
}

function rollIncompleteTasksToToday(tasks, todayId) {
  const toRoll = tasks.filter(
    (t) => isDayScopedTask(t) && t.dayId && t.startTime == null && !t.completed && t.dayId < todayId
  )
  if (toRoll.length === 0) return tasks

  const sortedRoll = [...toRoll].sort((a, b) => {
    if (a.dayId !== b.dayId) return a.dayId.localeCompare(b.dayId)
    return (typeof a.order === 'number' ? a.order : 0) - (typeof b.order === 'number' ? b.order : 0)
  })

  let nextOrder = maxOrderForBucket(tasks, BUCKET_KIND.DAY, todayId) + 1
  const idToNewOrder = new Map()
  for (const t of sortedRoll) {
    idToNewOrder.set(t.id, nextOrder++)
  }

  return tasks.map((t) =>
    idToNewOrder.has(t.id) ? { ...t, dayId: todayId, order: idToNewOrder.get(t.id) } : t
  )
}

function taskWithBucketFields(kind, id) {
  const base = { weekId: undefined, monthId: undefined, yearId: undefined }
  if (kind === BUCKET_KIND.DAY) return { ...base, dayId: id }
  if (kind === BUCKET_KIND.WEEK) return { ...base, dayId: undefined, weekId: id }
  if (kind === BUCKET_KIND.MONTH) return { ...base, dayId: undefined, monthId: id }
  if (kind === BUCKET_KIND.YEAR) return { ...base, dayId: undefined, yearId: id }
  return { ...base, dayId: id }
}

function stripUndefined(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined))
}

function carryoverEvents(before, after, userId) {
  const previous = new Map(before.map(task => [task.id, task]))
  return after.filter(task => previous.get(task.id).dayId !== task.dayId).map(task =>
    createActivityEvent({ action: ACTIONS.RESCHEDULED, before: previous.get(task.id), after: task, userId, source: 'automatic' }))
}

                                                                             
function repairDayScopedDayIds(tasks, todayId) {
  return tasks.map((t) => {
    if (t.weekId || t.monthId || t.yearId) return t
    const d = t.dayId && String(t.dayId).trim()
    if (d) return { ...t, dayId: d }
    return { ...t, dayId: todayId }
  })
}

export function taskReducer(state, action) {
  switch (action.type) {
    case 'INIT': {
      const tid = todayDayId()
      const migrated = action.tasks.map(migrateTaskFromStorage)
      const repaired = repairDayScopedDayIds(migrated, tid)
      const normalized = normalizeTaskOrders(repaired)
      const tasks = rollIncompleteTasksToToday(normalized, tid)
      return {
        tasks,
        changeLog: [...carryoverEvents(normalized, tasks, action.user), ...action.changeLog],
        user: action.user,
      }
    }
    case 'ROLL_INCOMPLETE_TO_TODAY': {
      const nextTasks = rollIncompleteTasksToToday(state.tasks, action.todayId)
      if (nextTasks === state.tasks) return state
      return { ...state, tasks: nextTasks, changeLog: [...carryoverEvents(state.tasks, nextTasks, state.user), ...state.changeLog] }
    }
    case 'ADD_TASK': {
      const nextOrder = maxOrderForBucket(state.tasks, BUCKET_KIND.DAY, action.dayId) + 1
      const newTask = stripUndefined({
        id: generateId(),
        dayId: action.dayId,
        title: action.title.trim(),
        description: action.description || '',
        completed: false,
        createdAt: new Date().toISOString(),
        order: nextOrder,
        ...(action.startTime !== undefined && { startTime: action.startTime }),
        ...(action.endTime !== undefined && { endTime: action.endTime }),
      })
      const tasks = [...state.tasks, newTask]
      const logEntry = createActivityEvent({ action: ACTIONS.CREATED, after: newTask, userId: state.user })
      return {
        ...state,
        tasks,
        changeLog: [logEntry, ...state.changeLog],
      }
    }
    case 'ADD_TASK_BUCKET': {
      const { kind, id, title, description } = action
      const nextOrder = maxOrderForBucket(state.tasks, kind, id) + 1
      const newTask = stripUndefined({
        id: generateId(),
        ...taskWithBucketFields(kind, id),
        title: title.trim(),
        description: description || '',
        completed: false,
        createdAt: new Date().toISOString(),
        order: nextOrder,
      })
      const tasks = [...state.tasks, newTask]
      const logEntry = createActivityEvent({ action: ACTIONS.CREATED, after: newTask, userId: state.user })
      return {
        ...state,
        tasks,
        changeLog: [logEntry, ...state.changeLog],
      }
    }
    case 'TOGGLE_TASK': {
      const task = state.tasks.find((t) => t.id === action.taskId)
      if (!task) return state
      const completed = !task.completed
      const tasks = state.tasks.map((t) =>
        t.id === action.taskId ? { ...t, completed } : t
      )
      const logEntry = createActivityEvent({ action: completed ? ACTIONS.COMPLETED : ACTIONS.UNCOMPLETED, before: task, after: { ...task, completed }, userId: state.user })
      return {
        ...state,
        tasks,
        changeLog: [logEntry, ...state.changeLog],
      }
    }
    case 'RESCHEDULE_TIMED_TASK': {
      const prev = state.tasks.find((t) => t.id === action.taskId)
      const schedule = action.schedule
      if (!prev || !isDayScopedTask(prev) || prev.startTime == null || !validSchedule(schedule)) return state
      if (prev.dayId === schedule.dayId && prev.startTime === schedule.startTime && prev.endTime === schedule.endTime) return state
      const changedDay = prev.dayId !== schedule.dayId
      const tasks = state.tasks.map((t) => t.id === prev.id ? {
        ...t, ...schedule,
        order: changedDay ? maxOrderForBucket(state.tasks, BUCKET_KIND.DAY, schedule.dayId) + 1 : t.order,
      } : t)
      return { ...state, tasks: changedDay ? normalizeTaskOrders(tasks) : tasks,
        changeLog: changedDay ? [createActivityEvent({ action: ACTIONS.RESCHEDULED, before: prev,
          after: tasks.find(t => t.id === prev.id), userId: state.user }), ...state.changeLog] : state.changeLog }
    }
    case 'UPDATE_TASK': {
      const prev = state.tasks.find((t) => t.id === action.taskId)
      if (!prev) return state
      const updates = { ...action.updates }
      const changed = Object.keys(updates).filter(key => (key === 'description' ? prev[key] ?? '' : prev[key]) !== updates[key])
      if (!changed.length) return state
      const tasks = state.tasks.map((t) =>
        t.id === action.taskId ? { ...t, ...updates } : t
      )
      const next = tasks.find(t => t.id === prev.id)
      const moved = JSON.stringify(taskPeriod(prev)) !== JSON.stringify(taskPeriod(next))
      const logEntry = createActivityEvent({ action: moved ? ACTIONS.RESCHEDULED : ACTIONS.EDITED, before: prev, after: next, userId: state.user })
      return {
        ...state,
        tasks,
        changeLog: [logEntry, ...state.changeLog],
      }
    }
    case 'DELETE_TASK': {
      const task = state.tasks.find((t) => t.id === action.taskId)
      if (!task) return state
      const tasks = state.tasks.filter((t) => t.id !== action.taskId)
      const logEntry = createActivityEvent({ action: ACTIONS.DELETED, before: task, userId: state.user })
      return {
        ...state,
        tasks,
        changeLog: [logEntry, ...state.changeLog],
      }
    }
    case 'APPLY_DAY_PRIORITIZATION': {
      const tasks = applyRankingOrder(state.tasks, action.dayId, action.orderedTaskIds, action.expectedSnapshot)
      return { ...state, ...(tasks ? { tasks } : {}), prioritizationResult: {
        requestId: action.requestId, success: !!tasks,
        snapshot: tasks ? dayRankingSnapshot(tasks, action.dayId) : null,
      } }
    }
    case 'REORDER_TASKS_IN_DAY': {
      const { dayId, orderedIds } = action
      const orderMap = new Map(orderedIds.map((id, i) => [id, i]))
      const tasks = state.tasks.map((t) =>
        isDayScopedTask(t) && t.dayId === dayId && orderMap.has(t.id)
          ? { ...t, order: orderMap.get(t.id) }
          : t
      )
      return { ...state, tasks }
    }
    case 'REORDER_TASKS_IN_BUCKET': {
      const { kind, id, orderedIds } = action
      const orderMap = new Map(orderedIds.map((tid, i) => [tid, i]))
      const idsInBucket = new Set(tasksInBucket(state.tasks, kind, id).map((t) => t.id))
      const tasks = state.tasks.map((t) => {
        if (!idsInBucket.has(t.id) || !orderMap.has(t.id)) return t
        return { ...t, order: orderMap.get(t.id) }
      })
      return { ...state, tasks }
    }
    case 'MOVE_TASK_TO_DAY': {
      const { taskId, targetDayId, insertIndex } = action
      const task = state.tasks.find((t) => t.id === taskId)
      if (!task || !isDayScopedTask(task)) return state
      const sourceDayId = task.dayId
      if (sourceDayId === targetDayId) return state

      const targetSorted = sortTasksForBucket(state.tasks, BUCKET_KIND.DAY, targetDayId).map((t) => t.id)
      const insertAt = Math.max(0, Math.min(insertIndex, targetSorted.length))
      const newTargetIds = [...targetSorted.slice(0, insertAt), taskId, ...targetSorted.slice(insertAt)]

      const sourceSorted = sortTasksForBucket(state.tasks, BUCKET_KIND.DAY, sourceDayId)
        .filter((t) => t.id !== taskId)
        .map((t) => t.id)

      const tasks = state.tasks.map((t) => {
        if (t.id === taskId) {
          return { ...t, dayId: targetDayId, order: newTargetIds.indexOf(taskId) }
        }
        if (isDayScopedTask(t) && t.dayId === targetDayId) {
          const o = newTargetIds.indexOf(t.id)
          return o === -1 ? t : { ...t, order: o }
        }
        if (isDayScopedTask(t) && t.dayId === sourceDayId) {
          const o = sourceSorted.indexOf(t.id)
          return o === -1 ? t : { ...t, order: o }
        }
        return t
      })

      const logEntry = createActivityEvent({ action: ACTIONS.RESCHEDULED, before: task, after: tasks.find(t => t.id === task.id), userId: state.user })
      return {
        ...state,
        tasks,
        changeLog: [logEntry, ...state.changeLog],
      }
    }
    case 'MOVE_TASK_TO_BUCKET': {
      const { taskId, targetKind, targetId, insertIndex } = action
      const task = state.tasks.find((t) => t.id === taskId)
      if (!task) return state

      const sourceKind =
        task.weekId ? BUCKET_KIND.WEEK : task.monthId ? BUCKET_KIND.MONTH : task.yearId ? BUCKET_KIND.YEAR : BUCKET_KIND.DAY
      const sourceId = task.weekId || task.monthId || task.yearId || task.dayId
      if (sourceKind === targetKind && sourceId === targetId) return state

      const targetSorted = sortTasksForBucket(state.tasks, targetKind, targetId).map((t) => t.id)
      const insertAt = Math.max(0, Math.min(insertIndex, targetSorted.length))
      const newTargetIds = [...targetSorted.slice(0, insertAt), taskId, ...targetSorted.slice(insertAt)]

      const sourceSorted = sortTasksForBucket(state.tasks, sourceKind, sourceId)
        .filter((t) => t.id !== taskId)
        .map((t) => t.id)

      const bucketFields = taskWithBucketFields(targetKind, targetId)
      const tasks = state.tasks.map((t) => {
        if (t.id === taskId) {
          return stripUndefined({
            ...t,
            ...bucketFields,
            order: newTargetIds.indexOf(taskId),
          })
        }
        if (
          (targetKind === BUCKET_KIND.DAY && isDayScopedTask(t) && t.dayId === targetId) ||
          (targetKind === BUCKET_KIND.WEEK && t.weekId === targetId) ||
          (targetKind === BUCKET_KIND.MONTH && t.monthId === targetId) ||
          (targetKind === BUCKET_KIND.YEAR && t.yearId === targetId)
        ) {
          const o = newTargetIds.indexOf(t.id)
          return o === -1 ? t : { ...t, order: o }
        }
        if (
          (sourceKind === BUCKET_KIND.DAY && isDayScopedTask(t) && t.dayId === sourceId) ||
          (sourceKind === BUCKET_KIND.WEEK && t.weekId === sourceId) ||
          (sourceKind === BUCKET_KIND.MONTH && t.monthId === sourceId) ||
          (sourceKind === BUCKET_KIND.YEAR && t.yearId === sourceId)
        ) {
          const o = sourceSorted.indexOf(t.id)
          return o === -1 ? t : { ...t, order: o }
        }
        return t
      })

      const logEntry = createActivityEvent({ action: ACTIONS.RESCHEDULED, before: task, after: tasks.find(t => t.id === task.id), userId: state.user })
      return {
        ...state,
        tasks,
        changeLog: [logEntry, ...state.changeLog],
      }
    }
    case 'RESCHEDULE_TASK': {
      const task = state.tasks.find((t) => t.id === action.taskId)
      if (!task || !isDayScopedTask(task) || task.dayId === action.newDayId) return state
      const othersOnNewDay = state.tasks.filter(
        (t) => isDayScopedTask(t) && t.dayId === action.newDayId && t.id !== task.id
      )
      const nextOrder =
        othersOnNewDay.reduce((m, t) => Math.max(m, typeof t.order === 'number' ? t.order : -1), -1) + 1
      const tasks = state.tasks.map((t) =>
        t.id === action.taskId ? { ...t, dayId: action.newDayId, order: nextOrder } : t
      )
      const logEntry = createActivityEvent({ action: ACTIONS.RESCHEDULED, before: task, after: tasks.find(t => t.id === task.id), userId: state.user })
      return {
        ...state,
        tasks,
        changeLog: [logEntry, ...state.changeLog],
      }
    }
    case 'SET_USER': {
      return { ...state, user: action.user }
    }
    default:
      return state
  }
}

export function TaskProvider({ children }) {
                                                                        
  const [state, dispatch] = useReducer(taskReducer, null, () => taskReducer({}, {
    type: 'INIT', tasks: loadTasks(), changeLog: loadChangeLog(), user: loadUser(),
  }))

  const lastCalendarDayRef = useRef(null)

  useEffect(() => {
    lastCalendarDayRef.current = todayDayId()
    function maybeRollForNewDay() {
      const tid = todayDayId()
      if (tid !== lastCalendarDayRef.current) {
        lastCalendarDayRef.current = tid
        dispatch({ type: 'ROLL_INCOMPLETE_TO_TODAY', todayId: tid })
      }
    }
    const interval = window.setInterval(maybeRollForNewDay, 60_000)
    function onVisibility() {
      if (document.visibilityState === 'visible') maybeRollForNewDay()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  useEffect(() => {
                                                                            
    saveTasks(state.tasks)
    saveChangeLog(state.changeLog)
  }, [state.tasks, state.changeLog])

  const addTask = useCallback((dayId, title, description = '') => {
    dispatch({ type: 'ADD_TASK', dayId, title, description })
  }, [])

  const addTimedTask = useCallback((dayId, title, startTime, endTime) => {
    dispatch({ type: 'ADD_TASK', dayId, title, description: '', startTime, endTime })
  }, [])

  const addTaskToBucket = useCallback((kind, id, title, description = '') => {
    dispatch({ type: 'ADD_TASK_BUCKET', kind, id, title, description })
  }, [])

  const toggleTask = useCallback((taskId) => {
    dispatch({ type: 'TOGGLE_TASK', taskId })
  }, [])

  const updateTask = useCallback((taskId, updates) => {
    dispatch({ type: 'UPDATE_TASK', taskId, updates })
  }, [])

  const deleteTask = useCallback((taskId) => {
    dispatch({ type: 'DELETE_TASK', taskId })
  }, [])

  const rescheduleTask = useCallback((taskId, newDayId) => {
    dispatch({ type: 'RESCHEDULE_TASK', taskId, newDayId })
  }, [])

  const reorderTasksInDay = useCallback((dayId, orderedIds) => {
    dispatch({ type: 'REORDER_TASKS_IN_DAY', dayId, orderedIds })
  }, [])

  const reorderTasksInBucket = useCallback((kind, id, orderedIds) => {
    dispatch({ type: 'REORDER_TASKS_IN_BUCKET', kind, id, orderedIds })
  }, [])

  const moveTaskToDay = useCallback((taskId, targetDayId, insertIndex) => {
    dispatch({ type: 'MOVE_TASK_TO_DAY', taskId, targetDayId, insertIndex })
  }, [])

  const moveTaskToBucket = useCallback((taskId, targetKind, targetId, insertIndex) => {
    dispatch({ type: 'MOVE_TASK_TO_BUCKET', taskId, targetKind, targetId, insertIndex })
  }, [])

  const rescheduleTimedTask = useCallback((taskId, schedule) => {
    dispatch({ type: 'RESCHEDULE_TIMED_TASK', taskId, schedule })
  }, [])

  const applyDayPrioritization = useCallback((dayId, orderedTaskIds, expectedSnapshot) => {
    const requestId = generateId()
    dispatch({ type: 'APPLY_DAY_PRIORITIZATION', dayId, orderedTaskIds, expectedSnapshot, requestId })
    return requestId
  }, [])

  const value = {
    applyDayPrioritization,
    prioritizationResult: state.prioritizationResult,
    rescheduleTimedTask,
    tasks: state.tasks,
    changeLog: state.changeLog,
    user: state.user,
    addTask,
    addTimedTask,
    addTaskToBucket,
    toggleTask,
    updateTask,
    deleteTask,
    rescheduleTask,
    reorderTasksInDay,
    reorderTasksInBucket,
    moveTaskToDay,
    moveTaskToBucket,
  }

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>
}

export function useTasks() {
  const ctx = useContext(TaskContext)
  if (!ctx) throw new Error('useTasks must be used within TaskProvider')
  return ctx
}
