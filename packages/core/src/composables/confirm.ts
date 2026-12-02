import { reactive } from 'vue'

type ConfirmOptions = {
  title?: string
  confirmText?: string
  cancelText?: string
  confirmColor?: string
  confirmIcon?: string
  anchor?: HTMLElement | null
}

export const confirmState = reactive({
  show: false,
  text: '',
  title: '',
  confirmText: '确认',
  cancelText: '取消',
  confirmColor: 'primary',
  confirmIcon: '',
  anchor: null as HTMLElement | null,
})

let resolver: ((value: boolean) => void) | null = null

export function confirmAction(text: string, options: ConfirmOptions = {}) {
  confirmState.text = text
  confirmState.title = options.title || ''
  confirmState.confirmText = options.confirmText || '确认'
  confirmState.cancelText = options.cancelText || '取消'
  confirmState.confirmColor = options.confirmColor || 'primary'
  confirmState.confirmIcon = options.confirmIcon || ''
  confirmState.anchor = options.anchor || null
  confirmState.show = true
  return new Promise<boolean>((resolve) => {
    resolver = resolve
  })
}

export function settleConfirm(value: boolean) {
  confirmState.show = false
  confirmState.anchor = null
  resolver?.(value)
  resolver = null
}
