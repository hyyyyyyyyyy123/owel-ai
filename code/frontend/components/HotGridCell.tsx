// HotGridCell.tsx — C3 compact grid cell for hot clusters #2-#5
import { CATEGORY_COLORS } from '../tailwind.config';

export interface GridCluster {
  id: number; title: string | null; category: string;
  item_count: number; distinct_sources: number; last_active_at: string;
}

export default function HotGridCell({ cluster, index }: { cluster: GridCluster; index: number }) {
  const num = index + 2; // #2-#5 (index 0 is Top1)
  return (
    <a href={`/cluster/${cluster.id}`}
       className="block rounded-card border px-card-px py-card-py bg-card hover:border-ink-tertiary/40 transition-colors no-underline">
      <span className="text-meta font-mono" style={{ color: '#A8A49C' }}>{String(num).padStart(2, '0')}</span>
      <h3 className="text-[12.5px] font-medium text-ink mt-1.5 line-clamp-2 leading-snug">
        {cluster.title || '未命名事件'}
      </h3>
      <p className="text-[11px] text-ink-tertiary mt-2">
        {cluster.distinct_sources} 个信源 · 最新 {relTime(cluster.last_active_at)}
      </p>
    </a>
  );
}

function relTime(iso: string): string {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 36e5);
  return h < 1 ? '刚刚' : h < 24 ? `${h}h前` : `${Math.round(h / 24)}d前`;
}
