# REWORK.md — 返工工单 v1.0(交给 DeepSeek 完整执行)

> **给执行者(DeepSeek)的总说明**
> 第一版实现存在 1 个数据 bug 与 1 次设计规范失守。本工单是修复的唯一依据,分 4 个阶段,
> **必须按顺序执行,每个阶段完成并通过验收标准后才能进入下一阶段**。
> 执行任何阶段前,先完整阅读仓库中的 `DESIGN.md`、`DEVELOPMENT.md`、`frontend/tailwind.config.ts`。
> 本工单与上述文件冲突时,以上述文件为准并停下来报告冲突。
> 每个阶段结束时输出:① 变更文件清单 ② 你执行过的验证命令及其真实输出 ③ 结论。
> 禁止跳步、禁止合并阶段、禁止"顺手"修改本工单未授权的文件。

---

## 已知问题清单(返工原因)

| # | 问题 | 现象 |
|---|---|---|
| P1 | 评分数据疑似损坏 | 所有条目分数显示为完全相同的 `0.8`,真实评分应为 1–10 区间的差异化数值 |
| P2 | highlights 用法错误 | 关键信息被渲染成卡片底部的独立蓝色链接;正确做法是以 `<mark>` 米黄底纹嵌在摘要原文中 |
| P3 | 视觉规范完全失守 | 实现为深色主题;DESIGN.md 规定浅色暖白主题(背景 `#FDFCFA`),且无字号/字重/分类色体系 |
| P4 | 信息组织缺失 | 无热点聚簇区;100 条全部平铺展开,无三态折叠层次;FilterBar 无数量;StatStrip 缺"去重后 N 条" |

---

## 阶段 1 — 诊断并修复评分数据(P1)

**只允许改动**:`backend/app/` 下的文件(若确认为后端问题)或暂不改动(若确认为前端问题, 留给阶段 3)。

按以下决策树执行,把每一步的真实输出记录在报告里:

```
步骤 1: curl -s localhost:8000/api/daily | python3 -m json.tool | head -50
        观察 items[].score 的值。

├── 情况 A: API 返回的 score 是 7.5 / 8.2 这类差异化数值
│   → 结论: 后端正常, P1 是纯前端 bug(显示了错误字段或做了除法)。
│     本阶段无需改代码, 记录结论, P1 留到阶段 3 的硬约束第 4 条解决。
│
└── 情况 B: API 返回的 score 本身就是 0.8 或全部相同
    → 步骤 2: psql 执行
      SELECT score, score_reason, status FROM items ORDER BY id DESC LIMIT 10;
    ├── B1: 库里 score 异常且 score_reason 为空/雷同
    │   → LLM 调用在静默失败或未按 schema 返回。检查:
    │     a) enrich 日志中 "JSON 校验失败" 的出现频率
    │     b) app/prompts.py 的 ENRICH_SYSTEM 是否被改动过(评分标准必须是 1-10 整数刻度,
    │        若被改成 0-1 归一化, 恢复为仓库原版)
    │     c) app/llm.py 的 EnrichResult.score 校验是否仍为 1<=v<=10
    │     修复后: DELETE FROM items WHERE status='failed' OR score < 1;
    │     重跑 process_batch, 确认新数据分数差异化。
    └── B2: 库里正常但 API 返回异常
        → 检查 app/api/routes.py 是否对 score 做了变换, 移除任何除法/归一化。
```

**阶段 1 验收标准**:`/api/daily` 返回的 10 条 items 中,score 至少出现 4 个不同数值,且全部落在 1–10 区间;每条 score_reason 非空且互不相同。

---

## 阶段 2 — 验证热点聚簇链路(P4 的后端部分)

**只允许改动**:`backend/app/pipeline/` 下的文件、`backend/app/scheduler.py`。

```
步骤 1: SELECT id, title, heat, state, item_count, distinct_sources
        FROM clusters ORDER BY heat DESC LIMIT 10;

├── clusters 表为空
│   → 聚簇步骤未接通。检查 enrich.py 中 assign_cluster 是否在 item flush 后被调用,
│     embedding 是否成功写入(SELECT count(*) FROM items WHERE embedding IS NULL)。
│
├── 有簇但全部 item_count = 1
│   → embedding 检索未命中。检查 cluster.py 中向量查询的 CAST 语法在当前
│     pgvector 版本下是否生效(手工取两条相似文章的 embedding 算余弦验证)。
│
└── 有多成员簇但 state 永远不是 'pinned'
    → 检查 refresh_heat 是否在调度器中真的每 10 分钟执行(看日志);
      若执行了但不达标, 是冷启动期源太少: 在 heat.py 临时设 MIN_SOURCES = 2,
      并在代码注释中标注 "TODO: 源数量达到 20 个后恢复为 3"。
```

**端到端验证(必须执行)**:写一个临时脚本 `backend/scripts/seed_hot_test.py`,向 articles 表插入 4 篇模拟"同一事件"的测试文章(标题相近、不同 source_id、published_at 为当前时间),依次手动调用 process_batch 与 refresh_heat,然后:

**阶段 2 验收标准**:① 4 篇测试文章落入同一 cluster_id;② 该簇 state='pinned' 且 title 非空(LLM 生成的事件级标题);③ `/api/daily` 的 hot 数组包含该簇,且 items 数组中不出现该簇成员;④ 执行 `DELETE` 清除测试数据后再跑 refresh_heat,hot 返回 `[]`。四条全过才算通过。

---

## 阶段 3 — 前端推倒重做之一:组件库(P2 / P3)

**重要:不要修补现有前端页面。** 删除现有页面级代码(保留 `tailwind.config.ts` 与 `components/HotZone.tsx`,它们是规范的参考实现),从组件库重新开始。

**只允许改动**:`frontend/components/`、新建 `frontend/app/components-preview/page.tsx`。

任务:实现 DESIGN.md 第 3 节定义的全部 12 个组件,一文件一组件。

**硬约束(违反任何一条即整体返工)**:
1. 浅色主题:页面背景 `#FDFCFA`,普通卡片纯白。**禁止任何深色背景**、禁止自创颜色;所有颜色只能引用 `tailwind.config.ts` 中的 token 与 `CATEGORY_COLORS`
2. highlights 必须用 `<mark>`(米黄 `#FAF3E0` 底纹)嵌在 summary **原文文字中**,直接复用 `components/HotZone.tsx` 已有的 `Highlighted` 组件;**禁止**把 highlights 渲染为独立的链接、标签或脚注
3. `DigestCard` 严格三态:score ≥ 8 默认展开(标题+摘要);6 ≤ score < 8 折叠为单行、点击展开;score < 6 折叠且整行使用 `ink-dimmed` 降灰、标题字重 400
4. `ScoreBadge` 用等宽字体(font-mono)显示 API `score` 字段的**原值**保留一位小数(如 `8.2`);**禁止任何除法、归一化或四舍五入到整数**;score ≥ 9 左侧加 6px 红点 `#E24B4A`
5. `HotZone` 收到空数组时 `return null`:不渲染容器、不渲染边框、不渲染"暂无热点"类占位文案
6. 渐变只允许出现在 `HotClusterCard` 背景:`linear-gradient(135deg, {CATEGORY_COLORS[category].grad} 0%, #FFFFFF 70%)`;全站其余位置一律纯色
7. 字号只用 22/16/14.5/13/12/11 六档,字重只用 400 与 500;禁止 box-shadow;图标用 lucide-react 线性图标
8. `FilterBar` 每个分类胶囊显示当日数量(如 `模型 12`),选中态为深底白字(`#1F1E1C` 底)
9. `StatStrip` 文案格式:`采集 312 篇 · 去重后 47 条 · 更新于 08:30`

交付 `/components-preview` 页面:用 mock 数据平铺展示 12 个组件的**所有状态**(DigestCard 三态、ScoreBadge 的 9.5/7.8/4.2 三档、HotZone 的有数据态与 null 态对照、六个分类的 TagChip 全色板)。

**阶段 3 验收标准**:人工逐组件对照 DESIGN.md 与上述 9 条硬约束验收。任何一条不符,只重做该组件,不进入阶段 4。

---

## 阶段 4 — 前端推倒重做之二:拼装页面(P4 的前端部分)

**前置条件**:阶段 1–3 全部验收通过。
**只允许改动**:`frontend/app/` 下的页面文件;**禁止再改任何组件**(组件不满足需求时,停下来报告,而不是私改)。

任务:用阶段 3 的组件拼装两个页面,数据全部来自真实 API(先 `curl /api/daily` 把真实返回结构贴入类型定义,禁止凭想象定义字段):

1. **简报页 `/`**,自上而下:`StatStrip` → `FilterBar`(切换分类时刷新列表)→ `HotZone` → `DigestCard` 流(按 pinned > score > 时间排序,API 已排好序,前端不要重排)
2. **簇详情页 `/cluster/[id]`**:簇标题卡(复用 HotClusterCard 去掉"展开"链接)+ 全量 `TimelineItem` 时间线,is_duplicate 的条目折叠在"另有 N 篇相似报道"之下

**阶段 4 验收标准(最终验收)**:
- [ ] 页面整体为暖白浅色,与 DESIGN.md 设计稿并排对比无基调差异
- [ ] 分数差异化显示且与数据库原值一致
- [ ] 摘要中关键数字带米黄 `<mark>` 高亮,卡片底部没有游离的关键词链接
- [ ] 热点簇存在时钉在顶部、其成员不在下方时间流重复出现;清空热点后页面为纯时间轴且无空壳
- [ ] 低分条目折叠降灰,页面有明显的"高分展开、中分单行、低分淡出"扫读层次
- [ ] FilterBar 带数量,StatStrip 三段信息齐全

---

## 附:执行纪律(再次强调)

- 一个阶段 = 一轮独立会话,不携带上一轮的对话历史(避免上下文污染)
- 需要新增依赖 → 先说明理由并等待确认
- 认为必须修改 DESIGN.md / DEVELOPMENT.md / schema.sql / 本工单 → 停下来说明,禁止直接改
- 报告中的验证输出必须是真实执行结果,禁止编造预期输出充当实测
