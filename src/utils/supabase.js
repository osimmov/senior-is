import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const supabase = url && key ? createClient(url, key) : null

export async function loadWorkspace() {
  const { data, error } = await supabase.rpc('load_newton_workspace')
  if (error) throw error
  return data
}

export async function saveWorkspace(data, revision) {
  const { data: result, error } = await supabase.rpc('save_newton_workspace', {
    p_data: data, p_expected_revision: revision,
  })
  if (error) {
    if (error.code === '40001') {
      const conflict = new Error('Newton was changed in another tab or device. Download your unsaved copy, then load the latest cloud version.')
      conflict.code = 'NEWTON_CONFLICT'
      throw conflict
    }
    throw error
  }
  return result
}
