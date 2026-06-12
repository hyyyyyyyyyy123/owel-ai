const BASE_URL = '/api';

export interface DailyResponse {
  hot: HotCluster[];
  items: DailyItem[];
  stats: { fetched: number; deduped: number };
}

export interface HotCluster {
  id: number;
  title: string | null;
  bullets: string[] | null;
  category: string;
  item_count: number;
  distinct_sources: number;
  heat: number;
  first_seen_at: string;
  last_active_at: string;
}

export interface DailyItem {
  id: number;
  title_zh: string;
  summary: string;
  category: string;
  score: number;
  score_reason?: string;
  highlights: string[];
  cluster_id: number | null;
  pinned: boolean;
  created_at: string;
  source: string;
  url: string;
}

export async function fetchDaily(category?: string): Promise<DailyResponse> {
  const params = category ? `?category=${encodeURIComponent(category)}` : '';
  const res = await fetch(`${BASE_URL}/daily${params}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`/daily ${res.status}`);
  return res.json();
}

export async function fetchCluster(id: number): Promise<any> {
  const res = await fetch(`${BASE_URL}/clusters/${id}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`/clusters/${id} ${res.status}`);
  return res.json();
}
