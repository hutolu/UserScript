<script setup lang="ts">
import { VCard, VChip, VTooltip } from 'vuetify/components'
import {
  PARSE_VARIABLES,
  PARSE_VARIABLE_LABELS,
  type ParseVariableKey,
  type ParseVariables,
} from '../../core/target'

/** 解析变量面板：按来源分组列出全部变量，点一下追加到模板末尾。 */
const props = defineProps<{ variables: ParseVariables }>()
const emit = defineEmits<{ insert: [key: ParseVariableKey] }>()

const groupDefs: { key: string; label: string; prefix?: string; keys?: ParseVariableKey[] }[] = [
  { key: 'page', label: '当前页面', prefix: 'page.' },
  { key: 'user', label: '用户', prefix: 'user.' },
  { key: 'work', label: '作品', prefix: 'work.' },
  { key: 'collection', label: '合集', prefix: 'collection.' },
  { key: 'player', label: '当前播放', prefix: 'player.' },
  { key: 'media', label: '媒体结果', prefix: 'media.' },
  { key: 'platform', label: '平台映射', keys: ['video.id', 'platform.id', 'platform.name'] },
]

const groups = groupDefs.map((group) => ({
  ...group,
  items: (group.keys || PARSE_VARIABLES.filter((key) => group.prefix && key.startsWith(group.prefix))).map(
    (key) => ({ key, label: PARSE_VARIABLE_LABELS[key] }),
  ),
}))

function valueOf(key: ParseVariableKey): string {
  return props.variables[key] || ''
}

/** 悬停提示：变量中文名 + 当前取值。 */
function variableText(key: ParseVariableKey, label: string): string {
  const value = valueOf(key)
  return value ? label + '：' + value : label + '：暂未获取'
}
</script>

<template>
  <VCard id="ui-parse-vars" class="pa-3 d-flex flex-column ga-3" variant="flat">
    <div v-for="group in groups" :key="group.key" class="d-flex flex-column ga-2">
      <div class="d-flex align-center ga-2 text-caption text-medium-emphasis">
        <code>{{ group.key }}</code>
        <span>{{ group.label }}</span>
      </div>
      <div class="d-flex flex-wrap ga-1">
        <VTooltip
          v-for="variable in group.items"
          :key="variable.key"
          :text="variableText(variable.key, variable.label)"
          location="top"
          content-class="htl-tooltip"
          open-delay="250"
        >
          <template #activator="{ props: tipProps }">
            <VChip
              size="small"
              density="default"
              variant="tonal"
              :disabled="!valueOf(variable.key)"
              v-bind="tipProps"
              @click="emit('insert', variable.key)"
            >
              &lt;{{ variable.key }}&gt;
            </VChip>
          </template>
        </VTooltip>
      </div>
    </div>
  </VCard>
</template>
