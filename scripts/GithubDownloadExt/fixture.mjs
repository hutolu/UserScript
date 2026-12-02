/**
 * GithubDownloadExt 浏览器夹具（纯数据，契约见 tests/harness/fixtures.mjs）。
 * 只声明「本脚本测试需要什么」，不含任何 harness 实现细节。
 */
export default {
  schema: 1,
  entry: 'https://github.com/microsoft/vscode',
  sampleUrls: [
    'https://github.com/PowerShell/PowerShell/releases/tag/v7.7.0',
    'https://github.com/microsoft/vscode/releases',
    'https://github.com/microsoft/vscode/tree/main/cli/src/bin/code',
  ],
  note: '只测真实 GitHub 页面：提供入口 URL 与测试广告位假配置；不提供虚拟页面与离线网络规则。',
  observe: { downloads: true, opens: true, requests: true },
  banner: {
    match: '^https://file\\.hovthen\\.com/config/cn\\.hutianliang\\.userscript',
    payload: {
      ads: [
        {
          tag: '测试广告',
          text: '展开图片验证 FAB 与底部弹层避让',
          href: '@about',
          image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='160'%3E%3Crect width='640' height='160' fill='%231f6feb'/%3E%3Ctext x='32' y='92' fill='white' font-size='36'%3EHTL Test Ad%3C/text%3E%3C/svg%3E",
        },
      ],
    },
  },
}
