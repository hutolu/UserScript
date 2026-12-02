import { reactive } from 'vue'

export const progressState = reactive({
  active: false,
  title: '',
  done: 0,
  total: 0,
  /** 自定义计数文案（如「3.2 MB / 12.4 MB」）；为空时显示 done / total 两个数字。 */
  detail: '',
  cancelable: false,
  cancelText: '取消',
})

let cancelHandler: (() => void) | null = null

export function beginProgress(options: {
  title: string
  total?: number
  detail?: string
  cancelable?: boolean
  cancelText?: string
  onCancel?: () => void
}) {
  progressState.active = true
  progressState.title = options.title
  progressState.done = 0
  progressState.total = options.total || 0
  progressState.detail = options.detail || ''
  progressState.cancelable = !!options.cancelable
  progressState.cancelText = options.cancelText || '取消'
  cancelHandler = options.onCancel || null
}

export function updateProgress(done: number, total?: number, detail?: string) {
  progressState.done = done
  if (total != null) progressState.total = total
  if (detail != null) progressState.detail = detail
}

export function endProgress() {
  progressState.active = false
  progressState.cancelable = false
  progressState.detail = ''
  cancelHandler = null
}

export function cancelProgress() {
  const handler = cancelHandler
  endProgress()
  handler?.()
}
