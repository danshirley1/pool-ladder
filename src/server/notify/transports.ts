/** Email transports. Pure-ish: no server-only imports so they're unit-testable. */

export type OutgoingEmail = { to: string; subject: string; text: string; html: string };

export type SendOptions = {
  /** Sent as Resend's Idempotency-Key so a retried send isn't delivered twice. */
  idempotencyKey?: string;
};

/** Thrown for failures that retrying won't fix (e.g. Resend 4xx other than 429). */
export class PermanentSendError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentSendError";
  }
}

export type Transport = {
  name: "console" | "resend";
  /** Resolves on success; throws on failure (PermanentSendError if retrying won't help). */
  send(email: OutgoingEmail, options?: SendOptions): Promise<void>;
};

/** "a***@example.com": enough to tell recipients apart in dev logs. */
export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at < 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}

export function consoleTransport(log: (msg: string) => void = console.log): Transport {
  return {
    name: "console",
    async send(e) {
      log(`[notify:console] to=${maskEmail(e.to)} subject=${JSON.stringify(e.subject)}\n${e.text}`);
    },
  };
}

export const RESEND_URL = "https://api.resend.com/emails";
export const DEFAULT_FROM = "Hove Park Tavern Ladder <onboarding@resend.dev>";

export function resendTransport({
  apiKey,
  from,
  fetchImpl = fetch,
}: {
  apiKey: string;
  from: string;
  fetchImpl?: typeof fetch;
}): Transport {
  return {
    name: "resend",
    async send(e, options) {
      const headers: Record<string, string> = {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      };
      if (options?.idempotencyKey) headers["idempotency-key"] = options.idempotencyKey;
      const res = await fetchImpl(RESEND_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({ from, to: [e.to], subject: e.subject, text: e.text, html: e.html }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        // Body is Resend's error JSON; never includes our key. Truncated for last_error.
        const body = (await res.text().catch(() => "")).slice(0, 300);
        const message = `Resend ${res.status}: ${body}`;
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          throw new PermanentSendError(message);
        }
        throw new Error(message);
      }
    },
  };
}

let warnedDefaultFrom = false;

/** Resend when RESEND_API_KEY is set (from NOTIFY_FROM, or Resend's test sender); else console. */
export function selectTransport(
  env: { RESEND_API_KEY?: string; NOTIFY_FROM?: string },
  fetchImpl?: typeof fetch,
): Transport {
  if (env.RESEND_API_KEY) {
    if (!env.NOTIFY_FROM && !warnedDefaultFrom) {
      warnedDefaultFrom = true;
      console.warn(
        "[notify] NOTIFY_FROM is not set; using Resend's test sender, which only delivers to the account owner",
      );
    }
    return resendTransport({
      apiKey: env.RESEND_API_KEY,
      from: env.NOTIFY_FROM || DEFAULT_FROM,
      fetchImpl,
    });
  }
  return consoleTransport();
}
