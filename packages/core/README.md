# @hutolu/core

本仓库所有 UserScript 共用的运行库：把「面板外壳 + 页面注册 + 门禁 + 主题 + 通用业务」收在一处，脚本目录里只留自己的业务。

## 目录

包根只放元数据与构建配置（`package.json` / `vite.config.ts` / `README.md`），源码全部在 `src/`：

```text
src/
  index.ts                # 唯一公共出口，脚本只从这里 import
  app/                    # 装配层：挂载、面板状态、页面注册表、标准页、脚本元信息
  gate/                   # 门禁状态机 createGate
  theme/                  # 主题色板、站点暗色探测、Vuetify 选项
  lib/                    # 纯 TS 能力（无 Vue / 无 UI）
  lib/promo/              # 授权与远端配置域
  ui/                     # 面板外壳、浮层、关于页 / 门禁页组件
  composables/            # toast / confirm / progress / 广告位动作
  types/ iconsets/ styles/ vendor/
```

| 模块 | 作用 |
|---|---|
| `app/mount.ts` | 唯一挂载入口 `mountPanel({ hostTag, component, pages, defaultPage, style, onMenu })`：宿主 / Shadow DOM / `@resource htl-css` 注入 / `createVuetify` / 显隐 watch / 菜单命令 / 弹层滚轮链路 |
| `app/pages.ts` + `app/standard-pages.ts` | 页面注册表与标准页装配（开始页 / 关于页 / 检查更新 / 广告位） |
| `app/panel.ts` | 面板状态（开合、当前页） |
| `app/script-meta.ts` | 脚本元信息桥接（`PACKAGE` / 版本 / 渠道） |
| `gate/` | 门禁（协议同意 / 授权码 / 脚本停用） |
| `theme/` | 主题色板、站点暗色探测、持久化、切换过渡；`vuetify.ts` 放 `htlVuetifyOptions` 全局 defaults 与尺寸矩阵 |
| `lib/` | 纯 TS 能力：`gm` `storage` `cache` `net` `download` `latency` `zip` `markdown` `text` `time` `util` `platform` `credits` `meta` `repo` |
| `lib/promo/` | 授权与远端配置域：`access` `promo-config` `file-config` |
| `ui/` | 面板外壳、浮层、关于页 / 门禁页组件；`FabMenu.vue` 也在核心 |
| `composables/` | `confirm` `progress` `promo-action` `toast` |
| `iconsets/` | `brand-icon.ts` 产出 `brand:` 图标串（`brandIcon` / `linkIcon` / `scriptIcon`，全库唯一一处），`brand.ts` 是它的 Vuetify IconSet 渲染端 |
| `types/ styles/ vendor/` | 公共类型、`shell.scss` 等、IIFE 打包入口 |

## 用法

脚本侧只有两件事：

1. `src/main.ts` 调 `mountPanel(...)`，传入自己的 `App.vue` 与 `panelPageList()`；
2. 自己的页面写在 `src/pages/`，在 `src/pages.ts` 的数组里注册一项 `{ key, label, component, props?, on? }`。

新增一页只改 `pages.ts`，核心零改动。

## 构建

`vite.config.ts` 打 IIFE，输出到 `main/.build/core/core.min.{js,css}`，再由 `tooling/build-common.mjs` 同步到各渠道 `dist/<channel>/core/`。产物名固定 `core.min.*`，脚本头部 `@require` / `@resource htl-css` 指向该路径。

## 约束

- 组件样式走 `shell.scss` 与 `:host` 主题镜像；脚本 SFC 不写 `<style>`。
- 图标统一 `@mdi/js` 的 SVG path，禁止 MDUI 与图标字体。
- 品牌图标串只由 `iconsets/brand-icon.ts` 产出（`brandIcon` / `linkIcon` / `scriptIcon`），别处不要再手拼 `'brand:' + x`。
- 不在核心写任何脚本名或域名；站点适配放各脚本的 `src/platforms/`，站点级测试行为放 `tests/harness/plugins/`。
