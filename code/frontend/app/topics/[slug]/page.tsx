'use client';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import TimelineItem from '@/components/TimelineItem';
import AskAnswerCard from '@/components/AskAnswerCard';

export default function TopicTimelinePage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [askQ, setAskQ] = useState('');
  const [askAnswers, setAskAnswers] = useState<{answer:string;citations:any[]}[]>([]);
  const [askLoading, setAskLoading] = useState(false);

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/topics/${slug}/timeline`)
      .then(r => r.ok ? r.json() : null).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [slug]);

  async function doAsk() {
    if (!askQ.trim() || !slug) return;
    setAskLoading(true);
    try {
      const r = await fetch(`/api/ask?question=${encodeURIComponent(askQ)}&scope_type=topic&scope_id=${slug}`, { method: 'POST' });
      if (r.ok) { const d = await r.json(); setAskAnswers(prev => [...prev, {answer: d.answer||'', citations: d.citations||[]}]); }
      else { setAskAnswers(prev => [...prev, {answer: '回答生成失败', citations: []}]); }
    } catch { setAskAnswers(prev => [...prev, {answer: '回答生成失败', citations: []}]); }
    finally { setAskLoading(false); setAskQ(''); }
  }

  if (loading) return <main className="max-w-[1000px] px-6 py-8"><div className="animate-pulse h-32 rounded-card" style={{ background: '#F5F4F0' }} /></main>;
  if (!data) return <main className="max-w-[1000px] px-6 py-8"><p className="text-body text-ink-tertiary">专题未找到</p></main>;

  const { topic, timeline } = data;
  return (
    <main className="max-w-[1000px] px-6 py-8 min-h-screen">
      <a href="/topics" className="text-meta text-link mb-4 inline-block hover:underline">← 所有专题</a>
      <h1 className="text-page-title text-ink mb-2">{topic.name}</h1>
      <p className="text-body text-ink-secondary mb-1">{topic.description}</p>
      <p className="text-meta text-ink-tertiary mb-6">累计 {timeline.length} 条</p>
      <div className="flex flex-col">
        {timeline.map((item: any) => <TimelineItem key={item.id} item={item} />)}
      </div>

      {/* I3: Ask bar */}
      <div className="mt-section-gap pb-[72px]">
        {askAnswers.map((a, i) => (
          <AskAnswerCard key={i} answer={a.answer} citations={a.citations} />
        ))}
        <form onSubmit={e => { e.preventDefault(); doAsk(); }}
          className="fixed bottom-0 left-0 right-0 border-t border-border p-3" style={{ background: '#FDFCFA', marginLeft: '200px' }}
          onKeyDown={e => e.key === 'Enter' && doAsk()}>
          <div className="max-w-[1000px] mx-auto flex gap-2">
            <input value={askQ} onChange={e => setAskQ(e.target.value)}
              placeholder="就此专题提问…" disabled={askLoading}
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
