<script setup lang="ts">
import { mdiClose } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import {
  VBottomSheet,
  VBtn,
  VCard,
  VCol,
  VRow,
  VSwitch,
  VTextField,
  VTooltip,
} from 'vuetify/components'
import { showToast } from '@hutolu/core'
import { firstLink } from '../../core/link'
import type { RemoteSource } from '../../core/prefs'
import { platformGroups, platformOf } from '../../core/registry'
import { resolveRemoteTemplate, type RemoteTarget, type RemoteTestResult } from '../../core/remote'
import type { PlatformId } from '../../core/types'
import { input, testSource, type RemoteSourceDraft } from '../../state'
import PlatformCodes from './PlatformCodes.vue'
import PlatformPickerChips from './PlatformPickerChips.vue'
import TemplatePreview from './TemplatePreview.vue'
import TestPanel from './TestPanel.vue'
import UrlTemplateField from './UrlTemplateField.vue'

const props = defineProps<{
  modelValue: boolean
  source: RemoteSource | null
}>()

const emit = defineEmits<{
  'update:modelValue': [open: boolean]
  save: [draft: RemoteSourceDraft]
}>()

const groups = platformGroups()
const platformList = [...groups.long, ...groups.short, ...groups.social]

const name = ref('')
const template = ref('')
const headers = ref('')
const timeout = ref(15000)
const enabled = ref(true)
const allPlatforms = ref(true)
const platforms = ref<PlatformId[]>([])
const codes = ref<Record<string, string>>({})
const testing = ref(false)
const testResult = ref<RemoteTestResult | null>(null)

const activePlatforms = computed<PlatformId[]>(() =>
  allPlatforms.value ? platformList.map((item) => item.id) : platforms.value,
)

const codePlatforms = computed(() => platformList.filter((item) => activePlatforms.value.includes(item.id)))

function reset(): void {
  const source = props.source
  name.value = source?.name || ''
  template.value = source?.template || ''
  headers.value = source?.headers || ''
  timeout.value = source?.timeout || 15000
  enabled.value = source?.enabled ?? true
  allPlatforms.value = source ? source.platforms == null : true
  platforms.value = source?.platforms ? [...source.platforms] : []
  codes.value = { ...(source?.codes || {}) }
  testResult.value = null
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) reset()
  },
)

const draft = computed<RemoteSourceDraft>(() => {
  const map: Partial<Record<PlatformId, string>> = {}
  activePlatforms.value.forEach((id) => {
    const code = (codes.value[id] || '').trim()
    if (code) map[id] = code
  })
  return {
    name: name.value.trim() || '未命名解析源',
    template: template.value.trim(),
    headers: headers.value,
    timeout: Number(timeout.value) || 15000,
    enabled: enabled.value,
    platforms: allPlatforms.value ? null : [...platforms.value],
    codes: map,
  }
})

const sampleUrl = computed(() => firstLink(input.value)?.url || 'https://www.bilibili.com/video/BV1GJ411x7h7')

const previewTarget = computed<RemoteTarget>(() => {
  const hit = platformOf(sampleUrl.value)
  if (!hit) return { url: sampleUrl.value }
  return {
    url: sampleUrl.value,
    id: hit.id,
    platform: hit.platform.id,
    platformName: hit.platform.name,
    category: hit.platform.category,
    canonical: hit.canonical,
    platformCode: draft.value.codes[hit.platform.id] || hit.platform.id,
    ...(hit.userId ? { userId: hit.userId } : {}),
    ...(hit.userUrl ? { userUrl: hit.userUrl } : {}),
    ...(hit.collectionId ? { collectionId: hit.collectionId } : {}),
    ...(hit.collectionUrl ? { collectionUrl: hit.collectionUrl } : {}),
  }
})

const preview = computed(() =>
  template.value.trim() ? resolveRemoteTemplate(template.value, previewTarget.value) : null,
)

async function runTest(): Promise<void> {
  if (!draft.value.template) {
    showToast('请先填写 URL 模板', 'warning')
    return
  }
  if (preview.value?.unknown.length) {
    showToast('模板含未知变量：' + preview.value.unknown.join('、'), 'error')
    return
  }
  testing.value = true
  testResult.value = null
  try {
    testResult.value = await testSource(draft.value)
  } catch (error) {
    showToast('测试失败：' + String((error as Error)?.message || error), 'error')
  } finally {
    testing.value = false
  }
}

function submit(): void {
  if (!draft.value.template) {
    showToast('请填写 URL 模板', 'warning')
    return
  }
  if (preview.value?.unknown.length) {
    showToast('模板含未知变量：' + preview.value.unknown.join('、'), 'error')
    return
  }
  emit('save', draft.value)
}
</script>

<template>
  <VBottomSheet
    :model-value="props.modelValue"
    max-height="86vh"
    contained
    @update:model-value="(open: boolean) => emit('update:modelValue', open)"
  >
    <VCard class="pa-4 d-flex flex-column ga-3" variant="flat">
      <div class="d-flex align-center justify-space-between ga-2">
        <div class="text-subtitle-1">{{ props.source ? '编辑解析源' : '新建解析源' }}</div>
        <VTooltip text="关闭" location="top" content-class="htl-tooltip" open-delay="250">
          <template #activator="{ props: tipProps }">
            <VBtn
              :icon="mdiClose"
              size="small"
              density="comfortable"
              aria-label="关闭"
              v-bind="tipProps"
              @click="emit('update:modelValue', false)"
            />
          </template>
        </VTooltip>
      </div>

      <VTextField v-model="name" label="名称" variant="outlined" hide-details />

      <UrlTemplateField v-model="template" />

      <TemplatePreview :preview="preview" />

      <VTextField
        v-model="headers"
        label="请求头 JSON"
        placeholder="{&quot;Authorization&quot;: &quot;Bearer …&quot;}"
        variant="outlined"
        hide-details
      />

      <VRow dense>
        <VCol cols="12" sm="6">
          <VTextField
            v-model.number="timeout"
            label="接口超时"
            type="number"
            min="3000"
            max="30000"
            step="1000"
            suffix="ms"
            variant="outlined"
            hide-details
          />
        </VCol>
        <VCol cols="12" sm="6" class="d-flex align-center justify-space-between ga-2">
          <span class="text-body-2">启用这个解析源</span>
          <VSwitch v-model="enabled" color="primary" density="compact" hide-details aria-label="启用解析源" />
        </VCol>
      </VRow>

      <PlatformPickerChips v-model:all="allPlatforms" v-model:picked="platforms" />

      <PlatformCodes v-model:codes="codes" :platforms="codePlatforms" />

      <TestPanel :testing="testing" :result="testResult" @test="runTest" />

      <div class="d-flex justify-end ga-2">
        <VBtn variant="text" @click="emit('update:modelValue', false)">取消</VBtn>
        <VBtn color="primary" @click="submit">保存</VBtn>
      </div>
    </VCard>
  </VBottomSheet>
</template>
