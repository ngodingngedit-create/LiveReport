import { reactive } from 'vue'

const API = (import.meta.env.VITE_API_URL || 'https://api.kolektix.my.id').replace(/\/$/, '')
export const defaultSlug = import.meta.env.VITE_DEFAULT_SLUG || 'KOL-RGZXQS'

export const eventStore = reactive({
  slug_url: '',
  eventId: import.meta.env.VITE_EVENT_ID || '',
  name: '',
  date: '',
  place: '',
  loading: false,
  error: '',
})

function pick(obj, keys, fallback = '') {
  for (const k of keys) {
    const v = obj?.[k]
    if (v !== undefined && v !== null && v !== '') return v
  }
  return fallback
}

function applyEventData(slug_url, d) {
  eventStore.slug_url = slug_url
  eventStore.eventId = String(pick(d, ['event_id', 'id', 'eventId'], eventStore.eventId))
  eventStore.name = String(pick(d, ['event_name', 'name', 'title'], slug_url))
  eventStore.date = String(pick(d, ['event_date', 'date', 'start_date', 'tanggal'], ''))
  eventStore.place = String(pick(d, ['venue', 'place', 'location', 'venue_name'], ''))
  if (!eventStore.slug_url && d?.slug_url) eventStore.slug_url = String(d.slug_url)
}

export async function resolveEvent(slug_url) {
  const s = slug_url || defaultSlug
  if (eventStore.slug_url === s && (eventStore.eventId || eventStore.name)) return eventStore
  eventStore.slug_url = s
  eventStore.loading = true
  eventStore.error = ''
  const token = import.meta.env.VITE_API_TOKEN || localStorage.getItem('kolektix_token') || ''
  const headers = { Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  // event_id diambil dari list event: GET /api/event?page=N, lalu cari yang slug_url-nya cocok
  const maxPages = 20
  for (let page = 1; page <= maxPages; page++) {
    let j = null
    try {
      const r = await fetch(`${API}/api/event?page=${page}`, { headers })
      if (r.status === 401) {
        eventStore.error = '401 Unauthorized — API butuh token. Isi VITE_API_TOKEN / login dashboard.'
        break
      }
      if (!r.ok) break
      j = await r.json()
    } catch { break }
    const d = j?.data ?? j
    const list = Array.isArray(d) ? d : (d?.data ?? d?.events ?? d?.items ?? d?.rows ?? [])
    if (!Array.isArray(list) || !list.length) break
    const found = list.find(e => String(e?.slug_url ?? '') === s)
      || list.find(e => String(e?.slug_url ?? '').toLowerCase() === s.toLowerCase())
    if (found) {
      applyEventData(s, found)
      eventStore.loading = false
      return eventStore
    }
    const last = Number(j?.meta?.last_page ?? d?.meta?.last_page ?? j?.last_page ?? d?.last_page ?? 0)
    const total = Number(j?.meta?.total ?? d?.meta?.total ?? j?.total ?? d?.total ?? 0)
    if (last && page >= last) break
    if (total && page * list.length >= total) break
  }
  // Fallback: slug_url saja (single event), event_id dari env bila ada
  eventStore.name = s
  if (!eventStore.eventId && import.meta.env.VITE_EVENT_ID) {
    eventStore.eventId = import.meta.env.VITE_EVENT_ID
  }
  if (!eventStore.eventId) {
    eventStore.error = eventStore.error || `event_id tidak ketemu untuk slug_url "${s}" di /api/event. Isi VITE_EVENT_ID di .env.`
  }
  eventStore.loading = false
  return eventStore
}
