<script setup lang="ts">
import { mdiOpenInNew, mdiSourceCommit } from '@mdi/js'
import { computed } from 'vue'
import {
  VBtn,
  VCard,
  VFadeTransition,
  VIcon,
  VProgressCircular,
  VTable,
  VTooltip,
} from 'vuetify/components'
import { formatStamp } from '@hutolu/core'
import { commitError, commitInfo, commitPhase } from '../../state'

/** 提交信息卡：消息全文、完整 SHA、提交者、时间、提交页入口。 */
const commitTime = computed(() => {
  const info = commitInfo.value
  if (!info || !info.date) return '—'
  const time = new Date(info.date).getTime()
  return Number.isFinite(time) ? formatStamp(time) : info.date
})

function openCommit() {
  const url = commitInfo.value?.url
  if (url) window.open(url, '_blank', 'noopener')
}
</script>

<template>
  <VFadeTransition>
    <VCard v-if="commitPhase !== 'idle'" class="pa-3 d-flex flex-column ga-2">
      <div class="d-flex align-center ga-2">
        <VIcon :icon="mdiSourceCommit" />
        <span class="text-subtitle-2 flex-grow-1">提交信息</span>
        <VTooltip
          v-if="commitPhase === 'ready' && commitInfo?.url"
          text="打开提交页"
          location="top"
          content-class="htl-tooltip"
          open-delay="250"
        >
          <template #activator="{ props: tipProps }">
            <VBtn
              :icon="mdiOpenInNew"
              size="small"
              density="comfortable"
              aria-label="打开提交页"
              v-bind="tipProps"
              @click="openCommit"
            />
          </template>
        </VTooltip>
      </div>

      <div v-if="commitPhase === 'loading'" class="d-flex align-center ga-2 py-1 text-caption text-medium-emphasis">
        <VProgressCircular indeterminate size="12" width="2" />
        <span>正在获取提交信息…</span>
      </div>

      <template v-else-if="commitPhase === 'ready' && commitInfo">
        <div class="text-body-2 htl-wrap-title">{{ commitInfo.message }}</div>
        <VTable density="compact">
          <tbody>
            <tr>
              <th scope="row" class="text-left text-caption text-no-wrap text-medium-emphasis" style="width: 64px">提交 ID</th>
              <td><span class="text-body-2" style="user-select: all; overflow-wrap: anywhere">{{ commitInfo.sha }}</span></td>
            </tr>
            <tr>
              <th scope="row" class="text-left text-caption text-no-wrap text-medium-emphasis" style="width: 64px">提交者</th>
              <td class="text-body-2">{{ commitInfo.author || '—' }}</td>
            </tr>
            <tr>
              <th scope="row" class="text-left text-caption text-no-wrap text-medium-emphasis" style="width: 64px">提交时间</th>
              <td class="text-body-2">{{ commitTime }}</td>
            </tr>
          </tbody>
        </VTable>
      </template>

      <div v-else-if="commitPhase === 'error'" class="text-caption text-error">
        提交信息获取失败：{{ commitError }}
      </div>
    </VCard>
  </VFadeTransition>
</template>
