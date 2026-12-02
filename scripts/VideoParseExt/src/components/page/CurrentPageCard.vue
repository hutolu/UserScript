<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { VCard } from 'vuetify/components'
import { detectLocation, locationHit } from '../../state'
import CollectionBlock from './CollectionBlock.vue'
import EmptyPage from './EmptyPage.vue'
import PageHeader from './PageHeader.vue'
import UserBlock from './UserBlock.vue'
import WorkBlock from './WorkBlock.vue'

/** 当前页卡片：识别到平台时按内容类型分三种正文，没识别到就给重新识别入口。 */
const pageKind = computed(() => locationHit.value?.pageKind || 'work')

onMounted(detectLocation)
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-2">
    <template v-if="locationHit">
      <PageHeader />
      <UserBlock v-if="pageKind === 'user'" />
      <CollectionBlock v-else-if="pageKind === 'collection'" />
      <WorkBlock v-else />
    </template>
    <template v-else>
      <EmptyPage />
    </template>
  </VCard>
</template>
