/**
 * Minimal Supabase REST/Auth client for Cloudflare Pages Functions.
 * Uses only Web-standard APIs (fetch, Request, Response, AbortController) so
 * the same module runs in Pages Functions, Vite dev middleware and Node tests.
 * No privileged service-role key is required: public reads use the anon key,
 * staff writes forward the signed-in user's Supabase access token so RLS
 * (public.is_site_admin()) remains the authorization boundary in Postgres.
 */

export class SupabaseRequestError extends Error {
  constructor(status, payload, fallback = 'Supabase request failed.') {
    const message =
      (payload && typeof payload === 'object' &&
        (payload.message || payload.msg || payload.error_description || payload.error)) ||
      (typeof payload === 'string' && payload.trim().slice(0, 300)) ||
      fallback
    super(String(message))
    this.name = 'SupabaseRequestError'
    this.status = status
    this.code = payload && typeof payload === 'object' ? payload.code : undefined
    this.payload = payload
  }
}

export function normalizeSupabaseConfig(env = {}) {
  const url = String(env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const anonKey = String(env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim()
  if (!url || !anonKey) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
  } catch {
    return null
  }
  // Reject untouched placeholders so a copied .env.example does not look "configured".
  if (/your-project-ref|<project-ref>|example\.(com|supabase)/i.test(url) || /your-|placeholder/i.test(anonKey)) return null
  return { url, anonKey }
}

export function encodeStoragePath(path) {
  return String(path).split('/').map(encodeURIComponent).join('/')
}

export function storagePublicUrl(baseUrl, bucket, path) {
  if (!path) return null
  return `${baseUrl}/storage/v1/object/public/${bucket}/${encodeStoragePath(path)}`
}

export function createSupabaseRest(config, fetchImpl = globalThis.fetch) {
  if (!config?.url || !config?.anonKey) throw new Error('Supabase configuration is missing.')
  const { url, anonKey } = config

  async function request(path, { method = 'GET', token, body, headers = {}, timeoutMs = 10_000 } = {}) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetchImpl(url + path, {
        method,
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${token || anonKey}`,
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      })
      const text = await response.text()
      let data = null
      if (text) {
        try { data = JSON.parse(text) } catch { data = null }
      }
      if (!response.ok) throw new SupabaseRequestError(response.status, data ?? text)
      return data
    } finally {
      clearTimeout(timer)
    }
  }

  const rest = (path, options) => request('/rest/v1/' + path, options)
  const auth = (path, options) => request('/auth/v1/' + path, options)

  return {
    url,
    anonKey,

    /** Anonymous read through the public views/RPCs (never private base tables). */
    publicSelect(table, query = '') {
      return rest(table + (query ? '?' + query : ''))
    },
    publicRpc(fn, args = {}, headers = {}) {
      return request(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args, headers })
    },

    /** Authenticated query executed with the user's JWT; Postgres RLS applies. */
    selectAs(table, query, token) {
      return rest(table + (query ? '?' + query : ''), { token })
    },
    insertAs(table, rows, token) {
      return rest(table, {
        method: 'POST',
        token,
        body: Array.isArray(rows) ? rows : [rows],
        headers: { Prefer: 'return=representation' },
      })
    },
    patchAs(table, filter, patch, token) {
      return rest(`${table}?${filter}`, {
        method: 'PATCH',
        token,
        body: patch,
        headers: { Prefer: 'return=representation' },
      })
    },
    deleteAs(table, filter, token) {
      return rest(`${table}?${filter}`, {
        method: 'DELETE',
        token,
        headers: { Prefer: 'return=representation' },
      })
    },

    async getUser(token) {
      try {
        return await auth('user', { token })
      } catch (error) {
        if (error instanceof SupabaseRequestError && [401, 403].includes(error.status)) return null
        throw error
      }
    },

  }
}
