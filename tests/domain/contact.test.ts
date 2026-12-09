import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { contactLimits, contactSchema, contactTopics } from "@/domain/contact";
import * as server from "../../supabase/functions/_shared/contact";
import { sendEmail } from "../../supabase/functions/_shared/email";

const valid = { name: "Amina", email: "amina@example.test", topic: "privacy", message: "I would like a copy of my data please.", locale: "ary" };

describe("contact form rules", () => {
  it("are the same in the browser and in the Edge Function", () => {
    expect(contactTopics).toEqual(server.contactTopics);
    expect(contactLimits).toEqual(server.contactLimits);
    for (const sample of [valid, { ...valid, message: "too short" }, { ...valid, email: "not-an-email" }, { ...valid, name: "x".repeat(81) }]) {
      const { locale: _locale, ...form } = sample;
      expect(contactSchema.safeParse(form).success, JSON.stringify(sample)).toBe(server.validateContact(sample).ok);
    }
  });

  it("accept a well-formed message and trim it", () => {
    const result = server.validateContact({ ...valid, name: "  ", message: `  ${valid.message}  ` });
    expect(result).toEqual({ ok: true, value: { ...valid, name: null } });
  });

  it("refuse unknown topics or languages and header injection", () => {
    expect(server.validateContact({ ...valid, topic: "spam" }).ok).toBe(false);
    expect(server.validateContact({ ...valid, locale: "it" }).ok).toBe(false);
    expect(server.validateContact({ ...valid, email: "a@b.co\nBcc: x@y.z" }).ok).toBe(false);
    expect(server.validateContact({ ...valid, name: "Amina\r\nBcc: x@y.z" }).ok).toBe(false);
    expect(server.validateContact(null).ok).toBe(false);
  });

  it("treat a filled hidden field or an instant submission as automated", () => {
    expect(server.looksAutomated({ elapsed_ms: 8000, website_url: "" })).toBe(false);
    expect(server.looksAutomated({ elapsed_ms: 8000, website_url: "http://spam" })).toBe(true);
    expect(server.looksAutomated({ elapsed_ms: 400 })).toBe(true);
    expect(server.looksAutomated({})).toBe(true);
  });

  it("hash the sender's IP with a salt into 64 hex characters", async () => {
    const hash = await server.hashIp("203.0.113.7", "salt-1");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain("203");
    expect(await server.hashIp("203.0.113.7", "salt-2")).not.toBe(hash);
    expect(server.clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("never put what the sender typed in the email subject", () => {
    const { subject, text } = server.contactEmail({ ...valid, name: "Amina", topic: "privacy", locale: "ary" }, "AB12CD34");
    expect(subject).toBe("[Balagh] Contact privacy AB12CD34");
    expect(text).toContain(valid.message);
  });
});

describe("contact Edge Function", () => {
  it("logs error codes only, never the message, the email or the request body", () => {
    for (const fn of ["contact", "delete-account", "notify-status", "unsubscribe"]) {
      const source = readFileSync(join(process.cwd(), "supabase/functions", fn, "index.ts"), "utf8");
      const logs = [...source.matchAll(/console\.\w+\(\s*"[^"]*"(?<args>[^;]*)\);/g)].map((match) => match.groups!.args);
      expect(logs.length, fn).toBeGreaterThan(0);
      // After the fixed label, only error codes, reasons and HTTP statuses may be logged.
      for (const args of logs) expect(args, fn).toMatch(/^(\s*,\s*\w+\.(code|reason|status)( \?\? "")?)*\s*$/);
    }
  });

  it("sends through Resend with the sender as Reply-To", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    const result = await sendEmail({ to: "team@example.test", subject: "s", text: "t", replyTo: valid.email }, { apiKey: "k", from: "Balagh <no-reply@example.test>" }, fetcher);
    expect(result).toEqual({ ok: true });
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ to: ["team@example.test"], reply_to: valid.email });
    expect(await sendEmail({ to: "x@example.test", subject: "s", text: "t" }, {}, fetcher)).toEqual({ ok: false, reason: "not_configured" });
  });
});
