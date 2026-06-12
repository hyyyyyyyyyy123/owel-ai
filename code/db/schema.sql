-- AI 情报站 schema v1.0  (PostgreSQL 16 + pgvector)
CREATE EXTENSION IF NOT EXISTS vector;

-- 信息源
CREATE TABLE sources (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  type          TEXT NOT NULL CHECK (type IN ('rss','api','crawler')),
  url           TEXT NOT NULL UNIQUE,
  weight        REAL NOT NULL DEFAULT 1.0,   -- 权威度: 官方1.5 / 一线媒体&论文1.2 / 普通1.0 / 聚合0.7
  category_hint TEXT,                         -- 可空, 辅助 LLM 分类
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  fail_count    INT NOT NULL DEFAULT 0,       -- 连续失败>=5 自动告警并暂停
  last_fetched_at TIMESTAMPTZ
);

-- 原文快照(只进不改)
CREATE TABLE articles (
  id            BIGSERIAL PRIMARY KEY,
  source_id     INT NOT NULL REFERENCES sources(id),
  url           TEXT NOT NULL UNIQUE,
  title         TEXT NOT NULL,
  raw_content   TEXT,
  content_hash  TEXT NOT NULL,                -- sha256(title+前2000字), 第一道精确去重
  published_at  TIMESTAMPTZ,
  fetched_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_articles_hash ON articles(content_hash);

-- 事件簇(热点的载体)
CREATE TABLE clusters (
  id              BIGSERIAL PRIMARY KEY,
  title           TEXT,                       -- LLM 生成的事件级标题
  bullets         JSONB DEFAULT '[]',         -- 最新进展 2-3 条 [{text, highlights[]}]
  category        TEXT,                       -- 簇主导分类(成员众数)
  centroid        vector(1024),               -- 成员 embedding 均值
  item_count      INT NOT NULL DEFAULT 0,
  distinct_sources INT NOT NULL DEFAULT 0,
  max_score       REAL NOT NULL DEFAULT 0,
  heat            REAL NOT NULL DEFAULT 0,    -- 调度器每10分钟刷新的热度快照
  state           TEXT NOT NULL DEFAULT 'active'
                  CHECK (state IN ('active','pinned','retired')),
  first_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_active_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_clusters_state ON clusters(state, heat DESC);
CREATE INDEX idx_clusters_active ON clusters(last_active_at);

-- 加工后的条目(面向展示)
CREATE TABLE items (
  id            BIGSERIAL PRIMARY KEY,
  article_id    BIGINT NOT NULL REFERENCES articles(id) UNIQUE,
  cluster_id    BIGINT REFERENCES clusters(id),
  title_zh      TEXT NOT NULL,
  summary       TEXT NOT NULL,                -- 纯事实摘要, 2句, 含具体数字
  impact        TEXT NOT NULL DEFAULT '',     -- 对我方影响与建议, 动词开头
  category      TEXT NOT NULL CHECK (category IN ('模型','基础设施','云','芯片','应用','政策')),
  score         REAL NOT NULL,                -- 1-10
  score_reason  TEXT,
  highlights    JSONB NOT NULL DEFAULT '[]',  -- ["约 18%","下调 40%"] 前端渲染 <mark>
  entities      JSONB NOT NULL DEFAULT '{}',  -- {companies[], models[], numbers[]}
  embedding     vector(1024),
  is_duplicate  BOOLEAN NOT NULL DEFAULT FALSE, -- 与簇内某条相似度>=0.93, 不在流中展示, 仅计入来源数
  status        TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok','failed','hidden')),
  pinned        BOOLEAN NOT NULL DEFAULT FALSE, -- 人工置顶
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_items_created ON items(created_at DESC);
CREATE INDEX idx_items_cluster ON items(cluster_id);
CREATE INDEX idx_items_embedding ON items USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- 日报/周报
CREATE TABLE digests (
  id          BIGSERIAL PRIMARY KEY,
  type        TEXT NOT NULL CHECK (type IN ('daily','weekly')),
  date        DATE NOT NULL,
  content     JSONB NOT NULL,                 -- 结构化内容, 渲染与推送共用
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  UNIQUE(type, date)
);

-- 订阅(MVP 不做用户系统, email 即身份)
CREATE TABLE subscriptions (
  id          BIGSERIAL PRIMARY KEY,
  email       TEXT NOT NULL,
  categories  JSONB NOT NULL DEFAULT '["模型","基础设施","云","芯片","应用","政策"]',
  min_score   REAL NOT NULL DEFAULT 7.0,
  frequency   TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily','weekly')),
  channel     TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email','wecom','dingtalk')),
  webhook_url TEXT,                           -- 企微/钉钉机器人地址
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE(email, frequency, channel)
);

-- Prompt 版本(调优留痕)
CREATE TABLE prompt_versions (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,                  -- 'enrich' / 'cluster_title' / 'weekly'
  version     TEXT NOT NULL,
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(name, version)
);
