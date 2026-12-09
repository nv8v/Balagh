// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { passwordPolicySchema } from "@/domain/report-schema";
import { PasswordRules, passwordRules } from "@/features/auth/PasswordRules";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(cleanup);

describe("password rules", () => {
  it.each(["", "short1", "onlyletterslong", "1234567890", "ten chars 1", "Ab1Ab1Ab1A", "éééééééééé1", "abcdefghij1"])(
    "agree with the sign-up policy for %j",
    (password) => {
      expect(passwordRules(password).every((rule) => rule.met)).toBe(passwordPolicySchema.safeParse(password).success);
    },
  );

  it("tick off each rule as it is met, without any error state", () => {
    const { container, rerender } = render(<PasswordRules password="abc" />);
    const states = () => Array.from(container.querySelectorAll("[data-met]"), (node) => node.getAttribute("data-met"));
    expect(states()).toEqual(["false", "true", "false"]);
    rerender(<PasswordRules password="abcdefghi1" />);
    expect(states()).toEqual(["true", "true", "true"]);
    expect(container.querySelector(".text-danger")).toBeNull();
  });

  it("give screen readers the whole rule as one sentence", () => {
    render(<PasswordRules password="" />);
    expect(screen.getByText("At least 10 characters, including a letter (a–z) and a digit (0–9).").className).toBe("sr-only");
  });
});
