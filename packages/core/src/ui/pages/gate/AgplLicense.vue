<script setup lang="ts">
import {
  mdiAlertCircleOutline,
  mdiCheck,
  mdiChevronDown,
  mdiChevronUp,
  mdiClose,
  mdiLicense,
} from "@mdi/js";
import { ref } from "vue";
import { VExpandTransition, VIcon, VSpacer, VTable } from "vuetify/components";

/** 许可证摘要默认收起：普通使用者直接继续即可。 */
const open = ref(false);
</script>

<template>
  <section class="mt-4" aria-label="许可证摘要">
    <button
      type="button"
      class="htl-gate-fold text-caption text-medium-emphasis"
      :aria-expanded="open"
      @click="open = !open"
    >
      <VIcon :icon="mdiLicense" size="14" />
      <span>许可证摘要 · GNU AGPLv3</span>
      <VSpacer />
      <VIcon :icon="open ? mdiChevronUp : mdiChevronDown" size="18" />
    </button>

    <VExpandTransition>
      <div v-if="open" class="pt-2">
        <p class="text-caption text-medium-emphasis mt-1 mb-2">
          <a
            class="text-caption text-primary text-decoration-none"
            href="https://choosealicense.com/zh/licenses/agpl-3.0/"
            target="_blank"
            rel="noreferrer"
          >
            GNU AGPLv3
          </a>
          是强 copyleft
          许可证，常被视为最严格的主流开源许可证之一。行使本许可证授予的权利时，需遵守以下条件：必须以相同的许可证提供被许可作品及其修改（包括使用了被许可作品的更大作品）的完整源代码。必须保留版权和许可声明。贡献者明确授予专利权。当某个修改版本被用于通过网络提供服务时，必须提供该修改版本的完整源代码。
        </p>
        <VTable
          density="compact"
          class="htl-table-plain"
          aria-label="许可证要点"
        >
          <thead>
            <tr>
              <th class="text-caption">许可</th>
              <th class="text-caption">条件</th>
              <th class="text-caption">限制</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="vertical-align: top">
                <div
                  v-for="name in [
                    '商业使用',
                    '分发',
                    '修改',
                    '专利使用',
                    '私人使用',
                  ]"
                  :key="name"
                  class="d-flex align-start ga-1 text-caption"
                >
                  <VIcon :icon="mdiCheck" size="x-small" color="success" />
                  <span>{{ name }}</span>
                </div>
              </td>
              <td style="vertical-align: top">
                <div
                  v-for="name in [
                    '公开源代码',
                    '保留版权与许可声明',
                    '网络使用即分发',
                    '相同许可证',
                    '声明改动',
                  ]"
                  :key="name"
                  class="d-flex align-start ga-1 text-caption"
                >
                  <VIcon
                    :icon="mdiAlertCircleOutline"
                    size="x-small"
                    color="info"
                  />
                  <span>{{ name }}</span>
                </div>
              </td>
              <td style="vertical-align: top">
                <div
                  v-for="name in ['责任', '担保']"
                  :key="name"
                  class="d-flex align-start ga-1 text-caption"
                >
                  <VIcon :icon="mdiClose" size="x-small" color="error" />
                  <span>{{ name }}</span>
                </div>
              </td>
            </tr>
          </tbody>
        </VTable>
      </div>
    </VExpandTransition>
  </section>
</template>
