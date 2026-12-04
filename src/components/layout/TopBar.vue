<script setup>
import { ref, computed, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
const route = useRoute()
const logoUrl = 'https://api.kolektix.com/logo/kolektix-creator-blue.png'
const open = ref(false)
watch(open, v => { document.body.classList.toggle('sidebar-open', v) })
watch(() => route.path, () => { open.value = false })
onUnmounted(() => { document.body.classList.remove('sidebar-open') })
const tokenPrefix = computed(() => route.params.token_prefix || import.meta.env.VITE_DEFAULT_SLUG || 'KOL-RGZXQS')
const dashTo = computed(() => `/event/dashboard/${tokenPrefix.value}`)
</script>
<template>
  <header class="topbar">
    <div class="container topbar-inner">
      <div class="brand-left">
        <button class="burger" @click="open = !open" aria-label="Menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16"/><path d="M4 12h10"/><path d="M4 17h16"/></svg></button>
        <router-link :to="dashTo" class="brand"><img :src="logoUrl" alt="kolektix" class="brand-logo" /></router-link>
      </div>
      <nav class="nav">
        <router-link :to="dashTo">Dashboard</router-link>
      </nav>
      <div class="topbar-right">
        <div class="user"><span class="user-name">Creator Sales</span></div>
      </div>
    </div>
    <div class="scrim" v-if="open" @click="open = false"></div>
    <aside class="sidebar" :class="{ open }">
      <div class="sidebar-head">
        <router-link :to="dashTo" class="brand"><img :src="logoUrl" alt="kolektix" class="brand-logo" /></router-link>
        <button class="icon-btn" @click="open = false" aria-label="Tutup">✕</button>
      </div>
      <nav class="sidebar-nav">
        <router-link :to="dashTo">Dashboard</router-link>
      </nav>
    </aside>
  </header>
</template>
