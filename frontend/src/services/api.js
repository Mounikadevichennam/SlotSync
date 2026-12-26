import axios from 'axios'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

const TOKEN_KEY = 'slotsync_access_token'
const USER_KEY = 'slotsync_user'

export const authStorage = {
  getToken: () => {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  setToken: (token) => {
    try {
      localStorage.setItem(TOKEN_KEY, token)
    } catch {
      // ignore storage errors
    }
  },
  getUser: () => {
    try {
      const raw = localStorage.getItem(USER_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  },
  setUser: (user) => {
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(user))
    } catch {
      // ignore storage errors
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
    } catch {
      // ignore storage errors
    }
    try {
      delete api.defaults.headers.common.Authorization
    } catch {
      // ignore if api is not yet initialized
    }
  },
}

let unauthorizedHandler = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

export const api = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use(
  (config) => {
    const token = authStorage.getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const requestUrl = error.config?.url || ''
    const isAuthAttempt =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/student/login') ||
      requestUrl.includes('/auth/register')

    if (status === 401 && !isAuthAttempt) {
      authStorage.clear()
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler()
      }
    }
    return Promise.reject(error)
  }
)

export function resolveAssetUrl(url) {
  if (!url || typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('/uploads/')) return `${API_BASE_URL}${trimmed}`
  return null
}

export function extractApiError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback

  if (error.code === 'ECONNABORTED') {
    return 'Request timed out. Please check that the backend server is running.'
  }
  if (!error.response) {
    return 'Unable to reach the SlotSync backend server. Please ensure it is running.'
  }

  const detail = error.response.data?.detail
  if (typeof detail === 'string') {
    return detail
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== 'body').join('.')
          : ''
        const msg = item.msg?.replace(/^Value error,\s*/i, '') || 'Invalid value'
        return field ? `${field}: ${msg}` : msg
      })
      .join(' • ')
  }

  return fallback
}

export const TIME_SLOTS = [
  { value: 'slot_1', label: '12:00 PM – 12:30 PM' },
  { value: 'slot_2', label: '12:30 PM – 1:00 PM' },
  { value: 'slot_3', label: '1:00 PM – 1:30 PM' },
]

const TIME_SLOT_LABEL_MAP = Object.fromEntries(
  TIME_SLOTS.map((slot) => [slot.value, slot.label])
)

export function formatTimeSlot(timeSlot) {
  if (!timeSlot) return '—'
  return TIME_SLOT_LABEL_MAP[timeSlot] || timeSlot
}

export function normalizeRollNumber(rollNumber) {
  return String(rollNumber || '').trim().toUpperCase()
}

export function formatIstTimestamp(isoString) {
  if (!isoString) return '—'
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(new Date(isoString))
  } catch {
    return isoString
  }
}
