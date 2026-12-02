/// <reference types="vite/client" />
/// <reference types="vite-plugin-monkey/style" />

declare module '*.css?style' {
  const style: HTMLStyleElement
  export default style
}

declare module '*.scss?style' {
  const style: HTMLStyleElement
  export default style
}

/**
 * 两个脚本的 root tsconfig 共用同一个虚拟模块名，声明只能有一份生效，
 * 所以字段取两个 data.js 的并集；各脚本实际导出以各自 vite.config 为准。
 */
declare module 'virtual:htl-package' {
  const pkg: {
    slug: string
    version: string
    description: string
    sources: Array<{ title: string; host: string; url: string; disabled: boolean; type: string[]; mode?: 'download' | 'redirect' }>
    settings: { probes: Record<string, string> } & Record<string, unknown>
    repos: Record<string, { label: string; repo: string }>
    links: Array<{ label: string; href: string; icon?: string }>
    identity: {
      author: string
      authorEmail: string
      authorURL: string
      copyright: string
      license: string
      licenseURL: string
    }
  }
  export default pkg
}

declare const __HTL_VERSION__: string