// AskAnswerCard.tsx — I2 RAG answer card
'use client';
import { useState } from 'react';

interface Citation { n: number; item_id: number; title_zh: string; url: string; }

export default function AskAnswerCard({ answer, citations, loading, error, onRetry }: {
  answer?: string; citations?: Citation[]; loading?: boolean; error?: string; onRetry?: () => void;
}) {
  const [showSources, setShowSources] = useState(false);

  if (error) return (
    <div className="rounded-card border px-5 py-4 mb-4" style={{ borderColor: '#FECACA', background: '#FEF2F2' }}>
      <p className="text-body text-ink-secondary">{error}</p>
      {onRetry && <button onClick={onRetry} className="text-meta text-link mt-1 hover:underline">重试</button>}
    </div>
  );

  if (loading) return (
    <div className="rounded-card border px-5 py-4 mb-4 animate-pulse" style={{ borderColor: '#DEDBF8', background: '#FDFCFA' }}>
      <div className="h-4 w-48" style={{ background: '#F5F4F0' }} />
      <div className="h-3 w-full mt-2" style={{ background: '#F5F4F0' }} />
      <div className="h-3 w-3/4 mt-1" style={{ background: '#F5F4F0' }} />
    </div>
  );

  if (!answer) return null;

  // Replace [n] with superscript links
  const parsed = answer.replace(/\[(\d+)\]/g, '<sup class="text-link cursor-pointer font-mono text-[11px] mx-0.5" data-cite="$1">$1</sup>');

  return (
    <div className="rounded-card border px-5 py-4 mb-4" style={{ borderColor: '#DEDBF8', background: '#FDFCFA' }}>
      <div className="flex items-center gap-2 mb-3">
        <span className="score-dot" style={{ background: '#7C3AED' }} />
        <span className="text-tag font-medium" style={{ color: '#7C3AED' }}>AI 综合回答 · 基于 {citations?.length || '?'} 条情报</span>
      </div>
      <div className="text-body text-ink leading-relaxed [&_sup]:text-link [&_sup]:cursor-pointer"
        dangerouslySetInnerHTML={{ __html: parsed }} />
      {citations && citations.length > 0 && (
        <div className="mt-3 pt-3 border-t border-border">
          <button onClick={() => setShowSources(!showSources)}
            className="text-meta text-ink-tertiary hover:text-ink">{showSources ? '收起' : `引用的 ${citations.length} 条情报 ▸`}
          </button>
          {showSources && (
            <ol className="mt-2 text-meta text-ink-tertiary space-y-1">
              {citations.map(c => (
                <li key={c.n} value={c.n}>
                  <a href={c.url} target="_blank" className="text-link hover:underline">[{c.n}] {c.title_zh}</a>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
