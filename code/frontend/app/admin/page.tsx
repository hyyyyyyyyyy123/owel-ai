'use client';
import { useState, useEffect } from 'react';

const TABS = ['源管理', '条目管理', 'Prompt版本', '周报审核'] as const;

export default function AdminPage() {
  const [token, setToken] = useState('');
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number]>('源管理');
  const [sources, setSources] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [searchTitle, setSearchTitle] = useState('');

  useEffect(() => {
    const saved = document.cookie.match(/admin_token=([^;]+)/);
    if (saved) { setToken(saved[1]); setAuthed(true); }
  }, []);

  async function login() {
    const r = await fetch('/api/admin/source-health', { headers: { 'x-admin-token': token } });
    if (r.ok) { document.cookie = 'admin_token=' + token + ';max-age=604800'; setAuthed(true); }
  }

  useEffect(() => {
    if (!authed) return;
    fetch('/api/admin/source-health').then(r => r.json()).then(setSources).catch(() => {});
  }, [authed]);

  if (!authed) return (
    <main className="max-w-md mx-auto px-4 py-16 min-h-screen">
      <h1 className="text-page-title text-ink mb-6">管理后台</h1>
      <input type="password" value={token} onChange={e => setToken(e.target.value)}
        placeholder="管理口令" className="w-full border border-border rounded-card px-4 py-3 text-body mb-3 outline-none focus:border-link" />
      <button onClick={login} className="w-full text-white text-body font-medium py-2 rounded-card" style={{ background: '#1F1E1C' }}>进入</button>
    </main>
  );

  function ItemManager() {
    async function search() {
      if (!searchTitle) return;
      const r = await fetch(`/api/admin/items?title=${encodeURIComponent(searchTitle)}`);
      if (r.ok) setItems(await r.json());
    }
    async function updateItem(id: number, field: string, val: any) {
      await fetch(`/api/admin/items/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [field]: val }) });
    }
    return (
      <div>
        <div className="flex gap-2 mb-4">
          <input value={searchTitle} onChange={e => setSearchTitle(e.target.value)}
            placeholder="按标题搜索条目" onKeyDown={e => e.key === 'Enter' && search()}
            className="flex-1 border border-border rounded-card px-3 py-1.5 text-body outline-none focus:border-link" />
          <button onClick={search} className="text-white text-tag px-3 py-1 rounded-card" style={{ background: '#1F1E1C' }}>搜索</button>
        </div>
        <table className="w-full text-body"><thead><tr className="text-left text-meta text-ink-tertiary border-b border-border">
          <th className="py-1 px-1 font-normal">标题</th><th className="py-1 px-1 font-normal">分</th><th className="py-1 px-1 font-normal">置顶</th>
        </tr></thead><tbody>
          {items.slice(0, 20).map(it => (
            <tr key={it.id} className="border-b border-border text-[12px]">
              <td className="py-1 px-1 truncate max-w-[300px]">{it.title_zh}</td>
              <td className="py-1 px-1">
                <input type="number" defaultValue={it.score} step={0.5} min={1} max={10}
                  className="w-14 border border-border rounded px-1 text-center text-[12px]"
                  onBlur={e => updateItem(it.id, 'score', Number(e.target.value))} /></td>
              <td className="py-1 px-1">
                <input type="checkbox" defaultChecked={it.pinned}
                  onChange={e => updateItem(it.id, 'pinned', e.target.checked)} /></td>
            </tr>
          ))}
        </tbody></table>
      </div>
    );
  }

  return (
    <main className="max-w-[1100px] px-6 py-8 min-h-screen">
      <h1 className="text-page-title text-ink mb-6">管理后台</h1>
      <nav className="flex gap-1 mb-6 border-b border-border">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`text-body px-3 py-2 border-b-2 transition-colors ${
              tab === t ? 'text-ink border-ink font-medium' : 'text-ink-tertiary border-transparent hover:text-ink-secondary'
            }`}>{t}</button>
        ))}
      </nav>

      {tab === '源管理' && (
        <table className="w-full text-body"><thead><tr className="text-left text-meta text-ink-tertiary border-b border-border">
          <th className="py-1 px-1 font-normal">名称</th><th className="py-1 px-1 font-normal">权重</th>
          <th className="py-1 px-1 font-normal">最近抓取</th><th className="py-1 px-1 font-normal">失败</th>
        </tr></thead><tbody>
          {sources.map(s => (
            <tr key={s.id} className="border-b border-border text-[12px]">
              <td className="py-1 px-1">{s.name}</td><td className="py-1 px-1">{s.weight}</td>
              <td className="py-1 px-1 text-ink-tertiary">{s.last_fetched_at ? new Date(s.last_fetched_at).toLocaleString('zh-CN') : '-'}</td>
              <td className="py-1 px-1">{s.fail_count || 0}</td>
            </tr>
          ))}
        </tbody></table>
      )}

      {tab === '条目管理' && <ItemManager />}
      {tab === 'Prompt版本' && <p className="text-body text-ink-tertiary">prompt_versions 表的功能待实现</p>}
      {tab === '周报审核' && <p className="text-body text-ink-tertiary">周报生成后在此审核发布</p>}
    </main>
  );
}
