from datetime import datetime
from sqlalchemy import (BigInteger, Boolean, DateTime, Float, ForeignKey,
                        Integer, Text, func)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from pgvector.sqlalchemy import Vector

EMBED_DIM = 1024

class Base(DeclarativeBase):
    pass

class Source(Base):
    __tablename__ = "sources"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(Text)
    type: Mapped[str] = mapped_column(Text)
    url: Mapped[str] = mapped_column(Text, unique=True)
    weight: Mapped[float] = mapped_column(Float, default=1.0)
    category_hint: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    fail_count: Mapped[int] = mapped_column(Integer, default=0)
    last_fetched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

class Article(Base):
    __tablename__ = "articles"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("sources.id"))
    url: Mapped[str] = mapped_column(Text, unique=True)
    title: Mapped[str] = mapped_column(Text)
    raw_content: Mapped[str | None] = mapped_column(Text)
    content_hash: Mapped[str] = mapped_column(Text, index=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

class Cluster(Base):
    __tablename__ = "clusters"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    title: Mapped[str | None] = mapped_column(Text)
    bullets: Mapped[list] = mapped_column(JSONB, default=list)
    category: Mapped[str | None] = mapped_column(Text)
    centroid = mapped_column(Vector(EMBED_DIM))
    item_count: Mapped[int] = mapped_column(Integer, default=0)
    distinct_sources: Mapped[int] = mapped_column(Integer, default=0)
    max_score: Mapped[float] = mapped_column(Float, default=0)
    heat: Mapped[float] = mapped_column(Float, default=0)
    state: Mapped[str] = mapped_column(Text, default="active")  # active|pinned|retired
    first_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_active_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

class Item(Base):
    __tablename__ = "items"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    article_id: Mapped[int] = mapped_column(ForeignKey("articles.id"), unique=True)
    cluster_id: Mapped[int | None] = mapped_column(ForeignKey("clusters.id"))
    title_zh: Mapped[str] = mapped_column(Text)
    summary: Mapped[str] = mapped_column(Text)
    impact: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(Text)
    score: Mapped[float] = mapped_column(Float)
    score_reason: Mapped[str | None] = mapped_column(Text)
    highlights: Mapped[list] = mapped_column(JSONB, default=list)
    entities: Mapped[dict] = mapped_column(JSONB, default=dict)
    embedding = mapped_column(Vector(EMBED_DIM))
    is_duplicate: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(Text, default="ok")
    pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

class Digest(Base):
    __tablename__ = "digests"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    type: Mapped[str] = mapped_column(Text)
    date: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    content: Mapped[dict] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(Text, default="draft")

class Subscription(Base):
    __tablename__ = "subscriptions"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    email: Mapped[str] = mapped_column(Text)
    categories: Mapped[list] = mapped_column(JSONB)
    min_score: Mapped[float] = mapped_column(Float, default=7.0)
    frequency: Mapped[str] = mapped_column(Text, default="daily")
    channel: Mapped[str] = mapped_column(Text, default="email")
    webhook_url: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
