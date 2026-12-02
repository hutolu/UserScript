## Video Parse Extension

[![Github](https://img.shields.io/badge/Github-hutolu/UserScript-orange?style=flat-square)](https://github.com/hutolu/UserScript)
[![License](https://img.shields.io/badge/license-AGPL--3.0--only-4285dd?style=flat-square)](https://github.com/hutolu/UserScript/blob/dist/LICENSE)
[![Platform](https://img.shields.io/badge/推荐-Violentmonkey?style=flat-square&logo=chromewebstore&logoColor=FFFFFF&label=Violentmonkey)](https://violentmonkey.github.io/)

在统一解析页识别用户、作品与合集，并从 15 个平台提取媒体直链，方便保存与离线观看。

### 支持平台

- 长视频：哔哩哔哩、芒果 TV、腾讯视频、爱奇艺、优酷
- 短视频：抖音、快手、微视、好看视频
- 社交平台：小红书、微博、皮皮虾、最右、X（Twitter）、Telegram

### 功能

- 粘贴分享文案或链接即可解析，自动识别短链、作品号与合集
- 解析结果给出清晰度与体积，可直接复制直链或交给下载器
- 解析源可在「整理」页增删与排序，失效的源随时替换

### 安装

1. 先安装脚本管理器。推荐 [Violentmonkey](https://violentmonkey.github.io/) 或 [Tampermonkey](https://tampermonkey.net/)
2. **暂未公开发布**，产物仅用于内部验收
3. 打开受支持平台的页面，从脚本管理器菜单打开面板即可使用

> 当前脚本尚未公开发布，产物仅用于内部验收；正式开放后此说明会同步更新。

### 首次使用

- 确保脚本已正确安装并且启用，访问目标网站，通过注入页面的入口或菜单栏打开脚本控制面板；
- 按页面提示同意相关协议及条款；如提示需要授权码，请输入作者提供的授权码；
- 在解析页粘贴分享链接，等待解析完成后选择清晰度。

### 反馈

如果遇到问题，请确保您将使用的脚本已经更新为当前最新版本，可先尝试切换开发版测试是否已被修复：

- 提 Issue：[Issues](https://github.com/hutolu/UserScript/issues)
- 发 Email：[contact#hutianliang.cn](mailto:contact@hutianliang.cn)

报问题时麻烦带上：脚本名称、浏览器与脚本管理器版本、复现步骤，以及控制台里的报错（如果有）。

### 打赏

如果这些脚本确实帮你解决了问题，欢迎打赏支持：

<img src="https://github.com/hutolu/UserScript/raw/main/assets/reward/wechat-reward.webp" width="240" alt="微信赞赏码">

### 致谢

本项目的实现离不开以下上游项目的工作，衷心表示感谢。

- [Vue](https://github.com/vuejs/core) — MIT；渐进式 JavaScript 框架
- [Vuetify](https://github.com/vuetifyjs/vuetify) — MIT；出色的 Vue UI 组件库
- [makoojs](https://github.com/makoojs/Makoo) — MIT；现代化的 userscript 开发框架
- [Vite](https://github.com/vitejs/vite) / [TypeScript](https://github.com/microsoft/TypeScript) / [Sass](https://github.com/sass/sass) — 构建与开发工具链
- [@mdi/js](https://github.com/Templarian/MaterialDesign-JS) — Apache-2.0 & MIT；Material Design Icon 的 JavaScript 和 TypeScript 分发

### License

Copyright (C) 2026 hutolu <contact@hutianliang.cn> · 版权所有（C）2026 hutolu

本项目是自由软件，当前依据 **GNU Affero 通用公共许可证第 3 版（仅限第 3 版，AGPL-3.0-only）** 授权；你可以依据 AGPL-3.0-only 的条款再发布和/或修改它；本程序不附带任何担保。许可证全文见仓库 [LICENSE](https://github.com/hutolu/UserScript/blob/dist/LICENSE)，也可在 <https://www.gnu.org/licenses/> 获取。
