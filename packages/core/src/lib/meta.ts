import { gm } from './gm'
import { CHANNEL_FILES, repoFromUrl, type Repo } from './repo'

export { CHANNEL_FILES } from './repo'

export type MetaInfo = {
  name: string
  nameZh: string
  title: string
  description: string
  descriptionZh: string
  version: string
  buildTime: string
  author: string
  license: string
  icon: string
  homepageUrl: string
  supportUrl: string
  downloadUrl: string
  updateUrl: string
  installUrl: string
  namespace: string
  channel: 'release' | 'dev'
  channels: Record<string, string>
  repo: Repo | null
}

function field(text: string, name: string): string {
  const pattern = '^//\\s*@' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+(.+?)\\s*$'
  const match = new RegExp(pattern, 'im').exec(String(text || ''))
  return match ? match[1].trim() : ''
}

export function channelOf(url: string): 'release' | 'dev' {
  const text = String(url || '')
  if (/\/dev\.user\.js(?:[?#]|$)/i.test(text)) return 'dev'
  return 'release'
}

export function fileUrl(url: string, file: string): string {
  const text = String(url || '')
  if (!text) return ''
  return text.replace(/[^/?#]+\.user\.js(?=[?#]|$)/i, file)
}

export function parse(text?: string): MetaInfo {
  const info = gm.info() as { script?: Record<string, string>; scriptMetaStr?: string } | null
  const script = (info && info.script) || {}
  const source = String(text || (info && info.scriptMetaStr) || script.scriptMetaStr || '')

  const value = (name: string, fallback?: string) => field(source, name) || String(fallback || '')
  const name = value('name', script.name)
  const nameZh = value('name:zh-CN', '')
  const description = value('description', script.description)
  const descriptionZh = value('description:zh-CN', '')
  const downloadUrl = value('downloadURL', script.downloadURL || script.downloadUrl)
  const updateUrl = value('updateURL', script.updateURL || script.updateUrl)
  const base = updateUrl || downloadUrl
  const channels: Record<string, string> = {}
  Object.keys(CHANNEL_FILES).forEach((key) => {
    channels[key] = fileUrl(base, CHANNEL_FILES[key as keyof typeof CHANNEL_FILES])
  })

  return {
    name,
    nameZh,
    title: nameZh || name,
    description: descriptionZh || description,
    descriptionZh,
    version: value('version', script.version),
    buildTime: value('buildTime', ''),
    author: value('author', script.author),
    license: value('license', script.license),
    icon: value('icon', script.icon),
    homepageUrl: value('homepageURL', script.homepage || script.homepageURL),
    supportUrl: value('supportURL', script.supportURL || script.supportUrl),
    downloadUrl,
    updateUrl,
    installUrl: downloadUrl || updateUrl,
    namespace: value('namespace', script.namespace),
    channel: channelOf(base),
    channels,
    repo: repoFromUrl(base),
  }
}

export const META = parse()
export const meta = { parse, channelOf, fileUrl, CHANNEL_FILES, META }
