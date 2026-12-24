// Jika VITE_API_URL tidak diset -> lokal development (http://127.0.0.1:8000).
// Jika diset kosong ("" saat Docker/Nginx) -> same-origin, proxied via /api dan /health.
const RAW_URL = import.meta.env.VITE_API_URL
const BASE_URL = RAW_URL === undefined ? 'http://127.0.0.1:8000' : RAW_URL.replace(/\/$/, '')
const TOKEN_KEY = 'eduguard_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

export async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }
  let res
  try {
    res = await fetch(`${BASE_URL}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server API. Pastikan backend FastAPI berjalan.', 0)
  }
  let data = null
  try { data = await res.json() } catch { /* empty */ }
  if (!res.ok) {
    const detail = data?.detail
    const msg = typeof detail === 'string' ? detail : `Permintaan gagal (${res.status})`
    throw new ApiError(msg, res.status)
  }
  return data
}

export const api = {
  health: () => request('/health', { auth: false }),
  login: (email, password) => request('/api/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  me: () => request('/api/auth/me'),
  stats: () => request('/api/stats'),
  students: () => request('/api/students'),
  createStudent: (payload) => request('/api/students', { method: 'POST', body: payload }),
  updateStudent: (id, payload) => request(`/api/students/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteStudent: (id) => request(`/api/students/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  symptoms: () => request('/api/symptoms'),
  createSymptom: (payload) => request('/api/symptoms', { method: 'POST', body: payload }),
  updateSymptom: (id, payload) => request(`/api/symptoms/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteSymptom: (id) => request(`/api/symptoms/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  rules: () => request('/api/rules'),
  createRule: (payload) => request('/api/rules', { method: 'POST', body: payload }),
  updateRule: (id, payload) => request(`/api/rules/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteRule: (id) => request(`/api/rules/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  diagnose: (payload) => request('/api/diagnose', { method: 'POST', body: payload }),
  consultations: () => request('/api/consultations'),
  createConsultation: (payload) => request('/api/consultations', { method: 'POST', body: payload }),
  backups: () => request('/api/backups'),
}
