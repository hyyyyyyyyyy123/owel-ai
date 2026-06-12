# ITERATION-2.md — 二次迭代工单 v1.0(交给 DeepSeek 分阶段执行)

> **背景**:与 AIHot、BestBlogs 对标后确定本轮目标:① 修复信源覆盖不足(当日最大行业事件未进入系统);
> ② 热点区改为"榜首展开卡 + 紧凑榜单行"双档形态;③ 条目改为"事实摘要 + 影响行"两段式;
> ④ 补齐元信息与精选/最新双视图。
> 执行纪律同 REWORK.md:一个阶段一轮独立会话,按序执行,验收通过才进入下一阶段,
> 报告必须包含真实执行输出。先读 DESIGN.md / DEVELOPMENT.md / 本工单。

---

## C0 — 诊断:为什么 Fable 5 事件没有出现在系统里(只诊断,不写功能代码)

**只允许新建**:`backend/scripts/coverage_check.py`

写一个事件覆盖率自检脚本:输入关键词组(如 `["Fable 5", "Mythos 5"]`),输出:
命中的 articles 数、独立 source 数、对应 items 的 score 分布、是否成簇、簇的 state 与 heat。

用本周三个已知大事件各跑一次,根据输出判定属于哪种情况并记录:

```
├── articles 命中 0 篇        → 信源覆盖缺口(去 C1 修, 这是最可能的情况)
├── 有 articles 无 items      → 加工流水线积压或失败(查 enrich 日志)
├── 有 items 但未成簇/单成员簇 → 聚簇阈值或 embedding 检索问题(参照 REWORK 阶段2)
└── 成簇但 state != pinned    → 看 distinct_sources 与 heat 是否达门槛, 记录具体数值
```

**验收**:三个事件的诊断报告,每个都明确落在上述四种情况之一,附真实查询输出。

---

## C1 — 信源扩容(解决"事件捕获率",优先级最高)

**只允许改动**:`backend/scripts/seed_sources.py`(扩充)、`backend/app/api/routes.py`(新增一个只读端点)

1. 信源从 ~20 扩充到 **50–60 个**,按以下结构配置(weight 按 DEVELOPMENT.md 规则):
   - 官方一手(weight 1.5):OpenAI / Anthropic / Google DeepMind / Meta AI / DeepSeek / 阿里通义 / 字节 Seed / Mistral / xAI 等厂商博客,AWS / Azure / GCP / 阿里云 / 火山引擎 更新公告,NVIDIA 博客
   - 一线分析与论文(1.2):arXiv cs.CL+cs.LG+cs.AI、HuggingFace Daily Papers、SemiAnalysis、Interconnects 等
   - 社区与媒体(1.0):Hacker News(front page)、TechCrunch AI、The Verge AI、机器之心、量子位 等
   - 聚合与个人(0.7):重点 X 账号与 Newsletter(经 RSSHub)
2. 新增 `GET /api/admin/source-health`:每个源的 last_fetched_at、fail_count、近 7 天产出文章数(产出为 0 的源就是假活着,要能一眼看出)

**验收**:① sources 表 ≥ 50 行且 24h 内全部有抓取记录;② 重跑 C0 脚本,本周三大事件**每个 ≥ 3 个独立信源**;③ source-health 端点能找出零产出源。

---

## C2 — 条目两段式:把"对我方影响"升格为一等公民(对标 BestBlogs 推荐理由)

**只允许改动**:`db/schema.sql` + 迁移语句、`backend/app/prompts.py`、`backend/app/llm.py`、`backend/app/pipeline/enrich.py`、`backend/app/api/routes.py`

1. schema:`ALTER TABLE items ADD COLUMN impact TEXT NOT NULL DEFAULT '';`(同步更新 schema.sql 与 models.py)
2. prompts.py 的 ENRICH(版本号 +1,写入 prompt_versions):
   - `summary`:改为**纯事实** 2 句,必须含具体数字,**不再包含**"对我方影响"
   - 新增 `impact` 字段:1 句"对我方影响与建议动作",写给产品决策者,动词开头(如"评估…""关注…""暂无需动作")
   - highlights 规则更新:片段须能在 summary **或** impact 中逐字找到
   - few-shot 三个示例同步改造
3. llm.py:EnrichResult 增加 `impact: str` 并校验非空;enrich.py 入库
4. API:items 返回增加 `impact` 字段
5. 存量数据:写一次性脚本将旧 summary 中"对我方影响:"后的文字拆移到 impact 列

**验收**:新加工的 10 条数据 summary 中不再出现"对我方影响"字样,impact 全部非空且动词开头;highlights 逐字匹配率 100%。

---

## C3 — 热点区重设计:Top1 整排 + Top2–5 二乘二网格

**只允许改动**:`backend/app/pipeline/heat.py`(一个常量)、`frontend/components/HotZone.tsx`、新建 `frontend/components/HotGridCell.tsx`

1. heat.py:`MAX_PINNED = 5`(算法、门槛、滞回、宁缺毋滥全部不变)
2. HotZone 渲染规则:
   - `clusters[0]`(热度最高):整排展开卡(渐变背景、红色等宽序号 `1`、标题 14.5px/500、进展 bullets 带高亮、右侧 `N 个信源 · 首报 X 前`)
   - `clusters[1..4]`:`HotGridCell` 组成 `grid-cols-2` 网格,gap 8px;每格 = 灰色等宽序号 + 标题 + 下方 `N 个信源 · 最新 X 前`;整格可点击进入 `/cluster/[id]`
   - 仍然:clusters 为空 ⇒ return null,无空壳无占位
3. **数量降级规则(必须实现,簇的数量是变化的)**:设网格内簇数 n = len(clusters) - 1
   - n=4 → 标准 2×2;n=2 → 1×2 单排双列;n 为奇数(1 或 3)→ 最后一格 `col-span-2` 横跨补齐,网格永远没有缺角
   - n=0(只有一个达标簇)→ 只渲染 Top1 整排卡,不渲染网格容器
4. **格子内容预算(防参差)**:标题 12.5px/500、`line-clamp: 2` 截断;格子用 grid 自动等高;格内**禁止**摘要、bullets、分类色块与渐变(渐变仍只属于 Top1 卡;序号与位置即层级,格子保持安静)
5. 移动端(<768px):网格降为单列,Top1 卡 bullets 收起为 1 条

**验收**:用 seed 脚本分别造出 1 / 2 / 3 / 4 / 5 个达标簇,五种状态截图齐全且网格均无缺角;0 个簇时整区消失。

---

## C4 — 条目卡元信息补齐与层次修复

**只允许改动**:`frontend/components/DigestCard.tsx`、`backend/app/api/routes.py`、`backend/app/models.py`、`db/schema.sql`(sources 加一列)

1. **修复回归 bug**:当前 7.x 分卡片丢失了分类标签与来源行——所有展开态卡片必须有完整元信息行
2. 元信息行格式:`{ScoreBadge} {TagChip} {来源} · {内容类型} · 约 N 分钟 · X 小时前`
   - 阅读时长:API 计算 `ceil(char_length(raw_content) / 500)` 分钟,不调 LLM;< 2 分钟不显示
   - 内容类型:sources 表加 `content_type TEXT DEFAULT '文章'`(文章/论文/视频/播客/推文),随源配置
3. 影响行(配合 C2):摘要下方独立一行,左侧 2px 分类 fg 色竖线 + "影响" 标签(11px,分类 fg 色)+ impact 文字(12.5px,ink 主色)。这是本产品相对参考站的差异化签名,必须醒目但不彩
4. 三态阈值重标定(原阈值在真实分数分布下展开太少):**≥ 7.5 展开;5.5–7.5 单行;< 5.5 不再混在流中**,而是收纳到页面底部"低优先级 N 条"分隔线之后(默认折叠,点击展开),保持主流干净

**验收**:对照本工单配套设计稿截图逐项核对;任一展开卡缺元信息行即返工。

---

## C5 — 精选 / 最新 双视图

**只允许改动**:`backend/app/api/routes.py`、`frontend/app/page.tsx`

1. API:`GET /api/daily?sort=score|latest`,默认 score。latest 模式:纯时间倒序、不应用三态折叠(全部单行紧凑形态)、**不显示热点区**(原始流就该是原始流)
2. 前端:页面顶部"精选 | 最新"两个 tab(下划线选中态,见设计稿),切换不刷新整页

**验收**:精选 = 现有形态;最新 = 紧凑时间流;URL 带 `?view=latest` 可直达。

---

## C6 — 左侧导航栏与配套页面(综合 AIHot 主导航与 BestBlogs 个人空间)

**只允许改动**:新建 `frontend/components/Sidebar.tsx`、`frontend/app/events/page.tsx`、`frontend/app/basket/page.tsx`、`frontend/app/source-health/page.tsx`;`backend/app/api/routes.py`、`db/schema.sql`(items 加一列)

1. **导航结构(三组,组标题 10px 灰色大写间距)**:
   - 情报:今日简报 `/`、热点回溯 `/events`、周报 `/weekly`、专题追踪 `/topics`、搜索 `/search`
   - 我的:我的订阅 `/subscribe`、周报素材篮 `/basket`(右侧等宽小数字显示篮内数量)
   - 系统:信源健康 `/source-health`、管理后台 `/admin`
2. **导航视觉**:宽 200px 固定;选中项 = `#F1EFE8` 暖灰底 + ink 主色 + 500 字重;未选中 = ink-secondary;图标 lucide 16px;移动端收为底部 tab(只保留 情报 组的前三项 + 我的订阅)
3. **热点回溯页 `/events`**(新功能):按日分组展示所有曾进入 pinned 状态的簇(含已 retired),复用 HotGridCell;数据来源:`GET /api/events?days=14` 查 clusters 中 `state='retired' AND item_count >= 3` 加当前 pinned,按 first_seen_at 倒序。价值:高管离开几天后的"我错过了什么"一页,也是周报素材源
4. **周报素材篮**(新功能,单用户,无登录):
   - schema:`ALTER TABLE items ADD COLUMN starred BOOLEAN NOT NULL DEFAULT FALSE;`
   - DigestCard 与簇详情条目右上角加星标按钮(lucide star,选中态填充 `--highlight` 描边 ink);`POST /api/items/{id}/star` 切换
   - `/basket` 页:全部 starred 条目按时间倒序;周报生成 prompt(prompts.py 的 WEEKLY,版本 +1)增加输入:`starred_items` 列表,指令"优先围绕编辑人工选中的素材组织本周叙事"
5. **信源健康页 `/source-health`**:渲染 C1 的 source-health 端点为表格:源名、weight、最近抓取、连续失败数、近 7 天产出;产出为 0 的行整行降灰并前置感叹图标
6. 导航不渲染任何"即将上线"占位项;没做的页面不出现在导航里

**验收**:三组导航与设计稿一致;星标后 `/basket` 实时可见且周报草稿明显围绕篮内素材;`/events` 能看到历史热点;移动端底部 tab 可用。

---

## 明确不做(本轮讨论后新增的非目标,防自由发挥)

- 列表页缩略图(扫读终端不要图片噪音;P2 可仅在簇详情页展示首图)
- 星级评分(数字分数信息量更高;"星标"是收藏动作,不是评分,二者勿混)
- 登录、点赞、信源用户提报(内部产品;周报素材篮为单用户功能,不需要账号体系)
- 仿 AIHot 的原始推文嵌入流(我们的"最新" tab 是去重后的条目流,这是有意取舍)
- 明暗主题切换(AIHot 有,我们维持浅色单主题的既定非目标)
- 导航中的运营性栏目(如特刊/专题活动位;无运营人力,空栏目比没有更难看)

## 执行顺序与里程碑

C0(半天,纯诊断)→ C1(信源是情报系统的命,先于一切功能)→ C2 → C3 → C4 → C5 → C6。
C1 完成后立即观察 48 小时:热点区应该开始自然出现真实事件——如果仍然不出现,回到 C0 重新诊断,不要继续做功能。
C6 体量较大,允许拆成两轮会话:C6a(Sidebar + 热点回溯)、C6b(素材篮 + 信源健康页),但仍遵守一轮一任务。
