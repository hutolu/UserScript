const ESCAPE: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPE[char])
}

/** 只放行可安全打开的协议，其他链接原样保留文字。 */
function safeHref(value: string): string {
  return /^(https?:|mailto:|tel:|\/|#)/i.test(value) ? value : ''
}

/**
 * 极简内联 Markdown：行内代码、加粗、斜体、链接，其余原样转义。
 * 先转义再替换，输出可直接用于 `v-html`；代码段先占位，避免其中标记被二次解析。
 */
export function renderMarkdown(text: unknown): string {
  if (typeof text !== 'string') return ''
  const codes: string[] = []
  let html = escapeHtml(text.trim()).replace(/`([^`]+)`/g, (_, code: string) => {
    codes.push('<code>' + code + '</code>')
    return '\u0000' + (codes.length - 1) + '\u0000'
  })
  html = html
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label: string, href: string) => {
      const url = safeHref(href)
      return url ? '<a href="' + url + '" target="_blank" rel="noreferrer">' + label + '</a>' : match
    })
    .replace(/\u0000(\d+)\u0000/g, (_, index: string) => codes[Number(index)] || '')
  return html.replace(/\n/g, '<br>')
}
