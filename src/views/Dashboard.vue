<template>
  <section class="card">
    <div v-if="txState.error" class="api-notice">{{ txState.error }} <span v-if="txState.usingMock">(menampilkan data lokal)</span></div>
    <CheckinToolbar :tab="tab" :q="q" :cat="cat" :status="status" @update:tab="tab=$event; pager.page=1" @update:q="q=$event; pager.page=1" @update:cat="cat=$event; pager.page=1" @update:status="status=$event; pager.page=1" />
    <ManualCheckin v-if="isManual" :key="tab" :tab="tab" :tokenPrefix="tokenPrefix" :rows="isInviteManual ? allInvitations : allRows" />
    <CheckinTable v-else :rows="pageRows" :tab="tab" :loading="reportLoading" server :serverTotal="filtered.length" />
  </section>
</template>
<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import CheckinToolbar from '../components/checkin/CheckinToolbar.vue'
import CheckinTable from '../components/checkin/CheckinTable.vue'
import ManualCheckin from '../components/checkin/ManualCheckin.vue'
import { dashboardFilter } from '../data/filter.js'
import { pager } from '../data/pagination.js'
import { txState, fetchAllPrivateReport } from '../data/transactions.js'

const props = defineProps({ token_prefix: String })
const route = useRoute()
const tokenPrefix = computed(() => props.token_prefix || route.params.token_prefix || '')
const tab = ref('all'), q = ref(''), cat = ref(''), status = ref('')
const allRows = ref([])
const allInvitations = ref([])
const reportLoading = ref(false)
let loadSequence = 0
watch(cat, v => { dashboardFilter.cat = v }, { immediate: true })
watch(tab, v => { dashboardFilter.tab = v }, { immediate: true })
onUnmounted(() => { dashboardFilter.cat = ''; dashboardFilter.tab = 'all' })

const isManual = computed(() => tab.value === 'manual-ticket' || tab.value === 'manual-invite')
const isInviteManual = computed(() => tab.value === 'manual-invite')
const baseRows = computed(() => allRows.value)

const filtered = computed(() => {
  if (isManual.value) return []
  let r = tab.value === 'invite' ? allInvitations.value : baseRows.value
  if (cat.value) r = r.filter(g => g.cat === cat.value)
  if (status.value) r = r.filter(g => g.status === status.value)
  if (q.value.trim()) {
    const s = q.value.trim().toLowerCase()
    r = r.filter(g => `${g.name} ${g.email} ${g.invoice} ${g.id} ${g.phone} ${g.cat}`.toLowerCase().includes(s))
  }
  return r
})
const pageRows = computed(() => {
  const start = (pager.page - 1) * pager.perPage
  return filtered.value.slice(start, start + pager.perPage)
})

async function load() {
  const sequence = ++loadSequence
  const currentToken = tokenPrefix.value
  reportLoading.value = true
  allRows.value = []
  allInvitations.value = []
  txState.rows = []
  txState.invitations = []
  txState.total = 0
  txState.invitationTotal = 0
  txState.invitationCheckedIn = 0
  txState.totalSales = null
  txState.error = ''
  try {
    const report = await fetchAllPrivateReport(currentToken, false, true, pageData => {
      if (sequence !== loadSequence) return
      allRows.value = pageData.transactions
      allInvitations.value = pageData.invitations
      txState.rows = pageData.transactions
      txState.invitations = pageData.invitations
      txState.total = Math.max(txState.total, pageData.transactions.length)
    })
    if (sequence !== loadSequence) return
    allRows.value = report.transactions
    allInvitations.value = report.invitations
    txState.rows = allRows.value
    txState.invitations = allInvitations.value
    txState.total = report.transactions.length
  } catch (e) {
    if (sequence === loadSequence) txState.error = e.message || 'Gagal memuat seluruh transaksi.'
  } finally {
    if (sequence === loadSequence) reportLoading.value = false
  }
}
onMounted(load)
watch(tokenPrefix, load)
watch(filtered, () => {
  pager.total = Math.max(1, Math.ceil(filtered.value.length / pager.perPage))
  if (pager.page > pager.total) pager.page = pager.total
})
watch(() => pager.perPage, () => { pager.page = 1 })
</script>
