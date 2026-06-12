# ITERATION-3.md — 互动能力工单 v1.0(完成度补缺 + 情报问答层)

> 背景:① 最新版本评审发现 5 项细节缺口;② 产品从"信息聚合"升级为"可对话的情报资产",
> 新增情报问答(RAG)能力。执行纪律同前:先读 DESIGN.md / DEVELOPMENT.md,一阶段一会话,
> 报告附真实执行输出。

---

## I0 — 完成度补缺(对照截图评审的 punch list)

**只允许改动**:`frontend/components/Sidebar.tsx`、`frontend/components/EmptyState.tsx`、相关页面对 EmptyState 的调用处

1. Sidebar 顶部增加品牌区:雷达图标(lucide `radar`)+ "AI 情报站"(13px/500),与第一个组标题间距 16px
2. 全部导航项补 16px lucide 图标(今日简报 newspaper / 热点回溯 flame / 周报 calendar-days / 专题追踪 git-branch / 搜索 search / 我的订阅 bell / 周报素材篮 shopping-basket / 信源健康 activity / 管理后台 settings)
3. Sidebar 右侧加 1px `--border` 分隔线,与内容区形成边界
4. EmptyState 按组件规范重做:24px 线性图标(ink-tertiary)+ 主文案(13px ink-secondary)+ 可选副文案(12px ink-tertiary),整体在内容区**垂直水平居中**;周报空态副文案:"生成后将在每周一 08:00 推送给订阅者"
5. 素材篮徽标:篮内 > 0 时显示等宽数字,= 0 时不渲染徽标(不显示 0)

**验收**:对照本工单截图逐项核对;空态页面截图中文案居中且带图标。

---

## I1 — 情报问答 API(RAG 核心)

**只允许改动**:`backend/app/prompts.py`、`backend/app/llm.py`、`backend/app/api/routes.py`

### 1. 检索与生成流程

```
POST /api/ask
请求: { "question": str, "scope": {"type": "all|cluster|topic", "id": int|slug|null}, "days": 90 }
流程: embed(question)
      → 候选 = pgvector 余弦 Top30(按 scope 与 days 过滤, 排除 is_duplicate 与 hidden)
      → 与 tsvector 关键词命中合并去重, 取语义相似度 Top12
      → 构造编号上下文调 DeepSeek
响应: { "answer": markdown 字符串(含 [n] 引用标记),
        "citations": [{"n": 1, "item_id": 123, "title_zh": "...", "url": "..."}],
        "used_items": 9 }
超时 30s;LLM 失败返回 502 与可读错误,前端显示"回答生成失败,可重试"。
```

### 2. Prompt(追加进 prompts.py,记入 prompt_versions)

```python
ASK_SYSTEM = """你是一家 AI 公司的技术情报分析师, 基于检索到的情报条目回答提问者(产品经理/高管)的问题。

铁律:
1. 只依据下方提供的编号情报条目回答。条目不足以回答时, 明确说"情报库暂未收录相关信息",
   并指出缺的是哪类信息。禁止使用条目之外的知识补全事实, 禁止编造。
2. 每个事实陈述句末尾标注引用 [n], 可多个 [1][3]。数字、价格、日期必须带引用。
3. 结构: 先一句话结论, 再分点展开(不超过4点), 适合60秒读完。
4. 若问题与决策相关, 末尾以"对我方的含义:"给一句行动建议; 纯事实问题则省略。
5. 注意条目日期, 时间敏感的问题以最新条目为准, 并说明信息截至日期。
输出 markdown, 不要标题层级。"""

def build_ask_messages(question: str, items: list[dict]):
    ctx = "\n".join(
        f"[{i+1}] ({it['created_at'][:10]} / {it['source']} / {it['category']} / 评分{it['score']}) "
        f"{it['title_zh']}: {it['summary']} 影响: {it['impact']}"
        for i, it in enumerate(items))
    return [{"role": "system", "content": ASK_SYSTEM},
            {"role": "user", "content": f"情报条目:\n{ctx}\n\n问题: {question}"}]
```

### 3. 边界(防 scope creep)

- MVP 单轮问答,不持久化、不做多轮上下文、不做流式(P2 再加流式)
- 引用编号与 citations 数组必须一致:后端校验回答中出现的 [n] 都在 1..12 内,越界则整体重试一次

**验收**:① 问"过去一个月哪些厂商降价了"→ 回答带 [n] 引用且 citations 可映射到真实条目;② 问一个库内必然没有的问题(如"某虚构公司的动态")→ 回答明确说未收录,citations 为空;③ 引用编号无越界。

---

## I2 — 搜索页融合问答(全局入口)

**只允许改动**:`frontend/app/search/page.tsx`、新建 `frontend/components/AskAnswerCard.tsx`

1. 搜索框 placeholder 改为:"搜索条目,或直接提问,如:过去一个月谁在降价?";右侧按钮文案随输入变化:识别为问句时显示"提问",否则"搜索"
2. 问句识别规则(纯前端):包含 ?/? 或 以疑问词开头/结尾(哪些/如何/为什么/怎么/是否/对比/多少/什么)或长度 > 15 字
3. 提交后:**常规检索结果立即渲染**(不等 LLM);若为问句,顶部同时渐入 `AskAnswerCard` 骨架,回答返回后填充
4. `AskAnswerCard` 规格(见配套设计稿):白卡 + 模型紫边框 `#DEDBF8`;头部红点 + "AI 综合回答 · 基于 N 条情报"(11px 紫);正文 13px/行高 1.75,[n] 引用渲染为蓝色上标,点击滚动到下方对应条目并短暂高亮;若回答含"对我方的含义"句,以影响行样式呈现(标签文字用"含义");底部"引用的 N 条情报"折叠列表
5. LLM 失败时回答卡显示错误态 + 重试按钮,**不影响**已渲染的检索结果

**验收**:检索结果先于回答出现;引用点击能定位条目;非问句输入不触发 LLM(省成本)。

---

## I3 — 就地追问(簇详情 / 专题页)

**只允许改动**:`frontend/app/cluster/[id]/page.tsx`、`frontend/app/topics/[slug]/page.tsx`

1. 两页底部固定提问输入框,placeholder 分别为:"就此事件提问…" / "就此专题提问…";提交调 `/api/ask`,scope 自动绑定当前簇/专题
2. 回答以 AskAnswerCard 插入输入框上方;同页可连续提多个问题,依次堆叠(刷新即清空,不持久化)
3. 输入框吸底但不遮挡内容(内容区底部预留 72px)

**验收**:在 Fable 5 簇内问"定价相比上代变化?"→ 回答只引用该簇条目;在簇内问无关问题 → 回答说明该事件情报中未涉及。

---

## I4 —(P2,本轮不实现,仅立项)对比盘点生成

选中 2–3 个条目或一个专题 → 生成对比表/盘点段落 → 一键存入周报素材篮。待问答层稳定后再排期。

---

## 执行顺序

I0(半天,纯前端补缺)→ I1(后端问答 API,可独立用 curl 验收)→ I2 → I3。
I1 验收时由产品负责人亲自问 10 个真实工作问题,把回答空泛或引用错误的 case 记下来——它们是 ASK_SYSTEM 下一版 few-shot 的素材,与 golden set 同等重要。
