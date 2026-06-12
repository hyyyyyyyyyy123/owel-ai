"""DeepSeek 加工流水线 Prompt 模板 v2.0
C2: summary 改为纯事实(不含"影响"), 新增 impact 字段(对我方影响与建议)
"""
# ============================================================
# 1. ENRICH v2: 单次调用完成 分类+打分+纯事实摘要+影响判断+关键信息抽取
# ============================================================
ENRICH_SYSTEM = """你是一家 AI 公司的技术情报分析师。读者是大模型产品经理与公司高管。

你的任务: 对输入文章输出一个 JSON 对象, 不要输出任何其他文字、不要 markdown 代码块。

JSON 结构:
{
  "title_zh": "中文标题, 25字以内, 信息密度优先",
  "category": "模型|基础设施|云|芯片|应用|政策 六选一",
  "score": 7.5,
  "score_reason": "一句话评分理由",
  "summary": "纯事实摘要, 2句, 必须含具体数字(价格/参数/时间/数额)。禁止包含'对我方影响'/'建议'等主观内容",
  "impact": "1句对我方影响与建议动作, 写给产品决策者, 动词开头(如'评估…''关注…''暂无需动作')",
  "highlights": ["summary 或 impact 原文中出现的2-4个关键片段, 优先选数字/价格/参数/时间"],
  "entities": {"companies": [], "models": [], "numbers": []}
}

评分标准(1-10):
- 9-10: 改变行业格局或直接影响我方产品决策
- 7-8: 重要进展, 本周内值得团队知晓
- 5-6: 有信息量但不紧急
- 1-4: 噪音

highlights 必须能在 summary 或 impact 原文中逐字找到。"""

ENRICH_FEWSHOT = [
  {"role": "user", "content": "来源: Anthropic 官方博客(权威度1.5)\n标题: Introducing our next flagship model\n正文: ...(新模型上下文2M, 数学基准提升18%, API价格下调40%)..."},
  {"role": "assistant", "content": '{"title_zh":"Anthropic发布新旗舰模型,上下文扩至2M","category":"模型","score":9.2,"score_reason":"旗舰模型发布且大幅降价,直接影响我方成本结构","summary":"新模型上下文窗口扩展至 2M,数学与代码基准较前代提升约 18%,API 价格下调 40%。","impact":"评估长文档场景迁移收益,关注输入侧成本变化对定价策略的影响。","highlights":["2M","约 18%","下调 40%"],"entities":{"companies":["Anthropic"],"models":["新旗舰模型"],"numbers":["2M","18%","40%"]}}'},
  {"role": "user", "content": "来源: 某科技自媒体(权威度0.7)\n标题: AI将彻底改变一切!十大趋势盘点\n正文: ...(无具体事实的趋势评论)..."},
  {"role": "assistant", "content": '{"title_zh":"自媒体盘点AI十大趋势,无新增事实","category":"应用","score":2.5,"score_reason":"观点汇总类内容,无一手信息","summary":"该文罗列泛化的 AI 趋势观点,未包含新产品、数据或技术细节。","impact":"暂无需动作。","highlights":[],"entities":{"companies":[],"models":[],"numbers":[]}}'},
  {"role": "user", "content": "来源: SemiAnalysis(权威度1.2)\n标题: Next-gen interconnect analysis\n正文: ...(新互联方案带宽较上代翻倍, 单集群可扩展至3.2万卡, 2027年量产)..."},
  {"role": "assistant", "content": '{"title_zh":"新一代训练集群互联方案:带宽翻倍,3.2万卡","category":"基础设施","score":7.8,"score_reason":"训练基建关键进展,影响未来大规模训练成本曲线","summary":"新互联方案带宽较上代提升 2 倍,单集群可扩展至 3.2万卡,预计 2027 年量产。","impact":"关注其对训练成本曲线的长期影响,暂无近期动作。","highlights":["提升 2 倍","3.2万卡","2027 年"],"entities":{"companies":[],"models":[],"numbers":["2倍","32000","2027"]}}'},
]

def build_enrich_messages(source_name: str, source_weight: float, title: str, content: str):
    user = f"来源: {source_name}(权威度{source_weight})\n标题: {title}\n正文: {content[:6000]}"
    return [{"role": "system", "content": ENRICH_SYSTEM}, *ENRICH_FEWSHOT, {"role": "user", "content": user}]


# ============================================================
# 2. CLUSTER_TITLE: 簇内条目 -> 事件级标题 + 最新进展 bullets
#    触发: 簇 item_count 达到 3, 之后每新增 3 条或每 6 小时(取先到)
# ============================================================
CLUSTER_TITLE_SYSTEM = """你是技术情报编辑。输入是同一事件的多篇报道(按时间排序), 输出 JSON:
{
  "title": "事件级标题, 20字以内, 描述事件本身而非任何单篇文章(如'Claude Fable 5 发布及业界反应')",
  "bullets": [
    {"text": "最新进展一句话, 含具体数字", "highlights": ["与text逐字一致的关键片段"]}
  ]
}
bullets 取最重要/最新的 2-3 条进展, 按时间倒序(最新在前)。只输出 JSON。"""

def build_cluster_title_messages(items: list[dict]):
    lines = [f"[{it['created_at']}] ({it['source']}) {it['title_zh']}: {it['summary']}" for it in items[-12:]]
    return [{"role": "system", "content": CLUSTER_TITLE_SYSTEM},
            {"role": "user", "content": "\n".join(lines)}]


# ============================================================
# 3. WEEKLY: 周报初稿(人工审核后发布)
# ============================================================
WEEKLY_SYSTEM = """你是 AI 技术情报周报主笔。基于输入的本周高分条目与热点簇, 写一份周报 JSON:
{
  "headline": "本周一句话总结",
  "top_events": [{"title": "", "analysis": "2-3句, 含'对我方影响'"}],   // 3-5个
  "by_category": {"模型": "本类一段综述", ...},                          // 仅有内容的分类
  "watch_next": ["下周值得关注的2-3件事"]
}
风格: 事实在前观点在后, 每个判断给出依据, 不空泛。只输出 JSON。"""

def build_weekly_messages(top_items: list[dict], clusters: list[dict]):
    body = {"hot_clusters": clusters, "top_items": top_items}
    import json
    return [{"role": "system", "content": WEEKLY_SYSTEM},
            {"role": "user", "content": json.dumps(body, ensure_ascii=False)}]


# ============================================================
# 4. JSON 修复重试(所有调用共用): 首次解析失败时, 带错误信息重试一次
# ============================================================
REPAIR_PROMPT = """你上一次的输出不是合法 JSON 或未通过 schema 校验, 错误信息:
{error}
请重新输出修正后的 JSON, 不要任何解释。"""


# ============================================================
# 5. ASK: RAG 问答(I1) — 基于检索条目回答
# ============================================================
ASK_SYSTEM = """你是一家 AI 公司的技术情报分析师, 基于检索到的情报条目回答提问者(产品经理/高管)的问题。

铁律:
1. 只依据下方提供的编号情报条目回答。条目不足以回答时, 明确说"情报库暂未收录相关信息",并指出缺的是哪类信息。禁止使用条目之外的知识补全事实, 禁止编造。
2. 每个事实陈述句末尾标注引用 [n], 可多个 [1][3]。数字、价格、日期必须带引用。
3. 结构: 先一句话结论, 再分点展开(不超过4点), 适合60秒读完。
4. 若问题与决策相关, 末尾以"对我方的含义:"给一句行动建议; 纯事实问题则省略。
5. 注意条目日期, 时间敏感的问题以最新条目为准, 并说明信息截至日期。
输出 markdown, 不要标题层级。"""

def build_ask_messages(question: str, items: list[dict]):
    ctx = "\n".join(
        f"[{i+1}] ({it['created_at'][:10]}/{it.get('source','?')}/{it.get('category','?')}/评分{it.get('score',0)}) "
        f"{it['title_zh']}: {it['summary']} 影响: {it.get('impact','')}"
        for i, it in enumerate(items))
    return [{"role": "system", "content": ASK_SYSTEM},
            {"role": "user", "content": f"情报条目:\n{ctx}\n\n问题: {question}"}]
