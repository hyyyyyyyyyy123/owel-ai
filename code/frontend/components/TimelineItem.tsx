// TimelineItem.tsx — cluster detail timeline node
import { CATEGORY_COLORS } from '../tailwind.config';
import ScoreBadge from './ScoreBadge';
import HighlightedText from './HighlightedText';
import SourceLabel from './SourceLabel';

export default function TimelineItem({ item, duplicate }: { item: any; duplicate?: boolean }) {
  const c = CATEGORY_COLORS[item.category] ?? CATEGORY_COLORS.default;
  return (
    <div className="flex gap-3">
      {/* Left vertical line */}
      <div className="flex flex-col items-center shrink-0">
        <div className="w-0.5 flex-1" style={{ background: c.bg }} />
      </div>
      {/* Content */}
      <div className={`flex-1 min-w-0 pb-4 ${duplicate ? 'opacity-50' : ''}`}>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-item-title text-ink">
            <a href={item.url} target="_blank" rel="noopener" className="hover:text-link">
              {item.title_zh}
            </a>
          </h3>
          <ScoreBadge score={item.score} />
        </div>
        <p className="text-body text-ink-secondary mt-1">
          <HighlightedText text={item.summary} highlights={item.highlights || []} />
        </p>
        <div className="mt-1.5">
          <SourceLabel source={item.source} time={new Date(item.created_at).toLocaleString('zh-CN')} />
        </div>
      </div>
    </div>
  );
}
