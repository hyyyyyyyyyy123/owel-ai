"""加工流水线: 未处理 articles -> embedding -> LLM 富化 -> items -> 聚簇 -> 簇标题再生
顺序经过设计: 先 embed 后 LLM —— 若 embedding 都拿不到, 不浪费 LLM 调用。
LLM 失败的文章写入 status='failed' 的占位 item, 不会无限重试(人工在后台可重置)。
"""
import logging
from sqlalchemy import select, text
from sqlalchemy.orm import Session
from ..llm import EnrichResult, ClusterTitleResult, chat_json, embed
from ..models import Article, Item, Source
from ..prompts import build_cluster_title_messages, build_enrich_messages
from .cluster import assign_cluster, needs_title_refresh

log = logging.getLogger("enrich")
BATCH = 20

def process_batch(session: Session) -> int:
    rows = session.execute(
        select(Article, Source).join(Source, Article.source_id == Source.id)
        .outerjoin(Item, Item.article_id == Article.id)
        .where(Item.id.is_(None)).order_by(Article.fetched_at).limit(BATCH)
    ).all()

    done = 0
    for article, source in rows:
        emb = embed(f"{article.title}\n{(article.raw_content or '')[:3000]}")
        if emb is None:
            continue  # embedding 服务抖动, 下轮重试
        result = chat_json(
            build_enrich_messages(source.name, source.weight, article.title,
                                  article.raw_content or ""), EnrichResult)
        if result is None:
            session.add(Item(article_id=article.id, title_zh=article.title[:80],
                             summary="(加工失败)", category="应用", score=0,
                             status="failed", embedding=emb))
            session.commit()
            continue
        item = Item(article_id=article.id, title_zh=result.title_zh,
                    summary=result.summary, impact=result.impact,
                    category=result.category,
                    score=result.score, score_reason=result.score_reason,
                    highlights=result.highlights, entities=result.entities,
                    embedding=emb)
        session.add(item)
        session.flush()
        assign_cluster(session, item)
        session.commit()
        if item.cluster_id and needs_title_refresh(session, item.cluster_id):
            refresh_cluster_title(session, item.cluster_id)
        done += 1
    if done:
        log.info("加工完成 %d 条", done)
    return done

def refresh_cluster_title(session: Session, cluster_id: int) -> None:
    members = session.execute(text(
        "SELECT i.title_zh, i.summary, i.created_at::text AS created_at, s.name AS source "
        "FROM items i JOIN articles a ON a.id=i.article_id JOIN sources s ON s.id=a.source_id "
        "WHERE i.cluster_id=:id AND i.status='ok' ORDER BY i.created_at"
    ), {"id": cluster_id}).mappings().all()
    result = chat_json(build_cluster_title_messages([dict(m) for m in members]),
                       ClusterTitleResult)
    if result:
        session.execute(text(
            "UPDATE clusters SET title=:t, bullets=CAST(:b AS jsonb) WHERE id=:id"
        ), {"t": result.title, "b": __import__("json").dumps(result.bullets, ensure_ascii=False),
            "id": cluster_id})
        session.commit()
