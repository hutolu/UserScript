<script setup lang="ts">
import { mdiLightningBolt, mdiUndo } from '@mdi/js'
import { computed } from 'vue'
import { VBtn, VCard, VIcon, VTextarea } from 'vuetify/components'
import { confirmAction, showToast } from '@hutolu/core'
import { PACKAGE } from '../../package'
import { prefs, setProbe } from '../../state'

/** 延迟探针：三种下载目标各一个测速地址。 */
const probes = [
  { key: 'release', label: 'Release 资产' },
  { key: 'file', label: '单文件 / Raw' },
  { key: 'repo', label: '整仓' },
]

const dirty = computed(() =>
  probes.some(
    (item) =>
      String(prefs.settings.probes[item.key] || '').trim() !==
      String(PACKAGE.settings.probes[item.key] || '').trim(),
  ),
)

function saveAll() {
  try {
    probes.forEach((item) => setProbe(item.key, prefs.settings.probes[item.key] || ''))
    showToast('延迟探针已保存', 'success')
  } catch (error) {
    showToast('保存失败：' + String((error as Error)?.message || error), 'error')
  }
}

async function restoreDefault(event?: MouseEvent) {
  const anchor = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null
  const ok = await confirmAction('将延迟探针恢复为默认地址？', {
    title: '恢复默认延迟探针？',
    confirmText: '恢复默认',
    cancelText: '取消',
    confirmColor: 'error',
    confirmIcon: mdiUndo,
    anchor,
  })
  if (!ok) return
  try {
    probes.forEach((item) => setProbe(item.key, PACKAGE.settings.probes[item.key] || ''))
    showToast('已恢复默认延迟探针', 'success')
  } catch (error) {
    showToast('恢复失败：' + String((error as Error)?.message || error), 'error')
  }
}
</script>

<template>
  <VCard class="pa-3 d-flex flex-column ga-3">
    <div class="d-flex align-center ga-2">
      <VIcon :icon="mdiLightningBolt" />
      <span class="text-subtitle-1">延迟探针</span>
    </div>
    <VTextarea
      v-for="item in probes"
      :key="item.key"
      v-model="prefs.settings.probes[item.key]"
      :label="item.label"
      variant="outlined"
      hide-details
      @blur="setProbe(item.key, prefs.settings.probes[item.key] || '')"
    />
    <div class="d-flex flex-wrap ga-2">
      <VBtn color="primary" size="default" @click="saveAll">保存</VBtn>
      <VBtn v-if="dirty" color="error" size="default" :prepend-icon="mdiUndo" @click="restoreDefault">
        恢复默认探针
      </VBtn>
    </div>
  </VCard>
</template>
