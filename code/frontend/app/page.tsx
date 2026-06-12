'use client';

import { useState, useEffect, useCallback } from 'react';
import StatStrip from '@/components/StatStrip';
import FilterBar from '@/components/FilterBar';
import { HotZone } from '@/components/HotZone';
import DigestCard, { LOW_THRESHOLD } from '@/components/DigestCard';
import type { HotCluster } from '@/components/HotZone';

interface DailyItem {
  id: number; title_zh: string; summary: string; impact: string; category: string;
  score: number; highlights: string[]; cluster_id: number | null;
  pinned: boolean; created_at: string; source: string; url: string;
}

interface DailyData {
  hot: HotCluster[];
  items: DailyItem[];
  stats: { fetched: number; deduped: number };
}

export default function DailyPage() {
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState<'score' | 'latest'>('score');
  const [data, setData] = useState<DailyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showLow, setShowLow] = useState(false);

  const load = useCallback(async (cat: string, s: 'score' | 'latest') => {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams();
      if (cat) params.set('category', cat);
      if (s) params.set('sort', s);
      const qs = params.toString();
      const res = await fetch(`/api/daily${qs ? '?' + qs : ''}`);
      if (!res.ok) throw new Error(`API ${res.status}`);
      setData(await res.json());
    } catch (e: any) { setError(e.message || '加载失败'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(category, sort); }, [category, sort, load]);

  const catCounts: Record<string, number> = {};
  data?.items.forEach(i => { catCounts[i.category] = (catCounts[i.category] || 0) + 1; });

  const mainItems = data?.items.filter(i => i.score >= LOW_THRESHOLD) ?? [];
  const lowItems = data?.items.filter(i => i.score < LOW_THRESHOLD) ?? [];

  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return (
    <main className="max-w-[1200px] mx-auto px-4 py-8 min-h-screen" style={{ background: '#FDFCFA' }}>
      <header className="flex items-center justify-between mb-4">
        <h1 className="text-page-title text-ink">AI 情报站</h1>
        <StatStrip fetched={data?.stats.fetched ?? 0} deduped={data?.stats.deduped ?? 0} updatedAt={timeStr} />
      </header>

      <div className="flex gap-6 mb-4 -mt-2">
        <button onClick={() => setSort('score')}
          className={`text-body pb-1 border-b-2 transition-colors ${sort === 'score' ? 'text-ink border-ink font-medium' : 'text-ink-tertiary border-transparent hover:text-ink-secondary'}`}>精选</button>
        <button onClick={() => setSort('latest')}
          className={`text-body pb-1 border-b-2 transition-colors ${sort === 'latest' ? 'text-ink border-ink font-medium' : 'text-ink-tertiary border-transparent hover:text-ink-secondary'}`}>最新</button>
      </div>

      <div className="mb-section-gap flex items-center gap-4">
        <div className="flex-1"><FilterBar active={category} counts={catCounts} onChange={setCategory} /></div>
        <form onSubmit={e => { e.preventDefault(); const q = (e.target as any).q.value; if (q.trim()) window.location.href = '/search?q=' + encodeURIComponent(q); }}
          className="shrink-0 flex items-center gap-1.5">
          <input name="q" placeholder="关键词或自然语言提问…" className="border border-border rounded-card px-3 py-1.5 text-[12px] text-ink w-[200px] outline-none focus:border-link" />
          <button type="submit" className="text-[11px] text-white font-medium px-3 py-1.5 rounded-card shrink-0 hover:opacity-90 tracking-wide" style={{ background: '#1F1E1C' }}>搜索</button>
        </form>
      </div>

      {error && (
        <div className="mb-4 p-4 rounded-card border" style={{ background: '#FEF2F2', borderColor: '#FECACA' }}>
          <p className="text-body text-ink-secondary">{error}</p>
          <button onClick={() => load(category, sort)} className="text-meta text-link mt-1 hover:underline">重试</button>
        </div>
      )}

      {!loading && data && sort === 'score' && <HotZone clusters={data.hot} />}

      <div className="flex flex-col gap-card-gap">
        {loading && Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-24 rounded-card animate-pulse" style={{ background: '#F5F4F0' }} />
        ))}

        {!loading && data && mainItems.length === 0 && lowItems.length === 0 && (
          <p className="text-body text-ink-tertiary text-center py-16">暂无文章</p>
        )}

        {!loading && mainItems.map(item => (
          <DigestCard key={item.id} item={item} />
        ))}

        {!loading && lowItems.length > 0 && (
          <div className="mt-section-gap pt-4 border-t border-border">
            <button onClick={() => setShowLow(!showLow)}
              className="text-meta text-ink-tertiary hover:text-ink mb-3">
              低优先级 {lowItems.length} 条 {showLow ? '▲' : '▼'}
            </button>
            {showLow && <div className="flex flex-col gap-card-gap">
              {lowItems.map(item => <DigestCard key={item.id} item={item} lowPriority />)}
            </div>}
          </div>
        )}
      </div>

      <footer className="text-center text-meta text-ink-tertiary py-8 mt-section-gap border-t border-border">
        Owel AI · AI 驱动的科技情报聚合平台
      </footer>
    </main>
  );
}
