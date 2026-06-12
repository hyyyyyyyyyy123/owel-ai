// HotZone.tsx — C3 redesign: Top1 full card + 2x2 grid
// Iron law: clusters empty => return null
'use client';
import { CATEGORY_COLORS } from '../tailwind.config';
import HighlightedText from './HighlightedText';
import HotGridCell from './HotGridCell';

export interface HotCluster {
  id: number; title: string | null; bullets: string[]; category: string;
  item_count: number; distinct_sources: number; heat: number;
  first_seen_at: string; last_active_at: string;
}

export function HotZone({ clusters }: { clusters: HotCluster[] }) {
  if (!clusters?.length) return null;

  const top1 = clusters[0];
  const rest = clusters.slice(1, 5); // #2-#5
  const n = rest.length;

  // n=1 or n=3 → last cell col-span-2 fills gap
  const gridCols = n === 2 ? 'grid-cols-2' : 'grid-cols-2';
  const getSpan = (i: number) => {
    if ((n === 1 || n === 3) && i === n - 1) return 'col-span-2';
    return '';
  };

  return (
    <section aria-label="热点事件" className="flex flex-col gap-card-gap mb-section-gap">
      {/* Top 1 — full width card */}
      <Top1Card cluster={top1} />

      {/* Grid #2-#5 — only if n > 0 */}
      {n > 0 && (
        <div className={`grid ${gridCols} gap-card-gap max-md:grid-cols-1`}>
          {rest.map((c, i) => (
            <div key={c.id} className={getSpan(i)}>
              <HotGridCell cluster={c} index={i} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function relTime(iso: string): string {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 36e5);
  return h < 1 ? '刚刚' : h < 24 ? `${h}h前` : `${Math.round(h / 24)}d前`;
}

function Top1Card({ cluster }: { cluster: HotCluster }) {
  const color = CATEGORY_COLORS[cluster.category] ?? CATEGORY_COLORS.default;
  const rawBullets: any[] = Array.isArray(cluster.bullets) ? cluster.bullets : [];
  const bullets: string[] = rawBullets.map((b: any) => (typeof b === 'string' ? b : b?.text || ''));

  return (
    <article
      className="rounded-card border px-6 py-5 flex gap-4 max-md:flex-col max-md:px-card-px max-md:py-card-py"
      style={{
        background: `linear-gradient(135deg, ${color.grad} 0%, #FFFFFF 70%)`,
        borderColor: color.bg,
      }}
    >
      {/* Left: number + content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[22px] font-mono font-medium" style={{ color: '#E24B4A' }}>1</span>
          <h2 className="text-item-title text-ink">{cluster.title || '未命名事件'}</h2>
        </div>

        {bullets.length > 0 && (
          <ul className="flex flex-col gap-1 mb-3">
            {bullets.slice(0, 3).map((b, i) => (
              <li key={i} className="text-body text-ink-secondary leading-relaxed">
                <HighlightedText text={b} highlights={[]} />
              </li>
            ))}
          </ul>
        )}

        <a href={`/cluster/${cluster.id}`} className="text-meta text-link hover:underline">
          展开完整时间线
        </a>
      </div>

      {/* Right: stats */}
      <div className="shrink-0 text-right max-md:text-left max-md:flex max-md:gap-3 max-md:mt-2">
        <div className="text-[28px] font-mono font-medium text-ink mb-1 max-md:text-[20px]">
          {cluster.heat.toFixed(1)}
        </div>
        <p className="text-[11px] text-ink-tertiary leading-relaxed">
          {cluster.item_count} 篇报道<br />
          {cluster.distinct_sources} 个信源<br />
          首报 {relTime(cluster.first_seen_at)}
        </p>
      </div>
    </article>
  );
}
