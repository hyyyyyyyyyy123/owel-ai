// DigestCard.tsx — C4: 三态(>=7.5展开/5.5-7.5单行/<5.5降级) + 影响行 + 元信息行
'use client';
import { useState } from 'react';
import ScoreBadge from './ScoreBadge';
import TagChip from './TagChip';
import HighlightedText from './HighlightedText';
import { CATEGORY_COLORS } from '../tailwind.config';

interface Item {
  id: number; title_zh: string; summary: string; impact: string;
  category: string; score: number; highlights: string[];
  source: string; url: string; created_at: string; cluster_id: number | null;
}

function fmtTime(iso: string): string {
  const h = Math.round((Date.now() - new Date(iso).getTime()) / 36e5);
  return h < 1 ? '刚刚' : h < 24 ? `${h}h前` : `${Math.round(h / 24)}d前`;
}

const HIGH_THRESHOLD = 7.5;
const LOW_THRESHOLD = 5.5;

export default function DigestCard({ item, lowPriority }: { item: Item; lowPriority?: boolean }) {
  const s = item.score;
  const isHigh = s >= HIGH_THRESHOLD;
  const isMid = s >= LOW_THRESHOLD && s < HIGH_THRESHOLD;
  const [expanded, setExpanded] = useState(isHigh);

  const color = CATEGORY_COLORS[item.category] ?? CATEGORY_COLORS.default;
  const dimmed = lowPriority && !expanded;

  return (
    <article
      className={`border border-border rounded-card px-card-px py-card-py transition-colors cursor-pointer ${
        dimmed ? 'opacity-50' : ''
      } ${expanded ? 'bg-card' : 'bg-page hover:bg-card'}`}
      onClick={() => !isHigh && setExpanded(!expanded)}
    >
      {/* Row 1: Title + Score */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className={`leading-snug ${isHigh || expanded ? 'text-item-title text-ink' : 'text-[14.5px] font-normal text-ink-secondary leading-snug'}`}>
            <a href={item.url} target="_blank" rel="noopener"
               className="hover:text-link transition-colors" onClick={e => e.stopPropagation()}>
              {item.title_zh}
            </a>
          </h3>
          {!expanded && isMid && (
            <p className="text-body text-ink-tertiary truncate mt-0.5">{item.summary}</p>
          )}
        </div>
        <ScoreBadge score={item.score} />
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="mt-2.5">
          {/* Summary */}
          <p className="text-body text-ink-secondary leading-relaxed mb-2">
            <HighlightedText text={item.summary} highlights={item.highlights} />
          </p>

          {/* Impact line (C2/C4: signature feature) */}
          {item.impact && (
            <div className="flex gap-2 mb-2.5 pl-2" style={{ borderLeft: `2px solid ${color.fg}` }}>
              <span className="text-tag font-medium shrink-0" style={{ color: color.fg }}>影响</span>
              <p className="text-[12.5px] text-ink leading-relaxed">{item.impact}</p>
            </div>
          )}

          {/* Metadata row */}
          <div className="flex items-center gap-2 flex-wrap">
            <ScoreBadge score={item.score} />
            <TagChip category={item.category} />
            <span className="text-[11px] text-ink-tertiary">{item.source}</span>
            <span className="text-[11px] text-ink-tertiary/40">·</span>
            <span className="text-[11px] text-ink-tertiary">{fmtTime(item.created_at)}</span>
            {item.cluster_id && (
              <>
                <span className="text-[11px] text-ink-tertiary/40">·</span>
                <a href={`/cluster/${item.cluster_id}`}
                   className="text-[11px] text-link hover:underline"
                   onClick={e => e.stopPropagation()}>
                  查看事件
                </a>
              </>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export { HIGH_THRESHOLD, LOW_THRESHOLD };
