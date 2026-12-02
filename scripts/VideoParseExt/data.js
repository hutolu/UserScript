/**
 * 渠道仓库由构建工具注入（.env.yaml [repos] + core/repo.ts）：
 * root(path) 出仓库根文件，raw(path) 出成品区脚本文件，source(path) 出源码区文件。
 */
const REPOS = __HTL_REPOS__;
const CURRENT = REPOS[__HTL_CHANNEL__] || REPOS.cnb;

const PACKAGE = {
    slug: 'VideoParseExt',
    date: '2026-11-26',
    /** 更新日志：发版时插入新条目，同版本去重并只保留最近 3 条；README 通过 {{CHANGELOG}} 渲染。 */
    changelog: [
        { version: '0.0.1', date: '2026-11-26', notes: '15 平台解析、三类页面信息、地址变量与解析源管理。' }
    ],
    /**
     * UserScript 头严格按这里生成：键名 = 指令名，顺序 = 头部顺序，值原样输出。
     * 只有四个键名需要转写（noFrames→noframes、runAt→run-at、injectInto→inject-into、resources→resource），
     * 其余键原样透传，新增键会自动出现在头部。值为 false 表示不输出该指令。
     * version 来自脚本目录的 package.json（x.y.z+n），downloadURL / updateURL 由构建生成。
     */
    meta: {
        namespace: 'hutolu/userscript/VideoParseExt',
        name: {
            en: 'Video Parse Extension',
            'zh-CN': '视频无水印解析'
        },
        author: 'hutolu',
        authorEmail: 'contact@hutianliang.cn',
        authorURL: 'https://hutianliang.cn',
        copyright: 'Copyright (C) 2026 hutolu <contact@hutianliang.cn>',
        description: {
            en: 'Extract watermark-free media links from share pages of 15 major platforms',
            'zh-CN': '在统一解析页识别用户、作品与合集，并从 15 个平台提取媒体直链'
        },
        /** 每个平台写「裸域 + *://*.域」成对；与 src/core/registry.ts 的 platformHosts() 由单测互校。 */
        match: [
            '*://bilibili.com/*', '*://*.bilibili.com/*', '*://b23.tv/*', '*://*.b23.tv/*',
            '*://mgtv.com/*', '*://*.mgtv.com/*',
            '*://v.qq.com/*', '*://*.v.qq.com/*',
            '*://iqiyi.com/*', '*://*.iqiyi.com/*',
            '*://youku.com/*', '*://*.youku.com/*',
            '*://douyin.com/*', '*://*.douyin.com/*', '*://iesdouyin.com/*', '*://*.iesdouyin.com/*',
            '*://v.douyin.com/*', '*://*.v.douyin.com/*',
            '*://kuaishou.com/*', '*://*.kuaishou.com/*', '*://v.kuaishou.com/*', '*://*.v.kuaishou.com/*',
            '*://weishi.qq.com/*', '*://*.weishi.qq.com/*',
            '*://haokan.baidu.com/*', '*://*.haokan.baidu.com/*',
            '*://xiaohongshu.com/*', '*://*.xiaohongshu.com/*', '*://xhslink.com/*', '*://*.xhslink.com/*',
            '*://weibo.com/*', '*://*.weibo.com/*', '*://weibo.cn/*', '*://*.weibo.cn/*', '*://t.cn/*', '*://*.t.cn/*',
            '*://pipix.com/*', '*://*.pipix.com/*',
            '*://izuiyou.com/*', '*://*.izuiyou.com/*', '*://xiaochuankeji.cn/*', '*://*.xiaochuankeji.cn/*',
            '*://x.com/*', '*://*.x.com/*', '*://twitter.com/*', '*://*.twitter.com/*', '*://t.co/*', '*://*.t.co/*',
            '*://t.me/*', '*://*.t.me/*', '*://telegram.me/*', '*://*.telegram.me/*'
        ],
        noframes: true,
        icon: CURRENT.source('icon.svg'),
        /** @license 只能用 SPDX 短标识符（OpenUserJS 按 spdx-license-ids 精确匹配，弃用的 AGPL-3.0 也不算）。 */
        license: 'AGPL-3.0-only',
        licenseURL: 'https://choosealicense.com/zh/licenses/agpl-3.0/',
        runAt: 'document-end',
        connect: ['*'],
        injectInto: 'content',
        resource: [
            { 'htl-css': CURRENT.root('core/core.min.css') }
        ],
        require: [
            CURRENT.root('core/core.min.js')
        ],
        grant: [
            'GM.xmlHttpRequest',
            'GM_getResourceText',
            'GM_getValue',
            'GM_setValue',
            'GM_info',
            'GM_registerMenuCommand',
            'GM_openInTab'
        ],
        supportURL: CURRENT.issues,
        homepageURL: CURRENT.readme
    },
    /** 默认偏好：字段与 src/core/prefs.ts 的 Prefs 一一对应，首次加载落到本地存储，之后以本地为准。 */
    settings: {
        enabled: {
            bilibili: true, mgtv: true, tencent: true, iqiyi: true, youku: true,
            douyin: true, kuaishou: true, weishi: true, haokan: true,
            xiaohongshu: true, weibo: true, pipixia: true, zuiyou: true,
            twitter: true, telegram: true
        },
        quality: 'origin',
        preferNoWatermark: true,
        expandShort: true,
        timeout: 12000,
        retry: 1,
        remoteEnabled: false,
        remoteSources: [],
        downloadMode: 'blob',
        fileName: '{author}-{title}',
        channel: '',
        theme: 'auto'
    },
    /** 关于页用的渠道中性数据（label + repo），覆盖上面 meta 之外的链接需求；完整 REPOS 仅构建期使用。 */
    repos: Object.keys(REPOS).reduce(function (acc, id) {
        acc[id] = { label: REPOS[id].label, repo: REPOS[id].repo };
        return acc;
    }, {}),
};
