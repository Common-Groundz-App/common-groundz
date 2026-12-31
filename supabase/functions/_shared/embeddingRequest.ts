// Pure helpers for the embedding worker (no network, no Deno APIs), so the
// same code runs in the worker and in the project's tests.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for the id of a saved record; search queries use non-UUID ids. */
export function isUuid(value: unknown): boolean {
  return typeof value === 'string' && UUID_RE.test(value);
}

/**
 * The text the database trigger embeds for a review: title and description
 * joined by one space, with leading and trailing spaces removed. Must stay
 * identical to `trigger_review_embedding`.
 */
export function reviewEmbeddingText(
  title: string | null | undefined,
  description: string | null | undefined,
): string {
  return `${title ?? ''} ${description ?? ''}`.replace(/^ +| +$/g, '');
}

/** Lower-case hex SHA-256 of the UTF-8 text, matching the database signature. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
