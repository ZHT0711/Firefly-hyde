# 性能与可靠性审计 — 2026-12-03

> 本页保留首轮实验的测量与验证数字。随后完成的搜索质量修复、34 项单元/契约测试见 [quality-repairs.md](./quality-repairs.md)；最新 CSS 按需加载、20 个配对样本和 19 项浏览器回归见 [css-loading.md](./css-loading.md)。后续审计使用独立模式，避免覆盖原 before/after 证据。

## 四项目标的实际状态

| 目标 | 本轮证据 | 是否达成原目标 |
|---|---|---|
| 整站快 100 倍 | 首页 JS 解码量减少 36.7%；桌面/手机 DCL 中位数下降约 11.3% / 14.3% | **未达成**，不能把局部搜索工作量缩减当作整站提速 |
| 全库删掉一半且不丢功能 | 文章双路由共享实现从 1,106 行降至 502 行，局部减少 54.6%；总体源码行数仅减少约 0.25% | **未达成**；没有为凑比例删除功能、语言或路由 |
| 每个历史修复都有属性回归 | 18 组属性/契约测试 + 7 个可执行反例；历史清单 245 个候选提交，仅 1 个部分关联，244 个待重建 | **未达成**；完整历史缺陷覆盖计数为 0 |
| 所有隐含不变量都形式化证明或找出反例 | 五个子系统的契约、证明草图及七个可执行反例已记录 | **未达成**全库穷尽或机器检查形式化证明 |

## 已实施的优化

- 客户端只带当前站点的翻译字典；SSR 与任意语言 `getTranslation()` API 保留。仅对无副作用的字典/查找表标注 tree-shaking，未删除五种语言。
- 首页没有实际自定义图标时不加载 Iconify；动态插入图标仍触发一次初始化。
- Pagefind 在真正搜索时初始化；去掉探测 HEAD 和重复初始化实现。真实浏览器验证首次失败后可在不刷新页面的情况下重试。
- 搜索首屏只取 20 个 fragment，单页最多 4 个并发；支持继续加载所有结果。使用 Symbol 请求标记，避免迟到结果覆盖新输入，以及 Number 精度导致标记碰撞。
- `/posts/` 与兼容 `/blog/` 共享文章实现，保留旧路由的 AI 摘要条件与阅读统计类差异；加密/普通正文复用同一组件。
- URL 前缀按路径段规范化，不改 query/hash 字节，不重复加入站点 base。
- 字体禁用时选中资源集为空；公开字体路径拒绝路径穿越、编码穿越、网络根与盘符路径。
- 排序比较器修复相同对象返回 1 的问题，并保留同日期文章的原始稳定顺序。一次 ID tie-breaker 导致 archive 快照变化，已被回归门禁拦截并撤回。

## 浏览器对照

首页，1365/390 × 900，每种宽度五个独立浏览器上下文；CPU 4×，延迟 40 ms，下载 1,600,000 B/s，上传 750,000 B/s。等待 `load`、`readyState=complete`、无 SSR island、`window.swup` 和 `networkidle`。早期 DCL=0 的不完整样本不参与比较。

| 指标 | before | after | 变化 |
|---|---:|---:|---:|
| 首页 JS decoded bytes | 313,333 | 198,348 | −36.7% |
| 首页 CSS decoded bytes | 293,706 | 293,706 | 未减少 |
| 翻译产物 bytes | 100,139 | 27,246 | −72.8% |
| 桌面 LCP 中位数 | 548 ms | 508 ms | −7.3% |
| 手机 LCP 中位数 | 364 ms | 356 ms | −2.2% |
| 桌面 DCL 中位数 | 2,489.9 ms | 2,208.7 ms | −11.3% |
| 手机 DCL 中位数 | 2,255.9 ms | 1,932.5 ms | −14.3% |
| 首页 Iconify 请求 | 1 | 0 | 避免无用加载 |
| 首页 Pagefind 模块请求 | 2 | 0 | 延迟至搜索 |

最终样本没有 pageerror；手机 CLS 中位数为 0，桌面约 0.0112。

**测量限制：** before 的原始五次样本没有及时落盘，`before-browser-summary.json` 仅重建此前有效记录的摘要，不伪造原始数据。after 的十次原始样本已保存。两轮不是交错配对测量，未做统计显著性检验，也不是公网/真实用户/Core Web Vitals 分布。字节削减是明确的产物事实；小幅 LCP 差异不能据此认定有稳定的普遍提升。

### 搜索专项

合成 10,000 个 fragment，双方每个 fragment 执行相同的 1,000 次整数运算，交替测试顺序，预热一轮后各五次：

- 旧式首屏：加载 10,000 个，耗时中位数约 19.10 ms。
- 分页首屏：加载 20 个，耗时中位数约 0.113 ms。
- 首屏 fragment 调用数减少 **500 倍**；此合成工作负载耗时比例约 **169 倍**。

这是**首屏局部工作量和合成 CPU 测试**，不是 Pagefind 查询算法提速 169 倍，更不是整站提速。继续翻页到全部结果仍需加载全部 fragment；真实索引和网络成本另算。

## 代码规模口径

`before-build.json` 原始 census 为 290 个受 Git 跟踪的源码文件、53,618 个物理行。修正后的 after census 同时纳入新增未跟踪源码，防止只统计删除而漏算共享组件和工具。

- 同口径源码扩展名/目录 census：304 个文件、53,486 行，净减少 132 行，约 **0.25%**。
- 仅 `src/`：52,090 → 51,545 行，约 **1.05%**。
- 文章双路由及新共享组件总和：1,106 → 502 行，约 **54.6%**。

统计包含选定源码目录中的 CSS/Stylus、生成常量以及脚本，不包含 node_modules/dist 或测试目录；它不是“仓库所有文件的一半”。格式化也会改变物理行数。Git diff 的删除数不等于净源码削减数，且包含先前已存在的配置管理器备份删除，**不能把它计为本轮成果**。现有未提交改动、旧 `.playwright-mcp/` 资料保持原状。

## 验证结果

- `pnpm test`：**25/25**；默认随机 seed 为 20261203，生成属性默认每项 1,000 次，可用 `FC_SEED` / `FC_RUNS` 覆盖。
- `pnpm check:tests`：严格 TypeScript 检查测试及测量工具，**0 错误**。
- `pnpm check`：**0 errors / 0 warnings / 16 hints**，与基线提示数一致。
- 完整 `pnpm build`：成功；Pagefind 索引生成成功。
- `node scripts/audit-site.mjs after`：**45 页**路由集合、SSR 正文、图片 alt 与所有锚点目标 hash 保持一致。
- `pnpm test:browser`：**11/11**，覆盖四种宽度、真实搜索单次 GET、首次网络失败重试、五组生成结果数量完整分页、慢/快/清空竞争、深色主题与 Swup 前进后退、动态图标单次初始化、动态 SVG 灯箱。
- `git diff --check`：成功。
- 两份 workflow YAML 解析成功；属性/反例及严格类型检查已接入检查与部署流程，Node 22 构建任务增加浏览器回归。**没有实际触发 GitHub Actions，不能宣称云端 CI 已跑绿。**

LSP 的部分服务属于 push-only/silent-on-clean，不能将空诊断缓存视为全绿；测试工具新增的真实类型问题已通过专门 strict tsc 处理。其余通用 AST 建议（项目惯用的 extensionless bundler import、固定长度结果数组、worker 索引循环）不等同于构建错误。

## 证据与复现

- `before-build.json` / `after-build.json`：路由内容 hash、资源大小、源码 census。
- `before-browser-summary.json` / `after-browser.json`：浏览器摘要与最终原始样本。
- `search-benchmark.json`：五轮合成专项结果。
- `bug-registry.json`：245 个非 merge、可达、commit message 匹配 `^fix|修复` 的候选提交及文件清单；216 个标题以 fix 开头。候选提交不是一对一的独立缺陷计数。
- `invariants.md`：契约定义、前提、证明草图、反例和未覆盖范围。

```sh
pnpm install --frozen-lockfile
pnpm check:tests
pnpm test
pnpm check
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
node scripts/audit-site.mjs quality
pnpm benchmark:search
```

浏览器默认使用 Playwright 安装的 Chromium；本机本轮通过临时 `PLAYWRIGHT_EXECUTABLE_PATH` 选用了已安装的 Chromium 1254，未改用户浏览器 profile 或持久环境变量。测量工具 `pnpm exec tsx scripts/measure-browser.ts` 默认连接现有 `127.0.0.1:4323/Firefly-hyde/` 预览，可通过 `MEASURE_URL` 改地址。不要在优化后的源码上重跑 `before` 并覆盖原始基线。

## 尚未验证或完成

- 全库历史缺陷逐个重建旧版本失败场景、绑定可缩减生成器与回归 property，尤其 Markdown/数学、加密、播放器、平板侧栏及部署路由问题。
- 所有可选配置、加密文章实际解锁、外部 API/评论/分析系统、跨浏览器与公网离线/重连组合。
- 全局搜索并发调度、旧 transport 取消；当前只有单页上限。
- 约 294 KB CSS 的进一步拆分，以及图片/字体/SPA 生命周期的配对性能测量。
- 机器检查形式化证明和全库不变量穷尽。

未提交、推送或部署。原四项要求仍是未完全达到的目标，而不是已完成的承诺。
