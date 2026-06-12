# PAGES.md — 全站页面规格 v1.0(覆盖剩余全部模块)

> 与 DESIGN.md(tokens/组件)、DEVELOPMENT.md(契约/纪律)、ITERATION-2.md(C0–C6)配套。
> 本文件定义剩余 9 个页面的完整规格与新增后端能力,按文末批次(C7a/C7b/C7c)投喂 DeepSeek。
> 所有页面:复用 Sidebar(C6);页面标题 22px/500;遵守 DESIGN.md 全部 token 与禁止事项。
> **空态规则**:仅 搜索 / 订阅 / 素材篮 / 周报 四处允许 EmptyState;其余任何区块无内容即不渲染。

---

## 0. 新增后端能力(页面的地基,随对应批次实现)

### schema 增量(追加进 db/schema.sql 并写迁移)

```sql
-- 专题(长期追踪主题)
CREATE TABLE topics (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  keywords    JSONB NOT NULL DEFAULT '[]',
  embedding   vector(1024),          -- 创建/编辑时由 name+description+keywords 拼接 embed 一次
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### API 增量

| 端点 | 说明 |
|---|---|
| `GET /api/search?q=&category=&min_score=&days=` | 混合检索:tsvector 关键词 + pgvector 语义各取 Top50,按语义相似度合并去重排序 |
| `GET /api/topics` / `GET /api/topics/{slug}/timeline` | 列表;时间线 = **读时**向量检索 `cosine(topic.embedding, item.embedding) >= 0.78`,近 180 天按时间倒序(无关联表,新建专题历史条目立即可见) |
| `POST /api/admin/topics` | 创建/编辑专题(算 embedding) |
| `GET /api/weekly/latest` / `GET /api/weekly?list=1` | 最新已发布周报;历史列表 |
| `POST /api/admin/weekly/generate` / `POST /api/admin/weekly/{id}/publish` | 生成草稿(输入含 starred 素材);发布 |
| `GET /api/subscriptions/preview?min_score=&categories=` | 返回昨日符合条件的条数(订阅页实时预估用) |
| `GET/POST/PATCH /api/admin/sources` · `PATCH /api/admin/items/{id}` | 源管理;条目改分/置顶/隐藏/重跑 |
| 管理鉴权 | 环境变量 `ADMIN_TOKEN`,请求头携带;前端口令页存 cookie。无用户体系 |

WEEKLY prompt 版本 +1:`top_events[]` 增加 `source_item_ids` 字段(周报页可链接回原条目);新增输入 `starred_items`,指令"优先围绕编辑人工选中的素材组织本周叙事"。

---

## 1. 簇详情页 `/cluster/[id]`

**目的**:从热点卡/网格格子点入,看一个事件的全貌;周报写作时的事实底稿。

**布局**(自上而下):
1. 簇头卡:复用 Top1 展开卡形态(分类渐变、标题、bullets、`N 篇报道 · M 个来源 · 首报 X 前 · 最新 Y 前`),无"展开时间线"链接;若簇已 retired,统计行追加灰字 `· 已退出热点`
2. 时间线:`TimelineItem` 按时间**倒序**;每个节点 = 左侧 2px 分类色竖线 + 时间(等宽 12px)+ 条目(标题、摘要带高亮、影响行、元信息行、星标按钮);最早一条的时间旁加小字标注 `首报`
3. 重复条目折叠:`is_duplicate` 条目不混入主时间线,在其原型条目下方折叠为一行 `另有 3 篇相似报道 ▾`,展开后以降灰单行显示(来源 + 标题 + 链接)

**状态**:簇 id 不存在 → 404 页提供"返回今日简报"链接。
**验收**:重复条目默认折叠且展开可见;首报标注正确;星标在此页可用。

## 2. 周报页 `/weekly`

**目的**:高管周一晨读的成品;你周五的审核台。

**布局**:
1. 标题行:`AI 情报周报 · 第 N 周(6月8日–6月14日)`;管理口令在场时右侧显示状态徽标(draft 米黄 / published 淡绿)与发布按钮
2. headline:18px/500 一句话总结
3. 本周大事(top_events):每条 = 等宽序号 + 标题(14.5px/500)+ analysis 正文,analysis 中"影响"句复用影响行样式;标题可点击跳转 source_item_ids 的第一条
4. 分类综述(by_category):各小节以分类 TagChip 作小节头 + 一段正文;**无内容的分类不渲染小节**
5. 下周关注(watch_next):无序短列表
6. 页尾:往期周报链接列表(日期 + headline 截断)

**草稿可见性**:未发布草稿仅管理可见(顶部米黄横幅"草稿 — 审核后发布");普通访问永远只见最新 published,一期都没有时显示 EmptyState("首期周报将于周五生成")。
**验收**:草稿对普通链接不可见;发布后刷新即切换;top_events 链接可跳回条目。

## 3. 专题追踪 `/topics` 与 `/topics/[slug]`

**目的**:"推理模型""Agent 框架"这类**长期主题**的纵向积累——热点区管"本周爆发",专题管"半年演进",互补。

**机制(关键设计)**:专题不维护关联表,时间线是**读时语义检索**(阈值 0.78,近 180 天)。好处:新建专题时历史条目立即归位、删除专题零副作用、无后台同步任务。量级(单专题几百条)下性能无虞,结果缓存 10 分钟。

**`/topics` 列表页**:专题卡双列网格,每卡 = 名称(14.5px/500)+ 描述一行截断 + `近 7 天 +N 条`(等宽数字,N=0 则该行不显示)+ 最新一条标题(灰,单行截断);管理在场时右上"新建专题"按钮(表单:名称/slug/描述/关键词)。
**`/topics/[slug]`**:头部 = 名称 + 描述 + `累计 N 条 · 最近活跃 X 前` → TimelineItem 时间线(复用簇详情样式,含星标)。
**验收**:新建"长上下文"专题后,历史相关条目(标题不含该词但语义相关的也算)立即出现在时间线。

## 4. 搜索页 `/search`

**布局**:居中大搜索框(自动聚焦,placeholder"自然语言搜索,如:最近三个月长上下文的进展")→ FilterBar(分类)+ 最低分 + 时间范围(7/30/90/全部天)→ 结果列表 = DigestCard 单行态(点击展开),命中词在标题中以 `--highlight` 底纹标出。
**检索逻辑**:关键词(tsvector)与语义(query embed 后 pgvector)各取 Top50,去重合并,按语义相似度排序——保证"换个说法也能搜到"。
**空态**:EmptyState("没有找到相关条目,试试换个说法")。
**验收**:搜"模型变便宜了"能召回标题为"XX API 价格下调 40%"的条目(语义召回的试金石)。

## 5. 订阅设置页 `/subscribe`

**表单**(单列,自上而下):email → 分类多选(可切换态 TagChip,默认全选)→ 最低分滑杆(5.0–9.0,步长 0.5)→ **实时预估**:滑杆旁灰字"按昨日数据约 12 条/天"(调 preview 端点,随滑杆与分类即时变化)→ 频率(daily/weekly 单选)→ 渠道(email/企微/钉钉;选机器人渠道时展开 webhook URL 输入)→ 提交按钮。
**实时预估是本页的关键体验**:防止高管把阈值订在 5.0 被每天 60 条轰炸,也防止订 9.0 一周收不到一封。
**成功态**:替换表单为确认卡(订阅摘要 + 下次推送时间 + "修改订阅"按钮回到表单,API 幂等覆盖)。
**验收**:预估数随滑杆实时变化且与昨日真实数据一致;同 email 重复提交为覆盖而非新增。

## 6. 管理后台 `/admin`

**鉴权**:口令页(对 `ADMIN_TOKEN` 校验,cookie 存 7 天)。
**四个 tab**(朴素表格,禁止引入重型 admin 框架):
1. 源管理:全列表行内编辑(name/url/weight/content_type/active),顶部"新增源"
2. 条目管理:按标题搜索 → 行操作:改分(输入框)、置顶(pinned 开关)、隐藏(status=hidden)、重跑加工(删 item 重入队)
3. Prompt 版本:prompt_versions 只读列表,当前版本行加标记
4. 周报审核:最新草稿全文预览(复用周报页渲染)+ 发布按钮
**验收**:改分后简报页排序即时变化;隐藏条目从所有视图消失;无口令访问 /admin 只见口令页。

## 7. 热点回溯页 `/events`(C6 已立项,此处补全)

按日分组(日期组标题 12px tertiary,**空日期直接跳过**),每日的簇用 HotGridCell 双列网格;顶部范围切换 7/14/30 天;数据:曾 pinned(现 pinned + retired 且 item_count≥3)按 first_seen_at 倒序。簇格子点击进簇详情。
**验收**:今天的 pinned 簇与三天前 retired 的簇同页可见;没有任何历史热点的日期不出现。

## 8. 周报素材篮 `/basket`(C6 已立项,此处补全)

starred 条目按收藏时间倒序,DigestCard 展开态 + 右上实心星标(点击移除,条目即时消失);顶部:`篮内 6 条素材` + 管理在场时"生成周报草稿"按钮(调 generate,成功后跳转 /weekly 草稿);空态 EmptyState("在简报中点亮星标,周五的素材就攒在这里")。
**验收**:移除星标即时生效;生成的草稿明显围绕篮内素材组织。

## 9. 信源健康页 `/source-health`(C6 已立项,此处补全)

顶部汇总条:`52 个源 · 2 个零产出 · 1 个连续失败`(等宽数字);表格列:源名 / weight / content_type / 最近抓取 / 连续失败 / 近 7 天产出;**按近 7 天产出升序排列(问题源置顶)**,零产出行整行降灰 + 行首警示图标。
**验收**:人为停掉一个源的 RSS,24h 后该源浮到表格顶部。

---

## 执行批次(每批一轮会话,沿用 DEVELOPMENT.md 第 8 节指令模板)

| 批次 | 内容 | 前置 |
|---|---|---|
| C7a | 搜索 API + 搜索页;簇详情页;热点回溯页(读多写少,API 大多已备) | C0–C4 完成 |
| C7b | 订阅 preview 端点 + 订阅页;管理后台四 tab;信源健康页(运营闭环) | C7a |
| C7c | topics schema/API + 专题两页;weekly generate/publish + 周报页;素材篮页 | C7b |

每批 DoD = 本文件对应页面的"验收"条目全部通过 + DESIGN.md 视觉对照无违例。
