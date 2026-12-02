<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { mdiPowerPlugOff } from '@mdi/js'
import { VIcon } from 'vuetify/components'

/**
 * 脚本停用：作者在脚本自己的远端配置里写了 `enable: false`。
 *
 * 这是主动下架，不是门禁——没有授权码输入、没有跳过、也没有任何按钮，
 * 只能等作者重新启用。
 */
const titleEl = ref<HTMLElement | null>(null)
onMounted(() => nextTick(() => titleEl.value?.focus()))
</script>

<template>
  <div>
    <h2 ref="titleEl" tabindex="-1" class="text-h6 d-flex align-center ga-2">
      <VIcon :icon="mdiPowerPlugOff" color="warning" />
      脚本已停用
    </h2>
    <p class="text-body-2 mt-2 mb-0">作者已暂停提供这个脚本，请关注后续版本更新。</p>
  </div>
</template>
