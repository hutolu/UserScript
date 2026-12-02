/**
 * VideoParseExt 浏览器夹具（纯数据，契约见 tests/harness/fixtures.mjs）。
 * 只测真实视频站点页面，不提供虚拟页面与离线网络规则。
 */
export default {
  schema: 1,
  // 默认落地页用合集页：作品页会触发站点播放器自动播放，验收时不要默认打开。
  entry: 'https://space.bilibili.com/123456/lists/ml654321',
  sampleUrls: [
    'https://space.bilibili.com/123456',
    'https://www.bilibili.com/video/BV1GJ411x7h7',
  ],
  note: '只测真实视频站点页面：提供入口 URL；不提供虚拟页面与离线网络规则。',
  observe: { downloads: true, opens: true, requests: true },
}
