# 灯箱 CSS 按需加载 — 2026-12-03

本轮在搜索可靠性修复后的工作区上继续开发，将 Fancybox 厂商 CSS 和原有自定义样式从公共包移到独立文件。有匹配的文章图片或灯箱链接时，才并行加载灯箱脚本与样式；两者都就绪后再绑定。CSS 加载失败会移除失败的链接并清除 Promise，后续内容事件可重试。

Swup 的 head 插件默认会移除目标页面 head 中不存在的动态链接。这里通过 `updateHead.persistTags` 仅保留 `link[data-firefly-fancybox]`，让已缓存的灯箱模块在切页后继续使用样式。其他页面样式仍沿用原来的更新行为。

## 产物

| 项目 | 本轮修改前 | 修改后 |
|---|---:|---:|
| 公共 MainGridLayout CSS | 289,566 B | 255,178 B |
| 独立灯箱 CSS | 包含在公共包 | 34,389 B，按需请求 |

公共包减少 34,388 B。这个改动推迟不需要灯箱的页面的下载与解析成本；有灯箱内容的页面仍需加载完整样式。字节数为未压缩产物大小，不是 CDN 压缩传输量。

## 验证

- 新增浏览器回归在修改前的构建上失败：初始首页 CSSOM 已存在 `.fancybox__container` 规则。
- 修改后的完整浏览器回归 **19/19**，包含原来的 16 项及新增的 3 项：初始无灯箱样式、动态 SVG 开关与自定义样式、同文档 Swup 切页和后退、延迟 CSS 时不提前绑定、失败后下一次内容事件重试。
- 灯箱原生固定定位外层是 `.fancybox__dialog`，内部 `.fancybox__container` 使用绝对定位。测试开发时纠正了对内部容器定位的错误预期；该夹具错误没有被计为生产缺陷。
- 测试等待 Swup 动画完成再插入夹具，避免 URL 已更新而内容仍待替换时误删夹具。
- `pnpm test`：**34/34**。
- `pnpm check:tests`：严格类型检查通过。
- `pnpm check`：**0 errors / 0 warnings / 16 hints**。
- 完整 `pnpm build`（含字体子集与 Pagefind）通过；保留原有大 chunk 提示。
- `node scripts/audit-site.mjs css`：**45 个页面**的路由集合、SSR 文本、图片 alt、链接目标与最初基线一致。另存 `css-build.json`。
- 本轮测量工具与新增浏览器测试的 Biome 检查通过，`git diff --check` 通过。
- 主动 LSP 检查没有收到诊断，但 Astro 文件无可用服务，其余路径为 inconclusive，不能据此声称 LSP 已确认全部无错。

## 配对测量

修改前完整 `dist` 已复制到独立临时目录，避免重建覆盖基线。两组静态页面由同一个本地 HTTP 实现分别在 4325 / 4326 端口提供。测量期间不运行构建或测试。

`measure-browser.ts` 新增可选 `MEASURE_BASELINE_URL` 与 `MEASURE_OUTPUT`。有基线时，每个宽度执行 5 对 A/B 样本，顺序交替为 A/B、B/A；每个样本创建全新浏览器上下文。CPU 4×、延迟 40 ms、下载 1,600,000 B/s、上传 750,000 B/s，宽度 1365 / 390，高度 900。等待 load、readyState complete、island 完成、Swup 就绪和 networkidle。旧的单组测量入口保留。

两份构建在各自配置的 base URL 下提供后，可设置以下环境变量并运行 `pnpm exec tsx scripts/measure-browser.ts`：

```text
MEASURE_BASELINE_URL=http://127.0.0.1:4325/Firefly-hyde/
MEASURE_URL=http://127.0.0.1:4326/Firefly-hyde/
MEASURE_OUTPUT=docs/performance-20261203/css-paired-browser.json
```

本轮浏览器使用临时进程环境中的 `PLAYWRIGHT_EXECUTABLE_PATH=D:/Playwright/Browsers/chromium-1254/chrome-win64/chrome.exe`。没有改用户浏览器配置或持久环境变量。

配对原始数据与汇总保存在 `css-paired-browser.json`；产物和源码的 SHA-256 见 `css-evidence.json`。原有 before / after / quality 测量文件保持不变。

每组每个宽度 5 个样本的中位数如下：

| 指标 | 修改前 | 修改后 |
|---|---:|---:|
| 首页 CSS decoded bytes，两个宽度一致 | 293,706 B | 259,318 B（−11.7%） |
| 首页 JS decoded bytes，两个宽度一致 | 198,545 B | 199,000 B（+455 B） |
| 桌面 LCP | 704 ms | 716 ms |
| 手机 LCP | 560 ms | 520 ms |
| 桌面 DCL | 2,269.0 ms | 2,300.2 ms |
| 手机 DCL | 2,311.8 ms | 2,191.9 ms |
| 桌面 CLS | 0.01117 | 0.01078 |
| 手机 CLS | 0 | 0 |

20 个样本均无 pageerror。每对的原始观测保留在 JSON 中，上表是各组中位数，不是配对差值中位数。桌面 DCL 和 LCP 小幅上升，手机下降；五对样本不足以推断稳定或普遍的时序收益。明确成果是首页不再请求、解析约 34 KB 灯箱 CSS，代价是约 455 B 客户端加载逻辑。没有据此宣称整站提速或统计显著性。

本轮没有提交、推送、部署或触发线上 CI。加密文章实际解锁、可选配置组合、全局搜索 transport 并发、历史缺陷完整回归和机器形式化证明仍未完成。
