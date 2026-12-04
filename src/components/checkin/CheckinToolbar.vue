<template>
  <div class="toolbar">
    <div class="tabs">
      <template v-if="mode === 'single'">
        <button class="tab active">{{ title }} <span>{{ count }}</span></button>
      </template>
      <template v-else>
        <button :class="['tab',{active:tab==='all'}]" @click="$emit('update:tab','all')">Ticket Check-In</button>
        <button :class="['tab',{active:tab==='invite'}]" @click="$emit('update:tab','invite')">Invitation Check-In</button>
        <button :class="['tab',{active:tab==='manual-ticket'}]" @click="$emit('update:tab','manual-ticket')">Manual Tiket</button>
        <button :class="['tab',{active:tab==='manual-invite'}]" @click="$emit('update:tab','manual-invite')">Manual Invitation</button>
      </template>
    </div>
    <div v-if="tab === 'all' || tab === 'invite'" class="filters">
      <span class="page-size">15 entri per halaman</span>
      <label class="search"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg><input :value="q" @input="$emit('update:q',$event.target.value)" placeholder="Cari tamu, tiket, nama..."/></label>
      <select class="select" :value="cat" @change="$emit('update:cat',$event.target.value)"><option value="">Semua Kategori</option><option v-for="o in options" :key="o" :value="o">{{ o }}</option></select>
      <select class="select" :value="status" @change="$emit('update:status',$event.target.value)"><option value="">Semua Status</option><option value="Checked-In">Sudah Check-in</option><option value="Belum Check-in">Belum Check-in</option></select>
    </div>
  </div>
</template>
<script setup>
import { computed } from 'vue'
import { txState } from '../../data/transactions.js'
const props = defineProps({ tab: String, q: String, cat: String, status: String, mode: { type: String, default: 'tabs' }, title: String, count: String })
defineEmits(['update:tab','update:q','update:cat','update:status'])
// Single event: opsi kategori saja (tanpa " - venue")
const options = computed(() => [...new Set((props.tab === 'invite' ? txState.invitations : txState.rows).map(g => g.cat).filter(Boolean))].sort())
</script>
