/** Email transports. Pure-ish: no server-only imports so they're unit-testable. */

export type OutgoingEmail = { to: string; subject: string; text: string; html: string };

export type Transport = {
  name: "console" | "resend";
  /** Resolves on success; throws on failure. */
  send(email: OutgoingEmail): Promise<void>;
};

export function consoleTransport(log: (msg: string) => void = console.log): Transport {
  return {
    name: "console",
    async send(e) {
      log(`[notify:console] to=${e.to} subject=${JSON.stringify(e.subject)}\n${e.text}`);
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
    async send(e) {
      const res = await fetchImpl(RESEND_URL, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [e.to], subject: e.subject, text: e.text, html: e.html }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const body = (await res.text().catch(() => "")).slice(0, 300);
        throw new Error(`Resend ${res.status}: ${body}`);
      }
    },
  };
}

/** Resend when RESEND_API_KEY is set (from NOTIFY_FROM, or Resend's test sender); else console. */
export function selectTransport(
  env: { RESEND_API_KEY?: string; NOTIFY_FROM?: string },
  fetchImpl?: typeof fetch,
): Transport {
  if (env.RESEND_API_KEY) {
    return resendTransport({
      apiKey: env.RESEND_API_KEY,
      from: env.NOTIFY_FROM || DEFAULT_FROM,
      fetchImpl,
    });
  }
  return consoleTransport();
}
