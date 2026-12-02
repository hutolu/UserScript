<script setup lang="ts">
import { mdiAccountCircleOutline } from '@mdi/js'
import { computed } from 'vue'
import { VAvatar, VIcon } from 'vuetify/components'
import { currentPageInfo, locationHit } from '../../state'
import { follow } from './helpers'

/** 用户页：头像 + 昵称（能跳就跳）+ 简介。 */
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
</script>

<template>
  <div class="d-flex flex-column ga-2">
    <div class="d-flex align-center ga-2">
      <VAvatar v-if="user?.avatar" :image="user.avatar" size="24" />
      <VIcon v-else :icon="mdiAccountCircleOutline" />
      <a
        v-if="user?.url"
        class="text-primary text-decoration-none"
        :href="user.url"
        rel="noopener noreferrer"
        @click.prevent="follow(user.url)"
      >{{ user.name }}</a>
      <strong v-else>{{ user?.name || currentPageInfo?.title || locationHit?.id }}</strong>
    </div>
    <p v-if="user?.bio || currentPageInfo?.desc" class="text-body-2 text-medium-emphasis ma-0">
      {{ user?.bio || currentPageInfo?.desc }}
    </p>
  </div>
</template>
