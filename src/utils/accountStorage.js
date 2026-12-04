                                                                            
                                                                               
let activeStorage = null

export function setAccountStorage(storage) { activeStorage = storage }
export const accountStorage = {
  getItem(key) { return (activeStorage || globalThis.localStorage).getItem(key) },
  setItem(key, value) { return (activeStorage || globalThis.localStorage).setItem(key, value) },
}

                                                                          
export function createAccountStore({ initial, save, onChange = () => {}, delay = 400 }) {
  let values = { ...initial.data }
  let revision = initial.revision
  let generation = 0
  let savedGeneration = 0
  let timer = null
  let inFlight = null
  let disposed = false
  let status = 'saved'
  let error = null
  const emit = () => onChange({ status, error })
  const store = {
    getItem: key => values[key] ?? null,
    setItem(key, value) {
      if (disposed) return
      const text = String(value)
      if (values[key] === text) return
      values = { ...values, [key]: text }
      generation += 1
      if (status !== 'conflict' && status !== 'error') {
        status = 'saving'
        emit()
        clearTimeout(timer)
        timer = setTimeout(() => { store.flush().catch(() => {}) }, delay)
      }
    },
    async flush() {
      clearTimeout(timer)
      if (disposed) throw new Error('This account is no longer open.')
      if (status === 'conflict') throw error
      if (inFlight) {
        await inFlight
        if (generation !== savedGeneration) return store.flush()
        return
      }
      if (generation === savedGeneration) return
      status = 'saving'
      error = null
      emit()
      const nextGeneration = generation
      const snapshot = { ...values }
      inFlight = (async () => {
        try {
          const result = await save(snapshot, revision)
          if (disposed) return
          revision = result.revision
          savedGeneration = nextGeneration
          status = savedGeneration === generation ? 'saved' : 'saving'
        } catch (cause) {
          if (disposed) return
          error = cause
          status = cause.code === 'NEWTON_CONFLICT' ? 'conflict' : 'error'
          throw cause
        } finally {
          inFlight = null
          if (!disposed) emit()
        }
      })()
      await inFlight
      if (!disposed && generation !== savedGeneration) await store.flush()
    },
    get dirty() { return generation !== savedGeneration },
    get revision() { return revision },
    get status() { return status },
    exportData: () => ({ ...values }),
    dispose() { disposed = true; clearTimeout(timer) },
  }
  return store
}
