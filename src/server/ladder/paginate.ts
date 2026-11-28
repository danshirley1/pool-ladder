/**
 * Read every row of a query that PostgREST would otherwise cap (max_rows,
 * 1000 by default; `.limit()` doesn't lift it). `fetchPage(from, to)` must use
 * a stable order and `.range(from, to)`. Stops at the first short page and
 * throws on the first error. Pure: no server-only imports.
 */
export async function fetchAllPages<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
  pageSize = 1000,
  maxPages = 1000,
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 0; page < maxPages; page++) {
    const from = page * pageSize;
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < pageSize) return all;
  }
  throw new Error(`fetchAllPages: more than ${maxPages} pages`);
}
