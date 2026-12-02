<script setup lang="ts">
import { VApp, VDivider, VFooter, VMain } from 'vuetify/components'
import { panel } from '../../app/panel'
import PanelBar from './PanelBar.vue'

/** 面板骨架：顶栏 + 滚动区 + 底栏 + 全局浮层。 */
defineProps<{
  title: string
  version: string
  theme: 'light' | 'dark' | 'auto'
}>()

const emit = defineEmits<{
  'update:theme': [theme: 'light' | 'dark' | 'auto']
  close: []
}>()

/** 弹层自己处理 Esc，这里只在没有活动弹层时关闭面板。 */
function onEscape(event: KeyboardEvent) {
  const root = (event.currentTarget as HTMLElement | null)?.getRootNode()
  if (root instanceof ShadowRoot && root.querySelector('.v-overlay--active')) return
  emit('close')
}
</script>

<template>
  <Transition name="htl-panel">
    <div
      v-show="panel.open"
      class="htl-shell elevation-8"
      role="dialog"
      aria-labelledby="htl-title"
      @keydown.esc="onEscape"
    >
      <VApp>
        <PanelBar
          :title="$props.title"
          :version="$props.version"
          :theme="$props.theme"
          @update:theme="emit('update:theme', $event)"
          @close="emit('close')"
        />

        <VMain class="d-flex flex-column">
          <VDivider />
          <!-- 顶部不留内边距：吸顶头粘在滚动区最顶缘，上方无透明条带（页面自己提供顶部留白） -->
          <div class="htl-panel-body flex-1-1-0 overflow-y-auto px-3 pb-3">
            <slot />
          </div>
        </VMain>

        <VFooter app absolute border="t" class="pa-0">
          <slot name="footer" />
        </VFooter>

        <slot name="overlays" />
      </VApp>
    </div>
  </Transition>
</template>
