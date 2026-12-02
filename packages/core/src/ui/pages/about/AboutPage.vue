<script setup lang="ts">
import { mdiChevronDown, mdiLicense } from '@mdi/js'
import { computed, ref } from 'vue'
import {
  VDivider,
  VExpandTransition,
  VIcon,
  VSpacer,
} from 'vuetify/components'
import type { Credit } from '../../../lib/credits'
import { META } from '../../../lib/meta'
import { scriptMeta } from '../../../app/script-meta'
import CreditsList from './CreditsList.vue'
import AboutDonate from './AboutDonate.vue'
import AboutFooter from './AboutFooter.vue'
import AboutHeaderCard from './AboutHeaderCard.vue'
import AboutLinks from './AboutLinks.vue'
import { brandIcon, scriptIcon } from '../../../iconsets/brand-icon'
import type { AboutMeta } from '../../../types/AboutMeta'
import type { AboutUpdate } from '../../../types/AboutUpdate'
import type { AboutLink } from '../../../types/AboutLink'
import type { AboutIdentity } from '../../../types/AboutIdentity'

/**
 * 关于页：头部卡片 / 外链 / 许可证清单 / 打赏 / 页脚，五块自上而下。
 * 每块自己写自己的字，这里只把脚本给的元数据分下去。
 */
const props = withDefaults(
  defineProps<{
    meta: AboutMeta
    identity: AboutIdentity
    /** 额外外链（交流群、文档等）；仓库主页由核心按脚本元数据生成，不在这里补。 */
    links?: AboutLink[]
    /** 脚本用到的项目与协议，折叠在「许可证」里。 */
    credits: Credit[]
    channel?: string
    checking?: boolean
    /** 最近一次手动检查完成的时间戳；0 = 还没查过。 */
    checkedAt?: number
    update?: AboutUpdate | null
  }>(),
  {
    links: () => [],
    credits: () => [],
    channel: '',
    checking: false,
    checkedAt: 0,
    update: null,
  },
)

const emit = defineEmits<{
  check: []
  channel: [key: string]
  restart: []
}>()

const donateMode = defineModel<'reward' | 'codes'>('donateMode', { default: 'reward' })

/** 脚本 logo 两段式：业务品牌图标 + 仓库内 icon.svg 回退，头部卡片按序加载。 */
const logo = computed(() => scriptIcon(scriptMeta.value))

/** 仓库主页由核心按当前渠道仓库生成（`META.repo`），脚本只补额外外链。 */
const repo = META.repo
const home = computed<AboutLink | null>(() =>
  repo ? { label: repo.label, href: repo.repo, icon: brandIcon(repo.brand) } : null,
)
/** 外链只来自脚本显式配置，核心不再自动补「问题反馈」。 */
const links = computed<AboutLink[]>(() => props.links)

/** 许可证默认收起，把版面让给打赏与外链。 */
const creditsOpen = ref(false)
</script>

<template>
  <div class="pt-3">
    <AboutHeaderCard
      :meta="props.meta"
      :logo="logo.icon"
      :logo-fallback="logo.fallback"
      :home="home"
      :channel="props.channel"
      :checking="props.checking"
      :checked-at="props.checkedAt"
      :update="props.update"
      @check="emit('check')"
      @channel="emit('channel', $event)"
      @restart="emit('restart')"
    />

    <AboutLinks :links="links" />

    <VDivider class="my-3" />

    <div class="htl-credits">
      <button
        type="button"
        class="htl-credits__head"
        :aria-expanded="creditsOpen"
        @click="creditsOpen = !creditsOpen"
      >
        <VIcon :icon="mdiLicense" size="16" />
        <span class="text-body-2 text-medium-emphasis">许可证</span>
        <VSpacer />
        <VIcon
          :icon="mdiChevronDown"
          size="18"
          class="htl-credits__chevron"
          :class="{ 'htl-credits__chevron--open': creditsOpen }"
        />
      </button>
      <VExpandTransition>
        <CreditsList v-if="creditsOpen" :credits="props.credits" />
      </VExpandTransition>
    </div>

    <VDivider class="my-3" />

    <AboutDonate v-model:donate-mode="donateMode" />

    <VDivider class="my-3" />

    <AboutFooter :identity="props.identity" :build-time="props.meta.buildTime" />
  </div>
</template>
