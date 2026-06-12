// EmptyState.tsx — I0 redesign: icon + primary + secondary text, vertically centered
import { ReactNode } from 'react';
import { SearchX } from 'lucide-react';

export default function EmptyState({ icon, text, sub }: {
  icon?: ReactNode; text: string; sub?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-2">
      {icon || <SearchX size={24} strokeWidth={1.5} className="text-ink-tertiary" />}
      <p className="text-body text-ink-secondary">{text}</p>
      {sub && <p className="text-meta text-ink-tertiary">{sub}</p>}
    </div>
  );
}
