// SourceLabel.tsx — L3 auxiliary layer
export default function SourceLabel({
  source, time, clusterSize,
}: {
  source: string; time: string; clusterSize?: number;
}) {
  return (
    <div className="flex items-center gap-1.5 text-meta text-ink-tertiary">
      <span>{source}</span>
      <span className="text-ink-tertiary/40">·</span>
      <span>{time}</span>
      {clusterSize ? (
        <>
          <span className="text-ink-tertiary/40">·</span>
          <span>同簇 {clusterSize} 篇</span>
        </>
      ) : null}
    </div>
  );
}
