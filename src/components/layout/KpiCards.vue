<template>
  <section class="kpis">
    <div class="kpi" v-for="k in kpis" :key="k.label">
      <div class="kpi-top"><span>{{ k.label }}</span><span class="chip" :class="k.chipClass">{{ k.chip }}</span></div>
      <div><div class="kpi-value num" v-html="k.value"></div><p class="kpi-sub">{{ k.sub }}</p></div>
    </div>
  </section>
</template>
<script setup>
import { computed } from 'vue'
import { txState } from '../../data/transactions.js'
import { eventStore } from '../../data/event.js'
import { dashboardFilter } from '../../data/filter.js'
const rows = computed(() => txState.rows || [])
const invitationRows = computed(() => txState.invitations || [])
const isInviteTab = computed(() => dashboardFilter.tab === 'invite' || dashboardFilter.tab === 'manual-invite')
const sold = computed(() => txState.total || rows.value.length)
const checked = computed(() => {
  if (txState.total && txState.total > rows.value.length) return txState.checkedIn
  return rows.value.filter(g => g.status === 'Checked-In').length
})
const fmt = n => Number(n || 0).toLocaleString('id-ID')
const fmtSales = n => `Rp ${Math.trunc(Number(n) || 0).toLocaleString('id-ID')}`
const pct = (a, b) => b ? `${((a / b) * 100).toFixed(1).replace('.', ',')}%` : '0%'
const invites = computed(() => txState.invitationTotal || invitationRows.value.length)
const invitesIn = computed(() => txState.invitationCheckedIn ?? invitationRows.value.filter(g => g.status === 'Checked-In').length)
const evName = computed(() => eventStore.name || '')
const ticketKpis = computed(() => [
  { label: 'Total Penjualan', chip: txState.loading ? 'Memuat…' : 'Dari laporan', chipClass: 'chip-slate', value: txState.totalSales === null ? '—' : fmtSales(txState.totalSales), sub: evName.value ? `Penjualan ${evName.value}` : 'Keseluruhan penjualan' },
  { label: 'Tiket Terjual', chip: txState.loading ? 'Memuat…' : `${fmt(sold.value)} tiket`, chipClass: 'chip-amber', value: fmt(sold.value), sub: evName.value ? `Tiket terjual ${evName.value}` : 'Tiket terjual' },
  { label: 'Tamu Undangan', chip: `${fmt(invitesIn.value)} Hadir`, chipClass: 'chip-slate', value: fmt(invites.value), sub: 'Undangan halaman ini' },
  { label: 'Sudah Check-in', chip: pct(checked.value, sold.value), chipClass: 'chip-green', value: `${fmt(checked.value)} <small>/ ${fmt(sold.value)}</small>`, sub: evName.value ? `Tamu sudah berada di ${evName.value}` : 'Tamu sudah berada di venue' },
])
const inviteKpis = computed(() => {
  const total = invites.value
  const masuk = invitesIn.value
  const belum = Math.max(0, total - masuk)
  return [
    { label: 'Total Undangan', chip: txState.loading ? 'Memuat…' : `${fmt(total)} undangan`, chipClass: 'chip-slate', value: fmt(total), sub: evName.value ? `Undangan ${evName.value}` : 'Tamu undangan' },
    { label: 'Sudah Check-in', chip: txState.loading ? 'Memuat…' : `${fmt(masuk)} hadir`, chipClass: 'chip-green', value: fmt(masuk), sub: 'Undangan sudah hadir' },
  ]
})
const kpis = computed(() => isInviteTab.value ? inviteKpis.value : ticketKpis.value)
</script>
