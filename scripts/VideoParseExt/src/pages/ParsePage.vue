<script setup lang="ts">
import { mdiContentCopy, mdiDownload, mdiPlayCircleOutline, mdiRefresh, mdiStop } from '@mdi/js'
import { computed } from 'vue'
import { VCard } from 'vuetify/components'
import { FabMenu, type FabAction } from '@hutolu/core'
import { isStreamPlaylist } from '../core/download'
import CurrentPageCard from '../components/page/CurrentPageCard.vue'
import LinkInput from '../components/link/LinkInput.vue'
import MediaCard from '../components/MediaCard.vue'
import FailureCard from '../components/parse/FailureCard.vue'
import ParseEmpty from '../components/parse/ParseEmpty.vue'
import RunningCard from '../components/parse/RunningCard.vue'
import PlatformPicker from '../components/CategoryPicker.vue'
import TrackList from '../components/TrackList.vue'
import {
  cancelParse,
  copyMany,
  doCopy,
  doDownload,
  downloadMany,
  detectLocation,
  failure,
  failureUrl,
  input,
  locationUrl,
  openPage,
  parseDuration,
  parseVariables,
  phase,
  pickTrack,
  refreshFromLocation,
  result,
  runParse,
  running,
} from '../state'

const emit = defineEmits<{ navigate: ['settings'] }>()

const tracks = computed(() => result.value?.tracks || [])
const recommended = computed(() => (result.value ? pickTrack(result.value.tracks) : null))
const downloadable = computed(() => tracks.value.filter((track) => !isStreamPlaylist(track)))

const fabActions = computed<FabAction[]>(() => [
  {
    key: 'parse',
    icon: running.value ? mdiStop : result.value ? mdiRefresh : mdiPlayCircleOutline,
    label: running.value ? '停止解析' : result.value ? '重新解析' : '解析',
    color: running.value ? 'error' : 'primary',
    onClick: () => {
      if (running.value) cancelParse()
      else void runParse()
    },
  },
  {
    key: 'download',
    icon: mdiDownload,
    label: '下载全部直链',
    color: 'secondary',
    disabled: !downloadable.value.length,
    onClick: () => void downloadMany(tracks.value),
  },
  {
    key: 'copy',
    icon: mdiContentCopy,
    label: '复制全部直链',
    color: 'secondary',
    disabled: !tracks.value.length,
    onClick: () => void copyMany(tracks.value),
  },
])

function retry(): void {
  if (locationUrl.value === failureUrl.value) refreshFromLocation()
  else runParse()
}

function failureAction(): void {
  if (!failure.value) return
  if (failure.value.code === 'unsupported') emit('navigate', 'settings')
  else if (failure.value.code === 'notfound' || failure.value.code === 'login' || failure.value.code === 'drm') openPage(failureUrl.value)
  else if (failure.value.code === 'parse') emit('navigate', 'settings')
  else retry()
}
</script>

<template>
  <div class="htl-page-fill pt-3 d-flex flex-column ga-3">
    <VCard class="pa-3 d-flex flex-column ga-3">
      <LinkInput
        v-model="input"
        :variables="parseVariables"
        :running="running"
        @refresh="detectLocation"
        @parse="runParse()"
      />
      <PlatformPicker />
    </VCard>

    <CurrentPageCard />

    <RunningCard v-if="running" />
    <FailureCard v-else-if="failure && phase === 'error'" @act="failureAction" />

    <template v-if="result">
      <MediaCard :info="result" :elapsed="parseDuration" @open="openPage" />
      <TrackList
        :info="result"
        :recommended-id="recommended?.id || ''"
        @copy="doCopy"
        @download="doDownload"
        @open="openPage"
      />
    </template>

    <ParseEmpty v-else-if="!running && phase === 'idle'" />

    <div class="htl-fab-layer">
      <FabMenu :actions="fabActions" />
    </div>
  </div>
</template>
