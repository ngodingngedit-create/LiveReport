<template>
  <section class="manual">
    <header class="manual-heading">
      <div>
        <h3>Check-in Manual</h3>
        <p>{{ isInvite ? 'Cari undangan untuk check-in.' : 'Cari tiket untuk check-in.' }}</p>
      </div>
      <label class="search manual-input">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
        <input v-model="query" placeholder="Cari invoice, nama, email, atau e-ticket…" />
      </label>
    </header>
    <p v-if="error" class="scan-error">{{ error }}</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Invoice</th><th>Pengunjung</th><th>Telepon</th><th>Kategori</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead>
        <tbody>
          <tr v-for="row in filteredRows" :key="row.id">
            <td class="num"><a v-if="row.invoice" :href="`https://kolektix.com/success/${encodeURIComponent(row.invoice)}`" target="_blank" rel="noopener noreferrer">{{ row.invoice }}</a><span v-else>{{ row.id }}</span></td>
            <td><div class="guest-name">{{ row.name }}</div><div class="guest-mail">{{ row.email }}</div></td>
            <td class="num">{{ row.phone }}</td>
            <td>{{ isInvite ? 'Invitation' : row.cat }}</td>
            <td><span :class="['status', row.status === 'Checked-In' ? 'status-in' : 'status-pend']">{{ row.status }}</span></td>
            <td style="text-align:right"><button class="btn btn-primary" :disabled="!row.qrCode || row.status === 'Checked-In' || confirming" @click="selected = row">Check-in</button></td>
          </tr>
        </tbody>
      </table>
      <div v-if="!filteredRows.length" class="empty">{{ query ? 'Tidak ada data cocok.' : 'Tidak ada transaksi.' }}</div>
    </div>
    <div v-if="selected" class="confirm-overlay" @click.self="closeModal">
      <section class="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <h3 id="confirm-title">Konfirmasi check-in</h3>
        <p>Check-in {{ selected.name }} dengan {{ isInvite ? 'nomor undangan' : 'e-ticket' }} <strong>{{ selected.qrCode }}</strong>?</p>
        <p v-if="error" class="scan-error">{{ error }}</p>
        <div class="confirm-actions">
          <button class="btn" :disabled="confirming" @click="closeModal">Batal</button>
          <button class="btn btn-primary" :disabled="confirming" @click="confirm">{{ confirming ? 'Memproses…' : 'Konfirmasi' }}</button>
        </div>
      </section>
    </div>
    <div v-if="successType" class="confirm-overlay" @click.self="successType = ''">
      <section class="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="success-title">
        <h3 id="success-title">{{ successType === 'invitation' ? 'Manual Check-in Invitation Berhasil' : 'Manual Check-in Event Berhasil' }}</h3>
        <p>{{ successName }} berhasil check-in.</p>
        <div class="confirm-actions">
          <button class="btn btn-primary" @click="successType = ''">Tutup</button>
        </div>
      </section>
    </div>
  </section>
</template>
<script setup>
import { ref, computed, watch } from 'vue'
import { txState, scanEticket, checkinInvitation } from '../../data/transactions.js'

const props = defineProps({ tab: { type: String, default: 'manual-ticket' }, tokenPrefix: { type: String, required: true }, rows: { type: Array, default: () => [] } })
const isInvite = computed(() => props.tab === 'manual-invite')
const query = ref('')
const rows = ref(props.rows)
watch(() => props.rows, value => { rows.value = value })
const selected = ref(null)
const confirming = ref(false)
const error = ref('')
const successType = ref('')
const successName = ref('')

const filteredRows = computed(() => {
  const list = rows.value
  const term = query.value.trim().toLowerCase()
  if (!term) return list
  return list.filter(row => `${row.invoice} ${row.id} ${row.name} ${row.email} ${row.phone} ${row.qrCode}`.toLowerCase().includes(term))
})

async function confirm() {
  if (!selected.value?.qrCode || confirming.value) return
  confirming.value = true
  error.value = ''
  try {
    const checkedInName = selected.value.name
    const checkedInType = isInvite.value ? 'invitation' : 'event'
    if (isInvite.value) await checkinInvitation(selected.value.qrCode)
    else await scanEticket(selected.value.qrCode)
    const checkedInRow = rows.value.find(row => row.id === selected.value.id)
    if (checkedInRow) {
      checkedInRow.status = 'Checked-In'
      const now = new Date()
      checkedInRow.date = now.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      checkedInRow.time = now.toTimeString().slice(0, 8)
    }
    selected.value = null
    successName.value = checkedInName
    successType.value = checkedInType
    if (isInvite.value) {
      txState.invitations = rows.value
      txState.invitationCheckedIn = Number(txState.invitationCheckedIn || 0) + 1
    } else {
      txState.rows = rows.value
      txState.checkedIn = Number(txState.checkedIn || 0) + 1
    }
  } catch (e) {
    error.value = e.message || 'Check-in gagal.'
  } finally {
    confirming.value = false
  }
}
function closeModal() {
  if (!confirming.value) {
    selected.value = null
    error.value = ''
  }
}
</script>
