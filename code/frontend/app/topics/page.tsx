'use client';
import { useState, useEffect } from 'react';

export default function TopicsPage() {
  const [data, setData] = useState<any[]>([]);
  useEffect(() => {
    fetch('/api/topics').then(r => r.json()).then(setData).catch(() => {});
  }, []);

  return (
    <main className="max-w-[1000px] px-6 py-8 min-h-screen">
      <h1 className="text-page-title text-ink mb-6">专题追踪</h1>
      <div className="grid grid-cols-2 gap-card-gap">
        {data.map(t => (
          <a key={t.slug} href={`/topics/${t.slug}`}
            className="block rounded-card border border-border px-card-px py-card-py bg-card hover:border-ink-tertiary/30 transition-colors no-underline">
            <h3 className="text-item-title text-ink">{t.name}</h3>
            <p className="text-body text-ink-tertiary mt-1 truncate">{t.description}</p>
          </a>
        ))}
        {data.length === 0 && <p className="text-body text-ink-tertiary col-span-2">暂无专题</p>}
      </div>
    </main>
  );
}
