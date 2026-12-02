import { mountPanel, openPanel } from '@hutolu/core'
import App from './App.vue'
import { installTriggers } from './triggers'
import { refreshFromLocation } from './state'
import { panelPageList } from './pages'

mountPanel({
  hostTag: 'htl-github-download-ext',
  component: App,
  pages: panelPageList,
  defaultPage: 'accel',
  onMenu: () => {
    refreshFromLocation()
    openPanel()
  },
  onReady: () => installTriggers(),
})
