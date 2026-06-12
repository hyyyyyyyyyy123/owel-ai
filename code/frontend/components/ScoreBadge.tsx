// ScoreBadge.tsx — DESIGN.md
// 等宽字体 13px/500; >=9 红点; <6 dimmed; 显示原值一位小数, 禁止除法
export default function ScoreBadge({ score }: { score: number }) {
  const v = Number(score).toFixed(1);
  const isHot = score >= 9;
  const isDimmed = score < 6;

  return (
    <span
      className={`inline-flex items-center font-mono text-[13px] font-medium ${
        isDimmed ? 'text-ink-dimmed' : 'text-ink'
      }`}
    >
      {isHot && <span className="score-dot" aria-hidden />}
      {v}
    </span>
  );
}
