<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  mdiAlertCircleOutline,
  mdiCheckCircle,
  mdiChevronDown,
  mdiChevronUp,
  mdiHelpCircleOutline,
  mdiShieldKeyOutline,
} from '@mdi/js'
import { VBtn, VExpandTransition, VIcon, VSpacer, VTextField } from 'vuetify/components'
import { renderMarkdown } from '../../../lib/markdown'
import { formatStamp } from '../../../lib/time'

/** 第 3 步「使用」：要求授权码时给明文输入框，不需要时说明已经就绪。 */
const props = defineProps<{
  needsPassword: boolean
  /** 强制门禁：要求授权码但列表为空，任何输入都不通过。 */
  blocked?: boolean
  error?: string
  /** 许可期到期时间戳；0 = 还没拿到授权。 */
  authUntil?: number
  /** 宽限期到期时间戳；0 = 还没有基准时间。 */
  graceUntil?: number
  /** 授权码获取说明（远端配置给的 Markdown），默认折叠。 */
  obtain?: string[]
}>()

const emit = defineEmits<{ submit: [] }>()
const password = defineModel<string>('password', { default: '' })

/** 获取说明默认收起，只留一行入口。 */
const obtainOpen = ref(false)

/** 日期戳只取到天（如 2026/12/01）。 */
function day(value?: number): string {
  return value ? formatStamp(value).slice(0, 10) : ''
}
const authDay = computed(() => day(props.authUntil))
const graceDay = computed(() => day(props.graceUntil))
</script>

<template>
  <div class="pt-2">
    <template v-if="props.needsPassword">
      <!-- 强制门禁：要求授权码但列表为空，没有码能验证通过；宽限期内底部仍可跳过。 -->
      <template v-if="props.blocked">
        <div class="d-flex align-center ga-2">
          <VIcon :icon="mdiAlertCircleOutline" color="warning" />
          <span class="text-body-2 font-weight-medium">当前没有可用的授权码</span>
        </div>
        <p class="text-caption text-medium-emphasis mt-1 mb-0">暂时不提供授权码，请关注后续版本更新。</p>
      </template>

      <template v-else>
        <div class="d-flex align-center ga-2">
          <VIcon :icon="mdiShieldKeyOutline" color="primary" />
          <span class="text-body-2 font-weight-medium">需要授权码</span>
        </div>
        <p class="text-caption text-medium-emphasis mt-1 mb-0">请输入您在来源处取得的授权码</p>

        <VTextField
          v-model="password"
          label="授权码"
          variant="outlined"
          hide-details="auto"
          autocomplete="off"
          spellcheck="false"
          class="mt-3"
          :error="!!props.error"
          :error-messages="props.error ? [props.error] : []"
          @keydown.enter="emit('submit')"
        />

        <VBtn
          color="primary"
          block
          class="mt-2"
          :disabled="!password.trim()"
          @click="emit('submit')"
        >
          验证授权码
        </VBtn>
      </template>

      <p class="text-caption text-medium-emphasis mt-2 mb-0">
        许可期：{{ authDay || '未获得授权' }} · 宽限期：{{ graceDay || '—' }}
      </p>

      <div v-if="props.obtain?.length" class="mt-3">
        <button
          type="button"
          class="htl-gate-fold text-caption text-medium-emphasis"
          :aria-expanded="obtainOpen"
          @click="obtainOpen = !obtainOpen"
        >
          <VIcon :icon="mdiHelpCircleOutline" size="14" />
          <span>如何获取授权码</span>
          <VSpacer />
          <VIcon :icon="obtainOpen ? mdiChevronUp : mdiChevronDown" size="18" />
        </button>
        <VExpandTransition>
          <div v-if="obtainOpen" class="pt-2">
            <p
              v-for="(line, index) in props.obtain"
              :key="index"
              class="text-caption text-medium-emphasis mt-1 mb-0"
              v-html="renderMarkdown(line)"
            ></p>
          </div>
        </VExpandTransition>
      </div>
    </template>

    <div v-else class="d-flex flex-column align-center text-center pt-4">
      <VIcon :icon="mdiCheckCircle" color="success" size="44" />
      <p class="text-caption text-medium-emphasis mt-2 mb-0">当前已限时开放使用</p>
      <p class="text-caption text-medium-emphasis mt-1 mb-0">
        您可无限制使用至：{{ graceDay || '—' }}
      </p>
    </div>
  </div>
</template>
