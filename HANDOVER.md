# MotionSites Reference — 移交文档

| 项目 | 内容 |
|---|---|
| 交接日期 | 2026-12-08 |
| 仓库 | `git@github.com:seventhocean/Winter-MotionSites.git`（分支 `main`） |
| 本机路径 | `/home/Winter-MotionSites` |
| 线上 MCP | `https://mcp.wintertool.bond/mcp` |
| 静态站 | `https://wintertool.bond/`（GitHub Pages） |
| 当前产品文档 | `mcp/PRD.md` v0.3（MotionSites Reference） |
| 当前线上版本 | `/healthz` → `catalog_version: b5c2a72`、`cards: 995` |
| 仓库 HEAD | 以 `git log -1` 为准；最近提交见文末 |

> 交接时工作区应当干净（`git status` 无输出）；如果看到未提交改动，先确认是不是交接当天的修订。
> 线上容器版本比仓库 HEAD 落后若干文档/工具提交，**建议先重新发布一次**，见第 3 节。

---

## 1. 一句话现状

MotionSites 目前由两部分组成：

1. **静态目录**：995 张动效 UI 参考卡，871 图 + 124 视频，每张有本地预览和完整提示词；
2. **MCP 服务**：只读、免登录、Streamable HTTP，已上线，支持搜索、取全文、统计、同义词检索、结构化输出和检索评估门。

产品已完成向 **MotionSites Reference**（面向 AI Agent 的审美参照层）的核心底座切换：全部 995 张卡片（含补齐的 124 张视频 poster）已完成视觉标注并生成 `data/catalog-reference.json`，MCP 服务端已接入硬/软混合属性检索、`match_reasons`、`get_card` 的 `brief`/`full` 双模式与分面统计。

---

## 2. 接手前必须知道的五件事

1. **没有任何密钥在仓库里。** 没有 `.env`；MCP 不需要密钥。视觉标注需要 `VISION_API_KEY` / `VISION_MODEL` / `VISION_API_BASE`，目前未配置。
2. **线上版本落后于仓库。** 线上是 `b5c2a72`，仓库 HEAD 之后只加了 PRD、标注工具和文档，运行时行为没有变化；但为了版本可追溯，先跑一次 `./scripts/release-mcp.sh`。
3. **`public/` 是旧的。** 手动部署静态站前必须重新跑 `node scripts/build.js && node scripts/stage-public.js`；Pages CI 会在 push 时自动重建。
4. **数据是构建产物，不要手改。** 手改 `index.html`、`data/catalog-*.json`、`data/catalog-text/*` 会在下次构建被覆盖。
5. **检索改动必须先跑评估。** `cd mcp && npm run eval -- --check` 会对照 `mcp/eval/baseline.json`；发布脚本已把它作为门禁。

---

## 3. 建议的前三步（交接当天）

### 第一步：重新发布，消除版本漂移

```bash
cd /home/Winter-MotionSites
./scripts/release-mcp.sh
curl -s http://127.0.0.1:13000/healthz
```

期望：`cards: 995`，`catalog_version` 等于当前 `git rev-parse --short HEAD`。
脚本会依次执行：构建数据 → 审计 → MCP 测试 → 检索评估门 → 重建镜像 → 启动容器 → 校验 `/healthz`。

### 第二步：配置视觉模型并跑 30 张 pilot

```bash
cd mcp
export VISION_API_KEY=...
export VISION_MODEL=...
export VISION_API_BASE=https://.../v1   # OpenAI 兼容端点
npm run annotate -- --limit 30 --stratified --dry-run  # 分层抽样预览计划与预抽取信号，不调用模型
npm run annotate -- --limit 30 --stratified            # 生成 data/catalog-reference.json
npm run annotate -- --check                            # 校验已生成的标注
```

pilot 通过 `--stratified` 覆盖 hero / landing / component / mobile / product-page / editorial / deck。完成后人工校对 schema、配色、字体和双语摘要，再决定是否全量 995 张（已补齐全部 124 张视频 poster）。

### 第三步：确认三个产品决策

- 标注输出用英文 canonical + 中文摘要，还是中英双份字段；
- deck 只标现有卡片，还是新增 HTML deck 卡片与多页预览；
- 工具改名（`search_references` / `get_reference`）在 pilot 后立即执行，还是等属性检索稳定。

---

## 4. 系统拓扑

```text
wintertool.bond / www
   │
   ▼
GitHub Pages（静态目录 + /mcp/ 教程）
   └── 预览/缩略图：https://wintertool.bond/assets/...

mcp.wintertool.bond
   │
   ▼
Cloudflare（代理）
   │
   ▼
宿主机 nginx（80/443）── proxy_pass → 127.0.0.1:13000
                                      │
                                      ▼
                          MCP 容器（内部 3000，只读根文件系统）
                            └── data/（镜像内）
```

| 组件 | 位置/端口 | 备注 |
|---|---|---|
| MCP 容器 | `motionsites-mcp-1`，宿主 `127.0.0.1:13000` | `docker compose` 项目名 `motionsites` |
| 容器内端口 | `3000` | 宿主 3000 已被 `flec_blog` 占用 |
| nginx 配置 | `deploy/nginx-mcp.conf` | 证书 `/etc/nginx/ssl/wintertool.bond.pem` |
| 证书 | 自签，Cloudflare Full | 到期 2029-03-08 |
| Pages workflow | `.github/workflows/pages.yml` | push `main` 自动构建 `public/` |
| 静态产物 | `public/`（gitignored） | 不要上传仓库根目录 |

---

## 5. 当前状态

### 5.1 已完成

| 能力 | 证据 |
|---|---|
| 995 张卡、完整正文、本地预览 | `data/catalog-lite.json`；`node scripts/audit-catalog.js` |
| 静态站（三种视图、搜索、MCP 教程页） | `index.html` + `ms_script.js` + `site/mcp/index.html` |
| MCP 3 工具 + 2 Resources | `mcp/src/server-factory.js` |
| `outputSchema` + `structuredContent` | 线上 `tools/list` |
| 缩略图、宽高、动画标志、`resource_link` | 搜索/详情返回 |
| 错误码 + did-you-mean + 限流 | `CARD_NOT_FOUND`、`_meta`、429 |
| 分类/类型归一化 | `scripts/lib/category-utils.js`，60 分类 / 31 类型 |
| details 合并（作者/标签/时间/来源） | `mcp/src/catalog.js` |
| 同义词/概念检索 | 概念间 AND、同义词 OR、可选修饰词 |
| 检索评估 | 72 用例，`mcp/eval/`，baseline + `--check` |
| 发布校验 | `scripts/release-mcp.sh` |
| Reference schema + 标注脚本 | `mcp/annotation/`，未跑批 |

### 5.2 实测基线

| 指标 | 数值 |
|---|---|
| 卡片 | 995（871 图 / 124 视频；515 / 480） |
| 空描述 | 80 |
| 有标签 | 672 |
| 有作者/行业 | 125 |
| poster / 缩略图 | 124 / 995（视频 poster 100% 补齐） |
| 可标注静帧 | 995（全部 995 张卡均可标注；23 张动图 WebP 发图前自动抽首帧转 PNG） |
| details 覆盖 | 317（253 有创建时间，93 有来源 URL） |
| 检索 recall@10 | 0.879（中文 0.869 / 英文 0.846 / 过滤 1.000） |
| 检索 nDCG@10 | 0.884 |
| 检索 precision@10 | 0.687 |
| 检索 p95 | 83 ms（进程内，186 次采样） |
| 测试 | MCP 34，根仓库 43 |
| 媒体体积 | `assets/` 约 153 MB，`data/` 约 22 MB |

### 5.3 未完成

| 事项 | 状态 |
|---|---|
| 视觉标注 pilot / 全量 | 已完成（995 / 995，0 invalid，模型 `opencode-go/deepseek-v4.1-flash`） |
| `data/catalog-reference.json` | 已生成（4.28 MB，995 张，已接入 `catalog.js` 与 `mcp/Dockerfile`） |
| 属性检索 / brief 模式 | 已上线（`search_references` 硬过滤+软加权+`match_reasons`；`get_reference` 默认 `brief`，支持 `full`） |
| 工具改名 + `compose_moodboard` | 已完成（4 个工具：`search_references` / `get_reference` / `compose_moodboard` / `get_catalog_stats`，服务端名 `motionsites-reference`） |
| 工具级指标、告警 | 未实现 |
| ToS / 隐私 / 下架流程 | 未建立 |
| MCP CI（GHCR + SHA tag） | 未建立，当前手工发布 |
| 100 张视频 poster | 已通过 `scripts/generate-video-posters.js` 补齐（124/124，缩略图 995/995） |
| 双语摘要 | Schema 已加入 `summary_zh`，随同批视觉标注一次生成 |
| 品牌改名落地 | 仅 PRD/标注使用 Reference，站点与 README 仍是 MotionSites Prompts |
| 教程页同步新工具/字段 | 已同步 `site/mcp/index.html`（4 工具、属性参数、brief/full 与 moodboard） |

---

## 6. 代码地图

```text
.
├── index.html                 生成的静态页，勿手改
├── ms_template.html           页面壳 + CSS
├── ms_script.js               前端逻辑（视图、搜索、路由、⌘K）
├── data/
│   ├── ms_prompts_merged.json     源元数据
│   ├── ms_prompts_with_text.json  源正文
│   ├── catalog-lite.json          生成：计数
│   ├── catalog-meta.json          生成：卡片元数据
│   ├── catalog-media.json         生成：尺寸/动画/缩略图
│   ├── catalog-text-index.json    生成：正文索引
│   ├── catalog-text/              生成：每卡一个 .txt
│   ├── catalog-details.json       317 条补充字段（作者/来源/时间）
│   └── catalog_sources.json       允许的社区 source_id + license
├── assets/
│   ├── previews/              主站预览（webp/mp4）
│   ├── community/             社区预览
│   ├── thumbs/                240×150 缩略图（895）
│   └── fonts/                 自托管字体
├── scripts/
│   ├── build.js               生成 data/* + index.html
│   ├── audit-catalog.js       计数/正文/资产/孤儿检查
│   ├── verify-assets.js       存在性/大小/魔数
│   ├── stage-public.js        组装 public/（Pages 产物）
│   ├── release-mcp.sh         构建 + 测试 + 评估 + 发布 + 校验
│   ├── build_thumbs.py        可选：重生成缩略图（Pillow）
│   └── lib/                   构建/分类/导入工具
├── mcp/
│   ├── src/catalog.js         数据层 + 概念检索 + 归属
│   ├── src/server-factory.js  工具/资源 schema 与处理
│   ├── src/server.js          HTTP 入口、限流、CORS、日志
│   ├── test/                  单元 + 进程内 SDK 测试
│   ├── eval/                  72 条检索用例 + 指标 + baseline
│   ├── annotation/            Reference schema / prompt / 批标注 / 校验
│   ├── package.json           Node 20+，独立依赖
│   ├── Dockerfile             镜像只含 data/ + src/
│   └── PRD.md                 v0.3 产品方案
├── site/mcp/index.html        手写 MCP 教程页
├── deploy/                    运行手册、nginx、Pages 迁移
├── public/                    生成产物（gitignored）
├── AGENTS.md                  给编码 Agent 的项目规则
└── HANDOVER.md                本文件
```

---

## 7. 常用命令

### 静态站

```bash
cd /home/Winter-MotionSites
node scripts/build.js
node scripts/audit-catalog.js
node scripts/verify-assets.js
node --test scripts/tests/*.test.js
node scripts/stage-public.js          # 组装 public/，必须在 build 之后

python3 -m http.server 8000 --directory public   # 本地预览
```

顺序要求：`build.js` → `verify-assets.js` / 根测试 / `stage-public.js`。`file://` 打开会因 `fetch()` 受限而失败。

### MCP

```bash
cd mcp
npm ci
npm test
npm run eval
npm run eval -- --check               # 对照 baseline
npm run annotate -- --limit 5 --dry-run
PORT=3100 npm start                   # 本地调试，避开 3000
```

### 发布

```bash
cd /home/Winter-MotionSites
./scripts/release-mcp.sh              # 推荐
# 可选：--skip-build / --skip-tests
```

脚本会用 `git rev-parse --short HEAD` 作为 `CATALOG_VERSION`（未提交时加 `-dirty`），并校验 `/healthz` 的 `cards` 与 `catalog_version`。

---

## 8. 数据规则（最容易踩坑）

- **源数据**：`data/ms_prompts_merged.json`、`data/ms_prompts_with_text.json`、`data/catalog_sources.json`；
- **生成物**：`index.html`、`data/catalog-{lite,meta,media,text-index}.json`、`data/catalog-text/*`、`data/*.json.gz`；将来还有 `data/catalog-reference.json`。这些都不要手改。
- 卡片 = 两条同 `id` 的记录（元数据 + 正文）+ `assets/` 里的一张预览。
- 新增卡片：加预览 → 加元数据 → 加正文 → `build.js` → `audit-catalog.js` → `verify-assets.js` → 根测试 → 提交生成物。
- `BUILD_STAMP` 三处同步：`scripts/build.js`、`ms_script.js` 的 `fetchJSON` 与 `loadPromptText`；改前端后必须一起 bump，否则浏览器缓存旧 JS/数据。
- `.gitignore` 里的本地静态服务器规则必须写成 `/server.js`。裸 `server.js` 会匹配 `mcp/src/server.js`，把它挡在 Git 之外，导致新克隆执行 `npm start` 或 Docker 构建时直接失败。`scripts/tests/repo-integrity.test.js` 和 `release-mcp.sh` 会拦截这个回归。
- `data/catalog-details.json` 不由 `build.js` 生成，由 `scripts/cleanup-cards.js` 维护，客户端按需读取。
- 缩略图由 `scripts/build_thumbs.py`（Pillow）生成，是提交资产；加卡后需要重跑并提交。
- `assets/` 约 153 MB，Pages 上限约 1 GB / 100 GB 月流量；视频是主要流量。

---

## 9. MCP 服务细节

- 端点：`POST/GET /mcp`；`GET /healthz`；`GET /` 返回服务信息。
- 工具：`search_references`、`get_reference`、`compose_moodboard`、`get_catalog_stats`；资源：`motionsites://catalog/summary`、模板 `motionsites://cards/{id}`。
- 检索：概念间 AND、同义词组内 OR、通用修饰词只参与排序；未知中文词退化为二元组。
- 输出：`structuredContent` + 文本 JSON + `resource_link`（缩略图/预览/poster）。
- 错误：`CARD_NOT_FOUND` + 建议；`INVALID_ARGUMENT`；HTTP 429 `RATE_LIMITED`。
- 限流：60 次/分钟/IP，内存桶，**重启即清零**；CORS 默认 `*`；请求体上限 64 KB。
- 环境变量：见 `docker-compose.yml`；关键是 `CATALOG_VERSION`、`PUBLIC_CATALOG_BASE_URL`、`MCP_ALLOWED_HOSTS`。
- 容器：只读根文件系统、非 root、512 MB / 1 CPU、`cap_drop: ALL`；数据打进镜像，重启不需要挂载。

### 9.1 检索评估

- 用例：`mcp/eval/cases.js`，分 `zh` / `en` / `filter`；
- 运行：`npm run eval`；机器可读：`--json`；建基线：`--write-baseline`；
- 门禁：`--check` 与 `mcp/eval/baseline.json` 比较，recall 或 nDCG 下降超过 0.02 即失败；
- 修改检索、同义词或分类后，必须跑评估并更新基线（如果提升）。

### 9.2 Reference 标注（进行中）

- Schema：`mcp/annotation/reference.schema.json`（英文 `summary` + 中文 `summary_zh`、配色、字体、布局、媒体、动效、内容、deck、craft、置信度）；
- Prompt：`mcp/annotation/prompt.md`（v2：结合全文预抽取 + 像素主色采样 + 受控词表，只写可见或已声明内容，字体/色值不臆造）；
- 预抽取与像素采样：`mcp/annotation/extract.js`（全文抽取 `declared_hexes`/`declared_fonts`/`declared_motion`、ffmpeg 像素级主色采样、动图 WebP 首帧转 PNG、分层抽样 `--stratified`、词表归一化）；
- 运行器：`mcp/annotation/annotate.js`（支持 `--concurrency`、`--stratified`、原子落盘、进程级 `json_schema` 降级缓存、1 次校验自修复重试、token 用量汇总）；
- 校验器：`mcp/annotation/validate.js`（无依赖，测试覆盖）；
- 输出：`data/catalog-reference.json`（已生成，995/995，0 invalid，已纳入 `mcp/Dockerfile` COPY 并在 `catalog.js` 加载）。

---

## 10. 部署与回滚

### 10.1 静态站

- push `main` → `.github/workflows/pages.yml` 构建 `public/` 并部署；
- 只上传 `public/`，不会暴露 `mcp/` 源码、PRD、deploy；
- 自定义域 `wintertool.bond`，CNAME 已提交，HTTPS 由 Pages 管理。

### 10.2 MCP

```bash
# 发布
CATALOG_VERSION=$(git rev-parse --short HEAD) docker compose up -d --build mcp
curl -fsS http://127.0.0.1:13000/healthz
```

- 当前镜像 tag 是本地 `motionsites-prompts-mcp:local`，**没有 GHCR 和按 SHA 的镜像历史**；
- 因此“回滚”目前是 `git checkout <旧提交>` 后重新构建并发布，不是切换 tag；
- nginx 只反代 `127.0.0.1:13000`，不要启动 Caddy 或占用 80/443；
- Cloudflare 当前是 Full（自签源站证书），换 Origin Certificate 后可升 Full (strict)。

---

## 11. 已知问题 / 风险

| 风险 | 说明 | 建议 |
|---|---|---|
| 线上版本落后 | `b5c2a72` vs 仓库 HEAD | 先跑 `release-mcp.sh` |
| `public/` 过期 | 手动部署会发布旧页面 | 先 `build.js` + `stage-public.js` |
| 品牌未统一 | 站点/README 仍是 MotionSites Prompts，PRD 已是 Reference | 定改名范围后一次性改 |
| 教程页旧 | `site/mcp/index.html` 只列部分参数，未提新字段/错误码 | P0 文档契约 |
| 无指标/告警 | 无法证明 99.5%，线上问题靠反馈 | P0 可观测性 |
| 无 MCP CI | 发布靠手工，曾发生数据漂移 | P0 CI + SHA tag |
| 无 ToS/隐私/下架 | 480 条社区内容公开再分发 | P0 合规 |
| 80 条空描述 | 文本检索与标注缺线索 | 标注时用正文兜底，后续补描述 |
| 100 张视频无 poster | 无法进入视觉参考 | P1 补图 |
| 标注未跑 | Reference 尚无数据 | 配置模型后 pilot |
| 限流内存态 | 重启清零，多实例不共享 | 单实例可接受，扩容前改 |
| 单 VPS | 无冗余 | 99.5% 目标下的已知风险 |
| `CHANGELOG.md` 未覆盖 MCP 改动 | 最近 6 个提交未写 changelog | 下次发布补 |
| 测试含数据快照 | 少数断言依赖当前数据 | 已有不变量测试，新增时避免写死计数 |

---

## 12. 交接验收清单

接手后按顺序执行，全部通过即视为交接完成：

```bash
cd /home/Winter-MotionSites
git status                              # 应为 clean
node scripts/build.js                  # 应输出 Records=995 ... OK invariants
node scripts/audit-catalog.js           # missingBodies=0
node scripts/verify-assets.js           # ASSETS OK
node --test scripts/tests/*.test.js     # 43 pass / 0 fail

cd mcp
npm test                                # 32 pass / 0 fail
npm run eval                            # recall 0.879 / nDCG 0.884（允许小幅波动）
npm run eval -- --check                 # within baseline tolerance
npm run annotate -- --limit 30 --stratified --dry-run # candidates 995, skipped 0

cd ..
./scripts/release-mcp.sh                # 成功并打印 ok: MCP is serving 995 cards
curl -s http://127.0.0.1:13000/healthz  # cards=995, version=当前 HEAD
```

还需要人工确认：

- [ ] 拥有 GitHub 仓库、VPS SSH、Cloudflare、域名管理权限；
- [ ] `git ls-files mcp/src` 包含 `catalog.js`、`server-factory.js`、`server.js` 三个文件；
- [ ] 知道视觉模型 endpoint/model/密钥的存放位置（不在仓库里）；
- [ ] 明确 `wintertool.bond` / `mcp.wintertool.bond` 的续费与证书到期时间（2029-03-08）；
- [ ] 确认谁负责下架请求与社区内容投诉；
- [ ] 确认是否继续使用当前 VPS（单点）以及预算。

---

## 13. 近期提交

| 提交 | 内容 |
|---|---|
| `ce62b07` | Reference schema、视觉标注 prompt/批标注/校验器；PRD v0.3 |
| `822d85c` | PRD v0.2：重排 P0 到可观测性/合规/CI/文档 |
| `b5c2a72` | 同义词概念检索 + 72 条评估集 + 发布评估门 |
| `6af0fec` | 分类/类型归一化 + details 合并 |
| `c8dd517` | `outputSchema`/`structuredContent`、媒体元数据、错误码、resource_link |
| `0cd592a` | 发布脚本 + 不变量测试 |
| `5ca487f` | 首页文案/放映室/目录条改版 |
| `79c7556` | 补 27 张 MotionSites 卡（968 → 995） |

> 交接前修复：`.gitignore` 曾用裸 `server.js` 隐藏 `mcp/src/server.js`；现已改为 `/server.js`，
> 并把入口文件纳入 Git，同时加入 `repo-integrity` 测试与发布脚本的 tracked-file 检查。

---

## 14. 文档索引

- 产品与优先级：`mcp/PRD.md`（v0.3）
- Agent 工作规则：`AGENTS.md`
- 部署手册：`deploy/README.md`、`deploy/github-pages.md`
- 检索评估：`mcp/eval/cases.js`、`mcp/eval/baseline.json`
- 标注规范：`mcp/annotation/prompt.md`、`mcp/annotation/reference.schema.json`
- 站点教程：`site/mcp/index.html`
- 变更记录：`CHANGELOG.md`（尚未覆盖最近 MCP 提交）
- 本文件：`HANDOVER.md`

---

## 15. 开放决策（交接后需产品确认）

1. 视觉模型供应商与数据政策（是否用于训练、保留周期、区域）；
2. 标注语言：英文 canonical + 中文摘要，还是双语字段；
3. deck 数据来源：只标现有卡片，还是新增 HTML deck 与多页预览；
4. 工具改名时机与旧名保留周期；
5. 人工校对预算（pilot 全量、正式批次 10%）；
6. section/component 切图方式（模型边界 / 启发式 / 人工小批）；
7. 是否引入构建期向量重排（需评估集证明收益）；
8. 商业路径、认证/配额、REST API 的优先级。

---

## 16. 维护约定

- 数据、生成物、schema、评估基线都进 git；不要只留在 VPS；
- 改检索/同义词/分类 → 必须跑 `npm run eval -- --check`；
- 改数据 → 必须跑 `build.js` + `audit-catalog.js` + 根测试，并提交生成物；
- 改 MCP 运行时代码 → 必须跑 `release-mcp.sh`，确认 `/healthz` 的版本与卡片数；
- 改 `ms_script.js` / 数据版本 → 同步 bump `BUILD_STAMP` 三处；
- 新增卡片 → 附预览、正文、缩略图，并确认 `audit` 的 `missingBodies=0`。
