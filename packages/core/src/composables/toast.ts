import { reactive } from 'vue'
import { MS } from '../lib/time'

export type ToastKind = 'info' | 'success' | 'warning' | 'error'

export const toastState = reactive({
  show: false,
  text: '',
  kind: 'info' as ToastKind,
})

let timer = 0

/** 关闭由这里的单一计时器负责；ToastHost 的 VSnackbar timeout 固定为 -1，不参与计时。 */
export function showToast(text: string, kind: ToastKind = 'info') {
  toastState.text = text
  toastState.kind = kind
  toastState.show = true
  clearTimeout(timer)
  timer = window.setTimeout(() => {
    toastState.show = false
  }, MS.toast)
}
