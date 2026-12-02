<script setup lang="ts">
import { mdiBrightnessAuto, mdiClose, mdiWeatherNight, mdiWhiteBalanceSunny } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import {
  VAppBar,
  VBtn,
  VTab,
  VTabs,
  VToolbarTitle,
  VTooltip,
} from 'vuetify/components'
import { panel, setPage } from '../../app/panel'
import { activePanelPage, panelPages } from '../../app/pages'

/** 顶栏：关闭、标题、主题切换（单键循环）、页面 tab。 */
const props = defineProps<{
  title: string
  version: string
  theme: 'light' | 'dark' | 'auto'
}>()

const emit = defineEmits<{
  'update:theme': [theme: 'light' | 'dark' | 'auto']
  close: []
}>()

const tabs = computed(() => panelPages.value)
const titleEl = ref<HTMLElement | null>(null)

/** 单键循环：跟随站点 → 明亮 → 夜间 → 跟随站点；图标与提示跟随当前模式。 */
const THEMES = ['auto', 'light', 'dark'] as const
const THEME_LABELS: Record<(typeof THEMES)[number], string> = {
  auto: '跟随站点',
  light: '明亮',
  dark: '夜间',
}
const THEME_ICONS = {
  auto: mdiBrightnessAuto,
  light: mdiWhiteBalanceSunny,
  dark: mdiWeatherNight,
}

function cycleTheme() {
  const index = THEMES.indexOf(props.theme)
  emit('update:theme', THEMES[(index + 1) % THEMES.length])
}

/** 打开时焦点落到标题，关闭后由页面把焦点还给触发元素。 */
function focusTitle() {
  window.requestAnimationFrame(() => {
    titleEl.value?.focus({ preventScroll: true })
  })
}

watch(
  () => panel.open,
  (open) => {
    if (open) focusTitle()
  },
)
</script>

<template>
  <VAppBar absolute flat>
    <template #prepend>
      <VBtn :icon="mdiClose" size="small" density="comfortable" aria-label="关闭" @click="emit('close')" />
    </template>
    <VToolbarTitle>
      <span id="htl-title" ref="titleEl" tabindex="-1">
        {{ props.title }}
        <span class="text-caption text-medium-emphasis flex-shrink-0">v{{ props.version }}</span>
      </span>
    </VToolbarTitle>
    <template #append>
      <VTooltip
        :text="THEME_LABELS[props.theme]"
        location="bottom"
        content-class="htl-tooltip"
        open-delay="250"
      >
        <template #activator="{ props: tipProps }">
          <VBtn
            :icon="THEME_ICONS[props.theme]"
            size="small"
            density="comfortable"
            aria-label="切换主题"
            v-bind="tipProps"
            @click="cycleTheme"
          />
        </template>
      </VTooltip>
    </template>
    <template #extension>
      <VTabs
        :model-value="activePanelPage?.key"
        bg-color="surface-variant"
        slider-color="primary"
        slider-variant="primary"
        :mandatory="false"
        grow
        @update:model-value="(value) => setPage(String(value))"
      >
        <VTab v-for="page in tabs" :key="page.key" :value="page.key">{{ page.label }}</VTab>
      </VTabs>
    </template>
  </VAppBar>
</template>
