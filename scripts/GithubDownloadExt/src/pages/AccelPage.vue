<script setup lang="ts">
import { watch } from 'vue'
import { accelRecommendVisible, target } from '../state'
import { dirDownloadMode, mode } from '../composables/accel'
import { prepareDirDownload } from '../dirJob'
import AccelFab from '../components/accel/AccelFab.vue'
import AccelHeadCard from '../components/accel/AccelHeadCard.vue'
import AccelSourceList from '../components/accel/AccelSourceList.vue'
import DirTaskPanel from '../components/accel/DirTaskPanel.vue'
import ReleaseRecommend from '../components/ReleaseRecommend.vue'

// 进入目录 + 下载模式的加速页时自动加载文件任务（不打开弹层）。
watch(
  [() => target.value, mode],
  () => {
    if (dirDownloadMode.value) prepareDirDownload(target.value)
  },
  { immediate: true },
)
</script>

<template>
  <div class="htl-page-fill d-flex flex-column ga-2">
    <div class="htl-sticky-head">
      <ReleaseRecommend v-if="accelRecommendVisible" compact class="mb-2" />
      <AccelHeadCard />
    </div>

    <DirTaskPanel v-if="dirDownloadMode" />
    <AccelSourceList v-else />

    <AccelFab />
  </div>
</template>
