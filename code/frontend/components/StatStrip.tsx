// StatStrip.tsx — "采集 312 篇 · 去重后 47 条 · 更新于 08:30"
export default function StatStrip({ fetched, deduped, updatedAt }: {
  fetched: number; deduped: number; updatedAt: string;
}) {
  return (
    <div className="flex items-center gap-2 text-meta text-ink-tertiary">
      <span>采集 <strong className="font-medium text-ink">{fetched}</strong> 篇</span>
      <span className="text-ink-tertiary/40">·</span>
      <span>去重后 <strong className="font-medium text-ink">{deduped}</strong> 条</span>
      <span className="text-ink-tertiary/40">·</span>
      <span>更新于 {updatedAt}</span>
    </div>
  );
}
