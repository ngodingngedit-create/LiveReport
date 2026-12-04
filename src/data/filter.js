import { reactive } from 'vue'
// Single event: hanya filter kategori + tab aktif
// (all / invite / manual-ticket / manual-invite). Event ditentukan oleh :slug_url di URL.
export const dashboardFilter = reactive({ cat: '', tab: 'all' })
