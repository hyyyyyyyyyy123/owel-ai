import { DailyItem } from '@/lib/api';

function scoreColor(s: number): string {
  if (s >= 9) return 'text-emerald-400';
  if (s >= 7) return 'text-sky-400';
  if (s >= 5) return 'text-amber-400';
  return 'text-red-400';
}

export default function ItemCard({ item }: { item: DailyItem }) {
  return (
    <article className="bg-slate-800 rounded-lg p-5 hover:bg-slate-800/70 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold mb-2 leading-relaxed">
            <a href={item.url} target="_blank" rel="noopener" className="text-slate-100 hover:text-sky-300 transition-colors">
              {item.title_zh}
            </a>
          </h3>
          <p className="text-slate-400 text-xs leading-relaxed mb-3 line-clamp-2">
            {item.summary}
          </p>
        </div>
        <span className={`shrink-0 text-lg font-bold ${scoreColor(item.score)}`}>
          {(item.score / 10).toFixed(1)}
        </span>
      </div>

      <div className="flex items-center gap-3 text-xs">
        <span className="text-slate-500">{item.source}</span>
        <span className="text-slate-600">•</span>
        <span className="px-2 py-0.5 rounded bg-slate-700 text-slate-300">
          {item.category}
        </span>
        {item.highlights?.length > 0 && (
          <span className="text-sky-400/60 truncate max-w-xs">
            {item.highlights[0]}
          </span>
        )}
      </div>
    </article>
  );
}
