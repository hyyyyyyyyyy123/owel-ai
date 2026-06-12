// TagChip.tsx — DESIGN.md 1.2 分类色
import { CATEGORY_COLORS } from '../tailwind.config';

export default function TagChip({ category, count }: { category: string; count?: number }) {
  const c = CATEGORY_COLORS[category] ?? CATEGORY_COLORS.default;
  return (
    <span
      className="inline-block rounded-tag px-2 py-0.5 text-tag leading-none"
      style={{ background: c.bg, color: c.fg }}
    >
      {category}{count !== undefined ? ` ${count}` : ''}
    </span>
  );
}
