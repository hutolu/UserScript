<script setup lang="ts">
import { mdiOpenInNew, mdiRefresh } from '@mdi/js'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  VAlert,
  VBtn,
  VCard,
  VCardText,
  VExpandTransition,
  VFadeTransition,
  VIcon,
  VSpacer,
} from 'vuetify/components'
import AboutChannelMenu from './AboutChannelMenu.vue'
import { brandIcon, FALLBACK_BRAND, linkIcon } from '../../../iconsets/brand-icon'
import type { AboutMeta } from '../../../types/AboutMeta'
import type { AboutUpdate } from '../../../types/AboutUpdate'
import type { AboutLink } from '../../../types/AboutLink'

/** 头部卡片：图标、检查更新、版本提示、更新结果、操作行。 */
const props = defineProps<{
  meta: AboutMeta
  /** 头部主图（品牌图标串，brand: 前缀）；由 AboutPage 按 scriptMeta 算出。 */
  logo?: string
  /** 主图加载失败时回退的图片地址（仓库内脚本同目录 icon.svg 的 data URI）。 */
  logoFallback?: string
  /** 渠道仓库主页（核心按当前渠道生成）；没有仓库时为空。 */
  home: AboutLink | null
  channel?: string
  checking?: boolean
  /** 最近一次手动检查完成的时间戳；0 = 本次会话还没手动查过。 */
  checkedAt?: number
  update?: AboutUpdate | null
}>()

const emit = defineEmits<{ check: []; channel: [key: string]; restart: [] }>()

/** 检查结果只闪 5 秒，之后副标题回到版本号。节奏属于视图，放在这里。 */
const flash = ref(false)
let flashTimer = 0
watch(
  () => props.checkedAt,
  (value) => {
    if (!value) return
    flash.value = true
    window.clearTimeout(flashTimer)
    flashTimer = window.setTimeout(() => (flash.value = false), 5000)
  },
)

/** 用户点关闭后提示条收起，下一次检查完成（结果对象更新，kind 可能没变）时重新出现。 */
const updateOpen = ref(true)
watch(
  () => props.update,
  () => {
    updateOpen.value = true
  },
)

let iconClicks = 0
let iconTimer = 0
/** 连点图标三次回到开始页（预览用户协议）。 */
function onIconClick() {
  iconClicks += 1
  window.clearTimeout(iconTimer)
  iconTimer = window.setTimeout(() => {
    iconClicks = 0
  }, 800)
  if (iconClicks < 3) return
  iconClicks = 0
  window.clearTimeout(iconTimer)
  emit('restart')
}

onBeforeUnmount(() => {
  window.clearTimeout(flashTimer)
  window.clearTimeout(iconTimer)
})

/** 点检查更新先收起上一次的结果提示，等新结果回来再展开。 */
function onCheck() {
  updateOpen.value = false
  emit('check')
}

const alertColor = computed(() => {
  const kind = props.update?.kind
  return kind === 'newer' ? 'primary' : kind === 'older' ? 'info' : 'success'
})

/** 目标通道的显示名：release = 正式版，其余都是开发版。 */
const targetLabel = computed(() => (props.update?.target === 'release' ? '正式版' : '开发版'))
</script>

<template>
  <VCard class="mx-auto" :title="props.meta.title">
    <template #prepend>
      <VIcon
        :icon="props.logo || brandIcon(FALLBACK_BRAND)"
        :data-brand-fallback="props.logoFallback"
        size="40"
        class="rounded"
        :aria-label="props.meta.title"
        @click="onIconClick"
      />
    </template>
    <template #append>
      <VBtn
        class="htl-icon-expand"
        :loading="props.checking"
        :aria-busy="props.checking"
        aria-label="检查更新"
        variant="text"
        @click.stop="onCheck"
      >
        <VIcon :icon="mdiRefresh" />
        <span class="htl-icon-expand__label">检查更新</span>
      </VBtn>
    </template>
    <template #subtitle>
      <VFadeTransition mode="out-in">
        <span v-if="props.checking" key="checking" class="d-inline-flex align-center ga-1 text-medium-emphasis">
          <VIcon :icon="mdiRefresh" class="htl-spin" size="13" />
          正在检查更新…
        </span>
        <span v-else-if="flash" key="result" class="text-primary">
          <template v-if="!props.update">检测失败</template>
          <template v-else-if="props.update.kind === 'newer'">发现更新</template>
          <template v-else>已是最新</template>
        </span>
        <span v-else key="version">v{{ props.meta.version }}</span>
      </VFadeTransition>
    </template>

    <VCardText v-if="props.meta.description || props.update">
      <p v-if="props.meta.description" class="mb-0">{{ props.meta.description }}</p>
      <VExpandTransition>
        <VAlert
          v-if="props.update"
          v-model="updateOpen"
          :class="{ 'mt-3': !!props.meta.description }"
          border="start"
          variant="tonal"
          :color="alertColor"
          closable
          close-label="关闭更新提示"
          role="status"
          aria-live="polite"
        >
          <template #title>
            <template v-if="!props.update.cross">
              {{ props.update.kind === 'newer' ? '发现可更新版本' : '当前已是最新版' }}
            </template>
            <template v-else-if="props.update.kind === 'newer' && props.update.target !== 'release'">
              发现可尝鲜的{{ targetLabel }}
            </template>
            <template v-else>切换至{{ targetLabel }}</template>
          </template>
          <span class="text-body-2">
            <template v-if="props.update.kind === 'latest'">v{{ props.meta.version }}</template>
            <template v-else-if="props.update.cross">
              该通道 v{{ props.update.remote }}（当前 v{{ props.meta.version }}）
            </template>
            <template v-else-if="props.update.kind === 'older'">
              该通道 v{{ props.update.remote }}（当前 v{{ props.meta.version }}）
            </template>
            <template v-else>v{{ props.update.remote }}（当前 v{{ props.meta.version }}）</template>
          </span>
        </VAlert>
      </VExpandTransition>
    </VCardText>

    <template #actions>
      <VBtn
        v-if="props.home"
        class="htl-icon-expand"
        variant="text"
        :aria-label="props.home.label"
        :href="props.home.href"
        target="_blank"
        rel="noreferrer"
      >
        <VIcon :icon="linkIcon(props.home)" />
        <span class="htl-icon-expand__label">{{ props.home.label }}</span>
      </VBtn>

      <AboutChannelMenu :channel="props.channel" @channel="emit('channel', $event)" />

      <VSpacer />

      <VBtn
        v-if="props.update?.href"
        class="htl-icon-expand htl-icon-expand--stay"
        color="primary"
        :href="props.update.href"
        target="_blank"
        rel="noreferrer"
      >
        <VIcon :icon="mdiOpenInNew" />
        <span class="htl-icon-expand__label">
          <template v-if="props.update.cross && props.update.kind === 'newer' && props.update.target !== 'release'">
            切换至{{ targetLabel }}
          </template>
          <template v-else-if="props.update.cross">立即切换</template>
          <template v-else-if="props.update.kind === 'newer'">前往更新</template>
          <template v-else>立即更新</template>
        </span>
      </VBtn>
    </template>
  </VCard>
</template>
