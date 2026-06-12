"""API 契约(完整定义见 DEVELOPMENT.md 第3节)

GET /api/daily          今日简报: { hot: HotCluster[], items: Item[], stats: {...} }
                        约定: hot 为空数组 ⇒ 前端 HotZone 不渲染(宁缺毋滥在前端兑现);
                              items 已排除被钉热点簇的成员(避免双重展示)。
GET /api/clusters/{id}  簇详情: 簇信息 + 全量成员时间线
POST /api/subscriptions 创建订阅
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session
from ..db import SessionLocal
from ..pipeline.heat import get_hot_clusters

router = APIRouter()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

ITEM_COLS = ("i.id, i.title_zh, i.summary, i.category, i.score, i.highlights, "
             "i.cluster_id, i.pinned, i.created_at, s.name AS source, a.url")

@router.get("/daily")
def daily(category: str | None = None, db: Session = Depends(get_db)):
    hot = get_hot_clusters(db)
    pinned_ids = [c["id"] for c in hot] or [0]
    cat_filter = "AND i.category = :cat" if category else ""
    items = db.execute(text(f"""
        SELECT {ITEM_COLS}
        FROM items i JOIN articles a ON a.id=i.article_id JOIN sources s ON s.id=a.source_id
        WHERE i.status='ok' AND i.is_duplicate=FALSE
          AND i.created_at > now() - interval '24 hours'
          AND (i.cluster_id IS NULL OR i.cluster_id != ALL(:pinned)) {cat_filter}
        ORDER BY i.pinned DESC, i.score DESC, i.created_at DESC LIMIT 100
    """), {"pinned": pinned_ids, **({"cat": category} if category else {})}).mappings().all()
    stats = db.execute(text(
        "SELECT count(*) FILTER (WHERE fetched_at > now() - interval '24 hours') AS fetched "
        "FROM articles")).first()
    return {"hot": hot, "items": [dict(r) for r in items],
            "stats": {"fetched": stats.fetched, "deduped": len(items)}}

@router.get("/clusters/{cluster_id}")
def cluster_detail(cluster_id: int, db: Session = Depends(get_db)):
    c = db.execute(text("SELECT * FROM clusters WHERE id=:id"),
                   {"id": cluster_id}).mappings().first()
    if not c:
        raise HTTPException(404)
    members = db.execute(text(f"""
        SELECT {ITEM_COLS}, i.is_duplicate
        FROM items i JOIN articles a ON a.id=i.article_id JOIN sources s ON s.id=a.source_id
        WHERE i.cluster_id=:id AND i.status='ok' ORDER BY i.created_at DESC
    """), {"id": cluster_id}).mappings().all()
    return {"cluster": dict(c), "timeline": [dict(m) for m in members]}

class SubIn(BaseModel):
    email: str
    categories: list[str] = ["模型", "基础设施", "云", "芯片", "应用", "政策"]
    min_score: float = 7.0
    frequency: str = "daily"
    channel: str = "email"
    webhook_url: str | None = None

@router.post("/subscriptions")
def create_sub(sub: SubIn, db: Session = Depends(get_db)):
    db.execute(text(
        "INSERT INTO subscriptions(email, categories, min_score, frequency, channel, webhook_url) "
        "VALUES (:e, CAST(:c AS jsonb), :m, :f, :ch, :w) "
        "ON CONFLICT (email, frequency, channel) DO UPDATE SET "
        "categories=EXCLUDED.categories, min_score=EXCLUDED.min_score, active=TRUE"),
        {"e": sub.email, "c": __import__("json").dumps(sub.categories, ensure_ascii=False),
         "m": sub.min_score, "f": sub.frequency, "ch": sub.channel, "w": sub.webhook_url})
    db.commit()
    return {"ok": True}
