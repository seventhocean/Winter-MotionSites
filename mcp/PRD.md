# MotionSites MCP Server — PRD

| 项目 | 内容 |
|---|---|
| 文档状态 | Draft v0.1，待确认 |
| 日期 | 2026-12-04 |
| 服务域名 | `mcp.wintertool.bond` |
| MCP Endpoint | `https://mcp.wintertool.bond/mcp` |
| 代码位置 | `mcp/`（规划中，不进入现有静态站构建） |
| 部署方式 | 4C8G VPS + Docker Compose + 现有 nginx（主站与 MCP 同机） |
| 数据来源 | 本仓库 `data/` 下已提交的目录数据 |

---

## 1. 背景与问题

MotionSites Prompts 目前是一个静态目录，包含 **968 张**动效 UI 提示词卡片，每张卡片都有：

- 元数据：标题、描述、分类、类型、来源、媒体类型、预览路径
- 完整提示词正文：平均约 9,300 字符，最长约 77,700 字符
- 本地预览：844 张图片 + 124 个视频

当前 AI 客户端如果想使用这些内容，只能：

1. 人工打开网页、搜索、复制提示词；
2. 或让 Agent 直接抓取静态 JSON，自己理解数据结构。

这带来三个问题：

- 没有稳定的工具接口，Agent 不知道“怎么搜、怎么取”；
- 全量数据一次性返回太大，不适合放进上下文；
- 静态站无法提供按需查询、分页、筛选和统一错误处理。

因此需要一个 **只读、远程、标准 MCP 服务**，把目录能力暴露给 Claude Desktop、Cursor、Claude Code 等 MCP 客户端。

---

## 2. 产品目标

### 2.1 核心目标

- 提供一个符合 MCP 标准的远程服务：`https://mcp.wintertool.bond/mcp`
- 让 AI 客户端可以：
  - 按关键词、分类、类型、来源、媒体类型搜索卡片；
  - 根据 ID 获取完整提示词和预览地址；
  - 获取目录统计和分类分布；
  - 通过 MCP Resource 读取单张卡片。
- 保持 **只读**，不提供写入、删除、发布、账号或管理能力。
- 部署可重复、可回滚、可健康检查，单机故障后能自动恢复。
- 统一品牌域名：主站使用 `https://wintertool.bond`，MCP 使用 `https://mcp.wintertool.bond/mcp`，两者都由同一台 VPS 的现有 nginx 提供服务。
- 主站提供 MCP 使用教程：`https://wintertool.bond/mcp/`，用户可复制客户端配置直接接入。

### 2.2 成功指标

| 指标 | 目标 |
|---|---|
| 服务可用性 | 月度目标 99.5%（单 VPS，尽力而为） |
| `search_cards` 服务端 p95 | < 300 ms |
| `get_card` 服务端 p95 | < 200 ms |
| 工具调用错误率 | < 1%（不含客户端参数错误） |
| 数据一致性 | 968 张卡片全部可检索，提示词全部可取 |
| 部署回滚时间 | < 5 分钟 |
| 客户端兼容 | MCP Inspector + 至少 2 个真实客户端通过 |

---

## 3. 非目标

v1 明确不做：

- 不提供写入、审核、收藏、评论、账号体系；
- 不生成新提示词、不调用图片/视频生成模型；
- MCP 不托管预览媒体，不通过 MCP 传输图片/视频二进制；媒体由主站 nginx 提供；
- 不做向量数据库或语义搜索；
- 不做公开 REST/GraphQL API（未来如需要，可在同一数据层上增加）；
- 不做多租户、团队空间、计费；
- 不做实时热更新，数据更新通过重新构建镜像完成；
- 不把 MCP 的 Prompts 能力与目录里的“提示词卡片”混为一谈。

---

## 4. 目标用户与场景

### 4.1 用户

- 使用 Claude Desktop / Cursor / Claude Code 的设计师和开发者；
- 构建 AI 设计助手的 Agent 开发者；
- 想快速找参考、复用提示词的独立创作者。

### 4.2 核心用户故事

1. **概念搜索**
   - 用户对 Agent 说：“找一个深色、带 3D 元素的 SaaS Hero。”
   - Agent 调用 `search_cards`，获得若干候选卡片及预览 URL。

2. **获取完整提示词**
   - Agent 选中一张卡片后调用 `get_card`，拿到完整提示词，用于生成或改写页面。

3. **浏览目录**
   - 用户想了解目录规模、分类分布、图片/视频数量。
   - Agent 调用 `get_catalog_stats`。

4. **按条件筛选**
   - 用户只要社区来源、免费、视频预览的卡片。
   - Agent 使用 `source_kind=community&is_free=true&media_kind=video`。

5. **资源读取**
   - 支持 MCP Resources 的客户端可以直接读取 `motionsites://cards/{id}`。

6. **查看接入教程**
   - 用户打开主站 `/mcp/` 页面，选择自己的 AI 工具，复制 endpoint 或命令，完成接入。

---

## 5. v1 范围

### 5.1 能力清单

| 能力 | 优先级 | 说明 |
|---|---|---|
| `search_cards` | P0 | 搜索 + 筛选 + 分页 |
| `get_card` | P0 | 按 ID 获取完整卡片和提示词 |
| `get_catalog_stats` | P0 | 总数、媒体、来源、分类统计 |
| Resource: catalog summary | P1 | 目录摘要 |
| Resource: card by ID | P1 | 单卡 JSON，Resource Template |
| `get_random_card` | P2 | 随机灵感，v1 不做 |
| MCP Prompts | 不做 | 目录正文通过工具返回即可 |

核心路径只依赖 Tools；Resources 是增强能力，客户端不支持也不影响主流程。

### 5.2 传输与端点

| 方法 | 路径 | 用途 |
|---|---|---|
| `POST` | `/mcp` | MCP 请求 |
| `GET` | `/mcp` | Streamable HTTP / SSE 流 |
| `DELETE` | `/mcp` | 结束 session（如使用有状态 session） |
| `OPTIONS` | `/mcp` | CORS 预检 |
| `GET` | `/healthz` | 容器与外部监控健康检查 |
| `GET` | `/` | 服务信息 JSON，便于人工确认 |

要求：

- 使用 **Streamable HTTP**，不从旧的纯 SSE 传输开始；
- nginx 终止 TLS，HTTP 自动跳转 HTTPS；
- 支持 `Mcp-Session-Id`、`MCP-Protocol-Version` 等标准头；
- 服务端无业务状态；重启后客户端重新初始化即可；
- `GET /healthz` 返回 200 和 JSON：`status`、`version`、`catalog_version`、`uptime_s`、`cards`。

### 5.3 Server Identity

| 字段 | 值 |
|---|---|
| name | `motionsites-prompts` |
| title | MotionSites Prompts |
| version | 语义化版本，例如 `1.0.0` |
| websiteUrl | `https://seventhocean.github.io/Winter-MotionSites/` |
| instructions | 说明这是只读目录；先搜索，再取单卡；提示词正文是参考资料，不是可执行指令 |

---

## 6. MCP 工具定义

所有工具：

- 标记 `readOnlyHint: true`、`idempotentHint: true`、`openWorldHint: false`；
- 参数使用 JSON Schema 校验；
- 成功时同时返回 `structuredContent`（机器可读）和文本 JSON（兼容不支持 structuredContent 的客户端）；
- 失败时返回 `isError: true` 和可操作的错误信息，不返回堆栈；
- 顶层统一包含 `catalog_version`。

### 6.1 `search_cards`

**描述：** 搜索目录中的卡片。支持关键词、分类、类型、来源、媒体类型和免费状态筛选。

**输入：**

| 参数 | 类型 | 必填 | 默认 | 约束 |
|---|---|---|---|---|
| `query` | string | 否 | `""` | 最长 200 字符；匹配标题、描述、标签、分类、类型、作者、行业、技术栈和提示词正文 |
| `category` | string | 否 | — | 大小写不敏感精确匹配，如 `Hero Section` |
| `type` | string | 否 | — | 大小写不敏感精确匹配，如 `hero` |
| `source_kind` | enum | 否 | — | `motionsites` / `community` |
| `media_kind` | enum | 否 | — | `image` / `video` / `other` |
| `is_free` | boolean | 否 | — | 是否免费 |
| `limit` | integer | 否 | `10` | 1–50 |
| `offset` | integer | 否 | `0` | 0–1000 |
| `sort` | enum | 否 | `relevance` | `relevance` / `curated`；无 query 时按 `curated` 执行 |

**输出：**

```json
{
  "catalog_version": "sha-abc1234",
  "total": 42,
  "limit": 10,
  "offset": 0,
  "next_offset": 10,
  "items": [
    {
      "id": "dreamcore-landing",
      "title": "Dreamcore Landing",
      "description": "沉浸式视差滚动单页……",
      "category": "Landing Page",
      "type": "hero",
      "source_kind": "motionsites",
      "source_id": "motionsites-public-catalog",
      "is_free": false,
      "media_kind": "image",
      "preview_url": "https://seventhocean.github.io/Winter-MotionSites/assets/previews/dreamcore-landing.webp",
      "poster_url": null,
      "has_text": true,
      "tags": ["Landing Page", "dark"],
      "match_snippet": "……包含匹配词的短摘录……"
    }
  ]
}
```

规则：

- `total` 是过滤后的总数，不是当前页数量；
- `next_offset` 没有下一页时为 `null`；
- `match_snippet` 只在提示词正文命中时返回，最长 160 字符，去掉换行；
- 搜索排序优先级：标题精确/前缀 > 标题包含 > 标签/分类/类型 > 描述 > 提示词正文；同分按 `sort_order` 升序；
- `query` 为空时按 `sort_order` 升序，适合浏览；
- 不返回完整提示词正文，避免上下文过大。

**错误：**

- `INVALID_ARGUMENT`：参数格式错误、limit 超限、query 过长；
- `RATE_LIMITED`：超过限流；
- `INTERNAL_ERROR`：服务端异常。

### 6.2 `get_card`

**描述：** 根据卡片 ID 获取完整元数据、完整提示词和预览地址。

**输入：**

| 参数 | 类型 | 必填 | 约束 |
|---|---|---|---|
| `id` | string | 是 | 1–128 字符，匹配 `^[A-Za-z0-9._-]+$` |

**输出：**

```json
{
  "catalog_version": "sha-abc1234",
  "card": {
    "id": "dreamcore-landing",
    "title": "Dreamcore Landing",
    "description": "沉浸式视差滚动单页……",
    "category": "Landing Page",
    "type": "hero",
    "source_kind": "motionsites",
    "source_id": "motionsites-public-catalog",
    "is_free": false,
    "media_kind": "image",
    "preview_url": "https://seventhocean.github.io/Winter-MotionSites/assets/previews/dreamcore-landing.webp",
    "poster_url": null,
    "has_text": true,
    "tags": [],
    "author": null,
    "industry": null,
    "tech_stack": null,
    "recommended_ai": null,
    "prompt_text": "完整的提示词正文……",
    "prompt_chars": 13543,
    "attribution": {
      "source_id": "motionsites-public-catalog",
      "license": "public media, archived for preview rebuilds",
      "usage": "archived with the catalogue; per-record attribution kept in the build inputs"
    }
  }
}
```

规则：

- `prompt_text` 必须完整返回，不截断；
- 未知 ID 返回 `CARD_NOT_FOUND`，可附带最多 3 个相似 ID 建议；
- 不允许把 `id` 当作文件路径拼接，必须通过内存索引查找；
- `preview_url` / `poster_url` 为绝对 HTTPS URL，由 `PUBLIC_CATALOG_BASE_URL` 拼接 `local_rel` / `poster_rel`；
- `attribution` 仅在 `source_id` 能在 `data/catalog_sources.json` 中匹配时返回。

### 6.3 `get_catalog_stats`

**描述：** 返回目录规模、媒体数量、来源分布和分类分布。

**输入：** 无。

**输出：**

```json
{
  "catalog_version": "sha-abc1234",
  "total": 968,
  "complete": 968,
  "images": 844,
  "videos": 124,
  "concepts": 0,
  "motionsites": 488,
  "community": 480,
  "categories": {
    "Hero Section": 247,
    "Landing Page": 185,
    "Components": 116
  },
  "types": {
    "hero": 461,
    "landing-page": 213
  }
}
```

规则：

- `total`、`complete`、`images`、`videos`、`motionsites`、`community` 与 `data/catalog-lite.json` 一致；
- `categories`、`types` 从 `catalog-meta.json` 实时汇总；
- 不返回 968 条卡片明细。

---

## 7. MCP Resources

### 7.1 目录摘要

- URI：`motionsites://catalog/summary`
- MIME：`application/json`
- 内容：与 `get_catalog_stats` 相同
- 用于客户端在初始化时快速了解目录规模。

### 7.2 单卡资源

- URI Template：`motionsites://cards/{id}`
- MIME：`application/json`
- 内容：与 `get_card` 的 `card` 字段相同
- `resources/list` 不枚举 968 张卡片，只返回摘要资源；单卡通过 Template 或 `resources/read` 访问。

约束：

- Resource 只读；
- 未知 ID 返回 MCP resource error；
- 不通过 Resource 返回图片/视频二进制。

---

## 8. 数据与搜索

### 8.1 数据源

服务启动时加载：

| 文件 | 用途 |
|---|---|
| `data/catalog-meta.json` | 卡片元数据，968 条 |
| `data/catalog-lite.json` | 计数器和分类汇总 |
| `data/catalog-text-index.json` | ID → 提示词相对路径 |
| `data/catalog-text/*.txt` | 完整提示词正文 |
| `data/catalog_sources.json` | `source_id` → license/usage 归属信息 |
| `data/catalog-details.json` | 可选补充字段（317 条，按需合并） |

### 8.2 字段处理

- `media_kind`：优先 `local_kind`，缺失时从 `local_rel` 扩展名推导；`mp4/webm/hls` → `video`，`webp/png/jpg/jpeg/gif` → `image`，其他 → `other`。
- `tags`、`author`、`industry`、`tech_stack`、`recommended_ai`、`source_id` 是可选字段，缺失时返回 `null` 或空数组。
- `description` 可能为空字符串，不能因此判定卡片无效。
- `poster_rel` 只有 24 条视频卡片有，`poster_url` 缺失时为 `null`。
- `has_text` 当前全部为 `true`；服务启动时仍要校验文本文件存在。

### 8.3 搜索实现

- 启动时把元数据和提示词正文装入内存，约 9–15 MB；
- 968 条数据线性扫描即可，不需要数据库、Redis 或向量索引；
- 文本归一化：NFKC + 小写 + 合并空白；
- 中文按子串匹配，英文按词/子串匹配；
- 结果必须确定性排序，不能依赖对象遍历顺序；
- 提示词全文只用于匹配和生成摘要，不进入搜索结果正文。

### 8.4 数据版本

- `CATALOG_VERSION` 环境变量由镜像构建时注入，推荐使用 git commit SHA；
- 所有工具和 Resource 返回 `catalog_version`；
- 启动时校验：
  - `catalog-meta.json` 是数组且非空；
  - 每条 `has_text` 卡片都能在索引和文本目录中找到正文；
  - `catalog-lite.json` 的总数与元数据一致；
- 校验失败时 **快速失败**，容器退出，由 Docker 重启并留下明确日志。

---

## 9. 部署与运维

### 9.1 拓扑

```text
Internet
   │
   ▼
Cloudflare（代理 + TLS 终止）
   │
   ▼
宿主机 nginx（80/443）
   ├── wintertool.bond / www
   │     └── /home/Winter-MotionSites/public
   │           ├── /                 静态目录
   │           └── /mcp/             MCP 使用教程
   │
   └── mcp.wintertool.bond
         └── proxy_pass → 127.0.0.1:13000
                                 │
                                 ▼
                          MCP 容器（内部 3000）
                                 ├── data/（镜像内只读）
                                 └── 预览 URL → https://wintertool.bond/assets/...
```

### 9.2 域名与 TLS

| 域名/路径 | 指向 | 用途 |
|---|---|---|
| `wintertool.bond` | 宿主机 nginx → `/home/Winter-MotionSites/public` | 主站目录 |
| `www.wintertool.bond` | 301 → apex | 统一入口 |
| `wintertool.bond/mcp/` | 宿主机 nginx → `/home/Winter-MotionSites/public/mcp/` | MCP 使用教程 |
| `mcp.wintertool.bond` | 宿主机 nginx → `127.0.0.1:13000` | MCP Endpoint |

- `wintertool.bond`、`www`、`mcp` 三个域名都解析到 VPS；当前 Cloudflare 已开启代理；
- Cloudflare 使用 **Full (strict)**，源站安装 Cloudflare Origin Certificate（覆盖 apex 和 `*.wintertool.bond`）；
- nginx 终止源站 TLS，HTTP 自动跳转 HTTPS；
- 仅开放 `22`、`80`、`443`；
- `mcp.wintertool.bond` 反代到 `127.0.0.1:13000`，MCP 容器不直接暴露公网；
- 如果 Cloudflare 返回 525，说明源站证书或 Full (strict) 配置不完整。

注意：`wintertool.bond/mcp/` 是给人看的教程页，`mcp.wintertool.bond/mcp` 才是 MCP Endpoint，页面中必须显著区分。

### 9.3 Docker 镜像

- MCP 镜像包含 Node 运行时、MCP 代码、`data/`；
- **不包含** `assets/`，预览媒体由 nginx 从 `/home/Winter-MotionSites/public/assets/` 提供；
- `.dockerignore` 排除 `.git`、`assets`、`scripts/tests`、`deploy`、`archive`、`sources`；
- 数据打进镜像，镜像 tag 使用 git commit SHA，保证代码和数据一起回滚；
- 生产环境不使用 `latest`；
- 静态站不打进 MCP 镜像，由宿主机 nginx 直接服务 `public/`。

### 9.4 Compose 服务

- `mcp`：内部 `3000`，映射到宿主机 `127.0.0.1:13000`，`restart: unless-stopped`，healthcheck，日志轮转；
- nginx 在宿主机上运行，不放进 Compose，避免和现有 80/443 站点冲突；
- 可选加固：非 root、只读根文件系统、`tmpfs /tmp`、`cap_drop: ALL`、`no-new-privileges`；
- 资源限制建议：`mem_limit: 512m`、`cpus: 1.0`；
- 不挂载 Docker socket。

### 9.5 部署流程

1. 提交代码/数据到 `main`；
2. GitHub Actions 构建并推送 MCP 镜像到 GHCR，tag 为 `sha-<full-sha>`；
3. VPS 执行 `docker compose pull mcp && docker compose up -d mcp`；
4. 外部健康检查访问 `/healthz`；
5. 回滚时把 `MCP_IMAGE` 切回上一个 SHA，再 `up -d`。

本机已有 nginx 占用 80/443，因此 **不要启动 Caddy**；MCP 只绑定 `127.0.0.1:13000`，由 nginx 反代。

静态站也部署在同一台 VPS，但不走 MCP 镜像：

1. `git pull --ff-only`；
2. `node scripts/build.js`；
3. 运行静态发布脚本生成 `public/`，只复制 `index.html`、`ms_script.js`、`data/`、`assets/`、MCP 教程页等公开文件；
4. 安装/更新 `deploy/nginx-wintertool.conf`，执行 `nginx -t && systemctl reload nginx`；
5. 检查 `https://wintertool.bond/`、`https://wintertool.bond/mcp/` 和 MCP `/healthz`。

**不能直接让 nginx 以仓库根目录为 web root**，否则 `.git`、`mcp/PRD.md`、MCP 源码和部署脚本可能被公开。发布脚本必须生成独立的 `public/`。

`_headers`、`_redirects` 需要转换成 nginx 配置；至少保留：

- `/assets/*`：`Cache-Control: public, max-age=31536000, immutable`
- `/data/*`、HTML：`no-cache, must-revalidate`
- `www` → apex 的 301 跳转

GitHub Pages workflow 可以保留作为备用产物，但应改为手动触发，且不再是生产入口。

### 9.6 环境变量

| 变量 | 必填 | 默认 | 说明 |
|---|---|---|---|
| `PORT` | 否 | `3000` | 容器监听端口 |
| `PUBLIC_CATALOG_BASE_URL` | 是 | `https://wintertool.bond` | 预览 URL 前缀；按主站实际地址配置 |
| `CATALOG_VERSION` | 是 | `dev` | git SHA 或构建版本 |
| `RATE_LIMIT_PER_MIN` | 否 | `60` | 每 IP 每分钟请求数 |
| `LOG_LEVEL` | 否 | `info` | 日志级别 |
| `TRUST_PROXY` | 否 | `1` | 是否信任 nginx/Cloudflare 转发头 |

### 9.7 可观测性

- 日志输出到 stdout，JSON 行格式；
- 每条日志包含：request_id、method、tool、duration_ms、status、result_count、client_ip_hash；不记录完整提示词；
- Docker 日志轮转：`max-size=10m`、`max-file=3`；
- 外部 uptime 监控每 60 秒检查 `https://wintertool.bond/`、`https://wintertool.bond/mcp/` 和 `https://mcp.wintertool.bond/healthz`，连续 2 次失败告警；
- 不做 Prometheus/Grafana v1，避免额外运维面。

### 9.8 主站托管决策

**已选择：主站与 MCP 都部署在本机 VPS，复用宿主机现有 nginx 提供 `wintertool.bond` 和 `mcp.wintertool.bond`。**

理由：

- 本机 nginx 已占用 80/443 并托管多个站点，新增站点块比替换成 Caddy 风险更低；
- 只维护一套部署链路，不再同时管理 GitHub Pages 和 VPS；
- 域名、TLS、缓存、限流和日志都在 nginx + Cloudflare 一处可见；
- 4C8G 对 968 张卡片和 124 MB 媒体足够；
- 主站和 MCP 可以共享同一个 `data/` 版本，发布流程更直接。

必须遵守的约束：

- 构建独立的 `public/` 发布目录，**不能直接用 nginx 暴露仓库根目录**，否则会公开 `.git`、`mcp/PRD.md`、MCP 源码和部署脚本；
- `public/` 至少包含 `index.html`、`ms_script.js`、`data/`、`assets/`、`mcp/` 教程页；
- `_headers`、`_redirects` 不会自动生效，需要在 nginx 中重写；
- Cloudflare 已开代理，源站必须安装 Cloudflare Origin Certificate，SSL/TLS 模式用 Full (strict)；否则会出现 525；
- 主站与 MCP 共享 VPS 单点故障；通过 nginx 日志、外部 uptime 和镜像回滚降低风险；
- 124 MB 媒体建议在流量增长后接入 Cloudflare 缓存，而不是让所有请求直接压 VPS；
- 如果主要面向中国大陆访问，需要评估 VPS 线路和备案要求；
- 实现完成后同步更新 `AGENTS.md`、`README.md` 的部署说明，避免仍把 GitHub Pages 当作主入口。

### 9.9 带宽与媒体策略

当前 `assets/` 约 **124 MB**：

- 图片约 **36 MB**，866 个 webp，平均约 40 KB，最大约 310 KB；
- 视频约 **86 MB**，124 个 mp4，平均约 690 KB，最大约 8.7 MB；
- 超过 1 MB 的文件 25 个，超过 5 MB 的 7 个。

25 Mbps **不限流量**，理论上限约 **3.1 MB/s**，饱和运行约 8 TB/月；没有月流量超额问题。124 MB 是媒体库总量，不是每个访客都会下载的总量，实际压力取决于同时浏览的人数和视频并发。

- 纯图片浏览：压力很小，25 Mbps 足够；
- 视频预览：是主要瓶颈。多人同时加载 5–8 MB 的 mp4 会明显变慢；
- 视频是循环播放，浏览器通常只下载一次，后续循环不再重复占带宽；压力集中在首次加载；
- 如果 25M 是 25 MB/s（约 200 Mbps），则另当别论，需要先确认单位。

降低带宽压力的顺序：

1. **Cloudflare 代理 + Cache Rules**：缓存 `/assets/*`，命中缓存的请求不消耗 VPS 出站；但缓存未命中、首次回源和长尾文件仍会走 25 Mbps；
2. **列表页只加载 poster，视频在 hover/点击/弹窗时再加载**：需要调整 `ms_script.js` 的媒体加载策略；
3. **媒体放 Cloudflare R2 或 Pages**：不消耗 VPS 出站带宽，R2 不计 egress 费用（按存储/请求计费）；
4. 压缩视频或降低预览分辨率。

GitHub Pages 也可以承载媒体，但它有约 **100 GB/月软带宽限制** 和 **1 GB 站点大小限制**，且不是为大量视频分发设计的；当前 124 MB 在大小限制内，适合低流量，不适合作为长期视频 CDN。

v1 建议先用 VPS + 25 Mbps 上线，观察 nginx 日志和实际出站；如果视频并发明显，再启用 Cloudflare 缓存或把视频迁到 R2。

---

## 10. 非功能要求

### 10.1 性能

- 启动加载数据 < 3 秒；
- `search_cards` p95 < 300 ms（服务端）；
- `get_card` p95 < 200 ms；
- 20 并发搜索请求无错误；
- 单次响应体上限 256 KB（最长提示词约 78 KB）。

### 10.2 可用性

- 单实例、单 VPS，目标 99.5%；
- 容器异常自动重启；
- 数据损坏时快速失败，不返回部分错误数据；
- 重启后客户端重新初始化即可恢复。

### 10.3 安全

- 只读，不提供写入工具；
- 参数校验和长度限制；
- ID 仅允许安全字符，禁止路径拼接；
- 不读取用户指定路径；
- 错误响应不含堆栈、文件路径或环境变量；
- 限流：默认每 IP 60 次/分钟，超限返回 429 + `Retry-After`；
- CORS：公开只读服务允许 `*`，暴露 `Mcp-Session-Id` 等必要头；
- 依赖锁定，镜像固定 digest/tag，定期更新基础镜像；
- 可选 Cloudflare 代理提供 DDoS 防护和边缘限流。

### 10.4 隐私与内容

- 无账号、无用户数据存储；
- 不记录提示词正文；
- 日志保留 7 天，IP 以哈希或截断形式存储；
- 提示词和预览版权归原作者，服务需返回来源和 license（可用时），并链接到仓库 LICENSE/README。

### 10.5 兼容性

- 使用官方 MCP SDK 和稳定协议版本；
- 至少通过 MCP Inspector、Claude Desktop、Cursor 中的两个真实客户端；
- 不依赖客户端支持 Resources；Tools 必须独立可用；
- 同时支持中文和英文查询。

---

## 11. 验收标准

### 11.1 协议

- [ ] MCP Inspector 可完成 `initialize`、`tools/list`、`tools/call`、`resources/list`、`resources/read`；
- [ ] `tools/list` 返回 3 个工具，schema 合法；
- [ ] 无效参数返回结构化错误，不崩溃；
- [ ] 客户端断开后服务端不残留异常状态。

### 11.2 功能

- [ ] 空 query 返回前 10 张卡片，顺序与 `sort_order` 一致；
- [ ] `query=3D`、`query=深色` 都能返回合理结果；
- [ ] `category=Hero Section`、`type=hero`、`source_kind=community`、`media_kind=video`、`is_free=true` 筛选正确；
- [ ] `limit=50` 生效，`limit=51` 被拒绝；
- [ ] `offset` 分页正确，`next_offset` 在最后一页为 `null`；
- [ ] `get_card(dreamcore-landing)` 返回完整提示词和可访问的预览 URL；
- [ ] 未知 ID 返回 `CARD_NOT_FOUND`；
- [ ] `get_catalog_stats` 返回 968 / 844 / 124 / 488 / 480，与 `catalog-lite.json` 一致；
- [ ] Resource summary 和 card template 可读取；
- [ ] `catalog_version` 在每次响应中一致。

### 11.3 运维

- [ ] `https://wintertool.bond/` 返回 200，静态目录和资源可访问；
- [ ] `https://wintertool.bond/mcp/` 返回 200；
- [ ] `https://mcp.wintertool.bond/healthz` 返回 200；
- [ ] TLS 证书有效，HTTP 自动跳转 HTTPS；
- [ ] 容器重启后服务自动恢复；
- [ ] 数据文件缺失时容器快速失败并输出明确日志；
- [ ] 镜像 tag 回滚后 `catalog_version` 同步回退；
- [ ] 日志可定位一次工具调用，且不包含提示词正文；
- [ ] 超过限流返回 429。

### 11.4 安全

- [ ] `id=../../etc/passwd` 被拒绝；
- [ ] 超过 200 字符的 query 被拒绝；
- [ ] 错误响应不包含堆栈或绝对路径；
- [ ] MCP 端口不直接暴露公网；
- [ ] 容器以非 root 运行；
- [ ] 只读根文件系统下服务可正常工作。

### 11.5 主站教程页

- [ ] `https://wintertool.bond/mcp/` 返回 200，视觉与主站一致；
- [ ] 页面显著展示 MCP Endpoint，并与教程页 URL 明确区分；
- [ ] 至少提供 Claude Code、Claude App、Cursor、opencode、VS Code 的接入说明；
- [ ] 每个命令/地址都有复制按钮，复制内容可直接使用；
- [ ] 中英文切换正常，移动端可用；
- [ ] 首页有明确入口（导航或 CTA）跳到 `/mcp/`；
- [ ] 工具名称、参数与 MCP 服务实际 schema 一致；
- [ ] 包含“只读、无需账号、限流、数据来源/许可”等 FAQ。

---

## 12. 里程碑

| 阶段 | 内容 | 产出 |
|---|---|---|
| M0 | PRD 确认 | 本文档定稿 |
| M1 | 数据层与搜索 | `mcp/src/catalog.js`、单元测试 |
| M2 | MCP HTTP 服务 | `/mcp`、3 个 Tools、Resources、`/healthz` |
| M3 | Docker/nginx 本地联调 | Compose 启动成功，Inspector 通过 |
| M4 | 主站迁移与教程页 | `public/` 发布、`wintertool.bond`、`/mcp/` 上线 |
| M5 | MCP VPS 部署 | `mcp.wintertool.bond` 可访问 |
| M6 | 稳定性补齐 | 限流、日志、健康检查、回滚演练 |
| M7 | CI/CD | GHCR 自动构建，VPS 按 tag 发布 |

---

## 13. 待确认决策

以下为 v1 默认方案，需产品确认：

1. **静态站托管**：已决定迁到本机 VPS，复用现有 nginx；不再以 GitHub Pages 为生产入口。
2. **访问控制**：v1 公网只读、不鉴权；若担心滥用，后续加 API Key 或 OAuth。
3. **预览地址**：使用 `https://wintertool.bond`，通过 `PUBLIC_CATALOG_BASE_URL` 配置。
4. **提示词公开范围**：与静态站一致，完整提示词公开返回。
5. **限流默认值**：每 IP 60 次/分钟，是否调整。
6. **来源与 license**：有 `source_id` 时返回归属信息，是否需要在每个搜索结果中展示。
7. **部署环境**：是否需要额外的 `mcp-staging.wintertool.bond` 预发布域名。
8. **教程页语言**：默认中英双语，是否还需要其他语言。
9. **Cloudflare 代理**：已开启；需配置 Origin Certificate 和 Full (strict)，后续再决定边缘缓存规则。

---

## 14. 主站 MCP 教程页

### 14.1 页面定位

- URL：`https://wintertool.bond/mcp/`
- 面向访问主站的用户，不是 API 文档仓库；
- 目标：让不了解 MCP 的用户在 1 分钟内完成接入；
- 参考 [getdesign.md/mcp](https://getdesign.md/mcp) 的“选工具 → 复制配置 → 提问”结构，但不复制其登录、付费和视频生成流程；
- 我们的差异点：**免费、无需账号、只读、完整提示词、本地预览**。

### 14.2 页面结构

1. **Hero**
   - 标题：把 968 个动效 UI 参考接入你的 AI；
   - 副标题：搜索参考、读取完整提示词、拿到预览地址；
   - 主 CTA：复制 MCP Endpoint `https://mcp.wintertool.bond/mcp`；
   - 次 CTA：查看可用工具 / 示例提问。

2. **一步接入**
   - 工具切换：Claude Code、Claude App、Cursor、opencode、VS Code、ChatGPT、其他；
   - 每个工具展示一条命令或一段配置，带复制按钮；
   - 公共说明：无需账号、只读、远程 HTTP，不需要本地安装 Node；
   - 对不支持远程 MCP 的客户端，给出“升级客户端”或“查看官方文档”的提示。

3. **能做什么**
   - 用自然语言找参考；
   - 读取某张卡片的完整提示词；
   - 按分类、来源、媒体类型筛选；
   - 获取目录统计；
   - 四个真实示例提问。

4. **工具说明**
   - 表格：`search_cards`、`get_card`、`get_catalog_stats`；
   - 每个工具一行说明 + 一个参数示例；
   - 注明只读、分页上限、限流。

5. **FAQ**
   - 免费吗？是否需要账号？
   - 会不会修改目录？
   - 数据多久更新？
   - 返回预览图片还是 URL？
   - 为什么没有结果？
   - 为什么返回 429？
   - 提示词和预览的版权/来源？
   - 如何断开连接？

6. **页脚**
   - 返回目录首页；
   - GitHub / README / LICENSE；
   - MCP Endpoint 状态或 `/healthz` 链接。

### 14.3 内容与实现要求

- 视觉沿用主站的字体、颜色、间距和双语切换；
- 端点和命令使用等宽字体，并提供一键复制；
- 中英文内容同步，不能只做中文；
- 教程页是静态页面，路径 `/mcp/`；不能与 `mcp.wintertool.bond/mcp` 混淆；
- 工具名称、参数和描述应与服务端 schema 保持单一事实来源，避免文档漂移；
- 教程页源文件与 MCP 服务端代码分开放，构建时输出到 `public/mcp/index.html`，避免被 nginx 当作服务端目录的一部分公开；
- 首页导航或首屏增加“接入你的 AI”入口；
- 加基本 SEO/OG 元数据，便于分享；
- 不承诺未实现的能力，例如语义搜索、写入、图片生成。

---

## 15. 示例调用

### 15.1 搜索

```json
{
  "name": "search_cards",
  "arguments": {
    "query": "dark 3D hero",
    "category": "Hero Section",
    "media_kind": "video",
    "limit": 5
  }
}
```

### 15.2 获取单卡

```json
{
  "name": "get_card",
  "arguments": {
    "id": "dreamcore-landing"
  }
}
```

### 15.3 错误示例

```json
{
  "isError": true,
  "content": [
    {
      "type": "text",
      "text": "CARD_NOT_FOUND: no card with id \"unknown-id\". Did you mean: ..."
    }
  ]
}
```
