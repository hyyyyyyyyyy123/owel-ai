"""热点聚簇热度算法 v1.0

设计目标: 重大事件钉在页面顶部; 安静的日子热点区整体消失(宁缺毋滥)。

热度公式(对簇 c 在时刻 t):

    heat(c, t) = Sum_{i in c} w_src(i) * (score_i / 10) * 0.5^(Delta_t_i / H)

  - w_src: 来源权威度(sources.weight, 官方1.5/一线1.2/普通1.0/聚合0.7)
  - score_i: 条目重要性 1-10(is_duplicate 的条目按 0.3 折算贡献, 它们证明热度但不重复计内容)
  - Delta_t_i: 条目发布距今小时数(无 published_at 用 created_at)
  - H = 24h 半衰期: 一条 9 分官方报道, 24h 后贡献减半, 48h 后剩 1/4

直觉校准(为什么 ENTER=2.5):
  单篇 10 分官方报道(1.5*1.0=1.5)永远进不了热点区 —— 热点必须是"多源共振"。
  3 篇新鲜的 8 分报道(普通源)~= 3*0.8 = 2.4, 刚好在门槛附近;
  旗舰模型发布那种 8-12 篇多源报道会轻松冲到 5-8。

状态机(滞回, 防止临界闪烁):
  active --(heat>=ENTER 且 distinct_sources>=3 且 max_score>=8)--> pinned
  pinned --(heat<EXIT 或 首报超过7天)--> retired
  pinned 最多 3 个; 超出者保持 active(下次刷新再竞争)。
  retired 不可复活 —— 同一事件若再爆发, 新文章相似度仍>=0.82 会回到原簇,
  原簇 last_active_at 更新后允许 retired -> active 重新参与竞争(见 revive 逻辑)。

工程实践:
  - 由调度器每 10 分钟全量刷新近 7 天的簇(数量级: 几十个, 一条 SQL 聚合, 毫秒级)
  - heat 写入 clusters.heat 快照列, API 读取时零计算
  - 前端拿到的 hot 列表为空 => HotZone 不渲染(后端不造空壳数据)
"""
import logging
from datetime import datetime, timedelta, timezone
from sqlalchemy import text
from sqlalchemy.orm import Session

log = logging.getLogger("heat")

HALF_LIFE_H = 24.0
ENTER_HEAT = 0.5      # cold-start: 降为0.5(源数不足时临时阈值, TODO: 恢复为2.5)
EXIT_HEAT = 1.5       # 退出门槛(滞回带 1.0)
MIN_SOURCES = 2       # C3 cold-start: 降为2(源数不足20时临时阈值, TODO: 恢复为3)
MIN_MAX_SCORE = 8.0   # 簇内最高分门槛
MAX_PINNED = 5        # C3: expanded from 3 to 5
HARD_EXPIRE_DAYS = 7  # 首报超过7天强制退役
DUP_FACTOR = 0.3      # 重复条目的热度折算系数

HEAT_SQL = text("""
WITH contrib AS (
  SELECT i.cluster_id,
         s.weight * (i.score / 10.0)
           * CASE WHEN i.is_duplicate THEN :dup ELSE 1.0 END
           * POWER(0.5, LEAST(EXTRACT(EPOCH FROM (now() - COALESCE(a.published_at, i.created_at))), 86400*365) / 3600.0 / :half_life)
           AS h,
         i.score, a.source_id
  FROM items i
  JOIN articles a ON a.id = i.article_id
  JOIN sources s ON s.id = a.source_id
  WHERE i.cluster_id IS NOT NULL AND i.status = 'ok'
    AND i.created_at > now() - interval '7 days'
)
SELECT cluster_id,
       GREATEST(SUM(h), 1e-10)       AS heat,
       COUNT(DISTINCT source_id)    AS distinct_sources,
       MAX(score)                   AS max_score
FROM contrib GROUP BY cluster_id
""")

def refresh_heat(session: Session) -> None:
    """每10分钟由调度器调用: 重算热度 + 执行状态机。"""
    rows = session.execute(HEAT_SQL, {"dup": DUP_FACTOR, "half_life": HALF_LIFE_H}).all()
    now = datetime.now(timezone.utc)
    stats = {r.cluster_id: r for r in rows}

    clusters = session.execute(text(
        "SELECT id, state, first_seen_at, last_active_at FROM clusters "
        "WHERE state != 'retired' OR last_active_at > now() - interval '24 hours'"
    )).all()

    pinned: list[tuple[float, int]] = []
    for c in clusters:
        s = stats.get(c.id)
        heat = float(s.heat) if s else 0.0
        srcs = int(s.distinct_sources) if s else 0
        max_score = float(s.max_score) if s else 0.0
        state = c.state

        expired = (now - c.first_seen_at) > timedelta(days=HARD_EXPIRE_DAYS)
        if state == "pinned":
            if heat < EXIT_HEAT or expired:
                state = "retired"
        elif state == "retired":
            # 复活: 退役后又有新文章进簇(last_active 更新)且重新达标
            if not expired and heat >= ENTER_HEAT and c.last_active_at > now - timedelta(hours=6):
                state = "active"
        if state in ("active", "pinned") and not expired \
           and heat >= ENTER_HEAT and srcs >= MIN_SOURCES and max_score >= MIN_MAX_SCORE:
            pinned.append((heat, c.id))
            state = "pinned"
        elif state == "pinned":
            pass  # 已在上方处理退出
        session.execute(text(
            "UPDATE clusters SET heat=:h, distinct_sources=:s, max_score=:m, state=:st WHERE id=:id"
        ), {"h": heat, "s": srcs, "m": max_score, "st": state, "id": c.id})

    # 容量约束: 只保留热度最高的 MAX_PINNED 个, 其余降回 active(不算退役, 下轮可再竞争)
    pinned.sort(reverse=True)
    for _, cid in pinned[MAX_PINNED:]:
        session.execute(text("UPDATE clusters SET state='active' WHERE id=:id"), {"id": cid})
    session.commit()
    if pinned:
        log.info("热点刷新: pinned=%s", [cid for _, cid in pinned[:MAX_PINNED]])

def get_hot_clusters(session: Session) -> list[dict]:
    """API 用: 返回当前钉住的簇(可能为空列表 —— 前端据此决定整块不渲染)。"""
    rows = session.execute(text(
        "SELECT id, title, bullets, category, item_count, distinct_sources, heat, "
        "first_seen_at, last_active_at FROM clusters WHERE state='pinned' "
        "ORDER BY heat DESC LIMIT :n"), {"n": MAX_PINNED}).mappings().all()
    return [dict(r) for r in rows]
