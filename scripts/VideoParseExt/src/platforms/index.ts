import type { PlatformAdapter } from '../core/types'
import { bilibiliAdapter } from './bilibili'
import { douyinAdapter } from './douyin'
import { haokanAdapter } from './haokan'
import { kuaishouAdapter } from './kuaishou'
import { mgtvAdapter } from './mgtv'
import { pipixiaAdapter } from './pipixia'
import { telegramAdapter } from './telegram'
import { twitterAdapter } from './twitter'
import { weiboAdapter } from './weibo'
import { weishiAdapter } from './weishi'
import { xiaohongshuAdapter } from './xiaohongshu'
import { zuiyouAdapter } from './zuiyou'

/** 仅注册 direct 平台；tencent / iqiyi / youku 由 extract 层统一按 info-only 处理。 */
export const ADAPTERS: PlatformAdapter[] = [
  bilibiliAdapter,
  mgtvAdapter,
  douyinAdapter,
  kuaishouAdapter,
  weishiAdapter,
  haokanAdapter,
  xiaohongshuAdapter,
  weiboAdapter,
  pipixiaAdapter,
  zuiyouAdapter,
  twitterAdapter,
  telegramAdapter,
]

export {
  bilibiliAdapter,
  douyinAdapter,
  haokanAdapter,
  kuaishouAdapter,
  mgtvAdapter,
  pipixiaAdapter,
  telegramAdapter,
  twitterAdapter,
  weiboAdapter,
  weishiAdapter,
  xiaohongshuAdapter,
  zuiyouAdapter,
}
