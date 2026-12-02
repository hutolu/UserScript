<script setup lang="ts">
import { computed } from 'vue'
import { scriptMeta } from '../../../app/script-meta'
import GateConfigRow from './GateConfigRow.vue'
import type { GateConfigKey } from "../../../types/GateConfigKey.ts";
import type { GateConfigItem } from "../../../types/GateConfigItem.ts";

/** 第 2 步「配置」：一块配置一行，本地 / 远端各一个版本，各自同步。 */
const props = defineProps<{ configs: GateConfigItem[] }>()
/** manual = 用户点按钮触发；自动探测（进步骤时补拉）不弹提示。 */
const emit = defineEmits<{ sync: [key: GateConfigKey, manual?: boolean] }>()

const meta = computed(() => scriptMeta.value)
</script>

<template>
  <div class="pt-2">
    <div v-if="meta" class="text-caption text-medium-emphasis mb-3">
      {{ meta.name }} v{{ meta.version }}<span v-if="meta.channel"> · {{ meta.channel }}</span>
    </div>
    
    <p v-if="!props.configs.length" class="text-caption text-medium-emphasis mb-0">
      没有需要确认的配置，直接继续即可。
    </p>

    <GateConfigRow
      v-for="item in props.configs"
      :key="item.key"
      class="mb-4"
      :item="item"
      @sync="emit('sync', item.key, true)"
    />
  </div>
</template>
