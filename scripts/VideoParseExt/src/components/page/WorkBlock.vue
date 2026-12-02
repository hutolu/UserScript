<script setup lang="ts">
import { mdiAccountCircleOutline, mdiOpenInNew } from '@mdi/js'
import { computed } from 'vue'
import { VIcon } from 'vuetify/components'
import { currentPageInfo, locationHit, locationUrl, playerUrl, result } from '../../state'
import { follow } from './helpers'

/** 作品页：标题 / 作者 / 简介 + 播放地址、详情页、合集入口。 */
const user = computed(
  () =>
    currentPageInfo.value?.user ||
    (locationHit.value?.userId
      ? {
          id: locationHit.value.userId,
          name: currentPageInfo.value?.author || locationHit.value.userId,
          bio: '',
          url: locationHit.value.userUrl || locationHit.value.canonical,
        }
      : null),
)

const collection = computed(() =>
  currentPageInfo.value?.collection && locationHit.value?.collectionId
    ? currentPageInfo.value.collection
    : locationHit.value?.collectionId
      ? {
          id: locationHit.value.collectionId,
          name: currentPageInfo.value?.title || locationHit.value.collectionId,
          url: locationHit.value.collectionUrl || locationHit.value.canonical,
        }
      : null,
)

const detailUrl = computed(
  () => currentPageInfo.value?.canonicalUrl || locationHit.value?.canonical || locationUrl.value,
)
const playbackUrl = computed(() => playerUrl.value || currentPageInfo.value?.playerUrl || '')
</script>

<template>
  <div class="d-flex flex-column ga-2">
    <div v-if="!result" class="text-subtitle-1">{{ currentPageInfo?.title || locationHit?.id }}</div>

    <a
      v-if="user?.url"
      class="d-flex align-center ga-1 text-caption text-primary text-decoration-none"
      :href="user.url"
      rel="noopener noreferrer"
      @click.prevent="follow(user.url)"
    >
      <VIcon :icon="mdiAccountCircleOutline" size="small" />{{ user.name }}<VIcon :icon="mdiOpenInNew" size="small" />
    </a>

    <p v-if="!result && currentPageInfo?.desc" class="text-body-2 text-medium-emphasis ma-0">
      {{ currentPageInfo.desc }}
    </p>

    <div class="d-flex flex-wrap ga-3 text-caption">
      <a
        v-if="playbackUrl"
        class="d-flex align-center ga-1 text-primary text-decoration-none"
        :href="playbackUrl"
        rel="noopener noreferrer"
        @click.prevent="follow(playbackUrl)"
      >播放地址<VIcon :icon="mdiOpenInNew" size="small" /></a>
      <a
        class="d-flex align-center ga-1 text-primary text-decoration-none"
        :href="detailUrl"
        rel="noopener noreferrer"
        @click.prevent="follow(detailUrl)"
      >详情页<VIcon :icon="mdiOpenInNew" size="small" /></a>
      <a
        v-if="collection"
        class="text-primary text-decoration-none"
        :href="collection.url"
        rel="noopener noreferrer"
        @click.prevent="follow(collection.url)"
      >{{ collection.name }} · {{ collection.id }}</a>
    </div>
  </div>
</template>
