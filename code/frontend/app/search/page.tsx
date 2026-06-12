'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import DigestCard from '@/components/DigestCard';
import FilterBar from '@/components/FilterBar';
import EmptyState from '@/components/EmptyState';
import AskAnswerCard from '@/components/AskAnswerCard';

function isQuestion(q: string): boolean {
  return /[?？]$/.test(q.trim()) ||
    /^(哪些|如何|为什么|怎么|是否|对比|多少|什么|谁)/.test(q.trim()) ||
    (q.trim().length > 15 && !/^[a-zA-Z0-9\s]+$/.test(q.trim()));
}

export default function SearchPage() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [days, setDays] = useState(90);
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // Ask states
  const [askLoading, setAskLoading] = useState(false);
  const [askAnswer, setAskAnswer] = useState('');
  const [askCitations, setAskCitations] = useState<any[]>([]);
  const [askError, setAskError] = useState<string | null>(null);
  const [isAskMode, setIsAskMode] = useState(false);
  const sp = useSearchParams();

  useEffect(() => {
    inputRef.current?.focus();
    const qp = sp.get('q');
    if (qp) { setQ(qp); setIsAskMode(isQuestion(qp)); }
  }, [sp]);

  // Auto-search when coming from briefing page with ?q=
  const didAuto = useRef(false);
  useEffect(() => {
    if (didAuto.current) return;
    const qp = sp.get('q');
    if (qp && inputRef.current) { didAuto.current = true; inputRef.current.form?.requestSubmit(); }
  }, [sp, q]);

  async function doSearch(e?: React.FormEvent) {
    e?.preventDefault();
    if (!q.trim()) return;
    const isQ = isQuestion(q); setIsAskMode(isQ);
    setLoading(true); setSearched(true); setAskAnswer(''); setAskError(null);
    const params = new URLSearchParams({ q });
    if (category) params.set('category', category);
    if (days) params.set('days', String(days));
    try {
      const r = await fetch(`/api/search?${params}`);
      const d = await r.json();
      setItems(d.items || []); setTotal(d.total || 0);
    } catch { setItems([]); setTotal(0); }
    finally { setLoading(false); }

    // If question, also call ask
    if (isQ) {
      setAskLoading(true);
      try {
        const r2 = await fetch(`/api/ask?question=${encodeURIComponent(q)}&days=${days}`, { method: 'POST' });
        if (r2.ok) {
          const d2 = await r2.json();
          setAskAnswer(d2.answer || ''); setAskCitations(d2.citations || []);
        } else { setAskError('回答生成失败'); }
      } catch { setAskError('回答生成失败'); }
      finally { setAskLoading(false); }
    }
  }

  async function retryAsk() {
    setAskLoading(true); setAskError(null);
    try {
      const r2 = await fetch(`/api/ask?question=${encodeURIComponent(q)}&days=${days}`, { method: 'POST' });
      if (r2.ok) { const d2 = await r2.json(); setAskAnswer(d2.answer||''); setAskCitations(d2.citations||[]); }
      else { setAskError('回答生成失败'); }
    } catch { setAskError('回答生成失败'); }
    finally { setAskLoading(false); }
  }

  const catCounts: Record<string, number> = {};
  items.forEach(i => { catCounts[i.category] = (catCounts[i.category] || 0) + 1; });

  return (
    <main className="max-w-[1000px] px-6 py-8 min-h-screen">
      <h1 className="text-page-title text-ink mb-6">搜索</h1>
      <form onSubmit={doSearch} className="mb-4">
        <input ref={inputRef} value={q} onChange={e => { setQ(e.target.value); setIsAskMode(isQuestion(e.target.value)); }}
          placeholder="搜索条目，或直接提问，如：过去一个月谁在降价？"
          className="w-full border border-border rounded-card px-card-px py-3 text-body text-ink outline-none focus:border-link mb-3" />
        <div className="flex items-center gap-4 flex-wrap">
          <select value={days} onChange={e => setDays(Number(e.target.value))}
            className="border border-border rounded-card px-3 py-1.5 text-meta text-ink bg-page">
            <option value={7}>7 天</option><option value={30}>30 天</option>
            <option value={90}>90 天</option><option value={0}>全部</option>
          </select>
          <button type="submit" className="text-white text-tag font-medium px-4 py-2 rounded-card" style={{ background: '#1F1E1C' }}>
            {isAskMode ? '提问' : '搜索'}
          </button>
        </div>
      </form>

      {searched && <FilterBar active={category} counts={catCounts} onChange={setCategory} />}

      {/* Ask answer card */}
      {searched && isAskMode && (askAnswer || askLoading || askError) && (
        <div className="mt-4">
          <AskAnswerCard answer={askAnswer} citations={askCitations} loading={askLoading} error={askError || undefined} onRetry={retryAsk} />
        </div>
      )}

      {loading && <div className="animate-pulse h-24 rounded-card mt-4" style={{ background: '#F5F4F0' }} />}

      {!loading && searched && items.length === 0 && !askLoading && (
        <div className="mt-12"><EmptyState text="没有找到相关条目，试试换个说法" /></div>
      )}

      {!loading && searched && total > 0 && <p className="text-meta text-ink-tertiary mb-3 mt-4">找到 {total} 条结果</p>}

      <div className="flex flex-col gap-card-gap mt-3">
        {!loading && items.map(item => <DigestCard key={item.id} item={item} />)}
      </div>
    </main>
  );
}
