import { reactive } from 'vue'
import { createFileConfig, isScriptEnabled, type ConfigRefresh, type FileConfigPayload } from '@hutolu/core'
import { PACKAGE } from './package'
import type { SourceTemplate } from './core/types'

/**
 * 脚本级独立配置。
 *
 * 与核心配置（广告位 + 门槛，所有脚本共用）分开存放、分开同步：
 * 同一域名下按脚本目录名分文件，内容是「这份脚本自己才关心」的字段——
 * 本脚本就是加速源列表与总开关，作者加一个源、临时停用脚本都不用发新版。
 */
const SCRIPT_ID = PACKAGE.slug
const CONFIG_URL = 'https://file.hovthen.com/config/cn.hutianliang.userscript/scripts/' + SCRIPT_ID + '.json'

export const scriptConfig = createFileConfig({ url: CONFIG_URL, cacheKey: 'hutolu-' + SCRIPT_ID + '-script-config-v1' })

/**
 * 运行时生效的脚本配置。
 *
 * `enabled` 是脚本总开关（远端配置的 `enable`）：缺省启用，只有明确写 `false` 才停用，
 * 停用后整页只显示停用说明，不给任何进入业务页的入口。
 */
export const bundle = reactive<{ enabled: boolean; sources: SourceTemplate[] }>({
  enabled: true,
  sources: PACKAGE.sources as SourceTemplate[],
})

/** 远端配置里的源必须至少有标题和地址，其余字段按缺省补齐。 */
function normalizeSources(raw: unknown): SourceTemplate[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry): SourceTemplate | null => {
      if (!entry || typeof entry !== 'object') return null
      const item = entry as Record<string, unknown>
      const title = typeof item.title === 'string' ? item.title.trim() : ''
      const url = typeof item.url === 'string' ? item.url.trim() : ''
      if (!title || !url) return null
      const host = typeof item.host === 'string' ? item.host.trim() : ''
      const type = Array.isArray(item.type)
        ? item.type.filter((tag): tag is string => typeof tag === 'string' && !!tag)
        : []
      return {
        title,
        host: host || 'custom',
        url,
        disabled: item.disabled === true,
        type,
        mode: item.mode === 'redirect' ? 'redirect' : undefined,
      }
    })
    .filter((item): item is SourceTemplate => item !== null)
}

/** 把一份脚本配置套到运行时；没有合法加速源就保持原样（总开关照样生效）。 */
function apply(payload: FileConfigPayload | null): boolean {
  // 总开关缺省启用：只有明确写 enable: false 才停用，拉取失败不会误伤
  bundle.enabled = isScriptEnabled(payload?.data)
  const list = normalizeSources(payload?.data?.sources)
  if (!list.length) return false
  bundle.sources = list
  return true
}

// 上次同步过的远端配置开机即生效（缓存里没有就是随脚本发布的那份）；
// 缓存过期时后台补一次拉取，让开始页的配置块能显示版本与时间。
apply(scriptConfig.get())
void scriptConfig.load(false).then(apply)

/** 脚本配置的同步状态，和核心配置各自一份。 */
export const scriptConfigState = reactive({ busy: false })

export async function pullScriptConfig(): Promise<ConfigRefresh> {
  const before = scriptConfig.get()?.version || 0
  if (scriptConfigState.busy) return { state: 'skipped', version: before }
  scriptConfigState.busy = true
  const payload = await scriptConfig.load(true)
  scriptConfigState.busy = false
  if (payload.failed) return { state: 'failed', version: before }
  apply(payload)
  return { state: payload.changed ? 'updated' : 'same', version: payload.version }
}
