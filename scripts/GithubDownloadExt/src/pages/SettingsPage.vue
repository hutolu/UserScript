<script setup lang="ts">
import BackupCard from '../components/settings/BackupCard.vue'
import DownloadCard from '../components/settings/DownloadCard.vue'
import ProbeCard from '../components/settings/ProbeCard.vue'
</script>

<template>
  <div class="pt-3 d-flex flex-column ga-3">
    <ProbeCard />
    <DownloadCard />
    <BackupCard />
  </div>
</template>
