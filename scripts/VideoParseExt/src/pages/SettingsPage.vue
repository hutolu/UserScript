<script setup lang="ts">
import { watch } from 'vue'
import { prefs, save } from '../state'
import BackupCard from '../components/settings/BackupCard.vue'
import DownloadCard from '../components/settings/DownloadCard.vue'
import ParseCard from '../components/settings/ParseCard.vue'
import PlatformCard from '../components/settings/PlatformCard.vue'

/** 任何一项偏好改动都立刻落盘；四张卡各自管自己的字段。 */
watch(prefs, () => save(), { deep: true })
</script>

<template>
  <div class="htl-page-fill pt-3 d-flex flex-column ga-3">
    <PlatformCard />
    <ParseCard />
    <DownloadCard />
    <BackupCard />
  </div>
</template>
