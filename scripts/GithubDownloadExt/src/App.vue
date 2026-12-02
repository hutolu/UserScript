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
  readValue,
  setPage,
  themeState,
  usePromoAction,
  writeValue,
  type ThemePreference,
} from '@hutolu/core'
import { initGate } from './gate'
import { started } from './state'
import DownloadSheet from './components/download/DownloadSheet.vue'
import { adItem, autoCheckOnAbout, checkForUpdates, setDonateMode } from './pages'

const THEME_KEY = 'hutolu-GithubDownloadExt-theme-v1'

/** 主题偏好与其余设置一样存脚本存储（GM）。 */
function readTheme(): ThemePreference {
  const stored = readValue<unknown>(THEME_KEY, null)
  if (stored === 'light' || stored === 'dark' || stored === 'auto') return stored
  return 'auto'
}

const adExpanded = ref(false)
let stopTheme: (() => void) | null = null

const title = META.title || 'Github 下载扩展'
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

// 门禁通过后从「开始」离开，落到默认主页；其余情况由核心把 page 夹回可见集合。
watch(started, (value) => {
  if (value && panel.page === 'start') setPage('accel')
})
watch(() => panel.page, autoCheckOnAbout)

onMounted(() => {
  initGate()
  stopTheme = configureTheme({
    read: readTheme,
    write: (value) => writeValue(THEME_KEY, value),
  })
})

onBeforeUnmount(() => stopTheme?.())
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
      <DownloadSheet />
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
