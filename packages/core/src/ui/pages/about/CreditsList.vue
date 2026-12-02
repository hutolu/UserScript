<script setup lang="ts">
import { VChip, VList, VListItem } from 'vuetify/components'
import type { Credit } from '../../../lib/credits'

/** 许可证列表：只负责把「项目 / 协议 / 说明 / 链接」排成清单，外层的折叠壳由调用方提供。 */
const props = defineProps<{ credits: Credit[] }>()
</script>

<template>
  <VList class="htl-credits__list" density="compact">
    <VListItem
      v-for="item in props.credits"
      :key="item.name"
      :href="item.href"
      :subtitle="item.note"
      :title="item.name"
      target="_blank"
      rel="noreferrer"
    >
      <template #append>
        <VChip size="x-small" variant="tonal">{{ item.license }}</VChip>
      </template>
    </VListItem>
  </VList>
</template>
