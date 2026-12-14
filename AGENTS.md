# AGENTS.md — dsh-lazy-session-list

DSH 惰性 session list 独立宿主插件（适配 DSH `0.3.0-rc.1`，独立发版，不在主 bundle 依赖中）。版本与依赖以 `package.json` 为准。

## 常用命令

- `pnpm typecheck` — host + client 双端 TypeScript 检查
- `pnpm build` — 构建宿主 `lib/index.js` 与浏览器设置页 closure `lib/client.js`
- `pnpm test` — 构建并运行宿主单测、UI 设置页测试与 `live-smoke`（缺少完整宿主 peer 闭包时 `tests/session-list.test.mjs` 自动 skip）
- `node --test tests/live-smoke.test.mjs` — 轻量隔离 HTTP 回放冒烟测试

## 规则

- **UI 与设置页**：设置页（`src/client/`）遵循根仓 `docs/UI-KIT.md` 与 `/uiux-design`，使用宿主语义令牌，支持 `volatile` 热更新（无需重载 profile）。
- **Host Peer 测试限制**：`tests/session-list.test.mjs` 依赖完整 DSH host 闭包（含 `dsh-skill` / `dsh-api-gateway` 等 peer），在主仓 `pnpm test:packages` 中默认排除，但在本包直接运行 `pnpm test` 时可安全执行其余全部单测与 UI 测试。
- **产物与许可**：不提交 `lib/`；保留 `LICENSE`。

## 文档目录

- [README.md](README.md) — 使用说明、UI 设置页与实测对比
- 主仓共享规范：`docs/UI-KIT.md`、`docs/RELEASE.md`
