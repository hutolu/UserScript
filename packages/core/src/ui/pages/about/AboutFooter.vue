<script setup lang="ts">
import type { AboutIdentity } from '../../../types/AboutIdentity'

/** 页脚：构建时间 + 作者 + 协议。 */
const props = defineProps<{ identity: AboutIdentity; buildTime?: string }>()
</script>

<template>
  <div class="text-caption text-medium-emphasis text-center">
    <div>Build: {{ props.buildTime || '—' }}</div>
    <div>
      © 2026
      <a
        v-if="props.identity.authorURL"
        class="text-decoration-none"
        :href="props.identity.authorURL"
        target="_blank"
        rel="noreferrer"
      >{{ (props.identity.author || 'hutolu').toUpperCase() }}</a>
      <span v-else>{{ (props.identity.author || 'hutolu').toUpperCase() }}</span>
      ·
      <a
        class="text-decoration-none"
        :href="props.identity.licenseURL"
        target="_blank"
        rel="noreferrer"
      >{{ props.identity.license }}</a>
    </div>
  </div>
</template>
