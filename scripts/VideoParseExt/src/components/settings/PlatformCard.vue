<script setup lang="ts">
import { mdiChevronDown, mdiChevronUp, mdiCircle, mdiWeb } from '@mdi/js'
import { computed, ref } from 'vue'
import {
  VBtn,
  VCard,
  VChip,
  VExpandTransition,
  VIcon,
  VList,
  VListItem,
  VListItemSubtitle,
  VListItemTitle,
  VSwitch,
  VTooltip,
} from 'vuetify/components'
import { CATEGORY_LABEL, platformGroups } from '../../core/registry'
import { prefs } from '../../state'
import { categoryColor } from '../../colors'

/** 平台卡：按分类列出全部平台，逐个开关；关掉的平台不出现在解析页。 */
const groups = platformGroups()
const open = ref(false)

const total = computed(() => Object.keys(prefs.enabled).length)
const enabled = computed(() => Object.values(prefs.enabled).filter(Boolean).length)
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-2">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiWeb" />
      <span class="text-subtitle-1 flex-grow-1">平台</span>
      <span class="text-caption text-medium-emphasis">{{ enabled }} / {{ total }}</span>
      <VTooltip
        :text="open ? '收起平台' : '展开平台'"
        location="bottom"
        content-class="htl-tooltip"
        open-delay="250"
      >
        <template #activator="{ props: tipProps }">
          <VBtn
            :aria-expanded="open"
            :aria-label="open ? '收起平台' : '展开平台'"
            :icon="open ? mdiChevronUp : mdiChevronDown"
            size="small"
            density="comfortable"
            v-bind="tipProps"
            @click="open = !open"
          />
        </template>
      </VTooltip>
    </div>
    <div class="text-caption text-medium-emphasis">关闭的平台不会出现在解析页，也不会自动识别。</div>
    <VExpandTransition>
      <div v-show="open" class="d-flex flex-column ga-2">
        <div v-for="(items, key) in groups" :key="key" class="d-flex flex-column">
          <div class="text-caption text-medium-emphasis">{{ CATEGORY_LABEL[key as keyof typeof groups] }}</div>
          <VList density="compact" class="py-0">
            <VListItem v-for="item in items" :key="item.id" lines="one">
              <template #prepend>
                <VIcon :icon="mdiCircle" size="8" :color="categoryColor(item.category)" />
              </template>
              <VListItemTitle class="d-flex align-center ga-2">
                <span>{{ item.name }}</span>
                <VChip v-if="item.overseas" size="small" variant="outlined">海外</VChip>
              </VListItemTitle>
              <VListItemSubtitle>{{ item.hosts[0] }}</VListItemSubtitle>
              <template #append>
                <VSwitch
                  v-model="prefs.enabled[item.id]"
                  color="primary"
                  hide-details
                  density="compact"
                  :aria-label="'启用' + item.name"
                />
              </template>
            </VListItem>
          </VList>
        </div>
      </div>
    </VExpandTransition>
  </VCard>
</template>
