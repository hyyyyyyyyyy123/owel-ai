// SubscribeForm.tsx — subscription form
'use client';
import { useState } from 'react';

const ALL_CATS = ['模型', '基础设施', '云', '芯片', '应用', '政策'];

export default function SubscribeForm() {
  const [email, setEmail] = useState('');
  const [categories, setCategories] = useState<string[]>(ALL_CATS);
  const [minScore, setMinScore] = useState(7);
  const [submitted, setSubmitted] = useState(false);

  function toggle(cat: string) {
    setCategories(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]);
  }

  async function submit() {
    await fetch('/api/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, categories, min_score: minScore, frequency: 'daily', channel: 'email' }),
    });
    setSubmitted(true);
  }

  return (
    <div className="max-w-md mx-auto p-6">
      <h2 className="text-section-title text-ink mb-4">订阅设置</h2>
      {submitted ? (
        <p className="text-body text-ink-secondary">已保存订阅。我们将向 {email} 发送每日简报。</p>
      ) : (
        <>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="your@email.com"
            className="w-full border border-border rounded-card px-card-px py-2 text-body text-ink mb-4 outline-none focus:border-link" />

          <p className="text-meta text-ink-tertiary mb-2">关注分类</p>
          <div className="flex flex-wrap gap-2 mb-4">
            {ALL_CATS.map(cat => (
              <button key={cat} onClick={() => toggle(cat)}
                className={`rounded-tag px-3 py-1 text-tag transition-colors ${
                  categories.includes(cat) ? 'text-ink' : 'text-ink-dimmed'
                }`}
                style={categories.includes(cat) ? { background: '#ECEAE4' } : { background: '#F5F4F0' }}>
                {cat}
              </button>
            ))}
          </div>

          <p className="text-meta text-ink-tertiary mb-1">最低评分: {minScore}</p>
          <input type="range" min={1} max={10} step={0.5} value={minScore}
            onChange={e => setMinScore(Number(e.target.value))} className="w-full mb-4" />

          <button onClick={submit}
            className="text-white text-tag font-medium px-4 py-2 rounded-card"
            style={{ background: '#1F1E1C' }}>
            保存订阅
          </button>
        </>
      )}
    </div>
  );
}
