import { computed } from 'vue'

/**
 * 核心层需要的「当前脚本」元数据。
 *
 * 开始页 / 关于页由核心统一渲染，但它们要显示的是**这个脚本**的名字、版本、
 * 渠道与仓库。核心不认识任何脚本，所以脚本在启动时用 `installScriptMeta`
 * 注册一个读取回调，核心每次都通过回调取最新值（版本、渠道可能被用户切换）。
 */
export type ScriptMeta = {
  /** 统一 ID（= 脚本目录名），如 VideoParseExt。 */
  id: string
  /** 中文显示名。 */
  name: string
  /** 当前运行版本（x.y.z.n）。 */
  version: string
  /** 当前渠道：release / dev 或自定义通道名。 */
  channel?: string
  /** 渠道仓库主页。 */
  repo?: string
  /** 脚本业务品牌图标名（对应 assets/app/<brand>.svg，如 Github 下载扩展 → github）；与仓库平台品牌无关。 */
  brand?: string
  /** 脚本同目录 icon.svg：构建期内联的 data URI 或完整地址，作为品牌图标加载失败时的回退。 */
  icon?: string
  /** 构建时间。 */
  built?: string
}

let provider: (() => ScriptMeta) | null = null

/** 由脚本在启动时调用一次；重复注册以后一次为准。 */
export function installScriptMeta(read: () => ScriptMeta) {
  provider = read
}

/** 当前脚本的元数据；没有脚本注册时为 null（核心页面会退化成通用文案）。 */
export const scriptMeta = computed<ScriptMeta | null>(() => (provider ? provider() : null))
