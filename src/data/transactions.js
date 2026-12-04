import { reactive } from 'vue'
import mockGuests from './guests.js'
import { pager } from './pagination.js'
import { eventStore } from './event.js'

const API = (import.meta.env.VITE_API_URL || 'https://api.kolektix.my.id').replace(/\/$/, '')

export const txState = reactive({
  rows: [],
  invitations: [],
  invitationTotal: 0,
  invitationCheckedIn: 0,
  total: 0,
  checkedIn: 0,
  totalSales: null,
  loading: false,
  error: '',
  usingMock: false,
})

function authHeaders() {
  const token = import.meta.env.VITE_API_TOKEN || localStorage.getItem('kolektix_token') || ''
  const h = { Accept: 'application/json' }
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

function splitDateTime(v) {
  if (!v || v === '-') return { date: '-', time: '-' }
  const s = String(v)
  if (s.includes('T')) {
    const [d, t] = s.split('T')
    return { date: d, time: (t || '').slice(0, 8) }
  }
  const parts = s.split(' ')
  if (parts.length >= 2) return { date: parts[0], time: parts[1].slice(0, 8) }
  return { date: s, time: '-' }
}

function mapStatus(raw) {
  const cands = [
    ...(Array.isArray(raw.has_eticket) ? raw.has_eticket.map(ticket => ticket.is_checkin) : []),
    raw.checkin_status, raw.ticket_status, raw.is_checked_in, raw.is_checkin,
    raw.checked_in, raw.checkedin, raw.attendance_status, raw.status,
  ]
  const s = cands.find(v => v !== undefined && v !== null && v !== '') ?? ''
  const low = String(s).toLowerCase().replace(/[\s_-]+/g, '')
  if (s === true || s === 1 || low.includes('checkin') || low.includes('hadir') || low.includes('used') || low.includes('masuk') || low === '1') {
    if (low.includes('belum') || low.includes('not') || low.includes('pending') || low.includes('unpaid')) return 'Belum Check-in'
    return 'Checked-In'
  }
  if (raw.checked_in_at || raw.checkin_at || raw.used_at || raw.scanned_at) return 'Checked-In'
  return 'Belum Check-in'
}

/** Normalisasi 1 item API → model tabel. Dibuat toleran karena field API bisa beda nama. */
export function normalizeTx(raw = {}, i = 0) {
  const identity = raw.has_pemensan ?? {}
  const tickets = Array.isArray(raw.has_eticket) ? raw.has_eticket : []
  const ticket = tickets[0] ?? {}
  const eventTicket = ticket.has_event_ticket ?? {}
  const id = String(raw.transaction_code ?? raw.invoice_no ?? raw.order_id ?? raw.code ?? raw.trx_id ?? raw.booking_code ?? raw.id ?? `#${i + 1}`)
  const name = String(raw.customer_name ?? raw.buyer_name ?? identity.full_name ?? raw.name ?? raw.user?.name ?? raw.customer?.name ?? raw.guest_name ?? '-')
  const email = String(raw.customer_email ?? raw.buyer_email ?? identity.email ?? raw.email ?? raw.user?.email ?? raw.customer?.email ?? '')
  const phone = String(raw.customer_phone ?? raw.buyer_phone ?? identity.no_telp ?? raw.phone ?? raw.phone_number ?? raw.no_hp ?? raw.user?.phone ?? '')
  const cat = String(eventTicket.name ?? eventTicket.ticket_category ?? raw.ticket_name ?? raw.ticket_category ?? raw.category ?? raw.ticket?.name ?? raw.ticket?.category ?? raw.type ?? 'Regular Pass')
  const seat = String(raw.seat ?? ticket.seat_number ?? raw.seat_no ?? raw.seat_number ?? raw.seat_code ?? '-')
  const media = String(raw.media_partner ?? raw.media ?? '')
  const status = mapStatus(raw)
  const when = raw.checked_in_at ?? raw.checkin_at ?? raw.used_at ?? raw.scanned_at ?? ticket.checkin_date ?? (status === 'Checked-In' ? (raw.updated_at ?? raw.created_at) : null)
  const { date, time } = splitDateTime(when)
  return { id, invoice: String(raw.invoice_no ?? ''), qrCode: String(ticket.eticket_number ?? ''), name, email, phone, cat, seat, media, status, date, time, venue: '', _raw: raw }
}

function extractList(j) {
  if (Array.isArray(j)) return { list: j, meta: {}, summary: {} }
  const d = j.data ?? j
  if (Array.isArray(d)) return { list: d, meta: j.meta ?? {}, summary: j.summary ?? {} }
  const transactions = d?.transactions
  const list = Array.isArray(transactions) ? transactions : transactions?.data ?? d?.data ?? d?.items ?? d?.rows ?? []
  const meta = { ...(j.meta ?? {}), ...(d?.meta ?? {}), ...(transactions ?? {}), total: transactions?.total ?? j.total ?? d?.total ?? j.meta?.total }
  const summary = j.summary ?? d?.summary ?? j.stats ?? d?.stats ?? {}
  return { list: Array.isArray(list) ? list : [], meta, summary }
}

/** Fetch 1 halaman sesuai requirement: ?event_id=&page=&per_page= */
export async function fetchPrivateReport(tokenPrefix, page = 1) {
  txState.loading = true
  txState.error = ''
  txState.usingMock = false
  txState.rows = []
  txState.checkedIn = 0
  txState.totalSales = null
  try {
    if (!/^[a-zA-Z0-9_-]+$/.test(tokenPrefix || '')) throw new Error('Token prefix tidak valid.')
    const url = new URL(`${API}/api/private-report/${encodeURIComponent(tokenPrefix)}`)
    url.searchParams.set('transactions_page', String(page))
    const r = await fetch(url, {
      headers: authHeaders(),
      signal: AbortSignal.timeout(15000),
    })
    if (r.status === 401 || r.status === 403) throw new Error(`${r.status} Unauthorized — akses private report ditolak.`)
    if (!r.ok) throw new Error(`API ${r.status} saat mengambil private report.`)
    const j = await r.json()
    if (j.success !== true || !j.data?.transactions || !Array.isArray(j.data.transactions.data)) throw new Error('Respons private report tidak valid.')
    const { list, meta, summary } = extractList(j)
    txState.rows = list.map(normalizeTx)
    txState.total = Number(meta?.total ?? summary?.total_transactions ?? summary?.total ?? j.total ?? txState.rows.length) || txState.rows.length
    eventStore.eventId = String(j.data.event?.id ?? '')
    eventStore.name = String(j.data.event?.name ?? '')
    eventStore.slug_url = String(j.data.event?.slug_url ?? '')
    const ci = summary?.total_ticket_checkin ?? summary?.checked_in ?? summary?.checkedIn ?? meta?.checked_in
    txState.checkedIn = ci !== undefined ? Number(ci) : txState.rows.filter(x => x.status === 'Checked-In').length
    txState.totalSales = Number(summary?.total_sales ?? 0)
    txState.invitationTotal = Number(summary?.total_invitations ?? 0)
    txState.invitationCheckedIn = Number(summary?.total_invitation_checkin ?? 0)
  } catch (e) {
    txState.error = e.message || 'Gagal mengambil private report.'
  } finally {
    txState.loading = false
  }
  return txState
}

export async function resendEticket(invoice) {
  if (typeof invoice !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(invoice)) throw new Error('Nomor invoice tidak valid.')
  const r = await fetch(`${API}/api/transaction/send/eticket/${encodeURIComponent(invoice)}`, {
    method: 'GET',
    headers: authHeaders(),
    signal: AbortSignal.timeout(15000),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || j.success === false) throw new Error(j.message || `API ${r.status} saat mengirim ulang e-ticket.`)
  return j
}

export async function checkinInvitation(invitationNumber) {
  if (typeof invitationNumber !== 'string' || !/^[a-zA-Z0-9_/-]{1,128}$/.test(invitationNumber)) throw new Error('Nomor undangan tidak valid.')
  const r = await fetch(`${API}/api/invitations/checkin`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ invitation_number: invitationNumber }),
    signal: AbortSignal.timeout(15000),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || j.success === false) throw new Error(j.message || `API ${r.status} saat check-in undangan.`)
  return j
}

export async function scanEticket(qrCode) {
  if (typeof qrCode !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(qrCode)) throw new Error('Kode e-ticket tidak valid.')
  const r = await fetch(`${API}/api/event/scan-eticket`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ qr_code: qrCode }),
    signal: AbortSignal.timeout(15000),
  })
  const j = await r.json()
  if (!r.ok || j.success !== true) throw new Error(j.message || `API ${r.status} saat check-in.`)
  return j
}

export async function fetchAllPrivateReport(tokenPrefix, expandTickets = true, includeInvitations = false, onPage = () => {}) {
  if (!/^[a-zA-Z0-9_-]+$/.test(tokenPrefix || '')) throw new Error('Token prefix tidak valid.')
  const rows = []
  const invitations = new Map()
  for (let page = 1; page <= 100; page++) {
    if (page > 1) await new Promise(resolve => setTimeout(resolve, 600))
    const url = new URL(`${API}/api/private-report/${encodeURIComponent(tokenPrefix)}`)
    url.searchParams.set('transactions_page', String(page))
    url.searchParams.set('invitations_page', String(page))
    const r = await fetch(url, { headers: authHeaders(), signal: AbortSignal.timeout(15000) })
    if (!r.ok) throw new Error(`API ${r.status} saat mengambil laporan.`)
    const j = await r.json()
    const transactions = j.data?.transactions
    const invitationPage = j.data?.invitations
    if (j.success !== true || !Array.isArray(transactions?.data) || !Array.isArray(invitationPage?.data)) throw new Error('Respons private report tidak valid.')
    if (page === 1) {
      const summary = j.data.summary ?? {}
      eventStore.eventId = String(j.data.event?.id ?? '')
      eventStore.name = String(j.data.event?.name ?? '')
      eventStore.slug_url = String(j.data.event?.slug_url ?? '')
      txState.totalSales = Number(summary.total_sales ?? 0)
      txState.checkedIn = Number(summary.total_ticket_checkin ?? 0)
      txState.invitationTotal = Number(summary.total_invitations ?? 0)
      txState.invitationCheckedIn = Number(summary.total_invitation_checkin ?? 0)
      txState.total = Number(summary.total_transactions ?? transactions.total ?? 0)
    }
    rows.push(...transactions.data.flatMap(transaction => {
      const tickets = Array.isArray(transaction.has_eticket) ? transaction.has_eticket : []
      return expandTickets && tickets.length
        ? tickets.map(ticket => normalizeTx({ ...transaction, transaction_code: ticket.eticket_number, has_eticket: [ticket] }))
        : [normalizeTx(transaction)]
    }))
    for (const invitation of invitationPage.data) {
      const id = String(invitation.invitation_number ?? invitation.id ?? '')
      if (!id || invitations.has(id)) continue
      const { date, time } = splitDateTime(invitation.checkin_date)
      invitations.set(id, {
        id,
        invoice: '',
        qrCode: id,
        name: String(invitation.fullname ?? '-'),
        email: String(invitation.email ?? ''),
        phone: String(invitation.phone ?? ''),
        cat: String(invitation.has_invitation?.invitation_title ?? 'Invitation'),
        seat: String(invitation.seat_number ?? '-'),
        media: '',
        status: Number(invitation.is_checkin) === 1 ? 'Checked-In' : 'Belum Check-in',
        date,
        time,
        venue: '',
        type: 'invitation',
        _raw: invitation,
      })
    }
    const currentInvitations = [...invitations.values()]
    txState.invitations = currentInvitations
    onPage({ transactions: rows, invitations: currentInvitations, page })
    const transactionsDone = page >= Number(transactions.last_page || 1)
    const invitationsDone = page >= Number(invitationPage.last_page || 1)
    if ((transactionsDone && invitationsDone) || (!transactions.data.length && !invitationPage.data.length)) {
      const allInvitations = [...invitations.values()]
      txState.invitations = allInvitations
      return includeInvitations ? { transactions: rows, invitations: allInvitations } : rows
    }
  }
  throw new Error('Batas pengambilan 100 halaman tercapai.')
}

export async function fetchTransactions({ eventId, page = 1, perPage = 20 }) {
  txState.loading = true
  txState.error = ''
  try {
    if (!eventId) throw new Error('event_id kosong (resolve slug dulu / isi VITE_EVENT_ID).')
    const url = `${API}/api/list-transaction-by-event?event_id=${encodeURIComponent(eventId)}&page=${page}&per_page=${perPage}`
    const r = await fetch(url, { headers: authHeaders() })
    if (r.status === 401) throw new Error('401 Unauthorized — API butuh token. Isi VITE_API_TOKEN / login dashboard.')
    if (!r.ok) throw new Error(`API ${r.status} saat ambil transaksi.`)
    const j = await r.json()
    const { list, meta, summary } = extractList(j)
    txState.rows = list.map(normalizeTx)
    txState.total = Number(meta?.total ?? summary?.total ?? j.total ?? txState.rows.length) || txState.rows.length
    const ci = summary?.checked_in ?? summary?.checkedIn ?? meta?.checked_in
    txState.checkedIn = ci !== undefined ? Number(ci) : txState.rows.filter(x => x.status === 'Checked-In').length
    txState.usingMock = false
  } catch (e) {
    // Fallback mock single-event agar UI tetap bisa dipakai saat API belum siap
    txState.error = e.message || 'Gagal ambil transaksi.'
    const fb = mockGuests.slice(0, 60).map((g, i) => ({ ...g, venue: '' }))
    txState.rows = fb.map((g, i) => normalizeTx({
      transaction_code: g.id, customer_name: g.name, customer_email: g.email,
      customer_phone: g.phone, ticket_category: g.cat, seat: g.seat,
      status: g.status, checked_in_at: g.status === 'Checked-In' ? `${g.date} ${g.time}` : null,
      media_partner: g.media,
    }, i))
    txState.total = mockGuests.length
    txState.checkedIn = mockGuests.filter(g => g.status === 'Checked-In').length
    txState.usingMock = true
  } finally {
    txState.loading = false
  }
  return txState
}

/** Ambil semua halaman (untuk KPI akurat & export .xlsx). Dibatasi maxPages agar aman. */
export async function fetchAllTransactions({ eventId, perPage = 100, maxPages = 50 }) {
  const all = []
  let page = 1
  for (; page <= maxPages; page++) {
    if (!eventId) break
    try {
      const url = `${API}/api/list-transaction-by-event?event_id=${encodeURIComponent(eventId)}&page=${page}&per_page=${perPage}`
      const r = await fetch(url, { headers: authHeaders() })
      if (!r.ok) break
      const j = await r.json()
      const { list, meta } = extractList(j)
      const norm = list.map(normalizeTx)
      all.push(...norm)
      const total = Number(meta?.total ?? j.total ?? 0)
      const last = Number(meta?.last_page ?? j.last_page ?? 0)
      if (last && page >= last) break
      if (total && all.length >= total) break
      if (!list.length) break
    } catch { break }
  }
  return all
}
