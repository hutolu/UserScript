<script setup lang="ts">
import { computed } from 'vue'
import { activePanelPage } from '../../app/pages'

/**
 * 页面出口：按注册表渲染当前页。
 *
 * 之前每个脚本的 App.vue 里都有一条 6 分支 `v-if` 链（`AboutPage` 还是 `v-else` 兜底），
 * 新增一页要同时改「类型 + tab 数组 + v-if」。现在只认注册表：
 * 页面表里有什么就渲染什么，key 失效时回退到第一个可见页。
 */
const page = activePanelPage
const pageProps = computed(() => page.value?.props?.() ?? {})
const pageOn = computed(() => page.value?.on?.() ?? {})
</script>

<template>
  <Transition name="htl-page" mode="out-in">
    <component
      :is="page.component"
      v-if="page"
      :key="page.key"
      v-bind="pageProps"
      v-on="pageOn"
    />
  </Transition>
</template>
