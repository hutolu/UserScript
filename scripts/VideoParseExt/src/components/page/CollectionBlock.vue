<script setup lang="ts">
import { mdiFolderMultipleOutline, mdiPlayCircleOutline } from '@mdi/js'
import { computed } from 'vue'
import { VBtn, VIcon, VList, VListItem } from 'vuetify/components'
import { currentPageInfo, locationHit } from '../../state'
import { follow } from './helpers'

/** 合集页：合集标题 / 简介 + 已加载的作品列表。 */
const collection = computed(
  () =>
    currentPageInfo.value?.collection ||
    (locationHit.value?.collectionId
      ? {
          id: locationHit.value.collectionId,
          name: currentPageInfo.value?.title || locationHit.value.collectionId,
          url: locationHit.value.collectionUrl || locationHit.value.canonical,
        }
      : null),
)

const works = computed(() => currentPageInfo.value?.works || [])
</script>

<template>
  <div class="d-flex flex-column ga-2">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiFolderMultipleOutline" />
      <a
        v-if="collection?.url"
        class="text-primary text-decoration-none"
        :href="collection.url"
        rel="noopener noreferrer"
        @click.prevent="follow(collection.url)"
      >{{ collection.name }}</a>
      <strong v-else>{{ collection?.name || currentPageInfo?.title || locationHit?.id }}</strong>
    </div>
    <p v-if="collection?.desc || currentPageInfo?.desc" class="text-body-2 text-medium-emphasis ma-0">
      {{ collection?.desc || currentPageInfo?.desc }}
    </p>

    <VList v-if="works.length" density="compact" class="pa-0">
      <VListItem
        v-for="work in works"
        :key="work.id"
        :title="work.title"
        :subtitle="work.id"
        @click="follow(work.url)"
      >
        <template v-if="work.playerUrl" #append>
          <VBtn
            :icon="mdiPlayCircleOutline"
            aria-label="播放"
            size="small"
            density="comfortable"
            @click.stop="follow(work.playerUrl)"
          />
        </template>
      </VListItem>
    </VList>
    <div v-else-if="currentPageInfo" class="text-caption text-medium-emphasis">
      当前页面已加载 0 个作品
    </div>
  </div>
</template>
