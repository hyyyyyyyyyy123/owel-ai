import type { Metadata } from 'next';
import Sidebar from '@/components/Sidebar';
import './globals.css';

export const metadata: Metadata = {
  title: 'Owel AI — 情报站',
  description: 'AI 情报聚合与热点分析',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen antialiased" style={{ background: '#FDFCFA' }}>
        <div className="flex max-w-[1400px] mx-auto">
          <Sidebar />
          <div className="flex-1 min-w-0">{children}</div>
        </div>
        {/* Mobile bottom tab */}
        <nav className="fixed bottom-0 left-0 right-0 border-t border-border md:hidden flex justify-around py-2" style={{ background: '#FDFCFA' }}>
          <a href="/" className="text-[11px] text-ink-secondary">简报</a>
          <a href="/events" className="text-[11px] text-ink-secondary">回溯</a>
          <a href="/basket" className="text-[11px] text-ink-secondary">素材篮</a>
          <a href="/subscribe" className="text-[11px] text-ink-secondary">订阅</a>
        </nav>
      </body>
    </html>
  );
}
