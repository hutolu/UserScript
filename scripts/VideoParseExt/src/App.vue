<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ConfirmHost,
  META,
  PanelOutlet,
  PanelShell,
  PromoAd,
  TaskProgress,
  ToastHost,
  applyTheme,
  closePanel,
  configureTheme,
  panel,
  setPage,
  themeState,
  usePromoAction,
} from '@hutolu/core'
import { initGate } from './gate'
import { prefs, save, startLocationWatch, started } from './state'
import { adItem, autoCheckOnAbout, checkForUpdates, setDonateMode } from './pages'

const adExpanded = ref(false)
let stopTheme: (() => void) | null = null
let stopLocationWatch: (() => void) | null = null

const title = META.title || '视频无水印解析'
const version = META.version || __HTL_VERSION__
const adBanner = computed(() => adItem.value)

const runAdAction = usePromoAction(adBanner, {
  donate: (mode) => {
    setDonateMode(mode)
    setPage('about')
  },
  about: () => setPage('about'),
  update: checkForUpdates,
})

watch(started, (value) => {
  if (value && panel.page === 'start') setPage('parse')
})
watch(() => panel.page, autoCheckOnAbout)
// 设置页直接改 prefs.theme，这里同步到 Vuetify 主题
watch(() => prefs.theme, (value) => applyTheme(value))

onMounted(() => {
  initGate()
  stopLocationWatch = startLocationWatch()
  stopTheme = configureTheme({
    read: () => prefs.theme,
    write: (value) => {
      prefs.theme = value
      save()
    },
  })
})

onBeforeUnmount(() => {
  stopLocationWatch?.()
  stopTheme?.()
})
</script>

<template>
  <PanelShell
    :title="title"
    :version="version"
    :theme="themeState.preference"
    @update:theme="applyTheme"
    @close="closePanel"
  >
    <PanelOutlet />
    <template #overlays>
      <TaskProgress />
      <ToastHost />
      <ConfirmHost />
    </template>
    <template #footer>
      <PromoAd
        v-if="started"
        v-model:expanded="adExpanded"
        :banner="adBanner"
        @action="runAdAction"
      />
    </template>
  </PanelShell>
</template>
