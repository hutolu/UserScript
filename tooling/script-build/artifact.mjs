/**
 * build/artifact - 2026/11/25 (https://hutianliang.cn)
 * Copyright (C) 2026 hutolu <contact@hutianliang.cn>
 * AGPL-3.0 License — 详见仓库 LICENSE
 * 仓库：https://cnb.cool/hutolu/htl/userscript
 */
import { renderCopyright, renderHeader } from './header.mjs'

const HEADER_END = '// ==/UserScript=='

export function splitUserscript(text) {
  const index = text.indexOf(HEADER_END)
  if (index < 0) throw new Error('Makoo 产物缺少 UserScript 头')
  const bodyStart = index + HEADER_END.length
  const body = text.slice(bodyStart).replace(/^\s*\n/, '')
  if (!body.trim()) throw new Error('Makoo 产物缺少代码体')
  return { header: text.slice(0, bodyStart), body }
}

export async function minifyBody(body) {
  const result = await Bun.build({
    entrypoints: ['/virtual/userscript-body.js'],
    files: { '/virtual/userscript-body.js': body },
    minify: true,
    target: 'browser',
    format: 'iife',
  })
  if (!result.success) throw new Error('压缩失败：' + result.logs.map(String).join('\n'))
  const minified = await result.outputs[0].text()
  return '(function(){"use strict";\n' + minified + '\n})();'
}

export async function renderArtifact(pkg, state, target, body, buildTime, repo) {
  const version = target === 'dev' ? state.release + '.' + state.devCounter : state.release
  const url = repo.artifact(target)
  const header = renderHeader(pkg, version, url, buildTime)
  const copyright = renderCopyright(pkg, version, state.date, repo)
  const code = target === 'dev' ? body : await minifyBody(body)
  return {
    version,
    header,
    body: code,
    text: header + '\n\n' + copyright + '\n\n' + code + '\n',
  }
}
