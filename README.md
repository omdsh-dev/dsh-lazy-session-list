<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-lazy-session-list/main/docs/assets/hero-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-lazy-session-list/main/docs/assets/hero-light.svg" width="100%" alt="dsh-lazy-session-list — 会话再多，侧栏列表照样轻盈秒开">
  </picture>
</p>

<h1 align="center">dsh-lazy-session-list</h1>

<p align="center">
  <strong>让 DSH 会话列表保持轻量，完整详情在点开会话时按需加载。</strong><br>
  默认仅保留 4 个原生核心索引键，1,272 个真实会话样本列表体积直降 <strong>92.3%</strong>；适配 DSH <code>0.3.0-rc.1</code>，自带 UI 设置页热更新。
</p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/version-0.2.0-1E6F9F" alt="版本"></a>
  <a href="LICENSE"><img alt="Apache-2.0" src="https://img.shields.io/github/license/omdsh-dev/dsh-lazy-session-list?color=blue"></a>
  <a href="package.json"><img alt="DSH 0.3.0-rc.1" src="https://img.shields.io/badge/DSH-0.3.0--rc.1-1E6F9F"></a>
  <a href="https://github.com/omdsh-dev/dsh-lazy-session-list"><img alt="独立插件" src="https://img.shields.io/badge/standalone-DSH%20plugin-15805B"></a>
</p>

<p align="center">
  <a href="#它解决了什么问题">痛点与实测</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#默认保留的-4-个索引键">默认索引</a> ·
  <a href="#ui-设置页与热更新">UI 设置</a> ·
  <a href="#用你自己的实例实测效果">自测脚本</a> ·
  <a href="#行为边界与兼容性">兼容性</a> ·
  <a href="#开发与验证">开发</a>
</p>

---

## 它解决了什么问题

当你在 DSH 里积累了成百上千个历史会话、并且装了多个带自定义 projection 的插件时，打开侧栏拉取 `/api/session/list` 会把**每个会话的全部 projection 详情**一次性打包返回——即便你只是想翻一下标题找回昨天的对话。

**`dsh-lazy-session-list` 在列表边界做了一次精准瘦身**：只把渲染侧栏必需的轻量索引放进列表响应，其余所有大体积字段和未来新增的第三方字段统一延迟到点开具体会话时由原生接口按需补齐。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-lazy-session-list/main/docs/assets/comparison-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-lazy-session-list/main/docs/assets/comparison-light.svg" width="100%" alt="dsh-lazy-session-list 按需加载流程与 92.3% 真实体积缩减对比">
  </picture>
</p>

- **完全独立通用**：面向任意 DSH 插件组合（不包含在 `dsh-better-dsh` 包内），不硬编码任何第三方插件名或私有字段；
- **不是分页，不丢会话**：原有可见会话数、顺序、ID、工作目录与访问权限过滤原样保留；
- **零额外扇出请求**：客户端拿到轻量列表后不会偷偷为每个会话补发详情请求，只有打开某个会话（或显式调用 `ctx.sessions.refreshProjections(sessionId)`）时才读取该会话的完整 projection。

## 快速开始

环境要求：Node.js `^24.22.3 || >=26.13.1`，适配 **DSH `0.3.0-rc.1`**（`>=0.3.0-rc.1 <0.4.0`）。

```sh
dsh plugin --profile <profile> add github:omdsh-dev/dsh-lazy-session-list
```

> 安装或卸载后请**重启对应 profile**，并打开一个新的浏览器标签页检查初始列表（旧标签页内存里已经加载过的会话详情不会被自动清空）。

<details>
<summary><strong>从本地源码打包安装</strong></summary>

```sh
git clone https://github.com/omdsh-dev/dsh-lazy-session-list.git
cd dsh-lazy-session-list
npm install
npm pack
dsh plugin --profile <profile> add ./dsh-lazy-session-list-*.tgz
```
</details>

## 默认保留的 4 个索引键

默认白名单仅保留渲染 DSH 原生侧栏所必需的 4 个 projection 键，其余未知字段与插件字段整键延迟加载：

| Projection Key | 为什么保留 |
| --- | --- |
| `title` | 在未打开会话前显示侧栏标题 |
| `sessionListMetadata` | 判断空白会话状态、展示最近活跃时间 |
| `subagentCatalog` | 支撑父子会话导航与侧栏子代理计数 |
| `agentPreset` | 在列表中显示已保存会话使用的工程/预设模式 |

## UI 设置页与热更新

在 DSH 的 **Plugins → `dsh-lazy-session-list`** 设置页中，无需手改 YAML 即可直接可视化配置白名单：

- **原生列表索引开关**：将上述 4 个原生索引键做成带说明的独立开关，清晰标注关闭后的影响；
- **自定义保留键管理**：如果某个外部列表视图确实依赖额外 projection 键（例如 `deploymentIndex`），可直接在页面输入添加或一键移除，并内置重名/非法输入校验；
- **一键恢复默认**：随时还原为标准 4 键配置；白名单为空时会给出醒目提醒；
- **热更新即时生效**：配置字段声明为 `volatile`，点击「保存」后**无需重启或重载 profile**，下一次 `session/list` 请求立刻按新白名单裁剪。

<details>
<summary><strong>等效 YAML 配置（可选）</strong></summary>

`listProjectionKeys` 是**完整白名单**，显式配置会替换默认列表；如需在 YAML 中保留原生索引并额外追加自定义键，请将它们一起列出：

```yaml
- id: dsh-lazy-session-list
  name: dsh-lazy-session-list
  config:
    listProjectionKeys:
      - title
      - sessionListMetadata
      - subagentCatalog
      - agentPreset
      - deploymentIndex
```
</details>

## 用你自己的实例实测效果

历史实测参考：
- **1,272 个会话样本**（2026-11-06 本机实例隔离重放）：解压 JSON 从 **9.33 MB（9,329,237 字节）** 降至 **0.72 MB（715,991 字节）**，减少 **92.3%**；
- **2,700 个会话实例实测**：列表 projection 键从 17 个缩至 4 个，解压 JSON 从 **4.00 MB** 降至 **1.48 MB（-63%）**，单会话 `session/projections` 仍完整返回全部 23 个键。

你可以用内置只读脚本在自己的 DSH 实例上直接测量真实收益（仅请求一次列表、不输出任何会话标题或 ID）：

```sh
npm run smoke -- http://127.0.0.1:3384
```

## 行为边界与兼容性

- **权限与数据完整性**：裁剪发生在**原生授权过滤完成之后、JSON 编码之前**；保留键的完整值、`kind` 与 `asOfSeq` 原样不变，延迟键整键省略，确保单会话完整 baseline 在相同 `asOfSeq` 下也能无缝补齐，后续列表刷新不会覆盖已加载的详情。
- **收益边界**：宿主仍会先在内存构造原列表快照，主要收益体现在 **JSON 序列化开销、网络传输体积与浏览器前端内存/解析负担**。
- **安全叠加与卸载**：仅包装当前挂载的 `sessionController` 实例，支持与其他遵守同一规则的 wrapper 叠加；卸载或禁用插件后按属性描述符无痕还原，且不会截断在途请求。

## 开发与验证

```sh
npm install
npm run typecheck                  # host 与 client 端严格 TypeScript 检查
npm run build                      # 构建 lib/ ESM、类型声明与浏览器设置页 closure
npm test                           # 运行宿主单测、UI 设置页组件测试与 live-smoke
```

> 说明：`tests/session-list.test.mjs` 会对接完整的宿主 `SessionController` 与浏览器 `SessionManager`；在缺少完整宿主 peer 闭包的工作区环境中，该文件会自动跳过，同时宿主单测、UI 设置页测试与 `live-smoke` 仍全部执行。

## 许可

[Apache License 2.0](LICENSE) · [报告问题](https://github.com/omdsh-dev/dsh-lazy-session-list/issues)
