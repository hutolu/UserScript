# Github Download Extension

[![Version](https://img.shields.io/badge/version-0.0.5-orange?style=flat-square)](https://github.com/hutolu/UserScript/raw/dist/scripts/GithubDownloadExt/release.user.js)
[![License](https://img.shields.io/badge/license-AGPL--3.0--only-4285dd?style=flat-square)](https://github.com/hutolu/UserScript/blob/dist/LICENSE)
[![Platform](https://img.shields.io/badge/推荐-Violentmonkey?style=flat-square&logo=chromewebstore&logoColor=FFFFFF&label=Violentmonkey)](https://violentmonkey.github.io/)

![GithubDownloadExt Screenshot](https://github.com/hutolu/UserScript/raw/main/assets/screenshot/GithubDownloadExt.png)

> 给 GitHub 上的 Release 附件、单文件、目录和整仓归档配上加速源，节约时间并增强下载体验。
>
> [← 返回脚本合集](https://github.com/hutolu/UserScript)

## 功能

- 支持 Release 附件、单文件、整仓归档以及目录打包四类下载目标
- 自定义添加下载源以及页面解析「重定向」源，外部接入更自由
- 支持针对各下载目标设置主、备下载策略，自动回退随心搭配
- 智能推荐当前系统兼容的发行版附件，下载更省心

## 安装

1. 先安装脚本管理器。推荐 [Violentmonkey](https://violentmonkey.github.io/) 或 [Tampermonkey](https://tampermonkey.net/)
2. 选一个通道安装：
   - [正式版](https://github.com/hutolu/UserScript/raw/dist/scripts/GithubDownloadExt/release.user.js)（推荐）
   - [开发版](https://github.com/hutolu/UserScript/raw/dist/scripts/GithubDownloadExt/dev.user.js)（更新更频繁，但可能存在更多 BUG）
3. 打开任意 GitHub 仓库或发行版附件页面即可使用

> 两个通道共用同一套脚本标识，可互相覆盖，换通道直接装对应链接即可。

## 首次使用

- 确保脚本已正确安装并且启用，访问目标网站，通过注入页面的入口或菜单栏打开脚本控制面板；
- 确保网络畅通，按照页面提示，等待成功拉取远程配置。如果多次拉取失败，请检查网络状态，并尝试更新脚本；
- 仔细查看页面提示，确认同意相关协议及条款。如页面提示需要授权码才可使用，请根据页面提示获取并输入由作者提供的授权码；
- 现在开始愉快的使用吧！

## 常见问题

**Q：这个脚本安全吗？**

安全不是绝对的，只能说尽可能保证没有 bug 吧。实在介意请停止使用。

**Q：脚本会读取账户凭证吗？会上传用户数据吗？**

对于某些功能实现，或多或少需要对页面进行分析，甚至使用本地已存在的账户凭证对官方服务器发起请求以获取需要的数据。但可以承诺的是所有数据均在本地进行处理，不会将包含登录凭证在内的敏感信息发送给任何第三方服务器，也不会收集或保存任何个人信息。

**Q：页面变化后找不到入口？**

打开脚本管理器菜单，点「**打开面板**」。通常情况下本脚本会在以下位置注入入口：
- **Release 附件**：附件文件名尾随的下载图标
- **目录 / 文件**：页面顶部 *路径* 面包屑导航里 *复制(Copy path)* 图标旁的下载图标
- **仓库首页**：仓库首页 *Code* 菜单里，*Download ZIP* 下方

**Q：点击下载没有反应？**

该下载任务可能被浏览器自动拦截了，或暂时存于内存中但因某些错误未显示下载进度。请到「设置 → 下载方式」按文件类型调整下载策略（通常保持默认即可）。

**Q：某个加速源一直失败？**

公益加速源可能随时失效。到「整理」页把它禁用或删除，或添加你自己测试可用的源。

**Q：延迟记录和脚本设置数据保存在哪？**

只存在浏览器本机，卸载脚本时会一并清空删除。脚本设置配置可导出供备份。

## 更新日志

- **2026-12-02 · `0.0.5`** 目录下载支持单文件指定加速源；下载内容按大小与类型校验，加速源错误页不再被当作下载成功
- **2026-12-01 · `0.0.4`** 门禁改为内容驱动、多值授权码与脚本停用开关；下载方式按文件类型分四套计划；远端配置路径修正；顶栏主题单键循环；@license 改用 SPDX 标识；README 与许可说明全面更新
- **2026-11-30 · `0.0.3`** 开始页改四步门禁，新增目录下载与提交信息，单文件改走原生下载通道，整理页/设置页交互重构，同步通用库。

更早的记录可查看仓库提交历史记录。

## 反馈

如果遇到问题，请确保您将使用的脚本已经更新为当前最新版本，可先尝试切换开发版测试是否已被修复：

- 提 Issue：[Issues](https://github.com/hutolu/UserScript/issues)
- 发 Email：[contact#hutianliang.cn](mailto:contact@hutianliang.cn)

报问题时麻烦带上：脚本名称、浏览器与脚本管理器版本、复现步骤，以及控制台里的报错（如果有）。

## 打赏

如果这些脚本确实帮你解决了问题，欢迎打赏支持：

<img src="https://github.com/hutolu/UserScript/raw/main/assets/reward/wechat-reward.webp" width="240" alt="微信赞赏码">

## 致谢

本项目的实现离不开以下上游项目的工作，衷心表示感谢。

- [Vue](https://github.com/vuejs/core) — MIT；渐进式 JavaScript 框架
- [Vuetify](https://github.com/vuetifyjs/vuetify) — MIT；出色的 Vue UI 组件库
- [makoojs](https://github.com/makoojs/Makoo) — MIT；现代化的 userscript 开发框架
- [Vite](https://github.com/vitejs/vite) / [TypeScript](https://github.com/microsoft/TypeScript) / [Sass](https://github.com/sass/sass) — 构建与开发工具链
- [@mdi/js](https://github.com/Templarian/MaterialDesign-JS) — Apache-2.0 & MIT；Material Design Icon 的 JavaScript 和 TypeScript 分发

## License

Copyright (C) 2026 hutolu <contact@hutianliang.cn> · 版权所有（C）2026 hutolu

本项目是自由软件，当前依据 **GNU Affero 通用公共许可证第 3 版（仅限第 3 版，AGPL-3.0-only）** 授权；你可以依据 AGPL-3.0-only 的条款再发布和/或修改它；本程序不附带任何担保。许可证全文见仓库 [LICENSE](https://github.com/hutolu/UserScript/blob/dist/LICENSE)，也可在 <https://www.gnu.org/licenses/> 获取。

本项目著作权人保留在未来对后续发布的版本切换许可证的权利，或对明确指定的版本另行采用其他许可证的权利；任何已发布版本仍按其发布时适用的许可证条款授权。
