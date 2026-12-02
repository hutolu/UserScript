<script setup lang="ts">
import { mdiChevronDown, mdiPackageVariantClosed, mdiSwapHorizontal, mdiTestTube } from '@mdi/js'
import { computed } from 'vue'
import { VBtn, VChip, VIcon, VList, VListItem, VMenu } from 'vuetify/components'
import { META } from '../../../lib/meta'

/** 版本菜单：正式版 / 开发版两个通道，当前通道打勾。 */
const props = defineProps<{ channel?: string }>()
const emit = defineEmits<{ channel: [key: string] }>()

const channels = computed(() => Object.keys(META.channels))
</script>

<template>
  <VMenu location="top end">
    <template #activator="{ props: menuProps }">
      <VBtn class="htl-icon-expand" variant="text" v-bind="menuProps" aria-label="切换版本">
        <VIcon :icon="mdiSwapHorizontal" />
        <span class="htl-icon-expand__label">切换版本<VIcon :icon="mdiChevronDown" size="18" /></span>
      </VBtn>
    </template>
    <VList class="htl-menu-fit">
      <VListItem
        v-for="key in channels"
        :key="key"
        :title="key === 'release' ? '正式版' : '开发版'"
        :prepend-icon="key === 'release' ? mdiPackageVariantClosed : mdiTestTube"
        :active="props.channel === key"
        color="primary"
        @click="emit('channel', key)"
      >
        <template #append>
          <VChip
            variant="elevated"
            color="primary"
            :style="props.channel === key ? undefined : { visibility: 'hidden' }"
          >当前</VChip>
        </template>
      </VListItem>
    </VList>
  </VMenu>
</template>
