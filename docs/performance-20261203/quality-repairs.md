# 搜索可靠性修复 — 2026-12-03

本轮按“先复现，再修复，再验证”处理前一轮搜索改动中的具体缺陷，不追求提速或删代码比例。前一轮性能测量保持为历史证据，本报告不重新解释那些数据。

## 修复前的失败证据

| 场景 | 修复前观察 | 修复后的契约 |
|---|---|---|
| 首批 4 个片段中一个失败，随后释放另外 3 个 | worker 继续取到第 20 个片段 | 已观察到失败后，不再调度新片段 |
| 4 个片段仍挂起时取消批次 | 批次不能及时结束，释放后仍继续加载 | 及时以取消原因拒绝；在途片段完成后也不能继续调度 |
| 传入已取消的 signal | 仍调用 data() 并成功返回 | 不调用 data()，以 AbortError 拒绝 |
| 第二页片段失败 | 没有 role=alert，也没有明确的重试入口 | 保留已有结果，显示分页专用错误和“重试加载” |
| 输入新关键词或通过 Swup 离开搜索页后释放旧片段 | 旧批次调用数从 4 增至 20 | 旧批次调用数保持 4，不能覆盖新结果或重建错误状态 |

修复前 3 项单元回归均失败；分页与输入两项浏览器回归也失败。卸载测试的初版未等待 Swup 初始化，触发了整页导航，得到错误的计数 0；修正为等待 Swup、检查同文档 sentinel 和搜索输入已卸载后，重新验证旧实现得到 20，而不是期望的 4。**初版夹具失败不计为生产缺陷证据。**

修复前代码是此工作区上一轮未提交的优化实现，不是声称在某个历史 fix commit 上重现了这些问题。历史清单覆盖计数不因本轮自动增加。

## 实现与边界

- `src/utils/search-results.ts`：保持原调用兼容，新增可选的第五参数 `AbortSignal`。片段失败时设置单调的 stopped 标志；取消使用一个共享事件监听器及时结束批次，监听器始终在 finally 中移除。同步抛错、同步取消后迟到拒绝、空页和取消原因均有边界测试。
- `src/components/pages/AdvancedSearch.svelte`：一个控制器对应一个批次。输入变化、开始新搜索/翻页、卸载都会先失效 Symbol 请求标记并取消旧批次。所有异步状态提交和结束状态仍检查当前标记，避免旧 finally 清掉新搜索的加载状态或控制器。
- 分页失败不提交部分页，不推进 offset，不删除已经完成的页。重试只加载失败页；浏览器验证前 20 个片段仍各只调用一次、query 只调用一次，并最终展示 43 个有序且无重复的结果。
- 分页提示与首屏错误分开，新增两项文案，补全 en / zh_CN / zh_TW / ja / ru。

**不是 HTTP 取消：** Pagefind 的 `data()` 不接受 signal。已经发出的底层请求仍可能完成；本修复停止继续调度、及时结束上层批次并抑制迟到提交，不声称停止了这些网络传输。旧批次的在途请求与新批次可能重叠，仍没有全局并发上限。Pagefind 初始化和查询也不能由这里强行取消。

## 验证

- `pnpm test`：34/34。保留原来的 25 项，新增 9 项失败/取消/清理边界回归。既有属性测试默认 seed=20261203、每项 1,000 次；新增边界测试是确定性回归，不冒称全部为生成属性测试。
- `pnpm test:browser`：16/16。保留原来的 11 项，新增 5 项：分页失败/只重试失败页、输入取消、真实 Swup 卸载、首屏片段失败恢复、旧分页拒绝不重建新搜索错误。
- `pnpm check:tests`：严格 TypeScript 通过。
- `pnpm check`：0 errors / 0 warnings / 16 hints，与原轮次一致。
- 完整 `pnpm build`（含 Pagefind）通过。
- `node scripts/audit-site.mjs quality`：45 页路由集合、SSR 文本、图片 alt 和锚点目标与原 before 基线保持一致。另存 `quality-build.json`，没有覆盖 before/after 历史测量。
- 本轮 12 个 TS/声明文件的 scoped Biome 检查通过；不是宣称全库 lint 无问题。`git diff --check` 通过。
- 13 个改动路径的主动 LSP 检查为 0 diagnostics、13 inconclusive（push-only/silent-on-clean 或超时），**不称为 LSP 全绿**。上述新进程 tsc、Astro、构建和运行时测试是本轮验证依据。

本机浏览器验证临时使用 `D:/Playwright/Browsers/chromium-1254/chrome-win64/chrome.exe`，随后恢复原环境变量。没有改用户浏览器 profile，也未触发 GitHub Actions、提交、推送或部署。

## 证据和复现

`quality-logs/` 保存红/绿回归日志；`quality-evidence.json` 记录当前源码与日志的 SHA-256。日志中的路径属于本地验证环境。

```sh
pnpm check:tests
pnpm test
pnpm check
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
node scripts/audit-site.mjs quality
git diff --check
```

本轮修复不代表全站无缺陷、全部历史缺陷覆盖、跨浏览器完整验证或机器检查形式化证明。加密文章、外部服务、可选配置以及全局 transport 调度仍需分别验证。
