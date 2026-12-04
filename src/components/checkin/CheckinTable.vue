<template>
  <div class="table-wrap">
    <table><thead><tr><th style="width:3rem">No</th><th>Transaksi</th><th>Seat No</th><th>{{ tab === 'invite' ? 'Media Partner' : 'Pengunjung' }}</th><th>Phone Number</th><th>Jenis Tiket</th><th>Status</th><th>Waktu Check-in</th><th style="text-align:right">Aksi</th></tr></thead>
    <tbody><tr v-for="(g, i) in paged" :key="g.id + '-' + i">
      <td class="num row-no">{{ start + i + 1 }}</td>
      <td class="num"><a v-if="g.invoice" :href="`https://kolektix.com/success/${encodeURIComponent(g.invoice)}`" target="_blank" rel="noopener noreferrer">{{ g.invoice }}</a><span v-else>{{ g.id }}</span></td>
      <td class="num">{{ g.seat }}</td>
      <td><div class="guest-name">{{ tab === 'invite' ? (g.media || g.name) : g.name }}</div><div class="guest-mail">{{ g.email }}</div></td>
      <td class="num">{{ g.phone }}</td>
      <td><div :class="catClass(displayCat(g.cat))">{{ displayCat(g.cat) }}</div></td>
      <td><span :class="['status', g.status === 'Checked-In' ? 'status-in' : 'status-pend']">{{ g.status }}</span></td>
      <td class="num">{{ g.date }}<br/>{{ g.time }}</td>
      <td style="text-align:right"><button class="icon-btn" :title="'Kirim ulang e-ticket ' + g.invoice" :disabled="!g.invoice || downloading === g.invoice" @click="resend(g)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button></td>
    </tr></tbody></table>
    <div v-if="resendError" class="api-notice">{{ resendError }}</div>
    <div v-if="resendSuccess" class="confirm-overlay" @click.self="resendSuccess = ''">
      <section class="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="resend-success-title">
        <h3 id="resend-success-title">E-ticket berhasil dikirim ulang</h3>
        <p>E-ticket untuk invoice <strong>{{ resendSuccess }}</strong> berhasil dikirim ulang.</p>
        <div class="confirm-actions">
          <button class="btn btn-primary" @click="resendSuccess = ''">Tutup</button>
        </div>
      </section>
    </div>
    <div v-if="!rows.length && !loading" class="empty">Tidak ada data cocok.</div>
    <div v-if="loading" class="empty">Memuat data…</div>
    <div v-else-if="rows.length" class="table-foot">Menampilkan {{ start + 1 }} - {{ start + paged.length }} dari {{ totalLabel }} entri</div>
  </div>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
import { pager } from '../../data/pagination.js'
import { resendEticket } from '../../data/transactions.js'
const downloading = ref('')
const resendError = ref('')
const resendSuccess = ref('')
const props = defineProps({
  rows: Array,
  tab: { type: String, default: 'all' },
  loading: { type: Boolean, default: false },
  // true = rows sudah 1 halaman dari server (jangan slice lagi), total dari server
  server: { type: Boolean, default: true },
  serverTotal: { type: Number, default: 0 },
})
const catClass = c => c==='VIP Pass' ? 'cat-vip' : c==='Presale 2' ? 'cat-pre' : c==='Early Bird' ? 'cat-early' : 'cat-reg'
const displayCat = c => c
const total = computed(() => props.server ? (props.serverTotal || (props.rows || []).length) : (props.rows || []).length)
const totalLabel = computed(() => total.value.toLocaleString('id-ID'))
const start = computed(() => (pager.page - 1) * pager.perPage)
const paged = computed(() => {
  const r = props.rows || []
  if (props.server) return r
  return r.slice(start.value, start.value + pager.perPage)
})
watch([() => total.value, () => pager.perPage], () => { pager.total = Math.max(1, Math.ceil(total.value / pager.perPage)); if (pager.page > pager.total) pager.page = pager.total; if (pager.page < 1) pager.page = 1 }, { immediate: true })
async function resend(g) {
  if (!g.invoice || downloading.value) return
  downloading.value = g.invoice
  resendError.value = ''
  resendSuccess.value = ''
  try {
    await resendEticket(g.invoice)
    resendSuccess.value = g.invoice
  } catch (e) {
    resendError.value = e.message || 'Gagal mengirim ulang e-ticket.'
  } finally {
    downloading.value = ''
  }
}
</script>
