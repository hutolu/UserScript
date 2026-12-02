/** 速度拨号里的单个动作：脚本按页组装，核心只负责渲染与关闭菜单。 */
export interface FabAction {
  key: string
  icon: string
  label: string
  color?: string
  disabled?: boolean
  loading?: boolean
  onClick: () => void
}
