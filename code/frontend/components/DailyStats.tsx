'use client';

export default function DailyStats({
  fetched,
  deduped,
  loading,
}: {
  fetched: number;
  deduped: number;
  loading: boolean;
}) {
  return (
    <div className="px-6 py-3 flex items-center gap-6 text-xs">
      {loading ? (
        <span className="text-slate-500 animate-pulse">加载中…</span>
      ) : (
        <>
          <span className="text-slate-400">
            24h 抓取 <strong className="text-slate-200">{fetched}</strong> 篇
          </span>
          <span className="text-slate-400">
            今日展示 <strong className="text-slate-200">{deduped}</strong> 条
          </span>
        </>
      )}
      <span className="text-slate-500 text-[10px] ml-auto">Owel AI</span>
    </div>
  );
}
