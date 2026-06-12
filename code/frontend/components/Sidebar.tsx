// Sidebar.tsx — I0: brand + lucide icons + border
'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Radar, Newspaper, Flame, CalendarDays, GitBranch, Search,
  Bell, ShoppingBasket, Activity, Settings,
} from 'lucide-react';

const ICONS: Record<string, any> = {
  '今日简报': Newspaper, '热点回溯': Flame, '周报': CalendarDays,
  '专题追踪': GitBranch, '搜索': Search, '我的订阅': Bell,
  '周报素材篮': ShoppingBasket, '信源健康': Activity, '管理后台': Settings,
};

const LINKS = [
  { group: '情报', items: ['今日简报','热点回溯','周报','专题追踪','搜索'] },
  { group: '我的', items: ['我的订阅','周报素材篮'] },
  { group: '系统', items: ['信源健康','管理后台'] },
];

const HREFS: Record<string, string> = {
  '今日简报': '/', '热点回溯': '/events', '周报': '/weekly', '专题追踪': '/topics',
  '搜索': '/search', '我的订阅': '/subscribe', '周报素材篮': '/basket',
  '信源健康': '/source-health', '管理后台': '/admin',
};

export default function Sidebar() {
  const pathname = usePathname();
  const [basketCount, setBasketCount] = useState(0);
  useEffect(() => {
    fetch('/api/basket').then(r => r.json()).then(d => setBasketCount(Array.isArray(d) ? d.length : 0)).catch(() => {});
  }, [pathname]);

  return (
    <aside className="w-[200px] shrink-0 hidden md:block min-h-screen py-6 px-3 border-r border-border" style={{ background: '#FDFCFA' }}>
      {/* Brand */}
      <div className="flex items-center gap-2 mb-4 px-2">
        <Radar size={18} className="text-ink" />
        <span className="text-[13px] font-medium text-ink">AI 情报站</span>
      </div>

      {LINKS.map(({ group, items }) => (
        <div key={group} className="mb-5">
          <p className="text-[10px] uppercase tracking-wider text-ink-dimmed mb-2 px-2">{group}</p>
          <nav className="flex flex-col gap-0.5">
            {items.map(label => {
              const href = HREFS[label];
              const active = pathname === href || (href !== '/' && pathname?.startsWith(href));
              const Icon = ICONS[label];
              return (
                <a key={label} href={href}
                  className={`flex items-center gap-2 text-body px-3 py-1.5 rounded-card transition-colors relative ${
                    active ? 'font-medium text-ink' : 'text-ink-secondary hover:text-ink'
                  }`}
                  style={active ? { background: '#F1EFE8' } : {}}
                >
                  {Icon && <Icon size={16} strokeWidth={1.5} className="shrink-0" />}
                  {label}
                  {label === '周报素材篮' && basketCount > 0 && (
                    <span className="ml-auto text-[11px] font-mono text-ink tabular-nums">{basketCount}</span>
                  )}
                </a>
              );
            })}
          </nav>
        </div>
      ))}
    </aside>
  );
}
