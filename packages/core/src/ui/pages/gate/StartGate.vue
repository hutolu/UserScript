<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import {
  VBtn,
  VSpacer,
  VStepper,
  VStepperHeader,
  VStepperItem,
  VStepperWindow,
  VStepperWindowItem,
} from "vuetify/components";
import { isStale } from "../../../lib/cache.ts";
import GateConfigStep from "./GateConfigStep.vue";
import GateConsentStep from "./GateConsentStep.vue";
import GateDisabled from "./GateDisabled.vue";
import GateUpgrade from "./GateUpgrade.vue";
import GateUseStep from "./GateUseStep.vue";
import type { GateConfigKey } from "../../../types/GateConfigKey.ts";
import type { GateConfigItem } from "../../../types/GateConfigItem.ts";

type Scene = "checking" | "ready" | "password" | "refresh" | "upgrade" | "disabled";
/** 三步依次是：授权（用户协议）→ 配置 → 使用（授权码）。检查 / 待刷新 / 停用也停在第 1 步。 */
type Stage =
  | "checking"
  | "consent"
  | "refresh"
  | "config"
  | "use"
  | "upgrade"
  | "disabled";

/**
 * 开始页：整页只有「步骤头 / 内容 / 底部操作」三段。
 *
 * 这里只负责编排——三步的顺序、什么时候能前进、底部按钮走哪个动作。
 * 每一步长什么样、写什么字，都在各自的步骤组件里。
 */
const props = withDefaults(
  defineProps<{
    scene: Scene;
    busy?: boolean;
    error?: string;
    canContinue?: boolean;
    /** 许可期到期时间戳；0 = 还没拿到授权。 */
    authUntil?: number;
    /** 宽限期到期时间戳；0 = 还没有基准时间。 */
    graceUntil?: number;
    /** 授权码输入框下方的提示（远端配置给的 Markdown）。 */
    obtain?: string[];
    /** 配置页要展示的配置块：核心配置 + 脚本配置，由脚本按实际来源给出。 */
    configs?: GateConfigItem[];
    /** 远端配置是否要求授权码：决定「使用」步是否始终渲染输入框。 */
    passwordRequired?: boolean;
    /** 上次成功验证的授权码（明文回填输入框）。 */
    savedPassword?: string;
    /** 宽限期内可跳过授权码直接使用。 */
    canSkip?: boolean;
    /** 强制门禁：要求授权码但没有任何有效码（列表为空），禁止使用。 */
    blocked?: boolean;
  }>(),
  {
    busy: false,
    error: "",
    canContinue: false,
    authUntil: 0,
    graceUntil: 0,
    obtain: () => [],
    configs: () => [],
    passwordRequired: false,
    savedPassword: "",
    canSkip: false,
    blocked: false,
  },
);

const emit = defineEmits<{
  primary: [];
  retry: [];
  continue: [];
  password: [value: string];
  /** 宽限期内跳过授权码，直接开始使用。 */
  skip: [];
  /** 同步某一块配置（参数是 GateConfigItem.key；manual = 用户点按钮，自动探测为 false）。 */
  sync: [key: GateConfigKey, manual?: boolean];
}>();

const titleEl = ref<HTMLElement | null>(null);
/** 0 = 授权（用户协议），1 = 配置，2 = 使用（授权码）。 */
const step = ref(0);
/** 输入框初始回填上次成功验证的授权码（明文，不自动提交）。 */
const password = ref(props.savedPassword);

const stage = computed<Stage>(() => {
  if (props.scene === "disabled") return "disabled";
  if (props.scene === "upgrade") return "upgrade";
  if (step.value === 1) return "config";
  if (step.value >= 2) return "use";
  if (props.scene === "checking") return "checking";
  if (props.scene === "refresh") return "refresh";
  return "consent";
});

/** 第 1 步只认三种面貌，其余阶段（配置 / 使用）都按「已同意协议」处理。 */
const consentStage = computed<"checking" | "consent" | "refresh">(() => {
  if (stage.value === "checking") return "checking";
  if (stage.value === "refresh") return "refresh";
  return "consent";
});

const activeStep = computed(() => step.value + 1);
/** 「使用」步是否给授权码输入框：只看远端配置是否要求，不看当前处于哪个场景。 */
const needsPassword = computed(() => props.passwordRequired);
/** 加载 / 校验进行中：所有步骤切换都要等它结束。 */
const locked = computed(() => props.busy || stage.value === "checking");

/** 开始页首次出现前若远端要求授权码，把已经验证过的口令回填进输入框（不覆盖用户输入）。 */
watch(
  () => props.savedPassword,
  (value) => {
    if (value && !password.value) password.value = value;
  },
);

const canPrimary = computed(() => !locked.value);

/** 换步后焦点回到内容区，并把滚动位置收回顶部（长协议页不会停在半截）。 */
function go(next: number) {
  step.value = Math.min(2, Math.max(0, next));
  nextTick(() => {
    const el = titleEl.value;
    if (!el) return;
    el.focus({ preventScroll: true });
    const scroller = el.closest(".htl-panel-body") as HTMLElement | null;
    if (scroller && scroller.scrollTop > 0)
      scroller.scrollTo({ top: 0, behavior: "smooth" });
    else el.scrollIntoView({ block: "nearest" });
  });
}

/** 点步骤条回退：只能回到已经走过的步骤，前进必须走底部按钮。 */
function pick(target: number) {
  if (locked.value) return;
  if (target >= step.value) return;
  go(target);
}

/** 右下角只留一个动作：步骤内「继续」，授权码步在宽限期内「跳过」；不能跳过时不放主按钮。 */
const bottom = computed<{ label: string; tonal?: boolean } | null>(() => {
  if (stage.value === "checking") return null;
  // 脚本停用：不给任何按钮
  if (stage.value === "disabled") return null;
  if (stage.value === "refresh") return { label: "重新加载" };
  if (stage.value === "consent") return { label: "同意并继续" };
  if (stage.value === "config") return { label: "继续" };
  if (needsPassword.value)
    return props.canSkip ? { label: "跳过", tonal: true } : null;
  return { label: "继续" };
});

function primary() {
  if (stage.value === "refresh") {
    emit("retry");
    return;
  }
  if (step.value < 2) {
    go(step.value + 1);
    return;
  }
  if (needsPassword.value) {
    if (props.canSkip) emit("skip");
    return;
  }
  emit("primary");
}

/** 内容区「验证授权码」按钮：口令交给门禁校验，通过即放行。 */
function verify() {
  if (locked.value) return;
  if (needsPassword.value) emit("password", password.value.trim());
}

/** 每块配置只在第一次进到这一步时探一次远端，让「远端版本」不是空的。 */
const probed = new Set<string>();

watch(
  () => step.value,
  (value) => {
    if (value !== 1) return;
    for (const item of props.configs) {
      if (item.syncable === false || item.busy || probed.has(item.key))
        continue;
      // 没拉到过，或者缓存已超过 24 小时 → 必须重新拉一次。
      if (item.remoteVersion && !isStale(item.at)) continue;
      probed.add(item.key);
      emit("sync", item.key, false);
    }
  },
);

onMounted(() => {
  nextTick(() => titleEl.value?.focus());
});
</script>

<template>
  <div class="htl-gate">
    <!-- 三段直排：步骤头 / 内容 / 底部操作。不加卡片、不加边框、不加分隔线。 -->
    <VStepper
      v-if="stage !== 'upgrade' && stage !== 'disabled'"
      :model-value="activeStep"
      alt-labels
      flat
      hide-actions
      class="htl-gate-steps"
    >
      <VStepperHeader>
        <VStepperItem
          title="授权"
          :value="1"
          :complete="activeStep > 1"
          :class="{ 'htl-step-past': activeStep > 1 }"
          @click="pick(0)"
        />
        <VStepperItem
          title="配置"
          :value="2"
          :complete="activeStep > 2"
          :class="{ 'htl-step-past': activeStep > 2 }"
          @click="pick(1)"
        />
        <VStepperItem
          title="使用"
          :value="3"
          :complete="false"
          @click="pick(2)"
        />
      </VStepperHeader>

      <div ref="titleEl" tabindex="-1" class="htl-gate-body">
        <VStepperWindow :model-value="activeStep">
          <VStepperWindowItem :value="1">
            <GateConsentStep
              :stage="consentStage"
              :error="props.error"
              :can-continue="props.canContinue"
              @continue="emit('continue')"
            />
          </VStepperWindowItem>

          <VStepperWindowItem :value="2">
            <GateConfigStep
              :configs="props.configs"
              @sync="(key, manual) => emit('sync', key, manual)"
            />
          </VStepperWindowItem>

          <VStepperWindowItem :value="3">
            <GateUseStep
              v-model:password="password"
              :needs-password="needsPassword"
              :blocked="props.blocked"
              :error="props.error"
              :auth-until="props.authUntil"
              :grace-until="props.graceUntil"
              :obtain="props.obtain"
              @submit="verify"
            />
          </VStepperWindowItem>
        </VStepperWindow>
      </div>

      <!-- 底部操作：左 PREVIOUS（文字）/ 右 NEXT（实心） -->
      <div v-if="stage !== 'checking'" class="htl-gate-actions">
        <VBtn
          v-if="step > 0"
          variant="text"
          :disabled="props.busy"
          @click="go(step - 1)"
          >返回</VBtn
        >
        <VSpacer />
        <VBtn
          v-if="bottom"
          color="primary"
          :variant="bottom.tonal ? 'tonal' : undefined"
          :loading="props.busy"
          :disabled="!canPrimary"
          @click="primary"
        >
          {{ bottom.label }}
        </VBtn>
      </div>
    </VStepper>

    <!-- 版本过低：不进步骤，直接给出更新入口 -->
    <GateUpgrade
      v-else-if="stage === 'upgrade'"
      :error="props.error"
      :disabled="!canPrimary"
      @primary="primary"
    />

    <!-- 脚本被作者停用：只有说明，没有任何入口 -->
    <GateDisabled v-else />
  </div>
</template>
