/**
 * Synthetic responses for the decoy routes. Every value is fake and carries a per-request
 * canary id, so a leaked "credential" can be traced back to the request that obtained it.
 * Nothing here is used by the application, and no real secret or account appears.
 * Files starting with "_" in api/ are not deployed as routes by Vercel.
 */

export const decoyTraps = ["env", "git", "wp", "pma", "export", "debug", "backup"] as const;
export type DecoyTrap = (typeof decoyTraps)[number];

export function isDecoyTrap(value: string | null): value is DecoyTrap {
  return value !== null && (decoyTraps as readonly string[]).includes(value);
}

export interface DecoyResponse {
  status: number;
  contentType: string;
  body: string;
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export function newCanary(): string {
  return hex(crypto.getRandomValues(new Uint8Array(12)));
}

function token(canary: string, prefix: string, length = 32): string {
  const tail = hex(crypto.getRandomValues(new Uint8Array(length)));
  return `${prefix}${canary.slice(0, 8)}${tail}`.slice(0, prefix.length + length);
}

export function decoyResponse(trap: DecoyTrap, canary: string): DecoyResponse {
  switch (trap) {
    case "env":
      return {
        status: 200,
        contentType: "text/plain; charset=utf-8",
        body: [
          "APP_ENV=production",
          "APP_DEBUG=false",
          `APP_KEY=base64:${btoa(token(canary, "k", 32))}`,
          "DB_CONNECTION=pgsql",
          "DB_HOST=db-primary.internal.balagh.ma",
          "DB_PORT=5432",
          "DB_DATABASE=balagh_prod",
          "DB_USERNAME=balagh_app",
          `DB_PASSWORD=${token(canary, "Pg!", 20)}`,
          `AWS_ACCESS_KEY_ID=AKIA${canary.slice(0, 16).toUpperCase()}`,
          `AWS_SECRET_ACCESS_KEY=${token(canary, "", 40)}`,
          "AWS_DEFAULT_REGION=eu-west-3",
          `MAIL_PASSWORD=${token(canary, "smtp_", 24)}`,
          `ADMIN_API_TOKEN=${token(canary, "bk_live_", 32)}`,
          "",
        ].join("\n"),
      };
    case "git":
      return {
        status: 200,
        contentType: "text/plain; charset=utf-8",
        body: [
          "[core]",
          "\trepositoryformatversion = 0",
          "\tfilemode = true",
          "\tbare = false",
          '[remote "origin"]',
          `\turl = https://deploy:${token(canary, "ghp_", 36)}@git.internal.balagh.ma/platform/balagh-api.git`,
          "\tfetch = +refs/heads/*:refs/remotes/origin/*",
          '[branch "main"]',
          "\tremote = origin",
          "\tmerge = refs/heads/main",
          "",
        ].join("\n"),
      };
    case "wp":
    case "pma": {
      const title = trap === "wp" ? "Log In &lsaquo; Balagh &mdash; WordPress" : "phpMyAdmin";
      return {
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>${title}</title></head><body><form method="post" action=""><input type="hidden" name="token" value="${token(canary, "", 32)}"><label>Username <input name="log" autocomplete="off"></label><label>Password <input type="password" name="pwd"></label><button type="submit">Log In</button></form></body></html>`,
      };
    }
    case "export":
      return {
        status: 200,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify({
          status: "queued",
          export_id: `exp_${canary}`,
          format: "csv",
          download_url: `https://exports.internal.balagh.ma/${canary}.csv?sig=${token(canary, "", 32)}`,
          expires_in: 900,
        }),
      };
    case "debug":
      return {
        status: 200,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify({
          environment: "production",
          build: canary.slice(0, 12),
          database: { host: "db-primary.internal.balagh.ma", user: "balagh_app", password: token(canary, "Pg!", 20) },
          jwt_secret: token(canary, "", 48),
          feature_flags: { maintenance: false },
        }),
      };
    case "backup":
      return {
        status: 200,
        contentType: "application/sql; charset=utf-8",
        body: [
          "-- PostgreSQL database dump",
          "-- Dumped from database version 15.8",
          "SET statement_timeout = 0;",
          "CREATE TABLE public.staff_accounts (id integer, email text, password_hash text, api_token text);",
          `INSERT INTO public.staff_accounts VALUES (1, 'ops.${canary.slice(0, 6)}@ops.balagh.internal', '$2a$10$${token(canary, "", 53)}', '${token(canary, "bk_live_", 32)}');`,
          `INSERT INTO public.staff_accounts VALUES (2, 'audit.${canary.slice(6, 12)}@ops.balagh.internal', '$2a$10$${token(canary, "", 53)}', '${token(canary, "bk_live_", 32)}');`,
          "",
        ].join("\n"),
      };
  }
}
