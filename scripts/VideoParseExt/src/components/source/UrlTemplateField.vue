<script setup lang="ts">
import { mdiCodeBraces } from '@mdi/js'
import { nextTick, ref } from 'vue'
import { VBtn, VChip, VExpandTransition, VTextarea, VTooltip } from 'vuetify/components'
import { REMOTE_VARIABLE_GROUPS, REMOTE_VARIABLES } from '../../core/remote'

/** URL 模板输入 + 变量插入：点变量会插到光标位置，不是简单追加到末尾。 */
const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const open = ref(false)
const area = ref<{ $el?: HTMLElement } | null>(null)

const groups = REMOTE_VARIABLE_GROUPS.map((group) => ({
  ...group,
  items: REMOTE_VARIABLES.filter((item) => item.group === group.key),
}))

function insert(key: string): void {
  const token = '{' + key + '}'
  const el = (area.value?.$el as HTMLElement | undefined)?.querySelector('textarea') as HTMLTextAreaElement | null
  if (!el) {
    emit('update:modelValue', props.modelValue + token)
    return
  }
  const start = el.selectionStart ?? props.modelValue.length
  const end = el.selectionEnd ?? start
  emit('update:modelValue', props.modelValue.slice(0, start) + token + props.modelValue.slice(end))
  nextTick(() => {
    el.focus()
    const position = start + token.length
    el.setSelectionRange(position, position)
  })
}
</script>

<template>
  <VTextarea
    ref="area"
    :model-value="props.modelValue"
    label="URL 模板"
    placeholder="https://example.com/parse?url={page.urlEnc}&code={platform.code}"
    variant="outlined"
    :rows="3"
    :max-rows="8"
    hide-details
    @update:model-value="emit('update:modelValue', String($event))"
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
            :icon="mdiCodeBraces"
            size="small"
            density="comfortable"
            :variant="open ? 'elevated' : 'text'"
            :aria-expanded="open"
            aria-label="展开或收起变量"
            v-bind="tipProps"
            @click="open = !open"
          />
        </template>
      </VTooltip>
    </template>
  </VTextarea>

  <VExpandTransition>
    <div v-show="open" class="d-flex flex-column ga-2">
      <div v-for="group in groups" :key="group.key" class="d-flex flex-column ga-1">
        <div class="text-caption text-medium-emphasis">{{ group.label }}</div>
        <div class="d-flex flex-wrap ga-1">
          <VChip
            v-for="item in group.items"
            :key="item.key"
            size="x-small"
            variant="tonal"
            @click="insert(item.key)"
          >
            {{ item.label }} · {{ '{' + item.key + '}' }}
          </VChip>
        </div>
      </div>
    </div>
  </VExpandTransition>
</template>
