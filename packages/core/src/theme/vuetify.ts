import type { DefaultsInstance, IconOptions } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'
import { brand } from '../iconsets/brand'

export const htlDisplayOptions = {
  mobileBreakpoint: 'sm' as const,
  thresholds: { xs: 0, sm: 400, md: 768, lg: 1024, xl: 1280, xxl: 1920 },
}

export const htlVuetifyOptions: {
  icons: IconOptions
  defaults: DefaultsInstance
} = {
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: {
      mdi,
      brand,
    },
  },
  defaults: {
    VBtn: { density: 'default' },
    VBtnGroup: { density: 'default' },
    VBtnToggle: { density: 'default' },
    VTab: { size: 'default' },
    VTextarea: { density: 'compact', autoGrow: true, rows: 1, maxRows: 10 },
    VTextField: { density: 'compact' },
    VSelect: { density: 'compact' },
    VEmptyState: { size: 96 },
    VListItem: { prependGap: 16 },
    global: { density: 'comfortable', size: 'small' },
  },
}
