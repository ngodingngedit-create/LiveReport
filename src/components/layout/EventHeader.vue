<template>
  <section class="event-head">
    <div>
      <div class="crumbs"><strong>{{ eventName }}</strong></div>
      <h1>{{ title }}</h1>
      <p v-if="eventStore.loading" class="event-loading">Memuat event…</p>
      <p v-else-if="eventStore.error" class="event-error">{{ eventStore.error }}</p>
    </div>
    <div class="actions">
      <button class="btn btn-export" :disabled="exporting" @click="doExport">{{ exporting ? 'Mengekspor…' : '⭳ Ekspor .xlsx' }}</button>
    </div>
  </section>
</template>
<script setup>
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import { eventStore } from '../../data/event.js'
import { txState, fetchAllPrivateReport } from '../../data/transactions.js'
import { exportRowsToXlsx } from '../../data/exportXlsx.js'
defineProps({ title: { type: String, default: 'Statistik Check-in & Kehadiran' } })
const route = useRoute()
const tokenPrefix = computed(() => String(route.params.token_prefix || ''))
const eventName = computed(() => eventStore.name || 'Memuat event…')
const exporting = ref(false)
async function doExport() {
  exporting.value = true
  try {
    let rows = txState.rows || []
    // Coba ambil semua halaman agar export lengkap, fallback ke halaman ini
    if (!txState.usingMock) {
      const all = await fetchAllPrivateReport(tokenPrefix.value)
      if (all.length) rows = all
    }
    await exportRowsToXlsx(rows, `live-report-${tokenPrefix.value}.xlsx`)
  } finally {
    exporting.value = false
  }
}
</script>
