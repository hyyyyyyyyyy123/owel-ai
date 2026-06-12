// components/HotZone.tsx —— 签名组件参考实现。
// 其余组件由 DeepSeek 按 DESIGN.md 第3节自行实现, 但本文件的两条铁律不可改:
//   1. clusters 为空 ⇒ return null(不渲染容器、不渲染占位文案)
//   2. 渐变只在 HotClusterCard 背景出现, 135deg / 70% 截止
import { CATEGORY_COLORS } from "../tailwind.config";

type Bullet = { text: string; highlights: string[] };
export type HotCluster = {
  id: number; title: string; bullets: Bullet[]; category: string;
  item_count: number; distinct_sources: number;
  first_seen_at: string; last_active_at: string; newSinceLastVisit?: number;
};

export function HotZone({ clusters }: { clusters: HotCluster[] }) {
  if (!clusters?.length) return null; // 宁缺毋滥: 安静的日子, 页面回到纯时间轴
  return (
    <section aria-label="热点事件" className="flex flex-col gap-2 mb-6">
      {clusters.map((c) => <HotClusterCard key={c.id} cluster={c} />)}
    </section>
  );
}

export function Highlighted({ text, highlights }: Bullet) {
  if (!highlights?.length) return <>{text}</>;
  const pattern = highlights.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return (
    <>
      {text.split(new RegExp(`(${pattern})`, "g")).map((part, i) =>
        highlights.includes(part)
          ? <mark key={i} className="bg-highlight text-ink font-medium rounded-[3px] px-1">{part}</mark>
          : part
      )}
    </>
  );
}

function relTime(iso: string): string {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 36e5);
  return h < 1 ? "刚刚" : h < 24 ? `${h} 小时前` : `${Math.round(h / 24)} 天前`;
}

export function HotClusterCard({ cluster }: { cluster: HotCluster }) {
  const color = CATEGORY_COLORS[cluster.category] ?? CATEGORY_COLORS["政策"];
  return (
    <article
      className="rounded-card border p-4"
      style={{
        background: `linear-gradient(135deg, ${color.grad} 0%, #FFFFFF 70%)`,
        borderColor: color.bg,
      }}
    >
      <div className="flex items-center gap-2 mb-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-hot" aria-hidden />
        <span className="text-[11px] font-medium" style={{ color: color.fg }}>热点</span>
        <h2 className="text-base font-medium text-ink">{cluster.title}</h2>
      </div>
      <p className="text-xs text-ink-tertiary mb-2">
        {cluster.item_count} 篇报道 · {cluster.distinct_sources} 个来源
        · 首报 {relTime(cluster.first_seen_at)} · 最新 {relTime(cluster.last_active_at)}
        {cluster.newSinceLastVisit ? (
          <span className="ml-2 bg-highlight text-ink rounded-[3px] px-1 font-medium">
            +{cluster.newSinceLastVisit} 新增
          </span>
        ) : null}
      </p>
      <ul className="flex flex-col gap-1 mb-2">
        {cluster.bullets.slice(0, 3).map((b, i) => (
          <li key={i} className="text-[13px] leading-relaxed text-ink-secondary">
            <Highlighted {...b} />
          </li>
        ))}
      </ul>
      <a href={`/cluster/${cluster.id}`} className="text-xs text-link">展开完整时间线</a>
    </article>
  );
}
