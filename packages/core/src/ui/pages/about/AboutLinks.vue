<script setup lang="ts">
import { VChip } from 'vuetify/components'
import { linkIcon } from '../../../iconsets/brand-icon'
import type { AboutLink } from '../../../types/AboutLink'

/** 额外外链（交流群、文档等）排成一行胶囊。 */
const props = defineProps<{ links: AboutLink[] }>()
</script>

<template>
  <div v-if="props.links.length" class="htl-links d-flex flex-wrap align-center ga-2 pt-3">
    <VChip
      v-for="link in props.links"
      :key="link.label"
      density="default"
      size="small"
      variant="tonal"
      :prepend-icon="linkIcon(link)"
      :href="link.href"
      target="_blank"
      rel="noreferrer"
    >
      {{ link.label }}
    </VChip>
  </div>
</template>
