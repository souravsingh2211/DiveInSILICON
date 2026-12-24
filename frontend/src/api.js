// Small fetch wrapper for the FastAPI backend.
// In dev the Vite proxy forwards /api -> http://localhost:8000 (see vite.config.js).
// For production set VITE_API_URL, e.g. https://api.yourdomain.com/api
const BASE = import.meta.env.VITE_API_URL || '/api'
const KEY = 'diveinsilicon_token'

export const getToken = () => localStorage.getItem(KEY) || sessionStorage.getItem(KEY)
export const clearToken = () => { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY) }
// remember = true keeps the user signed in after the browser closes
export const setToken = (token, remember = true) => {
  clearToken()
  ;(remember ? localStorage : sessionStorage).setItem(KEY, token)
}

const DOWN = 'Cannot reach the server. Start the backend (backend\\run.ps1) and try again.'

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined })
  } catch {
    throw new Error(DOWN)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    // In development the Vite proxy answers 500/502/504 with no JSON when the backend is not running
    if (!data && res.status >= 500) throw new Error(DOWN)
    const d = data && data.detail
    let msg = 'Something went wrong'
    if (typeof d === 'string') msg = d
    else if (Array.isArray(d) && d[0]) msg = String(d[0].msg || msg).replace(/^Value error, /, '')
    throw Object.assign(new Error(msg), { status: res.status })
  }
  return data
}

export async function streamChat(messages, onDelta, signal) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`${BASE}/chat`, {
      method: 'POST', headers, body: JSON.stringify({ messages }), signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw Object.assign(new Error(DOWN), { status: 0 })
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null)
    if (!data && response.status >= 500) throw Object.assign(new Error(DOWN), { status: 0 })
    const detail = data?.detail
    throw Object.assign(new Error(typeof detail === 'string' ? detail : 'The assistant could not answer. Please try again.'), { status: response.status })
  }
  if (!response.body) throw new Error('This browser does not support streaming chat responses.')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done })
      const events = buffer.split(/\r?\n\r?\n/)
      buffer = events.pop() || ''
      for (const event of events) {
        const line = event.split(/\r?\n/).find(item => item.startsWith('data: '))
        if (!line) continue
        const payload = line.slice(6)
        if (payload === '[DONE]') return
        let data
        try { data = JSON.parse(payload) } catch { continue }
        if (data.error) throw new Error(data.error)
        if (data.delta) onDelta(data.delta)
      }
      if (done) break
    }
  } finally {
    reader.releaseLock()
  }
}
