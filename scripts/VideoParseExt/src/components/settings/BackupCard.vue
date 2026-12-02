<script setup lang="ts">
import { mdiContentSaveCog, mdiDownload, mdiUndo, mdiUpload } from '@mdi/js'
import { ref } from 'vue'
import { VBtn, VCard, VIcon, VSpacer } from 'vuetify/components'
import { beginProgress, confirmAction, endProgress, showToast } from '@hutolu/core'
import { saveBlob } from '../../core/download'
import { PACKAGE } from '../../package'
import { exportPrefs, importPrefs, resetPrefs } from '../../state'

/** 配置卡：导出 / 导入 / 恢复默认。 */
const importInput = ref<HTMLInputElement | null>(null)
const working = ref<'export' | 'import' | 'restore' | ''>('')

async function backup(): Promise<void> {
  if (working.value) return
  working.value = 'export'
  beginProgress({ title: '正在导出配置…' })
  await new Promise((resolve) => setTimeout(resolve, 0))
  try {
    const date = new Date()
    const stamp =
      date.getFullYear() +
      String(date.getMonth() + 1).padStart(2, '0') +
      String(date.getDate()).padStart(2, '0')
    saveBlob(exportPrefs(), PACKAGE.slug + '-' + stamp + '.json', 'application/json;charset=utf-8')
    showToast('配置已导出', 'success')
  } catch (error) {
    showToast('导出失败：' + String((error as Error)?.message || error), 'error')
  } finally {
    endProgress()
    working.value = ''
  }
}

async function importFile(event: Event): Promise<void> {
  const element = event.currentTarget as HTMLInputElement
  const file = element.files?.[0]
  if (!file) {
    element.value = ''
    return
  }
  if (file.size > 1024 * 1024) {
    showToast('配置文件过大', 'error')
    element.value = ''
    return
  }
  working.value = 'import'
  beginProgress({ title: '正在导入配置…' })
  try {
    importPrefs(await file.text())
  } catch (error) {
    showToast('导入失败：' + String((error as Error)?.message || error), 'error')
  } finally {
    endProgress()
    working.value = ''
    element.value = ''
  }
}

async function restoreDefaults(event?: MouseEvent): Promise<void> {
  if (working.value) return
  const anchor = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null
  const ok = await confirmAction('平台开关、解析源与解析下载偏好将恢复默认。', {
    title: '恢复默认配置？',
    confirmText: '恢复默认',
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
  } finally {
    endProgress()
    working.value = ''
  }
}
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-3">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiContentSaveCog" />
      <span class="text-subtitle-1 flex-grow-1">配置</span>
      <VSpacer />
    </div>
    <div class="d-flex flex-wrap ga-2">
      <VBtn
        color="primary"
        size="default"
        :prepend-icon="mdiDownload"
        :loading="working === 'export'"
        :disabled="!!working"
        @click="backup"
      >导出</VBtn>
      <VBtn
        color="secondary"
        size="default"
        :prepend-icon="mdiUpload"
        :loading="working === 'import'"
        :disabled="!!working"
        @click="importInput?.click()"
      >导入</VBtn>
      <VBtn
        color="error"
        size="default"
        :prepend-icon="mdiUndo"
        :loading="working === 'restore'"
        :disabled="!!working"
        @click="restoreDefaults"
      >恢复默认</VBtn>
      <input ref="importInput" type="file" accept="application/json,.json" hidden @change="importFile" />
    </div>
  </VCard>
</template>
