// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import i18n from "@/i18n";
import { ListSkeleton, LoadingState } from "@/shared/ui/States";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(cleanup);

describe("loading states", () => {
  it("announces a list skeleton once and hides its placeholder shapes", () => {
    const { container } = render(<ListSkeleton rows={4} />);
    expect(screen.getByRole("status").textContent).toBe("Loading…");
    expect(container.querySelectorAll("[aria-hidden] .skeleton.size-16")).toHaveLength(4);
  });

  it("delays the spinner instead of flashing it", () => {
    render(<LoadingState />);
    expect(screen.getByRole("status").className).toContain("animate-spinner-in");
  });
});
