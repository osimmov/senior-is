import { COACH_RANK_URL } from './constants'
import { validateRanking } from './taskRanking'

export async function fetchTaskRanking(context, signal, fetchImpl = fetch) {
  const response = await fetchImpl(COACH_RANK_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(context), signal,
  })
  let result
  try { result = await response.json() } catch { throw new Error('Could not read the ranking response. Check that the coach proxy is running.') }
  if (!response.ok) throw new Error(result.error || 'Could not rank tasks. Please try again.')
  return validateRanking(result, context.tasks)
}
