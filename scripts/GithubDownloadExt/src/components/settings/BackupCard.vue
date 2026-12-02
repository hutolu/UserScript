<script setup lang="ts">
import { mdiDownload, mdiUndo, mdiUpload } from '@mdi/js'
import { ref } from 'vue'
import { VBtn, VCard } from 'vuetify/components'
import { beginProgress, confirmAction, endProgress, showToast } from '@hutolu/core'
import { PACKAGE } from '../../package'
import { exportConfig, importConfig, resetPrefs } from '../../state'

/** 配置备份：导出 / 导入 / 恢复默认，三件事共用一个忙碌标记。 */
const fileInput = ref<HTMLInputElement | null>(null)
const working = ref<'export' | 'import' | 'restore' | ''>('')

async function downloadConfig() {
  if (working.value) return
  working.value = 'export'
  beginProgress({ title: '正在导出配置…' })
  await new Promise((resolve) => setTimeout(resolve, 0))
  try {
    const blob = new Blob([exportConfig()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const date = new Date()
    const stamp =
      date.getFullYear() +
      String(date.getMonth() + 1).padStart(2, '0') +
      String(date.getDate()).padStart(2, '0')
    const link = document.createElement('a')
    link.href = url
    link.download = PACKAGE.slug + '-' + stamp + '.json'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    showToast('配置已导出', 'success')
  } catch (error) {
    showToast('导出失败：' + String((error as Error)?.message || error), 'error')
  } finally {
    endProgress()
    working.value = ''
  }
}

async function restore(event?: MouseEvent) {
  const anchor = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null
  const ok = await confirmAction('自定义源、标签与测试地址会一并清空。', {
    title: '恢复默认配置？',
    confirmText: '确认恢复',
    cancelText: '取消',
    confirmColor: 'error',
    confirmIcon: mdiUndo,
    anchor,
  })
  if (!ok) return
  working.value = 'restore'
  beginProgress({ title: '正在恢复默认配置…' })
  await new Promise((resolve) => setTimeout(resolve, 0))
  try {
    resetPrefs()
    showToast('已恢复默认配置', 'success')
  } catch (error) {
    showToast('恢复失败：' + String((error as Error)?.message || error), 'error')
  } finally {
    endProgress()
    working.value = ''
  }
}

function triggerImport() {
  if (!working.value) fileInput.value?.click()
}

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  working.value = 'import'
  beginProgress({ title: '正在导入配置…' })
  try {
    importConfig(await file.text())
  } catch (error) {
    showToast('导入失败：' + String((error as Error)?.message || error), 'error')
  } finally {
    endProgress()
    working.value = ''
    input.value = ''
  }
}
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-2">
    <div class="text-subtitle-1">配置备份</div>
    <div class="d-flex flex-wrap ga-2">
      <VBtn
        color="primary"
        size="default"
        :prepend-icon="mdiDownload"
        :loading="working === 'export'"
        @click="downloadConfig"
      >导出</VBtn>
      <VBtn
        color="secondary"
        size="default"
        :prepend-icon="mdiUpload"
        :loading="working === 'import'"
        @click="triggerImport"
      >导入</VBtn>
      <VBtn
        color="error"
        size="default"
        :loading="working === 'restore'"
        :prepend-icon="mdiUndo"
        @click="restore"
      >恢复默认配置</VBtn>
      <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="onFile" />
    </div>
  </VCard>
</template>
