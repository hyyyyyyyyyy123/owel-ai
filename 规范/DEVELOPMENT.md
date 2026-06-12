# DEVELOPMENT.md — 工程约束与 AI 协作规范 v1.0

> 与 DESIGN.md 并列的两份"宪法"之一。DESIGN.md 管视觉, 本文件管工程。
> 每次让 DeepSeek 开发前, 先让它完整读这两个文件(指令模板见第 8 节)。

## 1. 仓库结构(不可擅自调整)

```
ai-intel/
├── DESIGN.md / DEVELOPMENT.md      # 两部宪法
├── db/schema.sql                   # 唯一建表入口, 改表必须改这里
├── backend/
│   ├── app/
│   │   ├── config.py / db.py / models.py / llm.py / prompts.py
│   │   ├── pipeline/ (fetch / enrich / cluster / heat)
│   │   ├── api/routes.py
│   │   ├── scheduler.py / main.py
│   ├── requirements.txt / Dockerfile / docker-compose.yml / .env.example
├── frontend/                       # Next.js 14 App Router + TS strict + Tailwind
│   ├── tailwind.config.ts          # DESIGN.md token 的代码化
│   ├── components/                 # 一文件一组件
│   └── app/                        # 页面
└── eval/golden_set.jsonl           # 打分评测集(第6节)
```

模块边界:`pipeline/` 不 import `api/`;`api/` 不直接调 LLM;前端只通过 `/api/*` 拿数据, 禁止前端直连数据库或 LLM。

## 2. 数据契约

LLM 输出 → `EnrichResult`(llm.py 中的 pydantic 模型)是流水线的核心契约:
- 任何字段增删必须同步修改:prompts.py 的 JSON 说明、llm.py 的 schema、schema.sql 的 items 表、API 返回、前端类型
- `highlights` 中每个片段必须能在 `summary` 中逐字找到(前端高亮依赖逐字匹配), enrich 入库前增加断言校验, 不匹配的片段直接丢弃

## 3. API 契约

| 端点 | 说明 |
|---|---|
| `GET /api/daily?category=` | `{hot: HotCluster[], items: Item[], stats}`;**hot 为空数组时前端 HotZone 必须 return null**;items 已排除被钉簇成员 |
| `GET /api/clusters/{id}` | `{cluster, timeline: Item[]}` 簇内全量条目按时间倒序 |
| `GET /api/items?q=&category=&min_score=` | 列表/语义搜索(P1: q 走 embedding 检索) |
| `POST /api/subscriptions` | 创建/更新订阅, 幂等(ON CONFLICT) |
| `GET /api/weekly/latest` | 最新已发布周报 |

响应字段命名 snake_case, 时间一律 ISO8601 UTC, 前端负责本地化为"N 小时前"。

## 4. 编码与运行规范

- Python: 3.12, 全量 type hints, SQLAlchemy 2.0 风格;logging 而非 print;所有外部调用(RSS/LLM/embedding)单独 try, 单点失败不拖垮批次
- TypeScript: strict 模式;组件 props 必须有显式类型;禁止 any
- 配置只从环境变量读(config.py / .env), 代码中禁止出现任何密钥与硬编码 URL
- 失败策略(已在代码中体现, 修改需理由): 源连续失败 5 次告警;LLM JSON 非法重试 1 次后落 `status='failed'`;embedding 失败留待下轮(不写占位)

## 5. 热点聚簇算法(产品逻辑权威定义)

完整公式与状态机见 `backend/app/pipeline/heat.py` 顶部 docstring(代码即文档)。此处只列**产品决策点**, 调参时回到这里对照初衷:

| 参数 | 值 | 产品含义 |
|---|---|---|
| 半衰期 H | 24h | "昨天的大新闻"今早仍应在顶部, 但热度只剩一半 |
| ENTER / EXIT | 2.5 / 1.5 | 滞回带 1.0, 防止临界闪烁;单源永远进不了热点(必须多源共振) |
| MIN_SOURCES | 3 | "事件"的定义: 至少 3 个独立来源在报道 |
| MIN_MAX_SCORE | 8.0 | 多个媒体炒一个 6 分话题, 不配进热点 |
| MAX_PINNED | 3 | 一天超过 3 件"大事" = 阈值定错了, 强制收敛 |
| 0.93 / 0.82 | 双阈值 | 0.93 同文转载(隐藏但计热度×0.3);0.82 同事件不同角度(展示) |
| 宁缺毋滥 | hot=[] ⇒ 不渲染 | 安静的日子页面回归纯时间轴, 无空壳无占位文案 |

调参方法: 上线后先跑两周, 记录每天 pinned 簇数量。理想分布: 多数日子 0-1 个, 大新闻日 2-3 个。若天天有 3 个 ⇒ ENTER 提高;若旗舰发布日都进不来 ⇒ 检查源覆盖(更可能是源不够而非阈值太高)。

## 6. Prompt 版本管理与评测(防止"调一处坏一片")

- prompts.py 中任何修改 ⇒ 版本号 +1 并 INSERT prompt_versions
- `eval/golden_set.jsonl`: 人工标注 20-30 篇文章的期望 category 与 score(由你本人标, 这是把你的判断标准固化进系统的关键资产)
- 验收脚本(让 DeepSeek 实现 `eval/run_eval.py`): 用当前 prompt 跑 golden set, 通过标准: category 准确率 ≥ 90%, score 平均绝对偏差 ≤ 1.0;不达标禁止合入

## 7. 非目标(MVP 明确不做, 防止 AI 自由发挥)

- 不做用户注册/登录(email 即订阅身份;管理后台用一个环境变量口令)
- 不做需要 JS 渲染的爬虫(只接 RSS 与 RSSHub)
- 不做评论/点赞/收藏等社区功能
- 不做暗色模式(P2 再说)
- 不做移动端 App(响应式 Web 即可)

## 8. 给 DeepSeek 的标准指令模板

每个任务开一轮新会话, 用此模板(避免上下文污染导致风格漂移):

```
你是本项目的开发工程师。开始前完整阅读仓库中的 DESIGN.md 与 DEVELOPMENT.md,
它们是不可违反的约束。本次任务:

【任务】<T-x 的描述>
【涉及文件】<明确列出允许新建/修改的文件, 其余文件禁止改动>
【完成定义】<对应任务的 DoD>
【禁止】引入新依赖需先说明理由并等我确认;不得修改 DESIGN.md/DEVELOPMENT.md/schema.sql,
如认为必须修改, 停下来向我说明。

完成后输出: 变更文件清单 + 自测方法(我将逐条执行验证)。
```

## 9. 任务拆解与完成定义(按此顺序投喂 DeepSeek)

| # | 任务 | DoD(完成定义) |
|---|---|---|
| T1 | docker-compose 起库 + 灌入 schema.sql + 编写 seed_sources.py(20个源) | `docker compose up` 后 sources 表有 20 行 |
| T2 | 跑通 fetch:30 分钟定时抓取 | articles 表持续新增, 单源故障不影响其他源 |
| T3 | 跑通 enrich + cluster:LLM 富化与聚簇 | items 有数据, highlights 在 summary 中逐字可寻, 相似文章 cluster_id 相同 |
| T4 | 跑通 heat + `/api/daily` | 手工造 4 篇同事件文章后簇被 pin;删除后(或等衰减)hot 返回 [] |
| T5 | 前端: 组件库(DESIGN.md 第3节 12 个组件)→ 简报页 + 簇详情页 | 与 DESIGN.md 像素级一致;hot 为空时页面为纯时间轴 |
| T6 | 日报生成 + 邮件/webhook 推送 | 08:00 自动生成 digest 并发送给 subscriptions |
| T7 | 订阅页 + 管理后台(源管理/人工置顶/改分) | 高管可自助订阅;你可在后台修一条错误打分 |
| T8 | eval/run_eval.py + 周报生成 | golden set 通过率达标;周报 draft 可在后台审核发布 |

每个任务验收通过后再投下一个。**永远不要让 AI 一次实现两个以上任务**——这是保证质量的最重要纪律。
