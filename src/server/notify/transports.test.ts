import { describe, expect, it, vi } from "vitest";
import {
  consoleTransport,
  DEFAULT_FROM,
  maskEmail,
  PermanentSendError,
  RESEND_URL,
  resendTransport,
  selectTransport,
  type OutgoingEmail,
} from "./transports";

const email: OutgoingEmail = {
  to: "amy@example.test",
  subject: "Hi",
  text: "Body",
  html: "<p>Body</p>",
};

describe("selectTransport", () => {
  it("uses console without a Resend key", () => {
    expect(selectTransport({}).name).toBe("console");
    expect(selectTransport({ NOTIFY_FROM: "x@example.com" }).name).toBe("console");
  });

  it("uses Resend when the key is set", () => {
    expect(selectTransport({ RESEND_API_KEY: "re_test" }).name).toBe("resend");
  });

  it("falls back to Resend's test sender without NOTIFY_FROM", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    await selectTransport({ RESEND_API_KEY: "re_test" }, fetchImpl as never).send(email);
    const body = JSON.parse(
      (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body as string,
    );
    expect(body.from).toBe(DEFAULT_FROM);
  });
});

describe("resendTransport", () => {
  it("POSTs the documented request shape", async () => {
    const fetchImpl = vi.fn(async () => new Response('{"id":"1"}', { status: 200 }));
    await resendTransport({ apiKey: "re_test", from: "Ladder <l@example.com>", fetchImpl }).send(
      email,
    );

    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(RESEND_URL);
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      authorization: "Bearer re_test",
      "content-type": "application/json",
    });
    expect(JSON.parse(init.body as string)).toEqual({
      from: "Ladder <l@example.com>",
      to: ["amy@example.test"],
      subject: "Hi",
      text: "Body",
      html: "<p>Body</p>",
    });
  });

  it("sends the Idempotency-Key header when given", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    await resendTransport({ apiKey: "re_test", from: "x", fetchImpl }).send(email, {
      idempotencyKey: "notification-n1",
    });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toMatchObject({ "idempotency-key": "notification-n1" });
  });

  it("treats 4xx (except 429) as permanent and 5xx/429 as retryable", async () => {
    const send = (status: number) =>
      resendTransport({
        apiKey: "re_secret_key",
        from: "x",
        fetchImpl: vi.fn(async () => new Response('{"message":"nope"}', { status })),
      }).send(email);
    await expect(send(422)).rejects.toBeInstanceOf(PermanentSendError);
    await expect(send(403)).rejects.toBeInstanceOf(PermanentSendError);
    const tooMany = await send(429).catch((e) => e);
    expect(tooMany).not.toBeInstanceOf(PermanentSendError);
    expect(tooMany.message).toMatch(/Resend 429/);
    const server = await send(503).catch((e) => e);
    expect(server).not.toBeInstanceOf(PermanentSendError);
  });

  it("never puts the API key in the error message (which becomes last_error)", async () => {
    const err = await resendTransport({
      apiKey: "re_secret_key",
      from: "x",
      fetchImpl: vi.fn(async () => new Response('{"message":"bad"}', { status: 500 })),
    })
      .send(email)
      .catch((e) => e);
    expect(err.message).not.toContain("re_secret_key");
  });

  it("throws when fetch itself fails", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network down");
    });
    await expect(
      resendTransport({ apiKey: "re_test", from: "x", fetchImpl }).send(email),
    ).rejects.toThrow("network down");
  });
});

describe("consoleTransport", () => {
  it("logs to, subject and body", async () => {
    const log = vi.fn();
    await consoleTransport(log).send(email);
    expect(log.mock.calls[0]![0]).toContain("to=a***@example.test");
    expect(log.mock.calls[0]![0]).not.toContain("amy@");
    expect(log.mock.calls[0]![0]).toContain('subject="Hi"');
    expect(log.mock.calls[0]![0]).toContain("Body");
  });
});

describe("maskEmail", () => {
  it("keeps the first letter and the domain", () => {
    expect(maskEmail("amy@example.test")).toBe("a***@example.test");
    expect(maskEmail("@nope")).toBe("***");
    expect(maskEmail("nope")).toBe("***");
  });
});
