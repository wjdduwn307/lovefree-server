export type HotTopic = { rank: number; term: string; label: string };

export type AdminTermRow = {
  term: string;
  search_count: number;
  label: string | null;
  pinned_rank: number | null;
  hidden: boolean;
  current_rank: number | null;
};

export type AdminTerm = {
  term: string;
  searchCount: number;
  label: string | null;
  pinnedRank: number | null;
  hidden: boolean;
  currentRank: number | null;
};

export function toAdminTerm(row: AdminTermRow): AdminTerm {
  return {
    term: row.term,
    searchCount: row.search_count,
    label: row.label,
    pinnedRank: row.pinned_rank,
    hidden: row.hidden,
    currentRank: row.current_rank,
  };
}
