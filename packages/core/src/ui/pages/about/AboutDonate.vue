<script setup lang="ts">
import { mdiHeartOutline } from '@mdi/js'
import { VBtn, VBtnToggle, VIcon } from 'vuetify/components'

/** 打赏区：微信赞赏码 / 收款码两个页签。 */
const mode = defineModel<'reward' | 'codes'>('donateMode', { default: 'reward' })

const rewardBase = 'https://file.hovthen.com/image/reward/'
</script>

<template>
  <div class="d-flex flex-column ga-3">
    <div class="d-flex align-center justify-space-between ga-3">
      <span class="d-inline-flex align-center ga-1 text-body-2 text-medium-emphasis">
        <VIcon :icon="mdiHeartOutline" size="16" />
        打赏支持
      </span>
      <VBtnToggle v-model="mode" mandatory variant="flat" aria-label="打赏方式">
        <VBtn value="reward">微信赞赏</VBtn>
        <VBtn value="codes">收款码</VBtn>
      </VBtnToggle>
    </div>
    <div class="d-flex justify-center">
      <img
        v-if="mode === 'reward'"
        :src="rewardBase + 'wechat-reward.webp'"
        width="156"
        height="156"
        class="rounded-circle"
        alt="微信赞赏码"
      />
      <div v-else class="d-flex flex-wrap align-start justify-center ga-3">
        <figure class="d-flex flex-column align-center ga-2 ma-0">
          <img :src="rewardBase + 'wechat.webp'" width="140" height="140" class="rounded" alt="微信收款码" />
          <figcaption class="text-caption text-medium-emphasis">微信</figcaption>
        </figure>
        <figure class="d-flex flex-column align-center ga-2 ma-0">
          <img :src="rewardBase + 'alipay.webp'" width="140" height="140" class="rounded" alt="支付宝收款码" />
          <figcaption class="text-caption text-medium-emphasis">支付宝</figcaption>
        </figure>
      </div>
    </div>
  </div>
</template>
