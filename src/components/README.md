# 📦 Components 组件目录

`Firefly-hyde` 的可复用 Astro / Svelte 组件按职责分目录组织，保持全局控件零 Svelte 水合与清晰的模块边界。

## 📁 目录结构

### 🏗️ `layout/` — 页面布局组件

- `CategoryBar.astro` — 分类快捷筛选栏
- `ConfigCarrier.astro` — 前端配置载体
- `DropdownMenu.astro` — 导航栏下拉菜单
- `Footer.astro` — 页脚组件
- `HomeIntro.astro` — 首页简介区块（FireFly_Lite）
- `Navbar.astro` — 顶部导航栏
- `NavMenuPanel.astro` — 移动端导航抽屉面板
- `PostCard.astro` — 文章列表卡片
- `PostMeta.astro` — 文章日期、字数、分类与标签元数据
- `PostPage.astro` — 文章列表页容器

### 🎮 `controls/` — 导航与交互控件（零水合）

- `BackToComment.astro` — 跳转评论区按钮
- `BackToHome.astro` — 返回首页按钮
- `BackToTop.astro` — 返回顶部按钮
- `FloatingControls.astro` — 右下角悬浮控件容器
- `FloatingTOC.astro` — 浮动文章目录
- `LightDarkSwitch.astro` — 亮色 / 暗色 / 跟随系统主题切换
- `ScrollDownIndicator.astro` — 向下滚动提示按钮
- `SearchModal.astro` — 顶部 Pagefind 搜索弹窗（支持 `/` 快捷键）

### 🔧 `common/` — 公共基础组件

- `ClientPagination.svelte` — 客户端分页组件
- `CopyMessage.astro` — 复制提示条（受 `siteConfig.overlays.copyMessage` 控制）
- `CoverImage.astro` — 文章封面图组件
- `DropdownItem.astro` / `DropdownPanel.astro` — 下拉面板基础组件
- `FloatingButton.astro` — 悬浮按钮基础组件
- `Icon.svelte` — Svelte 图标包装组件
- `ImageWrapper.astro` — 响应式图片与 LQIP 包装组件
- `Markdown.astro` — Markdown 排版样式包装器
- `Pagination.astro` — 静态路由分页组件
- `PioMessageBox.astro` — 看板娘消息框组件

### ✨ `features/` — 功能与特效组件

- `BackgroundPlayer.astro` — 背景视频播放管理
- `EncryptedContent.astro` / `EncryptedPost.astro` — 加密文章解密组件
- `FancyboxManager.astro` — Fancybox 图片灯箱管理
- `FontSetup.astro` — 字体加载管理（Astro Font API）
- `KatexManager.astro` — KaTeX 数学公式加载管理
- `Live2DWidget.astro` / `SpineModel.astro` — 看板娘组件
- `SakuraEffect.astro` — 樱花飘落特效（按需懒加载）
- `ScrollProgressBar.astro` — 顶部阅读进度条
- `TitleChange.astro` — 标签页切换标题提示（受 `siteConfig.overlays.titleChange` 控制）
- `TypewriterText.astro` — 打字机文字动画
- 子目录：`devices/`、`diary/`、`page-header/`、`projects/`、`skills/`、`timeline/`

### 🧩 `widget/` — 页面小部件

- `AiSummary.astro` — AI 文章摘要卡片
- `WelcomeToast.astro` — 访客欢迎提示（受 `siteConfig.overlays.welcomeToast` 控制）

### 📃 `pages/` — 页面专属组件

- `AdvancedSearch.svelte` — `/search/` 独立搜索页组件
- `ArticleBody.astro` / `ArticlePage.astro` — 文章正文与文章页布局组件
- `anime/` — 追番页面组件
- `bangumi/` — Bangumi 收藏页面组件（`BangumiGrid.svelte`、`BangumiSection.svelte`、`Card.svelte`、`FilterControls.svelte`、`TabNav.svelte`）
- `gallery/` — 相册页面组件（`AlbumCard.astro`、`PhotoCard.astro`）

### 💬 `comment/` — 评论系统集成

- `index.astro`、`Artalk.astro`、`Disqus.astro`、`Giscus.astro`、`Twikoo.astro`、`Waline.astro`

### 📊 `analytics/` — 数据统计集成

- `GoogleAnalytics.astro`、`La51Analytics.astro`、`MicrosoftClarity.astro`、`UmamiAnalytics.astro`

### 🔧 `misc/` — 辅助工具组件

- `Icon.astro` — Astro 图标包装组件
- `License.astro` — 文章版权许可展示
- `RecommendedPost.astro` — 随机/推荐文章组件
- `SharePoster.svelte` — 分享海报生成组件
