# 配置文件说明

本目录包含 `Firefly-hyde` 站点的所有模块化配置文件，每个文件负责独立的功能模块，并通过 `index.ts` 统一导出。

## 📁 配置文件结构

```text
src/config/
├── index.ts                     # 配置索引文件 - 统一导出
├── siteConfig.ts                # 站点基础配置（标题、URL、主题色、分页、页面/浮层开关）
├── profileConfig.ts             # 作者资料配置（头像、姓名、签名、社交链接）
├── navBarConfig.ts              # 导航栏链接与搜索方式配置
├── sidebarConfig.ts             # 侧边栏布局与组件配置（FireFly_Lite 默认关闭）
├── backgroundWallpaper.ts       # 背景壁纸与横幅配置
├── analyticsConfig.ts           # 统计分析配置（Google Analytics、Clarity、Umami、51la）
├── announcementConfig.ts        # 公告栏配置
├── commentConfig.ts             # 评论系统配置（Twikoo、Waline、Artalk、Giscus、Disqus）
├── coverImageConfig.ts          # 文章封面图与随机封面 API 配置
├── effectsConfig.ts             # 动画特效配置（樱花等）
├── expressiveCodeConfig.ts      # 代码高亮与插件配置
├── externalMomentsConfig.ts     # 外部说说数据源（GitHub Gist）配置
├── externalNotebooksConfig.ts   # 外部笔记本数据源配置
├── fontConfig.ts                # 字体列表与字体加载配置
├── footerConfig.ts              # 页脚配置
├── FooterConfig.html            # 自定义页脚 HTML 片段
├── friendsConfig.ts             # 友链数据与页面配置
├── galleryConfig.ts             # 相册配置
├── licenseConfig.ts             # 文章许可协议配置
├── pioConfig.ts                 # 看板娘配置（Spine / Live2D）
├── plantumlConfig.ts            # PlantUML 图表渲染配置
├── relationshipConfig.ts        # 纪念日/计时组件配置
├── sponsorConfig.ts             # 打赏页面配置
└── README.md                    # 本文件
```

## 🚀 使用方式

### 推荐：通过配置索引统一导入

```typescript
import { siteConfig, profileConfig, navBarConfig } from "@/config";
```

### 直接导入单个配置

```typescript
import { siteConfig } from "@/config/siteConfig";
import { profileConfig } from "@/config/profileConfig";
```

## 📋 配置文件一览

| 文件 | 说明 |
| --- | --- |
| `siteConfig.ts` | 站点核心设置（标题、`site_url`、语言、主题色、页面宽度、分页、`pages` 开关、`overlays` 开关、图片优化） |
| `profileConfig.ts` | 博主资料（头像、名字、个人简介、社交链接） |
| `navBarConfig.ts` | 导航栏链接数组（`NavBarLink[]`）与搜索方式（Pagefind） |
| `sidebarConfig.ts` | 左侧/右侧/移动端底部侧边栏开关与组件列表 |
| `backgroundWallpaper.ts` | 壁纸模式（banner / overlay / none）、图片与导航栏透明效果 |
| `analyticsConfig.ts` | 网站统计配置（Google Analytics、Microsoft Clarity、Umami、51la） |
| `announcementConfig.ts` | 站点公告配置 |
| `commentConfig.ts` | 评论系统配置（Twikoo、Waline、Artalk、Giscus、Disqus） |
| `coverImageConfig.ts` | 文章封面图与随机图 API 配置 |
| `effectsConfig.ts` | 樱花等视觉特效开关与参数 |
| `expressiveCodeConfig.ts` | 代码块主题、行号、折叠、语言徽章配置 |
| `externalMomentsConfig.ts` | 外部说说（Gist）同步与管理页配置 |
| `externalNotebooksConfig.ts` | 外部笔记本数据源配置 |
| `fontConfig.ts` | 字体清单、字体回退与 Astro Font API 开关 |
| `footerConfig.ts` / `FooterConfig.html` | 页脚开关与自定义 HTML 注入 |
| `friendsConfig.ts` | 友链列表与页面设置 |
| `galleryConfig.ts` | 相册列表与瀑布流列宽配置 |
| `licenseConfig.ts` | 文章底部版权许可协议配置 |
| `pioConfig.ts` | Spine / Live2D 看板娘配置 |
| `plantumlConfig.ts` | PlantUML 服务端渲染地址配置 |
| `relationshipConfig.ts` | 计时小组件配置 |
| `sponsorConfig.ts` | 打赏方式与赞助者列表配置 |

## 📝 说明

- 绝大多数配置都在 `src/types/` 下有对应的 TypeScript 类型定义文件，并通过 `src/types/config.ts` 汇总导出。
- 如需开启或关闭特定可选页面（如友链、相册、番组等），可在 `siteConfig.ts` 的 `pages` 字段中切换。
