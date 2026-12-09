/**
 * Reduces a free-text reference search to the characters a reference can contain
 * (`CAS-7K2M9Q`), so LIKE wildcards (`%`, `_`), escapes (`\`) and PostgREST filter syntax never reach the query.
 */
export function referenceSearchTerm(input: string | undefined): string {
  return (input ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 10);
}
