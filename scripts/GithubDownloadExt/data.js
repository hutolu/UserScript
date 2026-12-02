/**
 * 渠道仓库由构建工具注入（.env.yaml [repos] + core/repo.ts）：
 * root(path) 出仓库根文件，raw(path) 出成品区脚本文件，source(path) 出源码区文件。
 */
const REPOS = __HTL_REPOS__;
const CURRENT = REPOS[__HTL_CHANNEL__] || REPOS.cnb;

const PACKAGE = {
    slug: 'GithubDownloadExt',
    date: '2026-12-02',
    /** 更新日志：发版时插入新条目，同版本去重并只保留最近 3 条；README 通过 {{CHANGELOG}} 渲染。 */
    changelog: [
        { version: '0.0.5', date: '2026-12-02', notes: '目录下载支持单文件指定加速源；下载内容按大小与类型校验，加速源错误页不再被当作下载成功' },
        { version: '0.0.4', date: '2026-12-01', notes: '门禁改为内容驱动、多值授权码与脚本停用开关；下载方式按文件类型分四套计划；远端配置路径修正；顶栏主题单键循环；@license 改用 SPDX 标识；README 与许可说明全面更新' },
        { version: '0.0.3', date: '2026-11-30', notes: '开始页改四步门禁，新增目录下载与提交信息，单文件改走原生下载通道，整理页/设置页交互重构，同步通用库。' }
    ],
    /**
     * UserScript 头严格按这里生成：键名 = 指令名，顺序 = 头部顺序，值原样输出。
     * 只有四个键名需要转写（noFrames→noframes、runAt→run-at、injectInto→inject-into、resources→resource），
     * 其余键原样透传，新增键会自动出现在头部。值为 false 表示不输出该指令。
     * version 来自脚本目录的 package.json（x.y.z+n），downloadURL / updateURL 由构建生成。
     */
    meta: {
        namespace: 'hutolu/userscript/GithubDownloadExt',
        name: {
            en: 'Github Download Extension',
            'zh-CN': 'Github 下载扩展'
        },
        author: 'hutolu',
        authorEmail: 'contact@hutianliang.cn',
        authorURL: 'https://hutianliang.cn',
        copyright: 'Copyright (C) 2026 hutolu <contact@hutianliang.cn>',
        description: {
            en: 'Add mirrors and latency tests to GitHub downloads',
            'zh-CN': '为 GitHub 文件下载提供加速源与延迟测试'
        },
        match: ['*://github.com/*'],
        noframes: true,
        icon: CURRENT.source('icon.svg'),
        /** @license 只能用 SPDX 短标识符（OpenUserJS 按 spdx-license-ids 精确匹配，弃用的 AGPL-3.0 也不算）。 */
        license: 'AGPL-3.0-only',
        licenseURL: 'https://choosealicense.com/zh/licenses/agpl-3.0/',
        greasyforkURL: 'https://greasyfork.org/zh-CN/scripts/608440',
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
            'GM_openInTab',
            'GM_download'
        ],
        supportURL: CURRENT.issues,
        homepageURL: CURRENT.readme
    },
    /** 内置加速源：字段与导出的配置格式一致，title/host/url/disabled/type 一个都不能省（「目录」= 参与目录分流下载）。 */
    sources: [
        // DownGit：目录/单文件在线打包工具，重定向打开落地页（url 参数取地址栏链接）。
        { title: 'DownGit', host: 'tool.mkblog.cn', url: 'https://tool.mkblog.cn/downgit/#/home?url=<file.page>', disabled: false, mode: 'redirect', type: ['file', 'dir'] },
        { title: 'gh.h233.eu.org', host: 'gh.h233.eu.org', url: 'https://gh.h233.eu.org/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.ddlc.top', host: 'gh.ddlc.top', url: 'https://gh.ddlc.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh-proxy.org', host: 'gh-proxy.org', url: 'https://gh-proxy.org/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'cdn.gh-proxy.org', host: 'cdn.gh-proxy.org', url: 'https://cdn.gh-proxy.org/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'edgeone.gh-proxy.org', host: 'edgeone.gh-proxy.org', url: 'https://edgeone.gh-proxy.org/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'cors.isteed.cc', host: 'cors.isteed.cc', url: 'https://cors.isteed.cc/github.com/<file.path>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.it', host: 'ghproxy.it', url: 'https://ghproxy.it/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.boki.moe', host: 'github.boki.moe', url: 'https://github.boki.moe/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.jasonzeng.dev', host: 'gh.jasonzeng.dev', url: 'https://gh.jasonzeng.dev/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.monlor.com', host: 'gh.monlor.com', url: 'https://gh.monlor.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.geekery.cn', host: 'github.geekery.cn', url: 'https://github.geekery.cn/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.ednovas.xyz', host: 'github.ednovas.xyz', url: 'https://github.ednovas.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghfile.geekertao.top', host: 'ghfile.geekertao.top', url: 'https://ghfile.geekertao.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghp.keleyaa.com', host: 'ghp.keleyaa.com', url: 'https://ghp.keleyaa.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.chjina.com', host: 'gh.chjina.com', url: 'https://gh.chjina.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghpxy.hwinzniej.top', host: 'ghpxy.hwinzniej.top', url: 'https://ghpxy.hwinzniej.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'cdn.crashmc.com', host: 'cdn.crashmc.com', url: 'https://cdn.crashmc.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'git.yylx.win', host: 'git.yylx.win', url: 'https://git.yylx.win/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gitproxy.mrhjx.cn', host: 'gitproxy.mrhjx.cn', url: 'https://gitproxy.mrhjx.cn/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.cxkpro.top', host: 'ghproxy.cxkpro.top', url: 'https://ghproxy.cxkpro.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.xxooo.cf', host: 'gh.xxooo.cf', url: 'https://gh.xxooo.cf/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'xget.xi-xu.me', host: 'xget.xi-xu.me', url: 'https://xget.xi-xu.me/gh/<file.path>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.zwy.one', host: 'gh.zwy.one', url: 'https://gh.zwy.one/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.monkeyray.net', host: 'ghproxy.monkeyray.net', url: 'https://ghproxy.monkeyray.net/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.net', host: 'ghproxy.net', url: 'https://ghproxy.net/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: '777.z321.cc.cd', host: '777.z321.cc.cd', url: 'https://777.z321.cc.cd/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'cdn.akaere.online', host: 'cdn.akaere.online', url: 'https://cdn.akaere.online/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'cdn.gh-proxy.com', host: 'cdn.gh-proxy.com', url: 'https://cdn.gh-proxy.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'cfgh.ikgy.top', host: 'cfgh.ikgy.top', url: 'https://cfgh.ikgy.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'down.mxw.xx.kg', host: 'down.mxw.xx.kg', url: 'https://down.mxw.xx.kg/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'eogh.719831.xyz', host: 'eogh.719831.xyz', url: 'https://eogh.719831.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'fastgit.cc', host: 'fastgit.cc', url: 'https://fastgit.cc/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'free.cn.eu.org', host: 'free.cn.eu.org', url: 'https://free.cn.eu.org/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'g.blfrp.cn', host: 'g.blfrp.cn', url: 'https://g.blfrp.cn/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'g.z321.cc.cd', host: 'g.z321.cc.cd', url: 'https://g.z321.cc.cd/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'getgit.love8yun.eu.org', host: 'getgit.love8yun.eu.org', url: 'https://getgit.love8yun.eu.org/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gg.z321.cc.cd', host: 'gg.z321.cc.cd', url: 'https://gg.z321.cc.cd/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ggg.clwap.dpdns.org', host: 'ggg.clwap.dpdns.org', url: 'https://ggg.clwap.dpdns.org/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh-proxy.com', host: 'gh-proxy.com', url: 'https://gh-proxy.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh-proxy.net', host: 'gh-proxy.net', url: 'https://gh-proxy.net/?<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.07150721.xyz', host: 'gh.07150721.xyz', url: 'https://gh.07150721.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.198962.xyz', host: 'gh.198962.xyz', url: 'https://gh.198962.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.39.al', host: 'gh.39.al', url: 'https://gh.39.al/github.com/<file.path>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.996986.xyz', host: 'gh.996986.xyz', url: 'https://gh.996986.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.acmsz.top', host: 'gh.acmsz.top', url: 'https://gh.acmsz.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.beimengvv.xyz', host: 'gh.beimengvv.xyz', url: 'https://gh.beimengvv.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.catmak.name', host: 'gh.catmak.name', url: 'https://gh.catmak.name/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.dpik.top', host: 'gh.dpik.top', url: 'https://gh.dpik.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.inkchills.cn', host: 'gh.inkchills.cn', url: 'https://gh.inkchills.cn/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.jjj.gv.uy', host: 'gh.jjj.gv.uy', url: 'https://gh.jjj.gv.uy/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.meali.top', host: 'gh.meali.top', url: 'https://gh.meali.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.my-website.ccwu.cc', host: 'gh.my-website.ccwu.cc', url: 'https://gh.my-website.ccwu.cc/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.padao.fun', host: 'gh.padao.fun', url: 'https://gh.padao.fun/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.qfmc0721.cc.cd', host: 'gh.qfmc0721.cc.cd', url: 'https://gh.qfmc0721.cc.cd/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.shiina-rimo.cafe', host: 'gh.shiina-rimo.cafe', url: 'https://gh.shiina-rimo.cafe/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gh.sixyin.com', host: 'gh.sixyin.com', url: 'https://gh.sixyin.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghfast.top', host: 'ghfast.top', url: 'https://ghfast.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghgo.de5.net', host: 'ghgo.de5.net', url: 'https://ghgo.de5.net/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghm.078465.xyz', host: 'ghm.078465.xyz', url: 'https://ghm.078465.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.053000.xyz', host: 'ghproxy.053000.xyz', url: 'https://ghproxy.053000.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.felicity.land', host: 'ghproxy.felicity.land', url: 'https://ghproxy.felicity.land/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.icu', host: 'ghproxy.icu', url: 'https://ghproxy.icu/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.imciel.com', host: 'ghproxy.imciel.com', url: 'https://ghproxy.imciel.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.mirror.skybyte.me', host: 'ghproxy.mirror.skybyte.me', url: 'https://ghproxy.mirror.skybyte.me/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.sakuramoe.dev', host: 'ghproxy.sakuramoe.dev', url: 'https://ghproxy.sakuramoe.dev/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'ghproxy.xzhouqd.com', host: 'ghproxy.xzhouqd.com', url: 'https://ghproxy.xzhouqd.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'git.669966.xyz', host: 'git.669966.xyz', url: 'https://git.669966.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'git.820828.xyz', host: 'git.820828.xyz', url: 'https://git.820828.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'git.951959483.xyz', host: 'git.951959483.xyz', url: 'https://git.951959483.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'git.tangbai.cc', host: 'git.tangbai.cc', url: 'https://git.tangbai.cc/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github-proxy.lixxing.top', host: 'github-proxy.lixxing.top', url: 'https://github-proxy.lixxing.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.1ms.xx.kg', host: 'github.1ms.xx.kg', url: 'https://github.1ms.xx.kg/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.788787.xyz', host: 'github.788787.xyz', url: 'https://github.788787.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.880824.xyz', host: 'github.880824.xyz', url: 'https://github.880824.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.boringhex.top', host: 'github.boringhex.top', url: 'https://github.boringhex.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.chenc.dev', host: 'github.chenc.dev', url: 'https://github.chenc.dev/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.cnxiaobai.com', host: 'github.cnxiaobai.com', url: 'https://github.cnxiaobai.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.crdz.eu.org', host: 'github.crdz.eu.org', url: 'https://github.crdz.eu.org/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.ihnic.com', host: 'github.ihnic.com', url: 'https://github.ihnic.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.ikgy.top', host: 'github.ikgy.top', url: 'https://github.ikgy.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.lsdfxdk.nyc.mn', host: 'github.lsdfxdk.nyc.mn', url: 'https://github.lsdfxdk.nyc.mn/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.mlmle.cn', host: 'github.mlmle.cn', url: 'https://github.mlmle.cn/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.tbap.top', host: 'github.tbap.top', url: 'https://github.tbap.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.tianrld.top', host: 'github.tianrld.top', url: 'https://github.tianrld.top/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.tmby.shop', host: 'github.tmby.shop', url: 'https://github.tmby.shop/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.xxlab.tech', host: 'github.xxlab.tech', url: 'https://github.xxlab.tech/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'github.zzrbk.xyz', host: 'github.zzrbk.xyz', url: 'https://github.zzrbk.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'githubproxy.gohj99.site', host: 'githubproxy.gohj99.site', url: 'https://githubproxy.gohj99.site/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gitproxy.127731.xyz', host: 'gitproxy.127731.xyz', url: 'https://gitproxy.127731.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gitproxy.click', host: 'gitproxy.click', url: 'https://gitproxy.click/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'gp.871201.xyz', host: 'gp.871201.xyz', url: 'https://gp.871201.xyz/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'hub.ddayh.com', host: 'hub.ddayh.com', url: 'https://hub.ddayh.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'jiashu.1win.eu.org', host: 'jiashu.1win.eu.org', url: 'https://jiashu.1win.eu.org/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'kenyu.ggff.net', host: 'kenyu.ggff.net', url: 'https://kenyu.ggff.net/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'proxy.baguoyuyan.com', host: 'proxy.baguoyuyan.com', url: 'https://proxy.baguoyuyan.com/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'proxy.yaoyaoling.net', host: 'proxy.yaoyaoling.net', url: 'https://proxy.yaoyaoling.net/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'slink.ltd', host: 'slink.ltd', url: 'https://slink.ltd/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'tvv.tw', host: 'tvv.tw', url: 'https://tvv.tw/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'www.5555.cab', host: 'www.5555.cab', url: 'https://www.5555.cab/?<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] },
        { title: 'xsadwsd.kdns.fr', host: 'xsadwsd.kdns.fr', url: 'https://xsadwsd.kdns.fr/<file.url>', disabled: false, type: ['release', 'file', 'dir', 'repo'] }
    ],
    settings: {
        /**
         * 下载计划：按文件类型各一套，顺序最多两项，第一项主要、第二项兜底（设置页可改）。
         * 发行版与整仓归档优先交给浏览器（新标签页），单文件优先 GM_download；
         * 目录压缩包固定 GM_download，计划里只有一项且不可改。
         */
        downloadPlans: {
            release: ['tab', 'gm'],
            file: ['gm', 'tab'],
            dir: ['gm'],
            repo: ['tab', 'gm']
        },
        /** 按类型的小体积真实探针；Release 可在设置页覆盖。 */
        probes: {
            release: 'https://github.com/PowerShell/PowerShell/releases/download/v7.7.0/hashes.sha256',
            file: 'https://github.com/microsoft/PowerToys/blob/main/global.json',
            repo: 'https://github.com/acmesh-official/acme.sh'
        }
    },
    /** 友情链接：label + href + icon，icon 用品牌图标（brand-qq）或图标路径，缺省用外链图标。 */
    links: [
        {
            label: 'QQ 交流群',
            href: 'https://qm.qq.com/q/C7AJWneIbC',
            icon: 'https://file.hovthen.com/icon/app/qq.svg',
        }
    ]
};
