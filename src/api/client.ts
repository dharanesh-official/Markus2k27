import type {
  AdminEvent,
  AdminSiteSettings,
  AdminUserRecord,
  AuthUser,
  PublicEvent,
  PublicSiteSettings
} from '../types/site'

let cachedCsrfToken: string | null = null

function readCookie(name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

async function ensureCsrfToken(): Promise<string> {
  const fromCookie = readCookie('markus_csrf')
  if (fromCookie) {
    cachedCsrfToken = fromCookie
    return fromCookie
  }
  if (cachedCsrfToken) return cachedCsrfToken

  const res = await fetch('/api/auth/csrf-token', {
    method: 'GET',
    credentials: 'include'
  })
  if (!res.ok) {
    throw new Error('Failed to initialize security token.')
  }
  const data = (await res.json()) as { csrfToken: string }
  cachedCsrfToken = data.csrfToken
  return data.csrfToken
}

function getPortalHeader(): 'admin' | 'coordinator' {
  return window.location.pathname.startsWith('/eve') ? 'coordinator' : 'admin'
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase()
  const headers = new Headers(options.headers || {})

  if (url.startsWith('/api/auth/') || url.startsWith('/api/admin/')) {
    headers.set('X-Portal-Mode', getPortalHeader())
  }

  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const csrfToken = await ensureCsrfToken()
    headers.set('X-CSRF-Token', csrfToken)
  }

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'include',
    cache: 'no-store'
  })

  const isJson = response.headers.get('content-type')?.includes('application/json')
  const payload = isJson ? await response.json() : null

  if (!response.ok) {
    const message = payload?.error || `Request failed with status ${response.status}`
    throw new Error(message)
  }

  return payload as T
}

export const api = {
  // Public
  fetchPublicBootstrap: () =>
    apiRequest<{ events: PublicEvent[]; settings: PublicSiteSettings }>('/api/public/bootstrap'),
  fetchPublicEvents: () =>
    apiRequest<{ events: PublicEvent[] }>('/api/public/events'),
  fetchPublicEvent: (slug: string) =>
    apiRequest<{ event: PublicEvent }>(`/api/public/events/${encodeURIComponent(slug)}`),

  // Auth
  login: (email: string, password: string, portal: 'admin' | 'coordinator' = 'admin') =>
    apiRequest<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, portal })
    }),
  logout: () =>
    apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }).finally(() => {
      cachedCsrfToken = null
    }),
  fetchMe: () => apiRequest<{ user: AuthUser }>('/api/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ message: string; user: AuthUser }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    }),

  // Admin Events
  fetchAdminEvents: () => apiRequest<{ events: AdminEvent[] }>('/api/admin/events'),
  createAdminEvent: (payload: Partial<AdminEvent> & { slug: string; title: string; icon: string }) =>
    apiRequest<{ event: AdminEvent }>('/api/admin/events', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateAdminEvent: (slug: string, payload: Record<string, unknown>) =>
    apiRequest<{ event: AdminEvent }>(`/api/admin/events/${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  updateEventRegistration: (
    slug: string,
    payload: {
      registrationOpen?: boolean
      googleFormUrl?: string
      closingDate?: string | null
      paymentInstructions?: string | null
    }
  ) =>
    apiRequest<{ event: AdminEvent }>(`/api/admin/events/${encodeURIComponent(slug)}/registration`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  bulkUpdateRegistration: (registrationOpen: boolean) =>
    apiRequest<{
      events: AdminEvent[]
      updatedCount: number
      skippedEvents: string[]
      message: string
    }>('/api/admin/events/bulk-registration', {
      method: 'PATCH',
      body: JSON.stringify({ registrationOpen })
    }),
  deleteAdminEvent: (slug: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/events/${encodeURIComponent(slug)}`, {
      method: 'DELETE'
    }),

  // Admin Users (Super Admin only)
  fetchAdminUsers: () => apiRequest<{ users: AdminUserRecord[] }>('/api/admin/users'),
  createAdminUser: (payload: {
    name: string
    email: string
    password: string
    role: 'super_admin' | 'coordinator'
    assignedEventSlug: string | null
    isActive?: boolean
  }) =>
    apiRequest<{ user: AdminUserRecord }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateAdminUser: (id: string, payload: Record<string, unknown>) =>
    apiRequest<{ user: AdminUserRecord }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  deleteAdminUser: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }),

  // Admin Settings (Super Admin only)
  fetchAdminSettings: () => apiRequest<{ settings: AdminSiteSettings }>('/api/admin/settings'),
  updateAdminSettings: (payload: Record<string, unknown>) =>
    apiRequest<{ settings: AdminSiteSettings }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  uploadMascotImage: (file: File) => {
    const formData = new FormData()
    formData.append('mascot', file)
    return apiRequest<{ message: string; settings: AdminSiteSettings }>('/api/admin/settings/mascot', {
      method: 'POST',
      body: formData
    })
  },
  resetMascotImage: () =>
    apiRequest<{ message: string; settings: AdminSiteSettings }>('/api/admin/settings/mascot', {
      method: 'DELETE'
    })
}
