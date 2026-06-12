"""两级相似度聚簇

  >= 0.93  同一篇内容的转载/复述  -> is_duplicate=True, 不在流中展示, 但计入簇的来源数与热度(×0.3)
  >= 0.82  同一事件的不同角度报道 -> 加入簇, 正常展示
  <  0.82  独立条目              -> 新建单成员簇(大多数簇终生只有1个成员, 永远到不了热点门槛, 这是正常的)

质心: 增量均值 centroid = (centroid*n + emb) / (n+1)
簇标题再生触发: item_count 首次达到 3, 之后每 +3 条, 或距上次生成超 6 小时(由 enrich 流程调用)。
候选簇范围: last_active_at 在 72 小时内(事件窗口), 用 pgvector 余弦索引检索。
"""
import logging
from sqlalchemy import text
from sqlalchemy.orm import Session
from ..models import Cluster, Item

log = logging.getLogger("cluster")

DUP_THRESHOLD = 0.93
CLUSTER_THRESHOLD = 0.68  # lowered from 0.82; bge-m3 real-world same-event articles ~0.65-0.71

def assign_cluster(session: Session, item: Item) -> None:
    """为新 item 分配簇; 必须在 item 已有 embedding 后调用。"""
    if item.embedding is None:
        return
    emb = list(item.embedding)

    # 1) 精确重复检测: 与近72h条目逐条比(用索引, 取最近邻1条)
    dup = session.execute(text(
        "SELECT id, cluster_id, 1 - (embedding <=> CAST(:e AS vector)) AS sim "
        "FROM items WHERE embedding IS NOT NULL AND status='ok' "
        "AND created_at > now() - interval '72 hours' AND id != :id "
        "ORDER BY embedding <=> CAST(:e AS vector) LIMIT 1"
    ), {"e": str(emb), "id": item.id}).first()
    if dup and dup.sim >= DUP_THRESHOLD and dup.cluster_id:
        item.is_duplicate = True
        item.cluster_id = dup.cluster_id
        _touch_cluster(session, dup.cluster_id, item, count_member=True)
        return

    # 2) 事件聚簇: 与活跃簇质心比
    best = session.execute(text(
        "SELECT id, 1 - (centroid <=> CAST(:e AS vector)) AS sim, item_count "
        "FROM clusters WHERE centroid IS NOT NULL "
        "AND last_active_at > now() - interval '72 hours' "
        "ORDER BY centroid <=> CAST(:e AS vector) LIMIT 1"
    ), {"e": str(emb)}).first()

    if best and best.sim >= CLUSTER_THRESHOLD:
        item.cluster_id = best.id
        n = best.item_count
        # 质心增量更新在 python 侧做, 简单可靠(簇成员数小, 无性能问题):
        c = session.get(Cluster, best.id)
        old = list(c.centroid)
        c.centroid = [(o * n + e) / (n + 1) for o, e in zip(old, emb)]
        _touch_cluster(session, best.id, item, count_member=True)
    else:
        c = Cluster(centroid=emb, category=item.category,
                    item_count=1, max_score=item.score)
        session.add(c)
        session.flush()
        item.cluster_id = c.id

def _touch_cluster(session: Session, cluster_id: int, item: Item, count_member: bool) -> None:
    session.execute(text(
        "UPDATE clusters SET item_count = item_count + :inc, "
        "max_score = GREATEST(max_score, :s), last_active_at = now(), "
        "category = COALESCE(category, :cat) WHERE id = :id"
    ), {"inc": 1 if count_member else 0, "s": item.score, "cat": item.category, "id": cluster_id})

def needs_title_refresh(session: Session, cluster_id: int) -> bool:
    """簇标题再生判断: 达到3条 / 每+3条 / 标题为空且活跃。"""
    row = session.execute(text(
        "SELECT item_count, title FROM clusters WHERE id=:id"), {"id": cluster_id}).first()
    if row is None:
        return False
    if row.item_count >= 3 and (row.title is None or row.item_count % 3 == 0):
        return True
    return False
