/**
 * Shared MSW handler serving mechanics — query-param reading and pagination.
 *
 * These are the mechanics every list handler needs (reading declared query
 * params, slicing a dataset for pagination); the per-endpoint filter
 * predicate (which field matches which param) stays in the handler itself.
 * Composed by every list handler in `handlers.ts` — this epic and future
 * epics — so this logic is written once, not re-inlined per endpoint.
 */

/** Reads a scalar query param, trimmed. Empty string and absent both -> undefined ("no filter applied"). */
export const readScalarParam = (url: URL, name: string): string | undefined =>
  url.searchParams.get(name)?.trim() || undefined;

/** Reads a repeated ("array") query param via getAll — NOT get(), which only returns the first value. */
export const readArrayParam = (url: URL, name: string): string[] =>
  url.searchParams.getAll(name).filter(Boolean);

/**
 * Slices `items` using this project's `limit`/`offset` pagination convention
 * (see generated-docs/specs/api-spec.yaml — GET /enquiries) and returns
 * neutral fields. The handler maps `slice`/`total` onto the spec's exact
 * envelope keys (e.g. `{ items, total }`).
 */
export const paginate = <T>(items: T[], url: URL) => {
  const limit = Number(readScalarParam(url, 'limit') ?? 20);
  const offset = Number(readScalarParam(url, 'offset') ?? 0);
  return {
    slice: items.slice(offset, offset + limit),
    total: items.length,
    limit,
    offset,
  };
};
