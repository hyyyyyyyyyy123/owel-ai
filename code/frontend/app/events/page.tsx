'use client';
import { useState, useEffect } from 'react';
import HotGridCell from '@/components/HotGridCell';

interface GridCluster {
  id: number; title: string | null; category: string; item_count: number;
  distinct_sources: number; last_active_at: string; first_seen_at: string; state: string;
}

function groupByDate(clusters: GridCluster[]): [string, GridCluster[]][] {
  const groups: Record<string, GridCluster[]> = {};
  clusters.forEach(c => {
    const d = new Date(c.first_seen_at).toLocaleDateString('zh-CN');
    if (!groups[d]) groups[d] = [];
    groups[d].push(c);
  });
  return Object.entries(groups).sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime());
}

export default function EventsPage() {
  const [data, setData] = useState<GridCluster[]>([]);
  const [days, setDays] = useState(14);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/events?days=${days}`)
      .then(r => r.ok ? r.json() : []).then(d => setData(Array.isArray(d) ? d : []))
      .catch(() => setData([])).finally(() => setLoading(false));
  }, [days]);

  const groups = groupByDate(data);

  return (
    <main className="max-w-[1000px] px-6 py-8 min-h-screen">
      <h1 className="text-page-title text-ink mb-4">热点回溯</h1>
      <div className="flex gap-2 mb-6">
        {[7, 14, 30].map(d => (
          <button key={d} onClick={() => setDays(d)}
            className={`text-body px-3 py-1 rounded-tag transition-colors ${
              days === d ? 'text-ink font-medium' : 'text-ink-tertiary hover:text-ink'
            }`}
            style={days === d ? { background: '#F1EFE8' } : {}}
          >{d} 天</button>
        ))}
      </div>

      {loading ? <div className="animate-pulse h-32 rounded-card" style={{ background: '#F5F4F0' }} /> :
       groups.length === 0 ? <p className="text-body text-ink-tertiary">暂无历史热点事件</p> :
       groups.map(([date, items]) => (
         <div key={date} className="mb-section-gap">
           <p className="text-meta text-ink-tertiary mb-3">{date} · {items.length} 个事件</p>
           <div className="grid grid-cols-2 gap-card-gap">
             {items.map((c, i) => <HotGridCell key={c.id} cluster={c} index={i} />)}
           </div>
         </div>
       ))}
    </main>
  );
}
