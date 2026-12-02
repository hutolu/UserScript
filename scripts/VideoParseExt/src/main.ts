import { mountPanel, openPanel, setPage } from '@hutolu/core'
import App from './App.vue'
import { panelPageList } from './pages'

const DEFAULT_PAGE = 'parse'

mountPanel({
  hostTag: 'htl-video-parse-ext',
  component: App,
  pages: panelPageList,
  defaultPage: DEFAULT_PAGE,
  onMenu: () => {
    setPage(DEFAULT_PAGE)
    openPanel()
  },
})
