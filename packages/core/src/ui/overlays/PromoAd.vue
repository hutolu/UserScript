<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { VChip, VFadeTransition, VSheet } from 'vuetify/components'
import { panel } from '../../app/panel'

type Banner = {
  tag?: string
  text?: string
  href?: string
  src?: string
  alt?: string
}

const props = withDefaults(
  defineProps<{
    banner?: Banner | null
    expanded?: boolean
    enterDelay?: number
    leaveDelay?: number
  }>(),
  {
    banner: null,
    expanded: false,
    enterDelay: 220,
    leaveDelay: 220,
  },
)

const emit = defineEmits<{
  'update:expanded': [open: boolean]
  action: []
}>()

const manual = ref(false)
let enterTimer = 0
let leaveTimer = 0
let openedAt = 0

const adRoot = ref<HTMLElement | null>(null)
const mediaMaxHeight = ref('')

/** 展开时按真实布局测量可用空间：广告图顶端对齐 AppBar 下缘（含页签行），矮图仍贴底自适应。 */
function measureMediaSpace() {
  const footer = adRoot.value?.closest('.v-footer') ?? null
  const appbar = footer?.closest('.v-application')?.querySelector('.v-app-bar') ?? null
  if (!footer || !appbar) return
  const space = Math.round(footer.getBoundingClientRect().top - appbar.getBoundingClientRect().bottom)
  if (space > 120) mediaMaxHeight.value = space + 'px'
}

function clearTimers() {
  window.clearTimeout(enterTimer)
  window.clearTimeout(leaveTimer)
  enterTimer = 0
  leaveTimer = 0
}

function setExpanded(open: boolean) {
  if (open) openedAt = Date.now()
  emit('update:expanded', open)
}

function onEnter() {
  if (!props.banner?.src || manual.value) return
  window.clearTimeout(leaveTimer)
  leaveTimer = 0
  if (props.expanded || enterTimer) return
  enterTimer = window.setTimeout(() => {
    enterTimer = 0
    setExpanded(true)
  }, props.enterDelay)
}

function onLeave() {
  if (!props.banner?.src || manual.value) return
  window.clearTimeout(enterTimer)
  enterTimer = 0
  if (!props.expanded) return
  const wait = Math.max(0, props.leaveDelay - (Date.now() - openedAt))
  window.clearTimeout(leaveTimer)
  leaveTimer = window.setTimeout(() => setExpanded(false), wait)
}

function onPill() {
  if (!props.banner?.src) {
    emit('action')
    return
  }
  clearTimers()
  manual.value = true
  setExpanded(!props.expanded)
}

watch(
  () => props.banner,
  () => {
    clearTimers()
    manual.value = false
    emit('update:expanded', false)
  },
)

watch(
  () => props.expanded,
  (open) => {
    if (open) {
      measureMediaSpace()
      window.addEventListener('resize', measureMediaSpace)
    } else {
      window.removeEventListener('resize', measureMediaSpace)
    }
  },
)

/** 面板关闭期间展开的（如程序化切换），重新打开时补一次测量，否则 rect 全 0。 */
watch(
  () => panel.open,
  (open) => {
    if (open && props.expanded) measureMediaSpace()
  },
)

onBeforeUnmount(() => {
  clearTimers()
  window.removeEventListener('resize', measureMediaSpace)
})
</script>

<template>
  <div v-if="props.banner" ref="adRoot" class="htl-ad" @pointerenter="onEnter" @pointerleave="onLeave">
    <VFadeTransition>
      <div
        v-if="props.expanded && props.banner.src"
        class="ui-ad-media elevation-3"
        :style="mediaMaxHeight ? { maxHeight: mediaMaxHeight } : undefined"
        @click="emit('action')"
      >
        <img
          :src="props.banner.src"
          :alt="props.banner.alt || props.banner.text"
          @error="emit('update:expanded', false)"
        />
      </div>
    </VFadeTransition>
    <VSheet
      class="ui-ad-footer d-flex align-center ga-3 px-3 py-2"
      @click="emit('action')"
    >
      <VChip
        size="small"
        density="default"
        variant="tonal"
        color="primary"
        :aria-expanded="props.banner.src ? props.expanded : undefined"
        :aria-label="props.banner.src ? '展开或收起广告图片' : undefined"
        @click.stop="onPill"
      >
        {{ props.banner.tag || '打赏' }}
      </VChip>
      <span class="text-body-2 text-medium-emphasis">{{ props.banner.text || '喜欢这个脚本吗？打赏作者' }}</span>
    </VSheet>
  </div>
</template>
