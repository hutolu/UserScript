import { formatSize } from '@hutolu/core'

/**
 * 下载内容的可信度判定：只活在「判定」这一层，不依赖下载流程与目录任务，
 * 免得 `core/download.ts` 反过来 import 目录任务模块造成循环引用。
 */

/** 失败原因归类：行里只放短标签，完整原因留给 tooltip。 */
export function failureKind(error: string): string {
  const text = String(error || '')
  if (!text) return '下载失败'
  const status = /^HTTP (\d{3})$/.exec(text.trim())
  if (status) return 'HTTP ' + status[1]
  if (/大小不符|内容不完整|响应为空|返回的是/.test(text)) return '内容异常'
  if (/timeout|超时/i.test(text)) return '超时'
  if (/abort|已取消|中断/i.test(text)) return '已中断'
  if (/network|fetch|连接|断网/i.test(text)) return '网络异常'
  return '下载失败'
}

/**
 * 校验取回的内容是否可信。加速源失败时经常回 200 + 一小段 HTML 错误页/JSON 说明，
 * 只看状态码必然误判成功——压缩包里就会装进几十字节的假文件。三道闸：
 *   1. 空响应；
 *   2. 清单给了确切字节数（Git trees API）时必须一致；
 *   3. 响应头声明了长度/类型时，长度要吻合、类型不能是网页或接口数据
 *      （HTML 路线拿不到清单大小时，靠这条识别「200 的错误页」）。
 * 返回空串表示通过。
 */
export function payloadError(input: {
  /** 清单里的确切大小；0 = 未知（HTML 路线）。 */
  expected: number
  /** 实际收到的字节数。 */
  actual: number
  /** 文件路径，用来判断它本身是不是网页/JSON 文件。 */
  name: string
  contentType?: string
  contentLength?: number
}): string {
  const { actual, expected, name } = input
  if (!actual || actual < 0) return '响应为空'
  if (expected > 0 && actual !== expected) {
    return '大小不符：应为 ' + formatSize(expected) + '，实际 ' + formatSize(actual)
  }
  const declared = Number(input.contentLength) || 0
  if (declared > 0 && declared !== actual) {
    return '内容不完整：声明 ' + formatSize(declared) + '，实收 ' + formatSize(actual)
  }
  const type = String(input.contentType || '').toLowerCase()
  const ext = (/\.([a-z0-9]+)$/i.exec(String(name || '')) || [])[1]?.toLowerCase() || ''
  const isHtmlFile = ext === 'html' || ext === 'htm'
  const isJsonFile = ext === 'json' || ext === 'jsonc' || ext === 'map'
  if (!isHtmlFile && /text\/html|application\/xhtml/.test(type)) return '返回的是网页而不是文件'
  if (!isJsonFile && /application\/(ld\+)?json|text\/json/.test(type)) return '返回的是接口数据而不是文件'
  return ''
}
