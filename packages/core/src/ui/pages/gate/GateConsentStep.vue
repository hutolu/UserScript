<script setup lang="ts">
import { VBtn, VProgressCircular, VTable } from 'vuetify/components'
import AgplLicense from './AgplLicense.vue'

/** 第 1 步「授权」：检查中 / 配置待刷新 / 用户协议三种面貌，都在这一步里切换。 */
const props = defineProps<{
  stage: 'checking' | 'consent' | 'refresh'
  error?: string
  canContinue?: boolean
}>()

const emit = defineEmits<{ continue: [] }>()
</script>

<template>
  <div class="pt-2">
    <div v-if="props.stage === 'checking'" class="d-flex align-center ga-2 text-body-2">
      <VProgressCircular indeterminate size="14" width="2" />
      <span>正在检查配置与授权…</span>
    </div>

    <template v-else-if="props.stage === 'refresh'">
      <p class="text-body-2 mb-0">{{ props.error || '配置尚未就绪，请重新加载。' }}</p>
      <p class="text-caption text-medium-emphasis mt-1 mb-0">
        重试会重新拉取一次核心配置；仍然失败时检查网络后再试。
      </p>
    </template>

    <template v-else>
      <p class="text-caption text-medium-emphasis mb-2">
        本脚本按「现状」提供，不附带任何明示或默示担保。在适用法律允许的最大范围内，是否使用、如何使用本脚本以及由此产生的风险，均由你自行承担。
      </p>

      <p class="text-caption text-medium-emphasis mb-2">
        正式开始使用前，请先阅读并同意下面的说明：
      </p>

      <VTable density="compact" class="htl-table-plain" aria-label="数据说明">
        <tbody>
          <tr>
            <th scope="row" class="text-caption text-medium-emphasis text-no-wrap">数据</th>
            <td class="text-body-2">只读取当前页面所需的内容，不上传、无分析</td>
          </tr>
          <tr>
            <th scope="row" class="text-caption text-medium-emphasis text-no-wrap">广告</th>
            <td class="text-body-2">可能展示少量广告，用于支持后续维护</td>
          </tr>
          <tr>
            <th scope="row" class="text-caption text-medium-emphasis text-no-wrap">外部</th>
            <td class="text-body-2">第三方接口与服务由各自提供方负责</td>
          </tr>
        </tbody>
      </VTable>

      <p class="text-caption text-medium-emphasis mt-2 mb-0">
        以下为面向开发者的 AGPLv3 合规要点。普通使用者如仅按原样使用，通常无需重点关注；但修改、分发或通过网络提供修改版时，仍须遵守 AGPLv3。具体以许可证全文为准。
      </p>

      <VBtn v-if="props.canContinue" class="mt-3" variant="tonal" block @click="emit('continue')">
        继续使用
      </VBtn>

      <AgplLicense />
    </template>
  </div>
</template>
