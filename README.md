# SKOWOSY (`Firefly-hyde`)

[![Astro](https://img.shields.io/badge/Astro-7.0-orange)](https://astro.build/)
[![Svelte](https://img.shields.io/badge/Svelte-5-ff3e00)](https://svelte.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)](https://www.typescriptlang.org/)
[![Biome](https://img.shields.io/badge/Biome-2.5-60a5fa)](https://biomejs.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

[简体中文](./README.md) | [English](./README.en.md)

基于 **Astro 7 + Svelte 5 + Tailwind CSS 4** 构建的个人静态博客（[在线站点](https://zht0711.github.io/Firefly-hyde/)）。项目早期衍生自 Firefly / Fuwari，现已深度定制为以阅读为核心的 **FireFly_Lite** 极简文字博客：去除音乐播放器、侧边栏堆砌与多余浮层，专注写作、检索、无障碍访问与自动化构建部署。

---

## ✨ 特性

- **文字优先的极简排版（FireFly_Lite）**：精简顶部导航、单列文章列表、无封面卡片干扰、适合长文阅读的排版尺度与行高（详见 [`FIREFLY_LITE.md`](./FIREFLY_LITE.md)）。
- **零水合全局控件与 SPA 过渡**：顶部搜索弹窗（支持 `/` 快捷键）、亮/暗/跟随系统主题切换、浮动目录等全局控件采用零 Svelte 水合的轻量脚本实现，配合 Swup 提供流畅的页面切换。
- **全文搜索与归档筛选**：构建期自动生成 [Pagefind](https://pagefind.app/) 索引，支持顶部弹窗实时检索与 `/search/` 独立搜索页；`/archive/` 支持按标签与分类筛选。
- **丰富的 Markdown / MDX 写作能力**：
  - GitHub Flavored Markdown + 提醒块（Admonitions / `rehype-callouts`）
  - 数学公式与化学方程式（KaTeX + `mhchem`）
  - 代码高亮与行号/折叠（Astro Expressive Code）
  - Mermaid / PlantUML 图表、GitHub 仓库卡片、文章阅读时间估算、图片灯箱（Fancybox）与 LQIP 占位图
  - 可选的文章密码加密（Web Crypto，随机盐值与 IV）
- **Obsidian + Enveloppe 写作流**：仓库内置可移植的 Obsidian 基础配置与 Enveloppe 发布约定（详见 [`OBSIDIAN_CONFIG.md`](./OBSIDIAN_CONFIG.md)）。
- **无障碍与移动端适配**：通过 WCAG 2.2 AA 对比度/结构检查与 320px–1280px 响应式回归测试。
- **完整质量门禁与自动部署**：Biome 静态检查、Astro 类型检查、Node 单元/属性测试（`fast-check`）、Playwright 浏览器回归测试及 GitHub Pages 自动部署。

---

## 🚀 快速开始

### 环境要求

- **Node.js** `>= 22`
- **pnpm** `>= 9`（仓库通过 `preinstall` 强制使用 pnpm）

### 本地开发

```bash
# 克隆仓库
git clone https://github.com/ZHT0711/Firefly-hyde.git
cd Firefly-hyde

# 安装依赖
pnpm install

# 启动开发服务器（http://localhost:4321/Firefly-hyde/）
pnpm dev
```

### 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` / `pnpm start` | 启动 Astro 本地开发服务器 |
| `pnpm build` | 完整生产构建：`generate-icons` → `generate-lqips` → `astro build` → `subset-fonts` → `pagefind` |
| `pnpm preview` | 预览 `./dist` 生产构建产物 |
| `pnpm new-post <filename>` | 快速创建新文章草稿 |
| `pnpm check` | 运行 `astro check` 类型与模板检查 |
| `pnpm check:tests` | 检查 `tests/` 的 TypeScript 类型（`tsconfig.tests.json`） |
| `pnpm test` | 运行 Node 单元测试与属性回归测试（`tests/*.test.ts`） |
| `pnpm test:browser` | 运行 Playwright 浏览器回归与无障碍测试（需先执行 `pnpm build`） |
| `pnpm lint` | 运行 Biome 检查并自动修复 `./src` |
| `pnpm format` | 使用 Biome 格式化 `./src` |
| `pnpm exec biome ci ./src` | 严格 Biome CI 检查（不自动修改，与 CI 一致） |
| `pnpm icons` / `pnpm lqips` | 重新生成图标清单或 LQIP 占位图数据 |

---

## 📁 目录结构

```text
.
├── .github/workflows/       # CI 与部署工作流（biome.yml, build.yml, deploy.yml）
├── .obsidian/               # 可移植的 Obsidian / Enveloppe 配置
├── public/                  # 静态资源（favicon、图片、字体等）
├── scripts/                 # 构建与维护脚本（图标、LQIP、字体子集化、新建文章、审计等）
├── src/
│   ├── components/          # Astro / Svelte 组件（详见 src/components/README.md）
│   ├── config/              # 模块化站点配置（详见 src/config/README.md）
│   ├── constants/           # 常量、图标清单与 LQIP 数据
│   ├── content/             # 内容集合（posts / spec / moments / ziyuan）
│   ├── content.config.ts    # Astro Content Collections Schema
│   ├── i18n/                # 多语言文案（zh_CN / zh_TW / en / ja / ru）
│   ├── layouts/             # Layout.astro 与 MainGridLayout.astro
│   ├── pages/               # Astro 文件路由（文章、归档、分类、标签、搜索、说说、RSS 等）
│   ├── plugins/             # 自定义 remark / rehype 插件
│   ├── styles/              # 全局样式（main.css / variables.css / firefly-lite.css 等）
│   ├── types/               # 配置与数据 TypeScript 类型定义
│   └── utils/               # 内容排序、加密、搜索、面板管理、图片与日期工具
├── tests/                   # Node 单元/属性测试与 Playwright 浏览器测试
├── astro.config.mjs         # Astro、Swup、Markdown、Expressive Code 与部署基础路径配置
├── biome.json               # Biome 格式化与 Lint 规则
├── pagefind.yml             # Pagefind 索引配置
├── playwright.config.ts     # Playwright 测试配置
├── vercel.json              # Vercel 部署配置（可选）
└── wrangler.jsonc           # Cloudflare Workers 部署配置（可选）
```

---

## ⚙️ 配置与写作

### 模块化配置

所有站点配置集中在 `src/config/` 并通过 `src/config/index.ts` 统一导出，常见修改项：

- `src/config/siteConfig.ts`：站点标题、URL、语言、主题色、分页数、功能页面开关、全局浮层开关。
- `src/config/profileConfig.ts`：作者头像、名称、签名与社交链接。
- `src/config/navBarConfig.ts`：顶部导航链接与搜索方式（Pagefind）。
- `src/config/sidebarConfig.ts`：侧边栏开关与组件配置（FireFly_Lite 默认关闭侧边栏）。
- 更多配置文件说明请查阅 [`src/config/README.md`](./src/config/README.md)。

### 内容集合与文章 Frontmatter

内容集合定义在 `src/content.config.ts`，包含 `posts`（文章）、`spec`（关于/留言板等独立页）、`moments`（说说）和 `ziyuan`（公告/一言资源）。

新建文章可使用 `pnpm new-post <filename>`，或在 `src/content/posts/` 下创建 `.md` / `.mdx` 文件：

```yaml
---
title: 文章标题
published: 2026-01-01
updated: 2026-01-02          # 可选
description: 文章摘要         # 可选
tags: [Astro, 笔记]           # 可选
category: 技术                # 可选
draft: false                  # 设为 true 则不会发布
pinned: false                 # 是否置顶
comment: true                 # 是否启用评论
password: ""                  # 可选：设置后文章将加密展示
passwordHint: ""              # 可选：密码提示
---
```

---

## 🧪 测试与质量保障

提交代码前建议在本地运行与 CI 相同的完整验证：

```bash
pnpm exec biome ci ./src
pnpm check:tests
pnpm test
pnpm check
pnpm run build
pnpm test:browser
```

仓库同时配置了 `.pre-commit-config.yaml`，可通过 `pre-commit install` 在本地提交前自动执行 Biome、Astro Check 与基础文件卫生检查。更多说明见 [`CONTRIBUTING.md`](./CONTRIBUTING.md)。

---

## 🌐 部署

### GitHub Pages（默认）

仓库通过 `.github/workflows/deploy.yml` 实现自动部署：

1. 推送到 `main` 分支（或手动触发 `workflow_dispatch`）时，先执行 `biome.yml` 与 `build.yml`（含 Node 22/24 检查、完整 `pnpm run build` 及 Playwright 浏览器回归测试）。
2. 全部检查通过后直接将已验证的 `dist/` 产物部署到 GitHub Pages，不再二次构建。
3. 当前站点部署在子路径 `/Firefly-hyde/`（配置于 `astro.config.mjs` 的 `SITE_BASE` 与 `src/config/siteConfig.ts` 的 `site_url`）；如切换至自定义根域名，将 `SITE_BASE` 改为 `"/"` 并同步更新 `site_url` 即可。

### Cloudflare Workers / Vercel（可选）

- **Cloudflare Workers**：配置文件位于 `wrangler.jsonc`，构建时设置环境变量 `CF_WORKERS=1` 启用 `@astrojs/cloudflare` 适配器。
- **Vercel**：配置文件位于 `vercel.json`，输出目录为 `dist`，构建命令为 `pnpm run build`。

---

## 📄 许可与致谢

- 本项目基于 [MIT License](./LICENSE) 开源。
- 早期架构衍生自 [Firefly](https://github.com/CuteLeaf/Firefly) 与 [Fuwari](https://github.com/saicaca/fuwari)，感谢原作者与 Astro / Svelte / Pagefind 社区的贡献。
