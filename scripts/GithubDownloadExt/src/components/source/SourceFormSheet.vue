<script setup lang="ts">
import { mdiClose } from '@mdi/js'
import { ref, watch } from 'vue'
import { VBottomSheet, VBtn, VCard, VTextField, VTooltip } from 'vuetify/components'
import { target } from '../../state'
import type { SourceItem, SourceMode } from '../../core/types'
import SourcePreviewCard from './SourcePreviewCard.vue'
import TypeModePicker from './TypeModePicker.vue'
import UrlVariableField from './UrlVariableField.vue'

const props = defineProps<{ modelValue: boolean; item: SourceItem | null }>()
const emit = defineEmits<{
  'update:modelValue': [open: boolean]
  save: [payload: { title: string; url: string; type: string[]; mode: SourceMode }]
}>()

const title = ref('')
const url = ref('')
const type = ref<string[]>(['release', 'file', 'repo'])
const mode = ref<SourceMode>('download')

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    title.value = props.item?.title || ''
    url.value = props.item?.template || ''
    type.value = props.item?.tags?.length ? [...props.item.tags] : ['release', 'file', 'repo']
    mode.value = props.item?.mode || 'download'
  },
)

function submit() {
  emit('save', { title: title.value, url: url.value, type: type.value, mode: mode.value })
}
</script>

<template>
  <VBottomSheet
    :model-value="props.modelValue"
    max-height="82vh"
    contained
    @update:model-value="(open) => emit('update:modelValue', open)"
  >
    <VCard class="pa-4" variant="flat">
      <div class="d-flex align-center justify-space-between ga-2 mb-3">
        <div class="text-subtitle-1">{{ props.item ? '编辑加速源' : '新建加速源' }}</div>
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

      <div class="d-flex flex-column ga-3">
        <VTextField v-model="title" label="名称" variant="outlined" hide-details />

        <UrlVariableField v-model="url" :target="target" />

        <SourcePreviewCard :template="url" :mode="mode" />

        <TypeModePicker v-model:types="type" v-model:mode="mode" />

        <VBtn color="primary" block size="default" @click="submit">
          {{ props.item ? '保存' : '添加' }}
        </VBtn>
      </div>
    </VCard>
  </VBottomSheet>
</template>
