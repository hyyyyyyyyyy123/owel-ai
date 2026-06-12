# -*- coding: utf-8 -*-
"""C0 — 事件覆盖率自检脚本
用法: python scripts/coverage_check.py "关键词1,关键词2" "事件名"
"""
import sys, psycopg

DB_URL = "host=localhost port=5432 user=intel password=intel dbname=intel"

def check_event(conn, keywords: list[str], label: str):
    print(f"\n{'='*60}")
    print(f"事件: {label}")
    print(f"关键词: {keywords}")
    print(f"{'='*60}")

    # Build ILIKE pattern
    like_clauses = " OR ".join([
        f"(a.title ILIKE '%{k}%' OR a.raw_content ILIKE '%{k}%')"
        for k in keywords
    ])

    # 1) articles count
    r = conn.execute(
        f"SELECT count(*), count(DISTINCT a.source_id) FROM articles a WHERE {like_clauses}"
    ).fetchone()
    art_cnt, src_cnt = r[0], r[1]
    print(f"  articles 命中: {art_cnt} 篇, 独立信源: {src_cnt}")

    # 2) items count + score distribution
    r = conn.execute(f"""
        SELECT i.status, count(*), round(avg(i.score)::numeric,2), min(i.score), max(i.score)
        FROM items i JOIN articles a ON a.id = i.article_id
        WHERE {like_clauses}
        GROUP BY i.status
    """).fetchall()
    print(f"  items:")
    for row in r:
        print(f"    status={row[0]} cnt={row[1]} avg_score={row[2]} min={row[3]} max={row[4]}")

    # 3) clustering
    r = conn.execute(f"""
        SELECT c.id, c.state, c.heat, c.item_count, c.distinct_sources, c.title
        FROM clusters c
        JOIN items i ON i.cluster_id = c.id
        JOIN articles a ON a.id = i.article_id
        WHERE {like_clauses} AND i.status = 'ok'
        GROUP BY c.id, c.state, c.heat, c.item_count, c.distinct_sources, c.title
        ORDER BY c.heat DESC
    """).fetchall()
    if not r:
        print(f"  聚簇: 无关联簇")
    else:
        print(f"  聚簇:")
        for row in r:
            print(f"    cluster_id={row[0]} state={row[1]} heat={row[2]:.2f} items={row[3]} srcs={row[4]} title={str(row[5])[:50]}")

    # 4) Verdict
    if art_cnt == 0:
        verdict = "SIGNAL_GAP (no articles) -> fix in C1"
    elif not r or not any(rr[1] == 'ok' for rr in r if isinstance(rr, tuple) and len(rr) > 1):
        verdict = "PIPELINE_ISSUE (articles but no valid items)"
    else:
        has_multi = any(rr[3] > 1 for rr in r if rr[0])
        has_pinned = any(rr[1] == 'pinned' for rr in r if rr[0])
        if not has_multi:
            verdict = "NO_CLUSTER (items exist but single-member clusters)"
        elif not has_pinned:
            verdict = f"NOT_PINNED (multi-member cluster but below threshold: heat>=2.5, srcs>=3, max>=8)"
        else:
            verdict = "PINNED (already in hot zone)"
    print(f"\n  VERDICT: {verdict}")


def main():
    events = [
        (["Fable 5", "Mythos 5", "Fable"], "Anthropic Fable 5 / Mythos 5"),
        (["Gemini 3.0", "Gemini 3", "DeepMind Gemini"], "Google Gemini 3.0 发布"),
        (["Grok safety", "xAI Colossus", "Grok"], "xAI Grok 安全争议 & Colossus"),
    ]

    conn = psycopg.connect(DB_URL)
    for keywords, label in events:
        check_event(conn, keywords, label)
    conn.close()
    print("\n" + "="*60)
    print("C0 诊断完成")
    print("="*60)

if __name__ == "__main__":
    main()
