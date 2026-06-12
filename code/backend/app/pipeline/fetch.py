"""RSS 抓取: feedparser 拉取 -> hash 去重 -> 写入 articles。
失败处理: 单源异常不影响其他源; fail_count 连续累计, >=5 时打 error 日志(MVP 后接告警)。
"""
import hashlib
import logging
from datetime import datetime, timezone
import feedparser
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..models import Article, Source

log = logging.getLogger("fetch")

def _hash(title: str, content: str) -> str:
    return hashlib.sha256((title + content[:2000]).encode()).hexdigest()

def fetch_all(session: Session) -> int:
    new_count = 0
    sources = session.scalars(select(Source).where(Source.active.is_(True),
                                                   Source.type == "rss")).all()
    for src in sources:
        try:
            feed = feedparser.parse(src.url)
            for entry in feed.entries[:30]:
                url = entry.get("link")
                title = entry.get("title", "")
                content = (entry.get("summary") or
                           (entry.get("content") or [{}])[0].get("value", ""))
                if not url or not title:
                    continue
                h = _hash(title, content)
                exists = session.scalar(select(Article.id).where(
                    (Article.url == url) | (Article.content_hash == h)))
                if exists:
                    continue
                pub = entry.get("published_parsed")
                session.add(Article(
                    source_id=src.id, url=url, title=title, raw_content=content,
                    content_hash=h,
                    published_at=datetime(*pub[:6], tzinfo=timezone.utc) if pub else None))
                new_count += 1
            src.fail_count = 0
            src.last_fetched_at = datetime.now(timezone.utc)
        except Exception as e:
            src.fail_count += 1
            (log.error if src.fail_count >= 5 else log.warning)(
                "源 %s 抓取失败(连续%d次): %s", src.name, src.fail_count, e)
        session.commit()
    log.info("抓取完成, 新增 %d 篇", new_count)
    return new_count
