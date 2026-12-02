/** 关于页用到的数据类型：都是脚本给的元数据，页面只负责怎么显示。 */

export type AboutMeta = {
  title: string
  version: string
  buildTime?: string
  description?: string
}
