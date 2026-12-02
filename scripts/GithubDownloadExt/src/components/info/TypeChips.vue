<script setup lang="ts">
import { computed } from 'vue'
import { VChip } from 'vuetify/components'
import { dirScope, target } from '../../state'

/**
 * 头部类型徽章：目录上下文与下载指定可并存——目录作用域内指定了子文件 → 「目录」+「单文件」两枚。
 * 类型名就写在这里，页面上别处不再各抄一份。
 */
const value = computed(() => target.value)
const inScope = computed(() => !!dirScope.value)
const isDirPage = computed(() => !!value.value?.dirPath && !!value.value?.pageUrl.includes('/tree/'))

const showsDir = computed(
  () => inScope.value || isDirPage.value || (value.value?.type === 'repo' && !!value.value?.dirPath),
)
const showsFile = computed(
  () => value.value?.type === 'file' && (inScope.value || !isDirPage.value),
)
const showsRelease = computed(() => !inScope.value && !isDirPage.value && value.value?.type === 'release')
const showsRepo = computed(
  () => !inScope.value && !isDirPage.value && value.value?.type === 'repo' && !value.value?.dirPath,
)
</script>

<template>
  <VChip v-if="showsDir" size="small" variant="tonal">目录</VChip>
  <VChip v-if="showsFile" size="small" variant="tonal">单文件</VChip>
  <VChip v-if="showsRelease" size="small" variant="tonal">发行版</VChip>
  <VChip v-if="showsRepo" size="small" variant="tonal">整仓归档</VChip>
  <VChip v-if="!showsDir && !showsFile && !showsRelease && !showsRepo" size="small" variant="tonal">
    未识别
  </VChip>
</template>
