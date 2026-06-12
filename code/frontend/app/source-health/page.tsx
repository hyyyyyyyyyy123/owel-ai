'use client';
import { useState, useEffect } from 'react';

export default function SourceHealthPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/source-health').then(r => r.json()).then(setData).catch(console.error).finally(() => setLoading(false));
  }, []);

  const total = data.length;
  const zeroProd = data.filter(s => s.articles_7d === 0).length;
  const failing = data.filter(s => (s.fail_count || 0) > 0).length;

  return (
    <main className="max-w-[1000px] px-6 py-8 min-h-screen">
      <h1 className="text-page-title text-ink mb-4">信源健康</h1>
      <p className="text-meta text-ink-tertiary mb-6">
        <strong className="font-mono text-ink">{total}</strong> 个源
        · <strong className="font-mono text-ink">{zeroProd}</strong> 个零产出
        · <strong className="font-mono text-ink">{failing}</strong> 个连续失败
      </p>

      {loading ? <div className="animate-pulse h-64 rounded-card" style={{ background: '#F5F4F0' }} /> :
      <table className="w-full text-body"><thead><tr className="text-left text-meta text-ink-tertiary border-b border-border">
        <th className="py-2 px-2 font-normal">源</th><th className="py-2 px-2 font-normal">权重</th>
        <th className="py-2 px-2 font-normal">最近抓取</th><th className="py-2 px-2 font-normal">失败</th>
        <th className="py-2 px-2 font-normal text-right">7天产出</th>
      </tr></thead><tbody>
        {data.map(s => {
          const dead = s.articles_7d === 0;
          return (
            <tr key={s.id} className={`border-b border-border ${dead ? 'text-ink-dimmed' : 'text-ink'}`}>
              <td className="py-2 px-2 text-[12px]">{dead ? '⚠ ' : ''}{s.name}</td>
              <td className="py-2 px-2 text-[12px]">{s.weight}</td>
              <td className="py-2 px-2 text-[11px] text-ink-tertiary">
                {s.last_fetched_at ? new Date(s.last_fetched_at).toLocaleString('zh-CN') : '-'}
              </td>
              <td className="py-2 px-2 text-[12px]">{s.fail_count || 0}</td>
              <td className="py-2 px-2 text-[12px] font-mono text-right">{s.articles_7d}</td>
            </tr>
          );
        })}
      </tbody></table>}
    </main>
  );
}
