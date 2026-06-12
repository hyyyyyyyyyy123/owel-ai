'use client';
// components-preview/page.tsx — Phase 3 delivery: all 12 components, all states
import ScoreBadge from '@/components/ScoreBadge';
import TagChip from '@/components/TagChip';
import SourceLabel from '@/components/SourceLabel';
import HighlightedText from '@/components/HighlightedText';
import DigestCard from '@/components/DigestCard';
import StatStrip from '@/components/StatStrip';
import FilterBar from '@/components/FilterBar';
import TimelineItem from '@/components/TimelineItem';
import SubscribeForm from '@/components/SubscribeForm';
import EmptyState from '@/components/EmptyState';
import { HotZone } from '@/components/HotZone';
import type { HotCluster } from '@/components/HotZone';

const mockItem = (overrides: any = {}) => ({
  id: 1, title_zh: 'DeepMind 发布 Gemini 3.0 多模态模型', summary: 'Google DeepMind 宣布 Gemini 3.0，在 12 项基准测试中超越人类专家。模型具备 2M token 上下文窗口。',
  category: '模型', score: 9.5, highlights: ['12 项基准测试', '2M token'], source: 'TechCrunch',
  url: '#', created_at: new Date().toISOString(), cluster_id: null, ...overrides,
});

const filterCounts = { '模型': 12, '基础设施': 3, '云': 8, '芯片': 5, '应用': 20, '政策': 1 };

function mkHot(id: number, cat: string): HotCluster {
  const titles = ['Gemini 3.0 发布','Claude Fable 5 上线','GPT-5 训练泄露','xAI Colossus 2','DeepSeek V4 开源'];
  return {
    id, category: cat, title: titles[id-1] || `事件 #${id}`,
    bullets: id === 1 ? ['多模态推理超越人类专家','2M token 上下文窗口','API 价格低于 GPT-5'] : [],
    item_count: 12 - id, distinct_sources: 7 - id, heat: +(9 - id * 1.2).toFixed(1),
    first_seen_at: new Date(Date.now() - id * 8*36e5).toISOString(),
    last_active_at: new Date(Date.now() - id * 3*6e4).toISOString(),
  };
}

function HotZoneDemo() {
  const cases = [
    { label: '0 个簇 — 整区无 DOM',            clusters: [] as HotCluster[] },
    { label: '1 个簇 — 仅 Top1 整排卡',        clusters: [mkHot(1,'模型')] },
    { label: '2 个簇 — Top1 + 单格横跨',       clusters: [mkHot(1,'模型'),mkHot(2,'云')] },
    { label: '3 个簇 — Top1 + 1×2 双列',       clusters: [mkHot(1,'模型'),mkHot(2,'云'),mkHot(3,'芯片')] },
    { label: '4 个簇 — Top1 + 2×2 缺角补齐',   clusters: [mkHot(1,'模型'),mkHot(2,'云'),mkHot(3,'芯片'),mkHot(4,'应用')] },
    { label: '5 个簇 — 标准 1 + 2×2',          clusters: [mkHot(1,'模型'),mkHot(2,'云'),mkHot(3,'芯片'),mkHot(4,'应用'),mkHot(5,'基础设施')] },
  ];
  return (
    <div className="flex flex-col gap-card-gap">
      {cases.map((c, i) => (
        <div key={i} className="border border-border rounded-card p-3">
          <p className="text-meta text-ink-tertiary mb-2">{c.label}</p>
          <div id={`hotzone-state-${i}`}><HotZone clusters={c.clusters} /></div>
        </div>
      ))}
    </div>
  );
}

export default function PreviewPage() {
  return (
    <main className="max-w-[1200px] mx-auto px-4 py-8 bg-page min-h-screen">
      <h1 className="text-page-title text-ink mb-section-gap">组件验收预览</h1>

      {/* ScoreBadge */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">1. ScoreBadge</h2>
        <div className="flex items-center gap-4 flex-wrap">
          <ScoreBadge score={9.5} />
          <ScoreBadge score={7.8} />
          <ScoreBadge score={4.2} />
          <ScoreBadge score={8.0} />
          <ScoreBadge score={5.5} />
        </div>
      </section>

      {/* TagChip */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">2. TagChip</h2>
        <div className="flex items-center gap-2 flex-wrap">
          <TagChip category="模型" />
          <TagChip category="基础设施" />
          <TagChip category="云" />
          <TagChip category="芯片" />
          <TagChip category="应用" />
          <TagChip category="政策" />
        </div>
      </section>

      {/* SourceLabel */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">3. SourceLabel</h2>
        <SourceLabel source="OpenAI Blog" time="2 小时前" clusterSize={8} />
      </section>

      {/* HighlightedText */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">4. HighlightedText</h2>
        <p className="text-body">
          <HighlightedText text="该模型在 12 项基准测试中超越人类专家，支持 2M token 上下文" highlights={['12 项基准测试', '2M token']} />
        </p>
      </section>

      {/* DigestCard 3 states */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">5. DigestCard (三态)</h2>
        <div className="flex flex-col gap-card-gap">
          <h3 className="text-item-title text-ink-secondary">score=9.5 (展开)</h3>
          <DigestCard item={mockItem()} />
          <h3 className="text-item-title text-ink-secondary mt-2">score=7.5 (折叠单行, 点击展开)</h3>
          <DigestCard item={mockItem({ id: 2, score: 7.5, category: '云' })} />
          <h3 className="text-item-title text-ink-secondary mt-2">score=4.2 (折叠降灰)</h3>
          <DigestCard item={mockItem({ id: 3, score: 4.2, category: '应用' })} />
        </div>
      </section>

      {/* StatStrip */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">6. StatStrip</h2>
        <StatStrip fetched={312} deduped={47} updatedAt="08:30" />
      </section>

      {/* FilterBar */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">7. FilterBar</h2>
        <FilterBar active="模型" counts={filterCounts} onChange={() => {}} />
      </section>

      {/* TimelineItem */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">8. TimelineItem</h2>
        <TimelineItem item={mockItem()} />
      </section>

      {/* SubscribeForm */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">9. SubscribeForm</h2>
        <SubscribeForm />
      </section>

      {/* EmptyState */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">10. EmptyState</h2>
        <EmptyState text="未找到相关文章" />
      </section>

      {/* C3: HotZone 六态演示 */}
      <section className="mb-section-gap">
        <h2 className="text-section-title text-ink mb-3">11. HotZone C3 — 六种状态</h2>
        <HotZoneDemo />
      </section>

      <footer className="text-meta text-ink-tertiary text-center py-8 border-t border-border">
        阶段3 组件验收 — 对照 DESIGN.md 逐组件审核
      </footer>
    </main>
  );
}
