import { describe, expect, it } from "vitest";
import { decide, defaultPolicy, isPublicIp, policyFromEnv, type PolicyConfig, type SecurityEvent } from "../../supabase/functions/_shared/responder-policy";
import { secretsMatch } from "../../supabase/functions/_shared/secrets";

const enforce: PolicyConfig = { ...defaultPolicy, mode: "enforce" };
const user = "00000000-0000-4000-8000-00000000000a";
const event = (overrides: Partial<SecurityEvent>): SecurityEvent => ({
  event_type: "decoy_path_hit",
  severity: "medium",
  actor_id: null,
  ip: "8.8.4.4",
  ip_trusted: true,
  ...overrides,
});

describe("security responder policy", () => {
  it("bans, revokes and blocks on a honeytoken call", () => {
    const decision = decide(event({ event_type: "honeytoken_triggered", severity: "critical", actor_id: user, ip: "8.8.4.4" }), enforce);
    expect(decision.alert).toBe(true);
    expect(decision.banUser).toEqual({ userId: user, hours: 24 });
    expect(decision.revokeSessions).toBe(true);
    expect(decision.ipAction).toEqual({ ip: "8.8.4.4", mode: "block", hours: 24 });
    expect(decision.enforced).toBe(true);
  });

  it("only alerts in monitor mode (the default)", () => {
    const decision = decide(event({ event_type: "honeytoken_triggered", severity: "critical", actor_id: user }), defaultPolicy);
    expect(decision.alert).toBe(true);
    expect(decision.enforced).toBe(false);
  });

  it("never blocks an untrusted, private or exempt address", () => {
    const base = { event_type: "honeytoken_triggered", severity: "critical" as const };
    expect(decide(event({ ...base, ip: "8.8.4.4", ip_trusted: false }), enforce).ipAction).toBeNull();
    for (const ip of ["10.0.0.1", "192.168.1.10", "172.20.0.1", "127.0.0.1", "100.64.0.1", "169.254.1.1", "203.0.113.7", "::1", "fd00::1", "fe80::1"]) {
      expect(decide(event({ ...base, ip }), enforce).ipAction, ip).toBeNull();
    }
    expect(decide(event({ ...base, ip: "8.8.4.4" }), { ...enforce, exemptIps: new Set(["8.8.4.4"]) }).ipAction).toBeNull();
  });

  it("never bans an exempt account", () => {
    const decision = decide(event({ event_type: "honeytoken_triggered", severity: "critical", actor_id: user }), { ...enforce, exemptUserIds: new Set([user]) });
    expect(decision.banUser).toBeNull();
    expect(decision.alert).toBe(true);
  });

  it("bans for privilege escalation only after repeated attempts", () => {
    const once = decide(event({ event_type: "privilege_escalation_attempt", severity: "high", actor_id: user, actor_score: 10 }), enforce);
    expect(once.alert).toBe(true);
    expect(once.banUser).toBeNull();
    const repeated = decide(event({ event_type: "privilege_escalation_attempt", severity: "high", actor_id: user, actor_score: 60 }), enforce);
    expect(repeated.banUser?.userId).toBe(user);
  });

  it("escalates decoy hits from challenge to block and alerts once per threshold", () => {
    expect(decide(event({ ip_score: 3 }), enforce)).toMatchObject({ ipAction: null, alert: false });
    expect(decide(event({ ip_score: 12 }), enforce)).toMatchObject({ ipAction: { mode: "managed_challenge" }, alert: true });
    expect(decide(event({ ip_score: 15 }), enforce)).toMatchObject({ ipAction: { mode: "managed_challenge" }, alert: false });
    expect(decide(event({ ip_score: 101 }), enforce)).toMatchObject({ ipAction: { mode: "block" }, alert: true });
  });

  it("never acts on form honeypots, rate limits or quotas (real users trip them)", () => {
    for (const type of ["honeypot_form_triggered", "rate_limit_hit", "storage_quota_exceeded"]) {
      const decision = decide(event({ event_type: type, severity: "low", actor_id: user, actor_score: 500, ip_score: 500 }), enforce);
      expect(decision).toMatchObject({ alert: false, banUser: null, ipAction: null, revokeSessions: false });
    }
  });

  it("ignores malformed actor ids", () => {
    expect(decide(event({ event_type: "honeytoken_triggered", severity: "critical", actor_id: "'; drop table" }), enforce).banUser).toBeNull();
  });

  it("reads its configuration from the environment and defaults to monitor", () => {
    expect(policyFromEnv(() => undefined).mode).toBe("monitor");
    const config = policyFromEnv((name) => ({ SECURITY_RESPONDER_MODE: "enforce", SECURITY_EXEMPT_USER_IDS: `${user}, x`, SECURITY_BAN_HOURS: "-3" })[name]);
    expect(config.mode).toBe("enforce");
    expect(config.exemptUserIds.has(user)).toBe(true);
    expect(config.banHours).toBe(24);
  });

  it("classifies public and private addresses", () => {
    expect(isPublicIp("8.8.8.8")).toBe(true);
    expect(isPublicIp("2a00:1450:4007::1")).toBe(true);
    expect(isPublicIp("999.1.1.1")).toBe(false);
    expect(isPublicIp("not-an-ip")).toBe(false);
  });
});

describe("webhook secret check", () => {
  it("accepts only the exact secret", async () => {
    expect(await secretsMatch("s3cret-value", "s3cret-value")).toBe(true);
    expect(await secretsMatch("s3cret-valuE", "s3cret-value")).toBe(false);
    expect(await secretsMatch("s3cret", "s3cret-value")).toBe(false);
    expect(await secretsMatch("", "s3cret-value")).toBe(false);
    expect(await secretsMatch("anything", undefined)).toBe(false);
  });
});
