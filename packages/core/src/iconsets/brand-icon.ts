import { mdiAlertCircleOutline } from '@mdi/js'

/**
 * 品牌图标串协议的**唯一产出方**。
 *
 * 约定：`brand:<名>` 走 `assets/app/<名>.svg`（`BRAND_BASE`），`brand:<http(s)/data 地址>`
 * 直接当图片用。本文件只负责「把元数据 / 链接数据翻译成图标串」，渲染在同目录
 * `brand.ts` 的 Vuetify IconSet 里完成——两边共用这里的地址规则，别处不要再手写 `'brand:' + x`。
 */
export const BRAND_PREFIX = 'brand:'

/** 品牌图床：与 assets/app/*.svg 一一对应，`name` 就是文件名。 */
export const BRAND_BASE = 'https://file.hovthen.com/icon/app/'

/** 元数据里没有业务品牌时的兜底 logo：脚本都托管在代码平台，这个图标必然存在。 */
export const FALLBACK_BRAND = 'github'

/** 可直接当图片用的地址：http(s) 或构建期内联的 data URI。 */
export function isImageUrl(value: string): boolean {
  return /^(https?:\/\/|data:image\/)/i.test(value)
}

/** 品牌名 → 可放进 `<img src>` 的地址；本身就已是图片地址的原样返回。 */
export function brandImageUrl(nameOrUrl: string): string {
  return isImageUrl(nameOrUrl) ? nameOrUrl : BRAND_BASE + encodeURIComponent(nameOrUrl) + '.svg'
}

/** 品牌名 / 图片地址 → Vuetify 的 `brand:` 图标串。 */
export function brandIcon(nameOrUrl: string): string {
  return BRAND_PREFIX + nameOrUrl
}

export type ScriptIcon = {
  /** 头部主图：脚本业务品牌（`brand:<名>`）或脚本自身的 icon.svg（`brand:<地址>`）。 */
  icon: string
  /** 主图加载失败时的回退地址；通常就是仓库内脚本同目录 icon.svg（构建期内联的 data URI）。 */
  fallback?: string
}

/**
 * 关于页头部 logo 两段式：有业务品牌（如 Github 下载扩展 → github）首选品牌图标，
 * 回退到仓库里脚本同目录的 icon.svg；没有业务品牌的脚本直接用 icon.svg。
 */
export function scriptIcon(
  meta: { brand?: string; icon?: string } | null | undefined,
): ScriptIcon {
  const icon = meta?.icon || ''
  const raw = isImageUrl(icon) ? icon : ''
  if (meta?.brand) return { icon: brandIcon(meta.brand), fallback: raw || undefined }
  if (raw) return { icon: brandIcon(raw) }
  return { icon: brandIcon(FALLBACK_BRAND) }
}

/** 链接图标：支持 `brand-qq` / `brand:qq`，完整图片地址直接交给品牌图标集，缺省用外链提示图标。 */
export function linkIcon(link: { icon?: string }): string {
  const icon = String(link.icon || '')
  if (isImageUrl(icon)) return brandIcon(icon)
  return icon ? icon.replace(/^brand-/, BRAND_PREFIX) : mdiAlertCircleOutline
}
