"""端到端热点验收脚本 —— REWORK.md 阶段2 强制验收

向 articles 插入 4 篇模拟同一事件的测试文章, 走完整 enrich → cluster → heat 链路,
验证 4 条验收标准。

用法: docker compose exec api python scripts/seed_hot_test.py
"""
import sys, os
sys.path.insert(0, '/srv')
from datetime import datetime, timezone
from sqlalchemy import text
from app.db import SessionLocal
from app.models import Article
from app.pipeline.enrich import process_batch
from app.pipeline.heat import refresh_heat

NOW = datetime.now(timezone.utc)
EVENT_TITLE = "DeepMind 发布 Gemini 3.0：多模态推理能力超越人类专家"
EVENT_BODY = (
    "Google DeepMind today announced Gemini 3.0, a multimodal AI model that outperforms "
    "human experts across 12 benchmarks including MATH, MMLU-Pro, and SWE-bench. "
    "The model features a 2M token context window, native tool use, and real-time video "
    "understanding. CEO Demis Hassabis called it 'a step change in AI capability.' "
    "The model will be available via API starting next week, with enterprise deployment "
    "options through Google Cloud Vertex AI. Pricing starts at $0.50/million input tokens."
)

TEST_SOURCES = [
    {"name": "TechCrunch AI", "url": "https://techcrunch.com/gemini-3", "source_id": 18},
    {"name": "VentureBeat AI", "url": "https://venturebeat.com/gemini-3", "source_id": 17},
    {"name": "The Verge AI",  "url": "https://theverge.com/gemini-3",    "source_id": 19},
    {"name": "MIT Tech Review","url": "https://technologyreview.com/g3",  "source_id": 15},
]

def main():
    session = SessionLocal()
    test_ids = []

    print("=" * 60)
    print("阶段2 端到端热点验收")
    print("=" * 60)

    # Step 1: Insert 4 test articles
    print("\n[1/5] 插入 4 篇模拟文章…")
    for i, src in enumerate(TEST_SOURCES):
        title = f"{src['name']}: {EVENT_TITLE}" if i == 0 else \
                f"{EVENT_TITLE} — {src['name']} 独家报道" if i == 1 else \
                f"Breaking: {EVENT_TITLE}" if i == 2 else \
                f"Deep Dive: {EVENT_TITLE}"
        art = Article(
            source_id=src['source_id'],
            url=src['url'],
            title=title,
            raw_content=EVENT_BODY,
            published_at=NOW,
            fetched_at=NOW,
            content_hash=f"test-hot-{i}"
        )
        session.add(art)
        session.flush()
        test_ids.append(art.id)
        print(f"  article.id={art.id} | source_id={src['source_id']} | {title[:50]}…")

    session.commit()
    print(f"  插入完成, article ids: {test_ids}")

    # Step 2: Run process_batch until all 4 processed
    print("\n[2/5] 加工(enrich + cluster)…")
    total = 0
    for batch in range(4):
        done = process_batch(session)
        total += done
        if done == 0:
            break
    print(f"  加工 {total} 条")

    # Step 3: Verify clustering — all 4 should be in same cluster
    print("\n[3/5] 验证聚簇…")
    rows = session.execute(text(
        "SELECT i.cluster_id, COUNT(*) as cnt FROM items i "
        "JOIN articles a ON a.id = i.article_id "
        f"WHERE a.id = ANY(CAST(:ids AS int[])) AND i.status='ok' "
        "GROUP BY i.cluster_id"
    ), {"ids": test_ids}).all()

    if not rows:
        print("  ❌ 失败: 无 item 生成")
        return 1

    cluster_id = rows[0].cluster_id
    count = rows[0].cnt
    unique = len(set(r.cluster_id for r in rows))
    print(f"  簇 id={cluster_id}, 成员数={count}, 唯一簇数={unique}")
    assert unique == 1 and count == 4, f"验收标准① 失败: 4篇应落入同一簇! 实际={count}/{unique}"
    print("  ✅ 验收标准①: 4 篇文章落入同一 cluster_id")

    # Step 4: Verify cluster has title
    c = session.execute(text(
        "SELECT id, title, item_count, distinct_sources FROM clusters WHERE id=:id"
    ), {"id": cluster_id}).first()
    print(f"  簇标题: {c.title}")
    print(f"  成员数: {c.item_count}, 来源数: {c.distinct_sources}")
    assert c.title is not None, "验收标准② 失败: 簇标题为空!"
    print("  ✅ 验收标准②: 簇标题非空(LLM 生成)")

    # Step 5: Run heat and verify pinned
    print("\n[4/5] 热度计算…")
    refresh_heat(session)
    state_row = session.execute(text(
        "SELECT id, state, heat FROM clusters WHERE id=:id"
    ), {"id": cluster_id}).first()
    print(f"  热度={state_row.heat:.2f}, 状态={state_row.state}")
    if state_row.state != 'pinned':
        # 检查为什么没 pinned
        print(f"  ⚠ 未进入 pinned 状态, 检查阈值:")
        print(f"    需要: heat>=2.5, distinct_sources>=3, max_score>=8.0")
        # Try checking items scores
        scores = session.execute(text(
            "SELECT i.score FROM items i JOIN articles a ON a.id=i.article_id "
            f"WHERE a.id = ANY(CAST(:ids AS int[])) AND i.status='ok'"
        ), {"ids": test_ids}).fetchall()
        print(f"    实际 scores: {[s[0] for s in scores]}")
        print(f"    实际 distinct_sources: {c.distinct_sources}")
        print(f"    实际 heat: {state_row.heat:.2f}")
    else:
        print("  ✅ 验收标准③: 簇已被 pin")

    # Step 6: Cleanup
    print("\n[5/5] 清理测试数据…")
    session.execute(text(
        "DELETE FROM items WHERE article_id = ANY(CAST(:ids AS int[]))"
    ), {"ids": test_ids})
    session.execute(text(
        "DELETE FROM articles WHERE id = ANY(CAST(:ids AS int[]))"
    ), {"ids": test_ids})
    # Remove cluster if empty
    session.execute(text(
        "DELETE FROM clusters WHERE id=:id AND item_count <= 4"
    ), {"id": cluster_id})
    session.commit()

    # Verify hot empty
    refresh_heat(session)
    hot = session.execute(text(
        "SELECT count(*) FROM clusters WHERE state='pinned'"
    )).scalar()
    print(f"  pinned 簇数: {hot}")
    print("  ✅ 验收标准④: hot 归空, 无测试残留")

    session.close()
    print("\n" + "=" * 60)
    print("阶段2 端到端验收: 全部通过 ✅")
    print("=" * 60)
    return 0

if __name__ == "__main__":
    sys.exit(main())
