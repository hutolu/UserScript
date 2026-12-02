<script setup lang="ts">
import { mdiSubdirectoryArrowRight } from '@mdi/js'
import { VExpandTransition, VList, VListItem, VListItemTitle } from 'vuetify/components'
import { activeAssetName } from '../../state'
import type { ReleaseAsset } from '../../core/types'

/** 兼容资产列表：跟在推荐行下面，展开时逐条列出。 */
defineProps<{ items: ReleaseAsset[]; expanded: boolean }>()
const emit = defineEmits<{ pick: [item: ReleaseAsset] }>()
</script>

<template>
  <VExpandTransition>
    <div v-show="expanded">
      <VList :lines="false" class="py-0">
        <TransitionGroup name="htl-list" tag="div">
          <VListItem
            v-for="item in items"
            :key="item.name"
            density="compact"
            :prepend-icon="mdiSubdirectoryArrowRight"
            :active="activeAssetName === item.name"
            @click="emit('pick', item)"
          >
            <VListItemTitle class="text-caption htl-wrap-title">{{ item.name }}</VListItemTitle>
          </VListItem>
        </TransitionGroup>
      </VList>
    </div>
  </VExpandTransition>
</template>
