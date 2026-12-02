<script setup lang="ts">
import { mdiPlus } from '@mdi/js'
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  VBtn,
  VCard,
  VChip,
  VExpandTransition,
  VMenu,
  VSheet,
  VTextarea,
  VTooltip,
} from 'vuetify/components'
import type { Target } from '../../core/types'

/**
 * 地址模板 + 变量插入：一个输入框、一个 `{}` 开关、变量分组面板，
 * 以及悬停 / 点击变量时贴着它弹的取值卡片。
 */
const props = defineProps<{ modelValue: string; target: Target | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const open = ref(false)
const confirmOpen = ref(false)
const sticky = ref(false)
const active = ref<{ key: string; label: string } | null>(null)
const anchor = ref<HTMLElement | null>(null)
let closeTimer = 0

const variables = [
  { key: 'repo.name', label: '仓库名' },
  { key: 'repo.owner', label: '仓库所有者' },
  { key: 'repo.page', label: '仓库首页' },
  { key: 'repo.branch', label: '仓库当前分支' },
  { key: 'repo.branchDefault', label: '仓库默认分支' },
  { key: 'repo.ref', label: '当前 ref（分支 / 标签）' },
  { key: 'release.tag', label: 'Tag 名称' },
  { key: 'release.name', label: 'Release 标题' },
  { key: 'release.page', label: 'Release 页面' },
  { key: 'file.name', label: '文件名' },
  { key: 'file.dir', label: '目录' },
  { key: 'file.size', label: '文件大小' },
  { key: 'file.sha256', label: '文件 SHA256 哈希值' },
  { key: 'file.url', label: '完整下载地址' },
  { key: 'file.urlEnc', label: 'URL 编码后的完整地址' },
  { key: 'file.path', label: '完整路径' },
  { key: 'file.host', label: '所在主机' },
  { key: 'file.page', label: '资产所在页面' },
]

const groups = [
  { key: 'repo', label: '仓库' },
  { key: 'release', label: 'Release' },
  { key: 'file', label: '文件' },
].map((group) => ({
  ...group,
  items: variables.filter((item) => item.key.startsWith(group.key + '.')),
}))

/** 变量在当前目标下的取值。 */
function valueOf(key: string) {
  if (!key) return ''
  if (!props.target) return '解析链接后显示'
  const [group, field] = key.split('.')
  const section = (props.target.vars as unknown as Record<string, Record<string, string>>)[group]
  return section?.[field] || '暂无内容'
}

const selectedValue = computed(() => (active.value ? valueOf(active.value.key) : ''))

function clearClose() {
  window.clearTimeout(closeTimer)
  closeTimer = 0
}

function scheduleClose() {
  if (sticky.value) return
  clearClose()
  closeTimer = window.setTimeout(() => {
    confirmOpen.value = false
    active.value = null
    anchor.value = null
  }, 120)
}

function openConfirm(variable: { key: string; label: string }, element: HTMLElement | null, pin: boolean) {
  clearClose()
  active.value = variable
  anchor.value = element
  sticky.value = pin
  confirmOpen.value = true
}

function hover(variable: { key: string; label: string }, event: PointerEvent) {
  const element = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  if (confirmOpen.value && sticky.value && active.value?.key === variable.key) return
  openConfirm(variable, element, false)
}

function click(variable: { key: string; label: string }, event: MouseEvent) {
  const element = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  openConfirm(variable, element, true)
}

function closeConfirm() {
  clearClose()
  confirmOpen.value = false
  sticky.value = false
  active.value = null
  anchor.value = null
}

function insertSelected() {
  const variable = active.value
  if (variable) emit('update:modelValue', props.modelValue + '<' + variable.key + '>')
  closeConfirm()
}

onBeforeUnmount(clearClose)
</script>

<template>
  <VTextarea
    :model-value="props.modelValue"
    label="地址模板"
    variant="outlined"
    :max-rows="11"
    hide-details
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #append-inner>
      <VTooltip
        :text="open ? '收起变量' : '展开变量'"
        location="top"
        content-class="htl-tooltip"
        open-delay="250"
      >
        <template #activator="{ props: tipProps }">
          <VBtn
            slim
            min-width="30"
            :variant="open ? 'elevated' : 'flat'"
            :aria-expanded="open"
            aria-controls="ui-source-vars"
            aria-label="展开或收起变量"
            v-bind="tipProps"
            @click="open = !open"
          >
            {}
          </VBtn>
        </template>
      </VTooltip>
    </template>
  </VTextarea>

  <VExpandTransition>
    <VCard v-show="open" id="ui-source-vars" class="pa-3" variant="flat">
      <div v-for="group in groups" :key="group.key">
        <div class="d-flex align-center ga-2 mb-2 text-caption text-medium-emphasis">
          <code>{{ group.key }}</code>
          <span>{{ group.label }}</span>
        </div>
        <div class="d-flex flex-wrap ga-1">
          <VChip
            v-for="variable in group.items"
            :key="variable.key"
            size="small"
            variant="tonal"
            @pointerenter="hover(variable, $event)"
            @pointerleave="scheduleClose"
            @click="click(variable, $event)"
          >
            &lt;{{ variable.key }}&gt;
          </VChip>
        </div>
      </div>
    </VCard>
  </VExpandTransition>

  <VMenu
    v-if="anchor"
    :model-value="confirmOpen"
    :activator="anchor"
    location="top end"
    :offset="[0, 8]"
    :open-on-click="false"
    :open-on-hover="false"
    :close-on-content-click="false"
    @update:model-value="(value) => { if (!value) closeConfirm() }"
  >
    <VCard
      width="264"
      variant="flat"
      class="pa-3 d-flex flex-column ga-2"
      @pointerenter="clearClose"
      @pointerleave="scheduleClose"
    >
      <div class="d-flex align-center justify-space-between ga-2">
        <div class="text-subtitle-2"><code>&lt;{{ active?.key }}&gt;</code></div>
        <span class="text-caption text-medium-emphasis">{{ active?.label }}</span>
      </div>
      <VSheet color="surface-variant" class="pa-2 rounded">
        <code
          class="text-caption d-block"
          style="overflow-wrap: anywhere; max-height: 120px; overflow: auto"
        >{{ selectedValue }}</code>
      </VSheet>
      <div class="text-caption text-medium-emphasis">插入后会追加到地址模板末尾</div>
      <div class="d-flex justify-end ga-1">
        <VBtn @click="closeConfirm">取消</VBtn>
        <VBtn color="primary" :prepend-icon="mdiPlus" @click="insertSelected">插入</VBtn>
      </div>
    </VCard>
  </VMenu>
</template>
