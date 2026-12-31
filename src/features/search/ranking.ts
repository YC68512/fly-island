// Case-insensitive title / keyword matching for the search panel. Pure.

export type Rankable = {
  title: string;
  /** Extra words and aliases matched after the title, e.g. a category id or a translation. */
  keywords?: string;
};

function rank(query: string, item: Rankable): number | null {
  const title = item.title.toLowerCase();
  if (title === query) return 0;
  if (title.startsWith(query)) return 1;
  if (title.includes(query)) return 2;
  const keywords = (item.keywords ?? "").toLowerCase();
  if (keywords && keywords.split(/\s+/).some((word) => word.startsWith(query))) return 3;
  if (keywords.includes(query)) return 4;
  return null;
}

/**
 * Best matches first: exact title, title prefix, title substring, then keyword matches; ties go
 * to the shorter title and keep their original order. An empty query matches nothing.
 */
export function rankMatches<T extends Rankable>(query: string, items: readonly T[], limit = 6): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle || limit <= 0) return [];
  const scored: { item: T; score: number; index: number }[] = [];
  items.forEach((item, index) => {
    const score = rank(needle, item);
    if (score !== null) scored.push({ item, score, index });
  });
  scored.sort((left, right) =>
    left.score - right.score
    || left.item.title.length - right.item.title.length
    || left.index - right.index);
  return scored.slice(0, limit).map((entry) => entry.item);
}
