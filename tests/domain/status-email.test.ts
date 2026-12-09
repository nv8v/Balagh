import { describe, expect, it } from "vitest";
import { getLanguage, languages } from "@/i18n/languages";
import {
  emailLocaleMeta,
  emailLocales,
  emailStrings,
  renderStatusEmail,
  reportStatuses,
  type StatusEmailClaim,
} from "../../supabase/functions/_shared/status-email";
import { signUnsubscribeToken, verifyUnsubscribeToken } from "../../supabase/functions/_shared/unsubscribe";
import { loadCatalogues } from "../../scripts/check-i18n";

const secret = "s".repeat(32);
const userId = "00000000-0000-4000-8000-00000000000e";
const links = { siteUrl: "https://nv8v.github.io/Balagh/", functionsUrl: "https://project.supabase.co/functions/v1", unsubscribeToken: "v1.x.y" };
const claim = (overrides: Partial<StatusEmailClaim> = {}): StatusEmailClaim => ({
  outbox_id: 7,
  recipient_id: userId,
  locale: "en",
  report_id: "11111111-1111-4111-8111-111111111111",
  reference: "CAS-AB12CD",
  category_labels: { fr: "Voirie", ar: "الطرق", ary: "الطرقان", en: "Roads" },
  from_status: "submitted",
  to_status: "under_review",
  note: "Technician on the way",
  changed_at: "2026-12-09T10:00:00Z",
  ...overrides,
});

describe("status email texts", () => {
  it("cover the seven interface languages with the same metadata as the app", () => {
    expect([...emailLocales].sort()).toEqual(languages.map((language) => language.code).sort());
    for (const code of emailLocales) {
      const language = getLanguage(code);
      expect(emailLocaleMeta[code], code).toEqual({ htmlLang: language.htmlLang, dir: language.dir, labelFallback: language.labelFallback });
    }
  });

  it("use the same status labels as the interface", () => {
    const catalogues = loadCatalogues();
    for (const code of emailLocales) {
      for (const status of reportStatuses) expect(emailStrings[code].status[status], `${code} ${status}`).toBe(catalogues[code]![`status.${status}`]);
    }
  });
});

describe("rendered status email", () => {
  it("has the reference, the new status, the public note and the report link", () => {
    const email = renderStatusEmail(claim(), links);
    expect(email.subject).toBe("Report CAS-AB12CD: Under review");
    expect(email.text).toContain("The status of your report CAS-AB12CD (Roads) is now: Under review.");
    expect(email.text).toContain("Technician on the way");
    expect(email.text).toContain("https://nv8v.github.io/Balagh/my-reports/11111111-1111-4111-8111-111111111111?lang=en");
  });

  it("always carries an unsubscribe link, a one-click header and the privacy link", () => {
    for (const locale of emailLocales) {
      const email = renderStatusEmail(claim({ locale }), links);
      for (const body of [email.text, email.html]) {
        expect(body, locale).toContain("https://nv8v.github.io/Balagh/unsubscribe?token=v1.x.y");
        expect(body, locale).toContain("https://nv8v.github.io/Balagh/privacy?lang=");
      }
      expect(email.headers).toEqual({
        "List-Unsubscribe": "<https://project.supabase.co/functions/v1/unsubscribe?token=v1.x.y>",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      });
    }
  });

  it("is written in the reporter's language and direction, with the label fallback of the app", () => {
    const darija = renderStatusEmail(claim({ locale: "ary" }), links);
    expect(darija.html).toContain('<html lang="ar-MA" dir="rtl">');
    expect(darija.text).toContain("الطرقان");
    expect(renderStatusEmail(claim({ locale: "de" }), links).text).toContain("(Roads)");
    expect(renderStatusEmail(claim({ locale: "zgh" }), links).text).toContain("(Voirie)");
    expect(renderStatusEmail(claim({ locale: "xx" }), links).subject).toBe("Signalement CAS-AB12CD : En examen");
  });

  it("leaves the note out when there is none and escapes it in HTML", () => {
    expect(renderStatusEmail(claim({ note: null }), links).text).not.toContain("Message from the department");
    const html = renderStatusEmail(claim({ note: '<img src=x onerror="alert(1)">\nline two' }), links).html;
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;<br>line two");
  });

  it("keeps the subject on one line", () => {
    expect(renderStatusEmail(claim({ reference: "CAS-1\r\nBcc: x@example.test" }), links).subject).not.toMatch(/[\r\n]/);
  });

  it("refuses an unknown status or a non-https site address", () => {
    expect(() => renderStatusEmail(claim({ to_status: "deleted" }), links)).toThrow("invalid_status");
    expect(() => renderStatusEmail(claim(), { ...links, siteUrl: "http://example.test/" })).toThrow("invalid_site_url");
  });

  it("never contains a coordinate even if one slipped into the claim", () => {
    const leaky = { ...claim(), lat: 33.5812, lng: -7.6234, address: "Rue 7" } as StatusEmailClaim;
    const email = renderStatusEmail(leaky, links);
    for (const body of [email.text, email.html, email.subject]) expect(body).not.toMatch(/33\.58|7\.62|Rue 7/);
  });
});

describe("unsubscribe links", () => {
  it("round-trip for the account they were made for", async () => {
    const token = await signUnsubscribeToken(userId, secret);
    expect(token).toMatch(/^v1\.[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/);
    expect(await verifyUnsubscribeToken(token, secret)).toBe(userId);
  });

  it("reject tampered ids, other secrets, weak secrets and junk", async () => {
    const token = await signUnsubscribeToken(userId, secret);
    const other = token.replace(userId, "00000000-0000-4000-8000-00000000000f");
    expect(await verifyUnsubscribeToken(other, secret)).toBeNull();
    expect(await verifyUnsubscribeToken(token, "t".repeat(32))).toBeNull();
    expect(await verifyUnsubscribeToken(token, "short")).toBeNull();
    expect(await verifyUnsubscribeToken(`${token}.extra`, secret)).toBeNull();
    expect(await verifyUnsubscribeToken(123, secret)).toBeNull();
    await expect(signUnsubscribeToken("not-a-uuid", secret)).rejects.toThrow("invalid_user_id");
    await expect(signUnsubscribeToken(userId, "short")).rejects.toThrow("weak_secret");
  });
});
