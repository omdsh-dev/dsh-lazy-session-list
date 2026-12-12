# AGENTS.md — dsh-lazy-session-list

DSH 惰性 session list 实验插件（独立发版，不在主 bundle 依赖中）。版本与依赖以 `package.json` 为准。

## 常用命令

- `pnpm typecheck` — TypeScript 检查
- `pnpm build` — 构建 `lib/`
- `node --test tests/live-smoke.test.mjs` — 轻量冒烟测试（无完整 DSH host 时使用）
- `pnpm test` — 完整测试（需要完整 DSH host peer 闭包）

## 规则

- **Host Peer 测试限制**：`tests/session-list.test.mjs` 依赖完整 DSH host 闭包（含 `dsh-session-title` 等 peer），在主仓 `pnpm test:packages` 中默认排除；无匹配 host 时至少运行 `tests/live-smoke.test.mjs`。
- **产物与许可**：不提交 `lib/`；保留 `LICENSE`。

## 文档目录

- [README.md](README.md) — 实现原理与使用说明
- 主仓共享规范：`docs/RELEASE.md`（多仓协作规范）
