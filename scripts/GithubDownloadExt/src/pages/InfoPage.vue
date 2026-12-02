<script setup lang="ts">
import { dirScope } from '../state'
import AssetCard from '../components/info/AssetCard.vue'
import CommitCard from '../components/info/CommitCard.vue'
import DirCard from '../components/info/DirCard.vue'
import TargetCard from '../components/info/TargetCard.vue'
import VersionCard from '../components/info/VersionCard.vue'
</script>

<template>
  <div class="htl-page-fill pt-3 d-flex flex-column ga-3">
    <TargetCard />
    <CommitCard />
    <VersionCard />
    <AssetCard />
    <DirCard v-if="dirScope" />
  </div>
</template>
