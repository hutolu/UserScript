<script setup lang="ts">
import { mdiCloudDownload, mdiDotsHorizontal, mdiDownload, mdiLinkVariant, mdiOpenInNew } from '@mdi/js'
import { computed } from 'vue'
import {
  VBtn,
  VChip,
  VDivider,
  VList,
  VListItem,
  VListItemTitle,
  VMenu,
  VTooltip,
} from 'vuetify/components'
import { dirJob, downloadSingle, openCustom as openCustomFor, setItemRoute } from '../../dirJob'
import type { DirFileItem } from '../../core/dirDownload'

/** 目录文件行的右侧动作：测速 chip、进度、已单独、重试、更多菜单。 */
const props = defineProps<{ item: DirFileItem }>()

/** 正在下载（整目录批次或本行单文件）时，行内动作全部禁用。 */
const busy = computed(
  () => dirJob.phase === 'running' || dirJob.singleBusy || props.item.status === 'loading',
)

const percent = computed(() => {
  const total = props.item.total || props.item.size
  if (!total) return 0
  return Math.min(100, Math.round((props.item.loaded / total) * 100))
})

/** 行内自定义加速：点开后在目录面板顶部输入地址，只作用于这一行。 */
function openCustom() {
  openCustomFor(props.item.id)
}
</script>

<template>
  <div class="d-flex align-center ga-1">
    <span v-if="props.item.checkState === 'testing'" class="htl-spinner" />
    <VTooltip
      v-else-if="props.item.checkState === 'ok' || props.item.checkState === 'fail'"
      text="该文件的可下载性测速结果"
      location="top"
      content-class="htl-tooltip"
      open-delay="250"
    >
      <template #activator="{ props: checkProps }">
        <VChip variant="tonal" :color="props.item.checkState === 'ok' ? 'success' : 'error'" v-bind="checkProps">
          {{ props.item.checkText }}
        </VChip>
      </template>
    </VTooltip>

    <VChip v-if="props.item.status === 'loading'" variant="tonal" color="primary">
      <template #prepend>
        <span class="htl-spinner" />
      </template>
      {{ percent }}%
    </VChip>

    <VTooltip
      v-if="props.item.status === 'saved'"
      text="已单独保存到本地，不在压缩包内；点「开始下载」会重新取回并入包"
      location="top"
      content-class="htl-tooltip"
      open-delay="250"
    >
      <template #activator="{ props: savedProps }">
        <VChip variant="tonal" color="info" v-bind="savedProps">已单独</VChip>
      </template>
    </VTooltip>

    <VTooltip v-if="props.item.status === 'failed'" text="重试该文件" location="top" content-class="htl-tooltip" open-delay="250">
      <template #activator="{ props: retryProps }">
        <VChip variant="tonal" color="error" v-bind="retryProps" @click.stop="downloadSingle(props.item.id)">
          重试
        </VChip>
      </template>
    </VTooltip>

    <VTooltip text="文件操作" location="top" content-class="htl-tooltip" open-delay="250">
      <template #activator="{ props: menuTipProps }">
        <VMenu location="bottom end" :close-on-content-click="true">
          <template #activator="{ props: menuProps }">
            <VBtn
              :icon="mdiDotsHorizontal"
              size="small"
              density="comfortable"
              aria-label="文件操作"
              v-bind="{ ...menuProps, ...menuTipProps }"
              @click.stop
            />
          </template>
          <VList density="compact" class="htl-dir-menu" max-height="420">
            <VListItem
              :prepend-icon="mdiDownload"
              :disabled="busy"
              @click="downloadSingle(props.item.id)"
            >
              <VListItemTitle>
                <template v-if="props.item.status === 'failed'">重试下载</template>
                <template v-else-if="props.item.status === 'done'">重新下载（已入包）</template>
                <template v-else-if="props.item.status === 'saved'">重新下载（已单独保存）</template>
                <template v-else>立即下载</template>
              </VListItemTitle>
            </VListItem>
            <VDivider class="my-1" />
            <VListItem
              title="直连"
              :prepend-icon="mdiLinkVariant"
              :active="props.item.route === 'direct'"
              color="primary"
              :disabled="busy"
              @click="setItemRoute(props.item.id, 'direct')"
            />
            <VListItem
              title="自动分流"
              :prepend-icon="mdiCloudDownload"
              :active="props.item.route === 'shard'"
              color="primary"
              :disabled="busy || !dirJob.pool.length"
              @click="setItemRoute(props.item.id, 'shard')"
            />
            <VDivider class="my-1" />
            <VListItem
              :prepend-icon="mdiOpenInNew"
              :aria-label="'自定义加速 ' + props.item.path"
              :disabled="busy"
              @click="openCustom"
            >
              <VListItemTitle>自定义加速…</VListItemTitle>
            </VListItem>
          </VList>
        </VMenu>
      </template>
    </VTooltip>
  </div>
</template>
