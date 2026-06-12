// HighlightedText.tsx — DESIGN.md L1 attention layer
// Wraps highlights fragments in <mark> with 米黄底纹
export default function HighlightedText({ text, highlights }: { text: string; highlights: string[] }) {
  if (!highlights?.length) return <>{text}</>;
  const escaped = highlights.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = escaped.join('|');
  const parts = text.split(new RegExp(`(${pattern})`, 'g'));
  return (
    <>
      {parts.map((part, i) =>
        highlights.includes(part) ? <mark key={i}>{part}</mark> : part
      )}
    </>
  );
}
