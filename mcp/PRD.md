# MotionSites Reference — PRD

| 项目 | 内容 |
|---|---|
| 产品名 | **MotionSites Reference** |
| 文档状态 | v0.3 现行方案（定位重写：从提示词目录到 Agent 的审美参照层） |
| 更新日期 | 2026-12-08 |
| 服务域名 | `mcp.wintertool.bond`（不变） |
| MCP Endpoint | `https://mcp.wintertool.bond/mcp` |
| 代码位置 | `mcp/`（服务端、评估、标注管线） |
| 部署 | 静态站 GitHub Pages + VPS Docker Compose + nginx（MCP） |
| 数据 | 995 张卡片；995 张可标注静帧（124 视频 poster 100% 覆盖）；标注产物 `data/catalog-reference.json` |

---

## 0. 定位转变

v0.2 把产品描述为「动效 UI 提示词目录」。这个描述低估了它，也误导了路线：

- 995 张卡里 **871 张是静态图、只有 124 个视频**，「动效」描述的是网站气质，不是卡片形态；
- Agent 写页面时缺的不是「一段提示词」，而是**审美判断**：配色、字体、布局、密度、动效强度、适用场景；
- 只给截图和长正文，模型仍要靠自己的品味猜设计意图，参考没有真正「落地」。

**MotionSites Reference 的定位：给 AI Agent 用的审美参照层。** 把「好看」拆成可检索、可比较、可引用的设计决策，让 Agent 在写网页、移动端界面、组件和 HTML 演示页之前，先拿到有依据的参照。

它不会让弱模型变强，但会把瓶颈从**模型品味**转移到**参考质量 + 检索质量**——这两件事是产品能控制、能积累的。

### 0.1 三层价值

| 层 | 内容 | 作用 |
|---|---|---|
| 视觉参考 | 截图/视频/缩略图 | 让 Agent 和用户看到目标 |
| 设计判断 | 配色、字体、布局、密度、动效、气质、取舍 | 让「好看」可检索、可解释 |
| 可执行产物 | design brief + 完整提示词 | 让参考直接进入生成流程 |

v1 只有第一层和第三层；v0.3 的核心工作是补齐第二层。

---

## 1. 产品定义

**一句话：** MotionSites Reference 是 AI Agent 的审美参照库——用自然语言或设计属性检索真实页面、组件和演示页，返回可解释的设计判断与可执行提示词。

**覆盖范围（全部）**

| surface | kind | 示例 |
|---|---|---|
| web | page / section | 落地页、Hero、定价、页脚 |
| mobile | page / flow | App 首页、引导流程、登录 |
| component | component | 按钮、导航、卡片、表单、图表 |
| deck | slide / deck | HTML 版 PPT：封面、议程、内容页、数据页、结尾 |

**HTML 演示页是重点场景。** 越来越多人不再用 `.pptx`，而是用 HTML 做演示；这类页面对「版式、组件、排版层级」的要求比普通落地页更高。Reference 要把 slide 当作一等公民：识别 `slide_type`、比例、信息密度、模板一致性，并支持按「封面/数据页/结尾」检索。

**不是：**

- 不是提示词生成器，不生成图片/视频；
- 不是设计托管平台，不代理媒体二进制；
- 不是写入型 CMS，不做收藏、评论、投稿后台（v0.3 范围内）。

---

## 2. 用户与场景

### 2.1 用户

- **设计师**：找参考、看设计判断、复制提示词；
- **开发者**：在 Cursor / Claude Code 里让 Agent 选参考并改造页面；
- **做 HTML 演示的人**：需要高质量 slide 版式，而不是套模板；
- **Agent 开发者**：把 Reference 作为设计 grounding 数据源接入产品。

### 2.2 核心场景

1. 「做一个深色、克制的金融科技落地页」→ 按气质 + 行业检索 → 拿到 3 个方向。
2. 「咖啡品牌移动端会员页」→ 跨语言检索 → `coffee-rewards` + 配色/字体/布局判断。
3. 「HTML 路演的封面页，要像咨询公司但不要无聊」→ 检索 `kind=slide, slide_type=title, mood=editorial, surface=deck`。
4. 「这张卡为什么好看？哪些地方不能改？」→ `get_reference` brief 模式。
5. 「给我 3 个风格不同但都适合 SaaS 定价页的方向」→ `compose_moodboard`。
6. 「这张卡的具体视觉要求是什么」→ `get_reference mode=full` 取完整提示词。
7. 「目录里有哪些气质/行业/版式」→ 统计与 facets。

---

## 3. 现状盘点（2026-12-08）

### 3.1 已上线

| 能力 | 状态 |
|---|---|
| Streamable HTTP MCP、3 个工具、Resources | 已上线 |
| `outputSchema` + `structuredContent` | 已上线 |
| 缩略图、尺寸、动画标志、`resource_link` | 已上线 |
| 错误码 + did-you-mean、限流 | 已上线 |
| 分类/类型归一化、details 合并 | 已上线 |
| 同义词/概念检索 | 已上线 |
| 检索评估（72 用例）+ 发布校验 | 已上线 |
| Reference Schema、视觉标注 prompt、批量标注脚本 | 本轮新增，未跑批 |

### 3.2 数据现状

| 指标 | 数值 |
|---|---|
| 卡片 | 995（871 图 / 124 视频；515 MotionSites / 480 社区） |
| 可标注静帧 | 995（124 张视频 poster 与 995 张缩略图已 100% 补齐；23 张动图 WebP 标注前自动抽首帧转 PNG） |
| 空描述 | 80 |
| 有标签 | 672 |
| 有作者/行业 | 125 |
| 缩略图 | 995 |
| details 覆盖 | 317（253 有创建时间，93 有来源 URL） |

### 3.3 实测基线

| 指标 | 当前 |
|---|---|
| 文本检索 recall@10 | 0.879 |
| 文本检索 nDCG@10 | 0.884 |
| precision@10 | 0.687 |
| 检索 p95 | 83 ms（进程内） |
| MCP 测试 / 根测试 | 27 / 41 |

属性检索与审美相关性尚未测量；这是 v0.3 要建立的新基线。

### 3.4 核心缺口

| 缺口 | 影响 |
|---|---|
| 没有结构化审美字段 | Agent 只能拿长正文，仍靠猜 |
| 没有 slide 语义 | HTML PPT 场景无法检索封面/数据页/结尾 |
| 没有「为什么成立」 | 参考无法解释，生成时容易照抄表面 |
| 没有属性检索 | 「高级但温暖」这类 brief 搜不准 |
| 正文过长 | 7k 中位、78k 最大，挤占上下文 |
| 80 条空描述 | 文本检索与标注都缺线索 |
| 100 张视频无封面 | 无法进入视觉参考 |

---

## 4. Reference Schema（v1）

完整字段与枚举见 `mcp/annotation/reference.schema.json`，标注规则见 `mcp/annotation/prompt.md`。核心维度：

| 维度 | 字段 | 来源 |
|---|---|---|
| 分类 | kind, surface, era | 视觉模型 + 元数据 |
| 概述 | summary, summary_zh, mood[], style[] | 视觉模型（英文 canonical + 中文摘要同批生成，优先受控词表） |
| 配色 | mode, colors[{hex, role}], contrast, temperature, saturation, accent_usage | 视觉采样；hex 仅观察所得 |
| 字体 | heading_style, body_style, families[], scale_contrast, casing | 视觉分类；families 仅当声明或清晰可辨 |
| 布局 | structure[], grid, whitespace, sections, navigation, hierarchy | 视觉模型 |
| 媒体 | hero_media, treatment[], imagery | 视觉模型 |
| 动效 | presence, types[], timing | 静帧推断（视频看 poster） |
| 内容 | page_type, industry, tone, cta_style | 视觉 + 元数据 |
| 演示页 | deck: slide_type, aspect, density, template_consistency | 仅 slide/deck |
| 判断 | why_it_works[], avoid[], pairs_with[], quality | 视觉模型 |
| 置信度 | palette, typography, layout, mood, content | 模型自评 |

**原则：**

1. 只描述可见内容；提示词里的事实算 `declared`，不能把推测写成事实；
2. 字体名只在提示词声明或清晰可辨时填写，否则只给 serif/sans/display/mono；
3. 每个字段带置信度；`deck` 仅 slide/deck 非空；
4. 标注是**派生数据**，不修改原始卡片，不覆盖提示词。

---

## 5. 视觉标注流水线

### 5.1 流程

```text
data/catalog-meta.json + catalog-media.json + catalog-text/
        │
        ▼
annotation/annotate.js  ── 取静帧（图片或视频 poster）+ 元数据 + 正文摘录
        │                    │
        │                    └─ 视觉模型（多模态，JSON Schema 输出）
        ▼
validate.js 校验 ── 不合法 → 记录并重试/跳过
        │
        ▼
data/catalog-reference.json（按 id 排序，随镜像发布）
```

### 5.2 运行方式

```bash
cd mcp
VISION_API_KEY=... VISION_MODEL=... npm run annotate -- --limit 30 --dry-run
VISION_API_KEY=... VISION_MODEL=... npm run annotate -- --limit 30
VISION_API_KEY=... VISION_MODEL=... npm run annotate            # 全量，断点续跑
npm run annotate -- --check                                     # 校验已有产物
```

- 输出每成功一张就落盘，可断点续跑；已存在的卡默认跳过，`--force` 重标；
- 模型与 prompt 版本写入 `meta`，便于审计和定向重标；
- 视频只标有 poster 的卡片；100 张无封面卡在 P1 补图后再标；
- 供应商无关：`VISION_API_BASE` 兼容 OpenAI 风格接口，`json_schema` 不支持时自动降级为 `json_object`。

### 5.3 质量与成本

**Pilot（30–50 张，覆盖 web/mobile/component/deck）→ 人工校对 → 再全量。** 质量门槛：

| 检查 | 方法 | 目标 |
|---|---|---|
| Schema 合法率 | `--check` | 100% |
| 配色保真 | 抽样对比图片主色 | ≥ 95% |
| 字体不臆造 | families 必须可溯源 | 100% |
| 人工相关度 | 30 张金标，按 brief 打分 | ≥ 4/5 |
| 置信度校准 | 低置信度字段抽查 | 误差可解释 |
| 重复标注一致性 | 10% 重标，比较字段 | 关键字段一致率 ≥ 85% |

**成本：** 单卡约 1–2k 输入 token + ~1k 输出 token；895 张整批在小模型价格档通常是个位数到十几美元，以 pilot 的 usage 实测为准。标注是一次性离线成本，不需要每次请求调用模型。

**数据安全：** 预览是公开内容；仍建议选择不保留训练数据的 API 配置，并在 PRD 的开放决策中确认供应商数据政策。

---

## 6. 工具面（目标）

现有 3 个工具保留兼容，新增审美参照语义；**工具总数不超过 4 个**。

| 工具 | 状态 | 说明 |
|---|---|---|
| `search_references` | 新增，替代 `search_cards` 的语义 | brief + 属性过滤（kind/surface/mood/palette/typography/layout/motion/section/industry），返回缩略图、风格摘要、匹配理由 |
| `get_reference` | 新增，替代 `get_card` 的语义 | 默认 `brief`：配色/字体/布局/动效/why/avoid/置信度；`mode=full` 返回完整提示词 |
| `compose_moodboard` | 新增 | 一个 brief 返回 3 个有差异的方向，可指定 `diversity` |
| `get_catalog_stats` | 保留 | 增加 kind/surface/mood 分布 |

**兼容策略：** 旧工具名保留一个版本作为别名，文档标注 deprecated；服务名从 `motionsites-prompts` 改为 `motionsites-reference`（仅影响展示与日志）。

**返回形态：** 继续使用 `outputSchema` + `structuredContent` + `resource_link`；`brief` 模式必须返回 `tokens`（颜色/字体类别/间距建议仅在可溯源时给出）与 `why_it_works`。

---

## 7. 指标

### 7.1 北极星

**每周有效参照数**：`get_reference` / `compose_moodboard` 返回后，客户端在会话内继续使用该参考的次数（引用 token、改写提示词或生成页面）。在遥测前用「取用 / 搜索会话」作代理。

### 7.2 指标表

| 指标 | 当前 | 目标 | 测量 |
|---|---|---|---|
| Reference 覆盖率 | 0/995 | 100%（静帧先到 895） | 数据审计 |
| 属性保真度 | 未测 | 配色 ≥95%，字体 100% 不臆造 | 抽样 + 金标 |
| brief→shortlist 相关性 | 未测 | ≥ 4/5 | 人工评分 |
| diversity@10 | 未测 | ≥ 4 个风格簇 | 聚类/人工 |
| grounding lift | 未测 | 有参照胜率 ≥65% | 盲评实验 |
| 文本检索 recall@10 | 0.879 | ≥ 0.90 | `npm run eval` |
| 零结果率 | 未测 | < 5% | 遥测 |
| p95 `search_references` | 未测 | < 300 ms | 指标 |
| 数据新鲜度 | 手动 | 合并后 30 分钟 | CI + `/healthz` |
| 可用性 | 未测 | 99.5% | 外部探活 |

护栏：429 不上升；单响应 ≤256 KB；日志不记录提示词正文；标注不引入不可溯源字体/色值。

---

## 8. 优先级

排序原则不变：**P0 不做会伤害信任或无法运营；P1 决定体验；P2 才谈规模。**

### 8.1 P0-A：Reference 层成立（产品）

1. **Schema + 视觉标注 pilot（30–50 张分层抽样 `--stratified`）**：聚焦现有高存量形态（web / hero / landing / component / mobile，deck 仅在 schema 预留，待后续补采专项卡片后再作主卖点）；人工校对并做 5–10 个真实页面任务的 grounding lift 盲测。
2. **全量标注 995 张静帧**：断点续跑 + 并发 + 原子写 + 校验自修复；产出 `data/catalog-reference.json`。
3. **属性检索 + brief 模式（先原地增强现有工具）**：给 `search_cards` 增加硬过滤（`surface`/`kind`/`palette.mode`）+ 软加权（`mood`/`style`/`typography`/`layout`/`motion`）和 `match_reasons`；给 `get_card` 增加 `mode=brief|full`（默认 `brief`）。
4. **审美评估集**：30–40 条基于现有库存形态的 brief，人工标注期望参考；建立 recall@10、相关度、diversity 基线。
5. **MCP 工具改名切换**：待属性检索与评估集稳定后，一次性切换为 `search_references` / `get_reference`，避免过渡期 6 个近义工具并存干扰客户端。

**退出标准：** 标注覆盖率 100%（静帧）；brief 评估相关性 ≥4/5；至少 3 个真实 brief 能在 2 轮内找到可用参考。

### 8.2 P0-B：可运营（工程/治理，可与 P0-A 并行）

1. **可观测性**：工具级日志、延迟/错误指标、外部探活、告警；
2. **合规与归属**：ToS、隐私、下架流程；搜索结果展示 license/来源；
3. **CI 与回滚**：GHCR 按 SHA 构建，VPS 只拉取，5 分钟内可回滚；
4. **文档契约**：教程页与 `tools/list` 自动一致。

### 8.3 P1：体验差异化

1. **段落/组件索引**：从整页预览切出 section/component，支持 sub-page 检索；deck 支持逐页索引；
2. **`compose_moodboard`**：3 个差异化方向 + 取舍；
3. **MCP Prompts**：`use_reference`、`compose_deck`；
4. **中文/英文双语**：属性英文 canonical，描述与摘要有中英；
5. **排序打磨**：属性加权 + 构建期向量重排，nDCG ≥0.92；
6. **媒体补全**：100 张视频 poster、缩略图 100%。

### 8.4 P2：规模化

- 账号、API Key、配额、用量看板；
- REST/JSON API 与 SDK；
- 网页 playground（brief → 参考 → 预览 → 复制）；
- 参照采用反馈回流排序；
- 多实例/HA、SLA、状态页；
- 企业 OAuth、私有部署；
- 精选包/订阅与投稿审核。

### 8.5 不做

- 写入、收藏、评论、账号后台（P2 再评估）；
- 生成图片/视频/提示词；
- MCP 代理媒体二进制；
- 运行时向量数据库（语义重排必须构建期完成）；
- 多租户；
- `get_random_card`（由 moodboard/similar 取代）。

---

## 9. 架构

```text
离线（研发/CI，不进镜像）
  预览 + 元数据 + 正文 ── 视觉模型 ── 标注校验 ── data/catalog-reference.json
                                                        │
在线（MCP 容器）                                         ▼
  Agent ── Cloudflare ── nginx ── MCP ── 内存索引（文本 + 属性 + 可选向量）
                                   ├── data/catalog-meta/lite/text/media/details
                                   └── data/catalog-reference.json
  预览/缩略图 ── GitHub Pages CDN
```

- 标注是一次性离线过程，运行时只做检索，不调用模型；
- 995 条规模继续用内存索引，不需要数据库；
- `catalog-reference.json` 随镜像发布，和 `catalog-media.json` 一样进入数据版本哈希；
- 构建校验：标注 id 必须存在于 meta；schema 合法；覆盖率低于阈值时只警告不阻断（逐步补齐）。

---

## 10. 安全、隐私、合规

- 只读；无写入工具；ID 只允许安全字符；参数 zod 校验；
- 限流 60 次/分钟/IP；请求体 64 KB；错误不含堆栈/路径；
- 日志不记录提示词正文；IP 哈希或截断，保留 7 天；
- 标注是派生数据，版权仍归原卡片来源；搜索结果展示 license/来源；提供下架通道；
- 视觉模型供应商需确认：不将图片用于训练、数据保留周期、区域；
- 标注中的字体/色值必须可溯源，不能由模型编造品牌规范。

---

## 11. 部署与运维

- 现有 `scripts/release-mcp.sh` 继续作为发布入口：构建数据 → 审计 → 测试 → 文本评估门 → 重建 → 校验 `/healthz`；
- 标注产物提交进仓库，随数据版本发布；标注批次由研发侧运行，不放进容器；
- 环境变量沿用现有表（PORT、PUBLIC_CATALOG_BASE_URL、CATALOG_VERSION、RATE_LIMIT_PER_MIN、MCP_ALLOWED_HOSTS/ORIGINS、TRUST_PROXY、MAX_BODY_BYTES）；
- 标注额外变量：`VISION_API_BASE`、`VISION_API_KEY`、`VISION_MODEL`（仅研发环境）；
- 回滚：镜像 SHA 回退，`/healthz` 同时校验卡片数与 `catalog_version`；
- TLS：`mcp.wintertool.bond` 自签证书 + Cloudflare Full，证书 2029-03-08 到期。

---

## 12. 验收标准

### 12.1 P0-A

- [ ] 30–50 张 pilot 标注完成，人工校对通过；
- [ ] 895 张静帧标注覆盖率 100%，`--check` 全部合法；
- [ ] 字体名 100% 可溯源，配色抽样保真 ≥95%；
- [ ] `search_references` 支持 kind/surface/mood/palette/typography/layout/motion/section/industry；
- [ ] `get_reference` 默认 brief，`full` 可取完整提示词；
- [ ] 40 条 brief 评估集，相关性 ≥4/5，diversity@10 ≥4；
- [ ] 旧工具名保留别名，现有客户端不报错；
- [ ] 至少 3 个真实 brief 在 2 轮内找到可用参考。

### 12.2 P0-B

- [ ] 工具级指标与告警可用；
- [ ] ToS/隐私/下架流程上线，归属可见；
- [ ] CI 构建 SHA 镜像，回滚演练 <5 分钟；
- [ ] 文档与 `tools/list` 自动一致。

### 12.3 P1

- [ ] section/component 与 slide 级索引可用；
- [ ] moodboard 返回 3 个差异化方向；
- [ ] MCP Prompts 在 2 个客户端可用；
- [ ] 属性检索 nDCG ≥0.92，p95 <300 ms；
- [ ] 中英双语 description；
- [ ] 缩略图/poster 覆盖率 100%。

---

## 13. 里程碑

| 阶段 | 内容 | 状态 |
|---|---|---|
| M0 | 数据层、3 工具、部署 | 已完成 |
| M1 | 类型化输出、媒体、分类归一、details、同义词检索、评估门 | 已完成 |
| M2 | Reference schema、标注管线、pilot | 本轮启动 |
| M3 | 全量标注、属性检索、brief、审美评估 | 待执行 |
| M4 | 可观测性/合规/CI/文档契约（可并行） | 待执行 |
| M5 | 段落/组件/slide 索引、moodboard、Prompts、i18n | 待排期 |
| M6 | 账号/配额/REST/playground/反馈 | 后续 |

---

## 14. 开放决策

1. **视觉模型供应商**：优先选不保留训练数据的配置；需要确认数据政策、区域、价格。
2. **标注语言**：属性英文 canonical + 中文摘要，还是双语字段都存？影响成本与站点展示。
3. **deck 数据来源**：只标注现有卡片中偏 slide 的内容，还是新增 HTML deck 卡片与多页预览？
4. **工具改名时机**：pilot 后立即改，还是等属性检索稳定再改？旧名保留多久？
5. **人工校对预算**：pilot 全量校对，正式批次抽 10%，是否足够？
6. **section 切图方式**：视觉模型给边界、启发式等分，还是人工标注一小批训练规则？
7. **是否引入向量重排**：只有属性检索达标后，用评估集证明收益再上。

---

## 15. 变更记录

### v0.3（2026-12-08）

- 品牌与定位：MotionSites Prompts → **MotionSites Reference**，从提示词目录改为 Agent 的审美参照层；
- 范围扩展：web / mobile / component / **HTML slide deck**；
- 新增 Reference Schema、视觉标注 prompt、批量标注脚本与校验器；
- 工具面改为 `search_references` / `get_reference` / `compose_moodboard`，旧名兼容；
- 指标新增属性保真度、brief 相关性、diversity、grounding lift；
- P0 拆为产品（Reference 层）与运营（可观测/合规/CI/文档）；
- 保留 v0.2 的部署、安全、运维基线。

### v0.2（2026-12-08）

- 重排 v0.1 的 P0：从工具数量转向可观测性、合规、发布回滚、文档契约；
- 补充实测指标与开放决策。

### v0.1（2026-12-04）

- 初版：只读 MCP、3 个工具、Resources、Docker/nginx 部署、968 条数据。
