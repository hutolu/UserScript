/** 关于页「许可证」的一条：项目名、许可协议、项目地址，以及在本脚本里负责什么。 */
export type Credit = {
  name: string
  license: string
  href: string
  note: string
}

/** core.min.js 自身就打进产物的运行时依赖：每个脚本都会加载，所以固定列在这里。 */
export const CORE_CREDITS: Credit[] = [
  { name: 'Vue', license: 'MIT', href: 'https://github.com/vuejs/core', note: '视图层与响应式' },
  {
    name: 'Vuetify',
    license: 'MIT',
    href: 'https://github.com/vuetifyjs/vuetify',
    note: '面板组件与主题',
  },
  {
    name: 'Material Design Icons',
    license: 'Apache-2.0',
    href: 'https://github.com/Templarian/MaterialDesign',
    note: '界面图标',
  },
  { name: 'Makoo', license: 'MIT', href: 'https://github.com/makoojs/Makoo', note: '构建与运行时桥接' },
]
