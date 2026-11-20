import { api } from './client';
import type { Paged } from './types';

/** Reads every page of a paged endpoint (100 per request), up to `maxPages` as a safety stop. */
export async function fetchAll<T>(
  path: string,
  query: Record<string, string | number | boolean | undefined> = {},
  maxPages = 25
): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  for (;;) {
    const result = await api.get<Paged<T>>(path, { ...query, page, pageSize: 100 });
    all.push(...result.items);
    if (page >= result.totalPages || page >= maxPages) break;
    page += 1;
  }
  return all;
}
