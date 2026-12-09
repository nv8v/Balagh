/**
 * Decides how the security-responder reacts to an event. Pure and side-effect free so it can
 * be unit-tested (tests/security/responder-policy.test.ts) and reviewed on its own.
 *
 * Responses are strictly defensive: alert, ban an account, revoke its sessions, challenge or
 * block an IP for a limited time. Nothing is ever sent towards the attacker.
 */

export type Severity = "info" | "low" | "medium" | "high" | "critical";

export interface SecurityEvent {
  event_type: string;
  severity: Severity;
  actor_id: string | null;
  ip: string | null;
  /** Only an IP read from a header the client cannot forge may be blocked. */
  ip_trusted: boolean;
  actor_score?: number | null;
  ip_score?: number | null;
}

export interface PolicyConfig {
  /** "monitor" (default) only alerts; "enforce" also bans and blocks. */
  mode: "monitor" | "enforce";
  exemptUserIds: ReadonlySet<string>;
  exemptIps: ReadonlySet<string>;
  banHours: number;
  ipBlockHours: number;
  /** Abuse score at which repeated privilege-escalation attempts ban the account. */
  userBanScore: number;
  ipChallengeScore: number;
  ipBlockScore: number;
}

export interface Decision {
  alert: boolean;
  banUser: { userId: string; hours: number } | null;
  revokeSessions: boolean;
  ipAction: { ip: string; mode: "managed_challenge" | "block"; hours: number } | null;
  reasons: string[];
  enforced: boolean;
}

export const severityWeight: Record<Severity, number> = { info: 0, low: 1, medium: 3, high: 10, critical: 50 };

export const defaultPolicy: PolicyConfig = {
  mode: "monitor",
  exemptUserIds: new Set(),
  exemptIps: new Set(),
  banHours: 24,
  ipBlockHours: 24,
  userBanScore: 60,
  ipChallengeScore: 10,
  ipBlockScore: 100,
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function policyFromEnv(get: (name: string) => string | undefined): PolicyConfig {
  const list = (name: string) => new Set((get(name) ?? "").split(",").map((item) => item.trim()).filter(Boolean));
  const number = (name: string, fallback: number) => {
    const value = Number(get(name));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  return {
    mode: get("SECURITY_RESPONDER_MODE") === "enforce" ? "enforce" : "monitor",
    exemptUserIds: list("SECURITY_EXEMPT_USER_IDS"),
    exemptIps: list("SECURITY_EXEMPT_IPS"),
    banHours: number("SECURITY_BAN_HOURS", defaultPolicy.banHours),
    ipBlockHours: number("SECURITY_IP_BLOCK_HOURS", defaultPolicy.ipBlockHours),
    userBanScore: number("SECURITY_USER_BAN_SCORE", defaultPolicy.userBanScore),
    ipChallengeScore: number("SECURITY_IP_CHALLENGE_SCORE", defaultPolicy.ipChallengeScore),
    ipBlockScore: number("SECURITY_IP_BLOCK_SCORE", defaultPolicy.ipBlockScore),
  };
}

/** Private, loopback, link-local, CGNAT and documentation ranges are never blocked. */
export function isPublicIp(ip: string): boolean {
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if ([a, b, Number(v4[3]), Number(v4[4])].some((part) => part > 255)) return false;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && (b === 168 || b === 0)) return false;
    if (a === 198 && (b === 18 || b === 19 || b === 51)) return false;
    if (a === 203 && b === 0) return false;
    return true;
  }
  const v6 = ip.toLowerCase();
  if (!/^[0-9a-f:]+$/.test(v6) || !v6.includes(":")) return false;
  if (v6 === "::" || v6 === "::1") return false;
  if (/^f[cd]/.test(v6) || /^fe[89ab]/.test(v6) || /^ff/.test(v6) || v6.startsWith("2001:db8")) return false;
  return true;
}

/** True when `score` reached `threshold` with this very event (alert once per threshold). */
function crossed(score: number, weight: number, threshold: number) {
  return score >= threshold && score - weight < threshold;
}

export function decide(event: SecurityEvent, config: PolicyConfig): Decision {
  const decision: Decision = { alert: false, banUser: null, revokeSessions: false, ipAction: null, reasons: [], enforced: config.mode === "enforce" };
  const weight = severityWeight[event.severity] ?? 0;
  const actor = event.actor_id && UUID.test(event.actor_id) && !config.exemptUserIds.has(event.actor_id) ? event.actor_id : null;
  const blockableIp = event.ip && event.ip_trusted && isPublicIp(event.ip) && !config.exemptIps.has(event.ip) ? event.ip : null;
  const actorScore = event.actor_score ?? 0;
  const ipScore = event.ip_score ?? 0;

  if (event.severity === "critical" || event.severity === "high") {
    decision.alert = true;
    decision.reasons.push(`severity:${event.severity}`);
  }

  switch (event.event_type) {
    case "honeytoken_triggered": {
      // No legitimate code path calls a honeytoken: treat as confirmed hostile.
      if (actor) {
        decision.banUser = { userId: actor, hours: config.banHours };
        decision.revokeSessions = true;
        decision.reasons.push("honeytoken:ban");
      }
      if (blockableIp) {
        decision.ipAction = { ip: blockableIp, mode: "block", hours: config.ipBlockHours };
        decision.reasons.push("honeytoken:block_ip");
      }
      break;
    }
    case "privilege_escalation_attempt":
    case "forbidden_field_change": {
      if (actor && actorScore >= config.userBanScore) {
        decision.banUser = { userId: actor, hours: config.banHours };
        decision.revokeSessions = true;
        decision.reasons.push("escalation:repeated");
      }
      break;
    }
    case "decoy_path_hit": {
      if (blockableIp && ipScore >= config.ipBlockScore) {
        decision.ipAction = { ip: blockableIp, mode: "block", hours: config.ipBlockHours };
        decision.reasons.push("decoy:block_ip");
      } else if (blockableIp && ipScore >= config.ipChallengeScore) {
        decision.ipAction = { ip: blockableIp, mode: "managed_challenge", hours: config.ipBlockHours };
        decision.reasons.push("decoy:challenge_ip");
      }
      if (crossed(ipScore, weight, config.ipChallengeScore) || crossed(ipScore, weight, config.ipBlockScore)) {
        decision.alert = true;
        decision.reasons.push("decoy:threshold");
      }
      break;
    }
    // Form honeypots, rate limits and quotas are logged only: real users trip them too.
    default:
      break;
  }

  return decision;
}
