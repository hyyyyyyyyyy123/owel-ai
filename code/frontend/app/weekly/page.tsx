'use client';
import { useState, useEffect } from 'react';
import EmptyState from '@/components/EmptyState';

export default function WeeklyPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/weekly/latest').then(r => r.ok ? r.json() : null).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, []);

  if (loading) return <main className="max-w-[1000px] px-6 py-8"><div className="animate-pulse h-64 rounded-card" style={{ background: '#F5F4F0' }} /></main>;

  return (
    <main className="max-w-[1000px] px-6 py-8 min-h-screen">
      <h1 className="text-page-title text-ink mb-6">AI 情报周报</h1>
      {!data ? <EmptyState text="首期周报将于周五生成" sub="生成后将在每周一 08:00 推送给订阅者" /> : (
        <>
          <p className="text-body text-ink-tertiary mb-2">{data.date}</p>
          <h2 className="text-[18px] font-medium text-ink mb-4">{data.headline}</h2>
          {data.top_events?.map((e: any, i: number) => (
            <div key={i} className="mb-4 border border-border rounded-card px-card-px py-card-py">
              <h3 className="text-item-title text-ink">{e.title}</h3>
              <p className="text-body text-ink-secondary mt-1">{e.analysis}</p>
            </div>
          ))}
          {data.by_category && <div className="mt-4">
            {Object.entries(data.by_category as Record<string, string>).map(([cat, text]) => (
              <div key={cat} className="mb-3">
                <span className="text-tag text-ink-secondary">{cat}</span>
                <p className="text-body text-ink-secondary mt-0.5">{text}</p>
              </div>
            ))}
          </div>}
        </>
      )}
    </main>
  );
}
