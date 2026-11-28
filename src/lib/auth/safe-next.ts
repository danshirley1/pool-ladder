const BASE = "http://safe-next.invalid";

/**
 * Returns `input` if it's a same-origin relative path ("/foo?x=1#y"), else null.
 * Rejects empty input, protocol-relative ("//host"), backslash tricks ("/\host"),
 * absolute URLs, "javascript:" and anything with control characters.
 */
export function safeNext(input: unknown): string | null {
  if (typeof input !== "string" || input === "") return null;
  if (!input.startsWith("/") || input.startsWith("//")) return null;
  // Browsers treat "\" like "/", so "/\host" is protocol-relative. Ban backslashes and control chars outright.
  if (/[\\\u0000-\u001f\u007f]/.test(input)) return null;
  try {
    const url = new URL(input, BASE);
    if (url.origin !== BASE) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
