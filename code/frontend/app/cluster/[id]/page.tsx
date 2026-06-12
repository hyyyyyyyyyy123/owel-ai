'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { CATEGORY_COLORS } from '../../../tailwind.config';
import type { HotCluster } from '@/components/HotZone';
import TimelineItem from '@/components/TimelineItem';
import AskAnswerCard from '@/components/AskAnswerCard';

interface ClusterTimelineItem {
  id: number; title_zh: string; summary: string; category: string;
  score: number; highlights: string[]; cluster_id: number;
  pinned: boolean; created_at: string; source: string; url: string;
  is_duplicate: boolean;
}

interface ClusterData {
  cluster: HotCluster & { centroid?: unknown };
  timeline: ClusterTimelineItem[];
}

export default function ClusterPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<ClusterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDupes, setShowDupes] = useState(false);
  const [askQ, setAskQ] = useState('');
  const [askAnswers, setAskAnswers] = useState<{answer:string;citations:any[]}[]>([]);
  const [askLoading, setAskLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetch(`/api/clusters/${id}`)
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <main className="max-w-[1200px] mx-auto px-4 py-8 min-h-screen" style={{ background: '#FDFCFA' }}>
        <div className="animate-pulse space-y-3">
          <div className="h-40 rounded-card" style={{ background: '#F5F4F0' }} />
          <div className="h-20 rounded-card" style={{ background: '#F5F4F0' }} />
          <div className="h-20 rounded-card" style={{ background: '#F5F4F0' }} />
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="max-w-[1200px] mx-auto px-4 py-16 min-h-screen text-center" style={{ background: '#FDFCFA' }}>
        <p className="text-body text-ink-tertiary">未找到该事件</p>
        <a href="/" className="text-meta text-link mt-2 inline-block hover:underline">返回简报</a>
      </main>
    );
  }

  async function doAsk() {
    if (!askQ.trim() || !id) return;
    setAskLoading(true);
    try {
      const r = await fetch(`/api/ask?question=${encodeURIComponent(askQ)}&scope_type=cluster&scope_id=${id}`, { method: 'POST' });
      if (r.ok) { const d = await r.json(); setAskAnswers(prev => [...prev, {answer: d.answer||'', citations: d.citations||[]}]); }
      else { setAskAnswers(prev => [...prev, {answer: '回答生成失败', citations: []}]); }
    } catch { setAskAnswers(prev => [...prev, {answer: '回答生成失败', citations: []}]); }
    finally { setAskLoading(false); setAskQ(''); }
  }

  const { cluster, timeline } = data || {};
  const nonDupes = timeline.filter(t => !t.is_duplicate);
  const dupes = timeline.filter(t => t.is_duplicate);

  return (
    <main className="max-w-[1200px] mx-auto px-4 py-8 min-h-screen" style={{ background: '#FDFCFA' }}>
      {/* Back link */}
      <a href="/" className="text-meta text-link mb-4 inline-block hover:underline">
        ← 返回简报
      </a>

      {/* Cluster info card — reuse HotClusterCard, remove the "展开" link */}
      <HotClusterCardMinusExpand cluster={cluster} />

      {/* Timeline */}
      <section className="mt-section-gap">
        <h2 className="text-section-title text-ink mb-3">
          全部报道 ({nonDupes.length} 篇
          {dupes.length > 0 ? ` · ${dupes.length} 篇相似` : ''})
        </h2>
        <div className="flex flex-col">
          {nonDupes.map(item => (
            <TimelineItem key={item.id} item={item} duplicate={false} />
          ))}

          {/* Duplicate items — collapsed */}
          {dupes.length > 0 && (
            <div className="mt-2">
              <button
                onClick={() => setShowDupes(!showDupes)}
                className="text-meta text-ink-tertiary hover:text-ink transition-colors"
              >
                {showDupes ? '收起' : `另有 ${dupes.length} 篇相似报道 ▸`}
              </button>
              {showDupes && (
                <div className="mt-2 opacity-60">
                  {dupes.map(item => (
                    <TimelineItem key={item.id} item={item} duplicate />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* I3: Ask bar */}
      <div className="mt-section-gap pb-[72px]">
        {askAnswers.map((a, i) => (
          <AskAnswerCard key={i} answer={a.answer} citations={a.citations} />
        ))}
        <form onSubmit={e => { e.preventDefault(); doAsk(); }}
          className="fixed bottom-0 left-0 right-0 border-t border-border p-3 max-md:left-0" style={{ background: '#FDFCFA', marginLeft: '200px' }}
          onKeyDown={e => e.key === 'Enter' && doAsk()}>
          <div className="max-w-[1000px] mx-auto flex gap-2">
            <input value={askQ} onChange={e => setAskQ(e.target.value)}
              placeholder="就此事件提问…" disabled={askLoading}
              className="flex-1 border border-border rounded-card px-3 py-2 text-body outline-none focus:border-link" />
            <button type="submit" disabled={askLoading}
              className="text-white text-tag font-medium px-4 rounded-card" style={{ background: '#1F1E1C' }}>
              {askLoading ? '…' : '提问'}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

/** HotClusterCard variant — removes the "展开完整时间线" link since we're already on the detail page */
function HotClusterCardMinusExpand({ cluster }: { cluster: HotCluster }) {
  const color = CATEGORY_COLORS[cluster.category] ?? CATEGORY_COLORS.default;
  const rawBullets: any[] = Array.isArray(cluster.bullets) ? cluster.bullets : [];
  const bullets: string[] = rawBullets.map((b: any) => (typeof b === 'string' ? b : b?.text || ''));

  function relTime(iso: string): string {
    const h = Math.round((Date.now() - new Date(iso).getTime()) / 36e5);
    return h < 1 ? '刚刚' : h < 24 ? `${h}h前` : `${Math.round(h / 24)}d前`;
  }

  return (
    <article
      className="rounded-card border px-card-px py-card-py"
      style={{
        background: `linear-gradient(135deg, ${color.grad} 0%, #FFFFFF 70%)`,
        borderColor: color.bg,
      }}
    >
      <div className="flex items-center gap-2 mb-1.5">
        <span className="score-dot" aria-hidden />
        <span className="text-tag font-medium" style={{ color: color.fg }}>热点</span>
        <h2 className="text-section-title text-ink">
          {cluster.title || '未命名事件'}
        </h2>
      </div>
      <p className="text-meta text-ink-tertiary mb-2">
        {cluster.item_count} 篇报道 · {cluster.distinct_sources} 个来源
        · 首报 {relTime(cluster.first_seen_at)}
        · 最新 {relTime(cluster.last_active_at)}
        · 热度 {cluster.heat.toFixed(1)}
      </p>
      {bullets.length > 0 && (
        <ul className="flex flex-col gap-1">
          {bullets.map((b, i) => (
            <li key={i} className="text-body text-ink-secondary leading-relaxed pl-3 border-l-2"
              style={{ borderColor: color.bg }}>{b}</li>
          ))}
        </ul>
      )}
    </article>
  );
}
