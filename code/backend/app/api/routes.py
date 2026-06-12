"""API — Owel AI"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session
from ..db import SessionLocal
from ..pipeline.heat import get_hot_clusters

router = APIRouter()

def get_db():
    db = SessionLocal()
    try: yield db
    finally: db.close()

ITEM_COLS = ("i.id, i.title_zh, i.summary, i.impact, i.category, i.score, i.highlights, "
             "i.cluster_id, i.pinned, i.created_at, s.name AS source, a.url, i.starred")

@router.get("/daily")
def daily(category: str | None = None, sort: str = "score", db: Session = Depends(get_db)):
    hot = get_hot_clusters(db) if sort == "score" else []
    pinned_ids = [c["id"] for c in hot] or [0]
    cat_filter = "AND i.category = :cat" if category else ""
    order = "i.pinned DESC, i.score DESC, i.created_at DESC" if sort == "score" else "i.created_at DESC"
    items = db.execute(text(f"""
        SELECT {ITEM_COLS} FROM items i JOIN articles a ON a.id=i.article_id
        JOIN sources s ON s.id=a.source_id WHERE i.status='ok' AND i.is_duplicate=FALSE
        AND i.created_at > now() - interval '24 hours'
        AND (i.cluster_id IS NULL OR i.cluster_id != ALL(:pinned)) {cat_filter}
        ORDER BY {order} LIMIT 100
    """), {"pinned": pinned_ids, **({"cat": category} if category else {})}).mappings().all()
    stats = db.execute(text(
        "SELECT count(*) FILTER (WHERE fetched_at > now() - interval '24 hours') AS fetched FROM articles")).first()
    return {"hot": hot, "items": [dict(r) for r in items], "stats": {"fetched": stats.fetched, "deduped": len(items)}}

@router.get("/clusters/{cluster_id}")
def cluster_detail(cluster_id: int, db: Session = Depends(get_db)):
    c = db.execute(text("SELECT * FROM clusters WHERE id=:id"), {"id": cluster_id}).mappings().first()
    if not c: raise HTTPException(404)
    members = db.execute(text(f"""
        SELECT {ITEM_COLS}, i.is_duplicate FROM items i JOIN articles a ON a.id=i.article_id
        JOIN sources s ON s.id=a.source_id WHERE i.cluster_id=:id AND i.status='ok' ORDER BY i.created_at DESC
    """), {"id": cluster_id}).mappings().all()
    return {"cluster": dict(c), "timeline": [dict(m) for m in members]}

@router.get("/search")
def search(q: str, category: str | None = None, min_score: float = 0, days: int = 90, db: Session = Depends(get_db)):
    from ..llm import embed as embed_fn
    q_emb = embed_fn(q)
    day_f = f"AND a.fetched_at > now() - interval '{days} days'" if days else ""
    cat_f = "AND i.category = :cat" if category else ""
    params = {"q": q, **({"cat": category} if category else {})}
    kw = db.execute(text(f"""
        SELECT {ITEM_COLS}, ts_rank(a.search_vec, plainto_tsquery('simple', :q)) AS rank
        FROM items i JOIN articles a ON a.id=i.article_id JOIN sources s ON s.id=a.source_id
        WHERE i.status='ok' AND a.search_vec @@ plainto_tsquery('simple', :q) {day_f} {cat_f}
        ORDER BY rank DESC LIMIT 50
    """), params).mappings().all()
    sem = []
    if q_emb:
        sem = db.execute(text(f"""
            SELECT {ITEM_COLS}, 1-(i.embedding <=> CAST(:emb AS vector)) AS rank
            FROM items i JOIN articles a ON a.id=i.article_id JOIN sources s ON s.id=a.source_id
            WHERE i.status='ok' AND i.embedding IS NOT NULL {day_f} {cat_f}
            ORDER BY i.embedding <=> CAST(:emb AS vector) LIMIT 50
        """), {"emb": str(q_emb), **({"cat": category} if category else {})}).mappings().all()
    seen = set(); merged = []
    for r in sorted(list(kw)+list(sem), key=lambda x: x.get('rank',0), reverse=True):
        if r['id'] not in seen: seen.add(r['id']); merged.append(dict(r))
        if len(merged) >= 50: break
    return {"items": merged, "total": len(merged), "query": q}

@router.get("/admin/source-health")
def source_health(db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT s.id, s.name, s.weight, s.url, s.type, s.category_hint, s.last_fetched_at, s.fail_count,
               count(a.id) FILTER (WHERE a.fetched_at > now() - interval '7 days') AS articles_7d
        FROM sources s LEFT JOIN articles a ON a.source_id = s.id
        GROUP BY s.id, s.name, s.weight, s.url, s.type, s.category_hint, s.last_fetched_at, s.fail_count
        ORDER BY articles_7d ASC, s.weight DESC
    """)).mappings().all()
    return [dict(r) for r in rows]

@router.get("/events")
def history_events(days: int = 14, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT id, title, bullets, category, item_count, distinct_sources, heat, state, first_seen_at, last_active_at
        FROM clusters WHERE (state='pinned')
           OR (state='retired' AND item_count>=3 AND last_active_at>now()-(:d||' days')::interval)
        ORDER BY first_seen_at DESC LIMIT 50
    """), {"d": str(days)}).mappings().all()
    return [dict(r) for r in rows]

@router.post("/items/{item_id}/star")
def toggle_star(item_id: int, db: Session = Depends(get_db)):
    db.execute(text("UPDATE items SET starred = NOT starred WHERE id=:id"), {"id": item_id}); db.commit()
    return {"starred": db.execute(text("SELECT starred FROM items WHERE id=:id"), {"id": item_id}).scalar()}

@router.get("/basket")
def basket(db: Session = Depends(get_db)):
    rows = db.execute(text(f"SELECT {ITEM_COLS} FROM items i JOIN articles a ON a.id=i.article_id "
        "JOIN sources s ON s.id=a.source_id WHERE i.starred=TRUE ORDER BY i.created_at DESC LIMIT 100")).mappings().all()
    return [dict(r) for r in rows]

@router.get("/subscriptions/preview")
def sub_preview(min_score: float = 7.0, categories: str | None = None, db: Session = Depends(get_db)):
    cats = categories.split(",") if categories else None
    cat_f = "AND i.category = ANY(CAST(:cats AS text[]))" if cats else ""
    r = db.execute(text(f"""
        SELECT count(*) FROM items i WHERE i.status='ok' AND i.is_duplicate=FALSE
        AND i.score >= :ms AND i.created_at > now() - interval '24 hours' {cat_f}
    """), {"ms": min_score, **({"cats": cats} if cats else {})}).scalar()
    return {"count": r, "min_score": min_score}

@router.get("/admin/items")
def admin_items(title: str = "", limit: int = 50, db: Session = Depends(get_db)):
    rows = db.execute(text(f"SELECT i.id, i.title_zh, i.score, i.pinned, i.status FROM items i "
        "WHERE i.title_zh ILIKE '%' || :t || '%' ORDER BY i.id DESC LIMIT :l"),
        {"t": title, "l": limit}).mappings().all()
    return [dict(r) for r in rows]

@router.patch("/admin/items/{item_id}")
def admin_update_item(item_id: int, body: dict, db: Session = Depends(get_db)):
    allowed = {"score", "pinned", "status"}
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates: raise HTTPException(400)
    sets = ", ".join(f"{k}=:{k}" for k in updates)
    db.execute(text(f"UPDATE items SET {sets} WHERE id=:id"), {**updates, "id": item_id}); db.commit()
    return {"ok": True}

@router.get("/topics")
def topics_list(db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT * FROM topics WHERE active=TRUE ORDER BY created_at DESC")).mappings().all()
    return [dict(r) for r in rows]

@router.get("/topics/{slug}/timeline")
def topic_timeline(slug: str, db: Session = Depends(get_db)):
    topic = db.execute(text("SELECT * FROM topics WHERE slug=:s"), {"s": slug}).mappings().first()
    if not topic: raise HTTPException(404)
    if topic["embedding"]:
        rows = db.execute(text(f"""
            SELECT {ITEM_COLS}, 1-(i.embedding <=> CAST(:emb AS vector)) AS sim
            FROM items i JOIN articles a ON a.id=i.article_id JOIN sources s ON s.id=a.source_id
            WHERE i.status='ok' AND i.embedding IS NOT NULL
            AND i.created_at > now() - interval '180 days'
            AND 1-(i.embedding <=> CAST(:emb AS vector)) >= 0.78
            ORDER BY i.created_at DESC LIMIT 200
        """), {"emb": str(topic["embedding"])}).mappings().all()
    else:
        rows = []
    return {"topic": dict(topic), "timeline": [dict(r) for r in rows]}

@router.post("/admin/topics")
def admin_create_topic(body: dict, db: Session = Depends(get_db)):
    from ..llm import embed as embed_fn
    name = body.get("name",""); desc = body.get("description",""); kw = body.get("keywords",[])
    slug = body.get("slug", name.lower().replace(" ","-"))
    emb_text = f"{name} {desc} {' '.join(kw)}"
    emb = embed_fn(emb_text)
    db.execute(text(
        "INSERT INTO topics (slug,name,description,keywords,embedding) VALUES (:s,:n,:d,CAST(:k AS jsonb),CAST(:e AS vector)) "
        "ON CONFLICT (slug) DO UPDATE SET name=:n,description=:d,keywords=CAST(:k AS jsonb),embedding=CAST(:e AS vector)"),
        {"s":slug,"n":name,"d":desc,"k":__import__("json").dumps(kw,ensure_ascii=False),"e":str(emb)})
    db.commit()
    return {"ok": True, "slug": slug}

class SubIn(BaseModel):
    email: str; categories: list[str] = ["模型","基础设施","云","芯片","应用","政策"]
    min_score: float = 7.0; frequency: str = "daily"; channel: str = "email"; webhook_url: str | None = None

@router.post("/ask")
def ask(question: str, scope_type: str = "all", scope_id: str | None = None, days: int = 90, db: Session = Depends(get_db)):
    """I1: RAG 问答 — 混合检索 Top12 → LLM 生成带引用回答"""
    import re
    from ..llm import embed as embed_fn
    from ..prompts import build_ask_messages
    from ..config import settings

    q_emb = embed_fn(question)
    if not q_emb:
        raise HTTPException(500, "embedding failed")

    day_f = f"AND a.fetched_at > now() - interval '{days} days'" if days else ""
    scope_f = ""
    sp = {}
    if scope_type == "cluster" and scope_id:
        scope_f = "AND i.cluster_id = :sid"; sp = {"sid": int(scope_id)}

    sem = db.execute(text(f"""
        SELECT {ITEM_COLS}, 1-(i.embedding <=> CAST(:emb AS vector)) AS rank
        FROM items i JOIN articles a ON a.id=i.article_id JOIN sources s ON s.id=a.source_id
        WHERE i.status='ok' AND i.is_duplicate=FALSE AND i.embedding IS NOT NULL {day_f} {scope_f}
        ORDER BY i.embedding <=> CAST(:emb AS vector) LIMIT 30
    """), {"emb": str(q_emb), **sp}).mappings().all()

    # Keyword supplement
    kw = db.execute(text(f"""
        SELECT {ITEM_COLS}, ts_rank(a.search_vec, plainto_tsquery('simple', :q)) AS rank
        FROM items i JOIN articles a ON a.id=i.article_id JOIN sources s ON s.id=a.source_id
        WHERE i.status='ok' AND i.is_duplicate=FALSE AND a.search_vec @@ plainto_tsquery('simple', :q) {day_f} {scope_f}
        ORDER BY rank DESC LIMIT 30
    """), {"q": question, **sp}).mappings().all()

    seen = set(); merged = []
    for r in sorted(list(sem)+list(kw), key=lambda x: x.get('rank',0), reverse=True):
        if r['id'] not in seen: seen.add(r['id']); merged.append(dict(r))
        if len(merged) >= 12: break

    if not merged:
        return {"answer": "情报库暂未收录相关信息，请尝试扩大时间范围或更换关键词。", "citations": [], "used_items": 0}

    from ..llm import llm
    msgs = build_ask_messages(question, merged)
    try:
        resp = llm.chat.completions.create(model=settings.llm_model, messages=msgs, temperature=0.2, max_tokens=1500)
        answer = resp.choices[0].message.content or ""
    except Exception as e:
        raise HTTPException(502, f"LLM failed: {e}")

    # Extract citations
    cited_nums = set(int(n) for n in re.findall(r'\[(\d+)\]', answer) if 1 <= int(n) <= len(merged))
    citations = [{"n": n, "item_id": merged[n-1]["id"], "title_zh": merged[n-1]["title_zh"], "url": merged[n-1]["url"]} for n in sorted(cited_nums)]
    return {"answer": answer, "citations": citations, "used_items": len(merged)}

@router.post("/subscriptions")
def create_sub(sub: SubIn, db: Session = Depends(get_db)):
    db.execute(text("INSERT INTO subscriptions(email,categories,min_score,frequency,channel,webhook_url) "
        "VALUES (:e,CAST(:c AS jsonb),:m,:f,:ch,:w) ON CONFLICT (email,frequency,channel) DO UPDATE SET "
        "categories=EXCLUDED.categories,min_score=EXCLUDED.min_score,active=TRUE"),
        {"e":sub.email,"c":__import__("json").dumps(sub.categories,ensure_ascii=False),
         "m":sub.min_score,"f":sub.frequency,"ch":sub.channel,"w":sub.webhook_url}); db.commit()
    return {"ok": True}
