<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-lazy-session-list/main/docs/assets/hero-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-lazy-session-list/main/docs/assets/hero-light.svg" width="100%" alt="dsh-lazy-session-list — 会话再多，侧栏列表照样轻盈秒开">
  </picture>
</p>

<h1 align="center">dsh-lazy-session-list</h1>

<p align="center">
  <strong>让 DSH 会话列表保持轻量秒开，完整 projection 详情在点开会话时按需加载。</strong>
</p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/version-0.2.0-1E6F9F" alt="版本"></a>
  <a href="LICENSE"><img alt="Apache-2.0" src="https://img.shields.io/github/license/omdsh-dev/dsh-lazy-session-list?color=blue"></a>
  <a href="package.json"><img alt="DSH 0.3.x" src="https://img.shields.io/badge/DSH-0.3.x-1E6F9F"></a>
  <a href="https://github.com/omdsh-dev/dsh-better-dsh"><img alt="Ecosystem: omdsh-dev" src="https://img.shields.io/badge/ecosystem-omdsh--dev-15805B"></a>
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> · <a href="#效果对比">效果对比</a> · <a href="#关键配置">关键配置</a> · <a href="#许可">许可</a>
</p>

> [!NOTE]
> 本插件是 **[Better DSH](https://github.com/omdsh-dev/dsh-better-dsh)（`omdsh-dev`）** 生态中的**独立可选插件**（不包含在 `dsh-better-dsh` 套件内），可与 Better DSH 或任意 DSH 配置自由搭配。

## 快速开始

```sh
dsh plugin --profile <profile> add github:omdsh-dev/dsh-lazy-session-list
```

安装或卸载后请**重启对应 profile**，并打开新标签页验证初始列表（旧标签页内存里已加载的详情不会自动清空）。

## 效果对比

在 `/api/session/list` 边界仅保留侧栏渲染必需的轻量索引键，其余字段延后至打开单会话时按需补齐（不分页、不丢会话、零额外扇出请求）。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-lazy-session-list/main/docs/assets/comparison-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-lazy-session-list/main/docs/assets/comparison-light.svg" width="100%" alt="dsh-lazy-session-list 按需加载流程与 92.3% 真实体积缩减对比">
  </picture>
</p>

| 实测样本 / 验证 | 结果与保证 |
| --- | --- |
| **1,272 会话样本**（本机隔离重放） | 列表 JSON 从 **9.33 MB** 降至 **0.72 MB**，体积直降 **92.3%** |
| **2,700 会话实例**（多插件真实环境） | 列表键从 17 个缩至 4 个，JSON 从 **4.00 MB** 降至 **1.48 MB（-63%）**，单会话仍完整返回 23 键 |
| **本机只读自测**（不输出标题/ID） | `npm run smoke -- http://127.0.0.1:3384` 直接测量当前实例真实收益 |

## 关键配置

在 **Plugins → `dsh-lazy-session-list`** 可视化勾选原生键、增删自定义键或一键恢复默认；`listProjectionKeys` 为 `volatile` 字段，**保存即热更新生效，无需重载**：

| 默认保留键 | 用途 |
| --- | --- |
| `title` | 未打开会话前显示侧栏标题 |
| `sessionListMetadata` | 判断空白会话状态、展示最近活跃时间 |
| `subagentCatalog` | 支撑父子会话导航与侧栏子代理计数 |
| `agentPreset` | 显示已保存会话使用的工程/预设模式 |

<details>
<summary><strong>本地打包安装、YAML 白名单与行为边界</strong></summary>

- **本地打包**：`npm install && npm pack && dsh plugin --profile <profile> add ./dsh-lazy-session-list-*.tgz`
- **YAML 白名单**（显式配置会替换默认值）：`config: { listProjectionKeys: [title, sessionListMetadata, subagentCatalog, agentPreset, deploymentIndex] }`
- **权限与卸载边界**：裁剪在原生授权过滤之后、JSON 编码之前完成，保留键与 `asOfSeq` 原样不变；主要降低序列化/传输与前端内存开销；支持 wrapper 叠加，卸载无痕还原。
</details>

<details>
<summary><strong>开发与测试</strong></summary>

```sh
npm install && npm run typecheck && npm test   # 构建并运行宿主单测、UI 设置页测试与 live-smoke
```
</details>

## 许可

[Apache License 2.0](LICENSE) · [报告问题](https://github.com/omdsh-dev/dsh-lazy-session-list/issues)
