'use client';
import { useState, useEffect } from 'react';
import DigestCard from '@/components/DigestCard';
import EmptyState from '@/components/EmptyState';

export default function BasketPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    fetch('/api/basket').then(r => r.json()).then(setItems).catch(() => {}).finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, []);

  async function unstar(id: number) {
    await fetch(`/api/items/${id}/star`, { method: 'POST' });
    setItems(prev => prev.filter(i => i.id !== id));
  }

  return (
    <main className="max-w-[1000px] px-6 py-8 min-h-screen">
      <h1 className="text-page-title text-ink mb-2">周报素材篮</h1>
      <p className="text-meta text-ink-tertiary mb-6">篮内 <strong className="font-mono text-ink">{items.length}</strong> 条素材</p>

      {loading ? <div className="animate-pulse h-32 rounded-card" style={{ background: '#F5F4F0' }} /> :
       items.length === 0 ? <EmptyState text="在简报中点亮星标，周五的素材就攒在这里" /> :
       <div className="flex flex-col gap-card-gap">
         {items.map(item => (
           <div key={item.id} className="relative">
             <button onClick={() => unstar(item.id)}
               className="absolute top-3 right-3 z-10 text-[16px] hover:scale-110 transition-transform"
               title="移除星标">★</button>
             <DigestCard item={item} />
           </div>
         ))}
       </div>}
    </main>
  );
}
