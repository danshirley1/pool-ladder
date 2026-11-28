import { describe, expect, it, vi } from "vitest";
import {
  consoleTransport,
  DEFAULT_FROM,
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

  it("throws on a non-2xx response, including the status", async () => {
    const fetchImpl = vi.fn(async () => new Response('{"message":"bad from"}', { status: 422 }));
    await expect(
      resendTransport({ apiKey: "re_test", from: "x", fetchImpl }).send(email),
    ).rejects.toThrow(/Resend 422/);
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
    expect(log.mock.calls[0]![0]).toContain("to=amy@example.test");
    expect(log.mock.calls[0]![0]).toContain('subject="Hi"');
    expect(log.mock.calls[0]![0]).toContain("Body");
  });
});
