// FilterBar.tsx — category capsules with count, dark bg when selected
'use client';
import TagChip from './TagChip';

const CATS = ['模型', '基础设施', '云', '芯片', '应用', '政策'];

interface Props {
  active: string;
  counts: Record<string, number>;
  onChange: (cat: string) => void;
}

export default function FilterBar({ active, counts, onChange }: Props) {
  return (
    <nav className="flex items-center gap-2 overflow-x-auto">
      <button
        onClick={() => onChange('')}
        className={`rounded-tag px-3 py-1 text-tag font-medium transition-colors ${
          active === ''
            ? 'text-white border-0'
            : 'text-ink-secondary hover:text-ink'
        }`}
        style={active === '' ? { background: '#1F1E1C' } : {}}
      >
        全部 {Object.values(counts).reduce((a, b) => a + b, 0)}
      </button>
      {CATS.map(cat => {
        const n = counts[cat] || 0;
        const selected = active === cat;
        return (
          <button
            key={cat}
            onClick={() => onChange(cat)}
            className={`rounded-tag px-3 py-1 text-tag font-medium transition-colors ${
              selected ? 'text-white' : 'text-ink-secondary hover:text-ink'
            }`}
            style={selected ? { background: '#1F1E1C' } : {}}
          >
            {cat} {n}
          </button>
        );
      })}
    </nav>
  );
}
