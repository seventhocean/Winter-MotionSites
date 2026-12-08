# MotionSites MCP Server — PRD

| 项目 | 内容 |
|---|---|
| 文档状态 | Draft v0.1，待确认 |
| 日期 | 2026-12-04 |
| 服务域名 | `mcp.wintertool.bond` |
| MCP Endpoint | `https://mcp.wintertool.bond/mcp` |
| 代码位置 | `mcp/`（已实现；Pages 产物不包含服务端源码） |
| 部署方式 | GitHub Pages（静态站）+ 4C8G VPS + Docker Compose + nginx（MCP） |
| 数据来源 | 本仓库 `data/` 下已提交的目录数据 |

---

## 1. 背景与问题

MotionSites Prompts 目前是一个静态目录，包含 **995 张**动效 UI 提示词卡片，每张卡片都有：

- 元数据：标题、描述、分类、类型、来源、媒体类型、预览路径
- 完整提示词正文：平均约 9,300 字符，最长约 77,700 字符
- 本地预览：871 张图片 + 124 个视频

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
- 统一品牌域名：主站使用 `https://wintertool.bond`（GitHub Pages），MCP 使用 `https://mcp.wintertool.bond/mcp`（VPS）。
- 主站提供 MCP 使用教程：`https://wintertool.bond/mcp/`，由 Pages workflow 构建到 `public/mcp/`。
- 静态站与 MCP 分离故障域：静态站走 GitHub CDN，MCP 走 VPS 25 Mbps。

### 2.2 成功指标

| 指标 | 目标 |
|---|---|
| 服务可用性 | 月度目标 99.5%（单 VPS，尽力而为） |
| `search_cards` 服务端 p95 | < 300 ms |
| `get_card` 服务端 p95 | < 200 ms |
| 工具调用错误率 | < 1%（不含客户端参数错误） |
| 数据一致性 | 995 张卡片全部可检索，提示词全部可取 |
| 部署回滚时间 | < 5 分钟 |
| 客户端兼容 | MCP Inspector + 至少 2 个真实客户端通过 |

---

## 3. 非目标

v1 明确不做：

- 不提供写入、审核、收藏、评论、账号体系；
- 不生成新提示词、不调用图片/视频生成模型；
- MCP 不托管预览媒体，不通过 MCP 传输图片/视频二进制；媒体由 GitHub Pages 提供；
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
- MCP 子域由 nginx 终止源站 TLS；主站由 GitHub Pages 提供 TLS；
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
  "total": 995,
  "complete": 995,
  "images": 871,
  "videos": 124,
  "concepts": 0,
  "motionsites": 515,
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
- 不返回 995 条卡片明细。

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
- `resources/list` 不枚举 995 张卡片，只返回摘要资源；单卡通过 Template 或 `resources/read` 访问。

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
| `data/catalog-meta.json` | 卡片元数据，995 条 |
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
- 995 条数据线性扫描即可，不需要数据库、Redis 或向量索引；
- 文本归一化：NFKC + 小写 + 合并空白；
- 中文按子串匹配，英文按词/子串匹配；
- 查询按概念拆分：同义词组内 OR、概念间 AND（深色/暗色/dark 等价，页脚/footer 等价）；
  品牌、页面、设计这类通用修饰词只参与排序，不过滤结果；
- 检索回归用 `mcp/eval/cases.js` + `cd mcp && npm run eval`（recall@10 / nDCG@10）；
  `npm run eval -- --check` 会对照 `mcp/eval/baseline.json`，下降超过 0.02 即失败；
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
wintertool.bond / www
   │
   ▼
GitHub Pages（静态站 + /mcp/ 教程）
   └── 预览 URL → https://wintertool.bond/assets/...

mcp.wintertool.bond
   │
   ▼
Cloudflare（代理）
   │
   ▼
宿主机 nginx（80/443）
   └── proxy_pass → 127.0.0.1:13000
                         │
                         ▼
                  MCP 容器（内部 3000）
                         └── data/（镜像内只读）
```

### 9.2 域名与 TLS

| 域名/路径 | 指向 | 用途 |
|---|---|---|
| `wintertool.bond` | GitHub Pages | 主站目录 |
| `www.wintertool.bond` | 301 → apex | 统一入口 |
| `wintertool.bond/mcp/` | GitHub Pages → `public/mcp/` | MCP 使用教程 |
| `mcp.wintertool.bond` | VPS nginx → `127.0.0.1:13000` | MCP Endpoint |

- `wintertool.bond` 与 `www` 使用 GitHub Pages 的 A/AAAA 或 CNAME 记录；Cloudflare 先用 **DNS only**，避免干扰 Pages 的域名校验与证书；
- `mcp.wintertool.bond` 指向当前 VPS，Cloudflare 代理保持开启；
- 当前 VPS 使用 `mcp.wintertool.bond` 的自签证书，Cloudflare SSL/TLS 模式为 **Full**（证书有效期至 2029-03-08）；
- 如果改用 Cloudflare Origin Certificate，可将模式提升为 **Full (strict)**；
- VPS nginx 只暴露 `mcp` 子域，不再提供主站静态文件；
- 如果 Cloudflare 返回 525/526，检查源站证书和 SSL/TLS 模式是否匹配。

注意：`wintertool.bond/mcp/` 是给人看的教程页，`mcp.wintertool.bond/mcp` 才是 MCP Endpoint，页面中必须显著区分。

### 9.3 Docker 镜像

- MCP 镜像包含 Node 运行时、MCP 代码、`data/`；
- **不包含** `assets/`，预览媒体由 GitHub Pages 提供；
- `.dockerignore` 排除 `.git`、`assets`、`scripts/tests`、`deploy`、`archive`、`sources`；
- 数据打进镜像，镜像 tag 使用 git commit SHA，保证代码和数据一起回滚；
- 生产环境不使用 `latest`；
- 静态站不打进 MCP 镜像，由 GitHub Pages 从 `public/` 产物提供。

### 9.4 Compose 服务

- `mcp`：内部 `3000`，映射到宿主机 `127.0.0.1:13000`，`restart: unless-stopped`，healthcheck，日志轮转；
- nginx 在宿主机上运行，只负责 `mcp.wintertool.bond` 反向代理，不服务静态站；
- 可选加固：非 root、只读根文件系统、`tmpfs /tmp`、`cap_drop: ALL`、`no-new-privileges`；
- 资源限制建议：`mem_limit: 512m`、`cpus: 1.0`；
- 不挂载 Docker socket。

### 9.5 部署流程

**静态站：GitHub Pages**

1. 合并/推送到 `main`；
2. `.github/workflows/pages.yml` 执行 `node scripts/build.js` 和 `node scripts/stage-public.js`；
3. 只上传 `public/`（`index.html`、`ms_script.js`、`data/`、`assets/`、`mcp/` 教程、`CNAME`）到 Pages；
4. 在 GitHub Pages 设置 `https://wintertool.bond` 并启用 HTTPS。

**MCP：VPS**

1. 构建并推送 MCP 镜像到 GHCR，tag 为 `sha-<full-sha>`；
2. VPS 执行 `docker compose pull mcp && docker compose up -d mcp`；
3. `nginx -t && systemctl reload nginx`（仅 `mcp.wintertool.bond`）；
4. 外部健康检查访问 `/healthz`；
5. 回滚时把 `MCP_IMAGE` 切回上一个 SHA，再 `up -d`。

完整 Cloudflare/GitHub 操作顺序见 `deploy/github-pages.md`。不要在 VPS 上启动静态站 nginx server block；Pages 是唯一静态入口。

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

**已选择：静态站由 GitHub Pages 托管，MCP 留在当前 VPS。**

理由：

- 静态站和 124 MB 媒体走 GitHub 的 CDN，不消耗 VPS 25 Mbps；
- 主站与 MCP 分离故障域；
- 当前 VPS 只承担轻量 MCP API，资源压力更小；
- Pages workflow 只上传 `public/` 产物，不会暴露 `mcp/` 源码和 PRD。

必须遵守的约束：

- `.github/workflows/pages.yml` 必须构建 `public/`，不能上传仓库根目录；
- `public/` 包含 `index.html`、`ms_script.js`、`data/`、`assets/`、`mcp/` 教程和 `CNAME`；
- VPS nginx 在切换后只保留 `mcp.wintertool.bond` 反向代理，不再服务静态站；
- GitHub Pages 有约 1 GB 站点大小限制和 100 GB/月软带宽限制，当前 134 MB 产物在限制内；
- 实现完成后同步更新 `AGENTS.md`、`README.md` 的部署说明。

### 9.9 带宽与媒体策略

当前 `assets/` 约 **124 MB**：

- 图片约 **36 MB**，866 个 webp，平均约 40 KB，最大约 310 KB；
- 视频约 **86 MB**，124 个 mp4，平均约 690 KB，最大约 8.7 MB；
- 超过 1 MB 的文件 25 个，超过 5 MB 的 7 个。

静态站迁到 GitHub Pages 后，媒体不再经过 VPS 的 25 Mbps；MCP 只返回 JSON 和绝对 URL，API 流量很小。

限制和后续优化：

- GitHub Pages 约 **1 GB 站点大小**、**100 GB/月软带宽**；当前产物约 134 MB；
- 视频是主要流量来源；如果后续视频流量接近限制，可把视频迁到 Cloudflare R2（不计 egress）或使用独立媒体域名；
- 列表页可继续优化为 poster-first，视频在 hover/点击后加载，减少首次流量；
- 不需要再为静态站配置 VPS 带宽或 nginx 缓存。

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
- [ ] `get_catalog_stats` 返回 995 / 871 / 124 / 515 / 480，与 `catalog-lite.json` 一致；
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

1. **静态站托管**：已决定使用 GitHub Pages；当前 VPS 只保留 MCP 反向代理。
2. **访问控制**：v1 公网只读、不鉴权；若担心滥用，后续加 API Key 或 OAuth。
3. **预览地址**：使用 `https://wintertool.bond`，通过 `PUBLIC_CATALOG_BASE_URL` 配置。
4. **提示词公开范围**：与静态站一致，完整提示词公开返回。
5. **限流默认值**：每 IP 60 次/分钟，是否调整。
6. **来源与 license**：有 `source_id` 时返回归属信息，是否需要在每个搜索结果中展示。
7. **部署环境**：是否需要额外的 `mcp-staging.wintertool.bond` 预发布域名。
8. **教程页语言**：默认中英双语，是否还需要其他语言。
9. **Cloudflare 代理**：已开启；MCP 源站当前使用自签证书 + Full，证书 2029-03-08 到期；后续可换 Origin Certificate 并升级 Full (strict)。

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
   - 标题：把 995 个动效 UI 参考接入你的 AI；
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
- 教程页源文件与 MCP 服务端代码分开放，构建时输出到 `public/mcp/index.html`，Pages workflow 只上传 `public/`，不会公开服务端源码；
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
