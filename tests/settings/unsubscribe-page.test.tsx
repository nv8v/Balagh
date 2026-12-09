// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";

const unsubscribe = { mutate: vi.fn(), isPending: false, isSuccess: false, error: null as unknown };

vi.mock("@/data/supabase", () => ({ supabase: {} }));
vi.mock("@/data/account", () => {
  class FunctionError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return { FunctionError, useUnsubscribe: () => unsubscribe };
});

const { default: UnsubscribePage } = await import("@/features/settings/UnsubscribePage");
const { FunctionError } = await import("@/data/account");

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
beforeEach(() => {
  unsubscribe.mutate.mockClear();
  unsubscribe.isSuccess = false;
  unsubscribe.error = null;
});
afterEach(cleanup);

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <UnsubscribePage />
    </MemoryRouter>,
  );

describe("unsubscribe page", () => {
  it("changes nothing until the person confirms", () => {
    renderAt("/unsubscribe?token=v1.abc.def");
    expect(unsubscribe.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Stop the emails" }));
    expect(unsubscribe.mutate).toHaveBeenCalledWith("v1.abc.def");
  });

  it("explains a missing or invalid link and points to Settings", () => {
    renderAt("/unsubscribe");
    expect(screen.getByText(/This link is not valid/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Stop the emails" })).toBeNull();
    cleanup();
    unsubscribe.error = new FunctionError("invalid_link");
    renderAt("/unsubscribe?token=forged");
    expect(screen.getByText(/This link is not valid/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Settings" }).getAttribute("href")).toBe("/settings#notifications");
  });

  it("confirms success", () => {
    unsubscribe.isSuccess = true;
    renderAt("/unsubscribe?token=v1.abc.def");
    expect(screen.getByRole("status").textContent).toContain("you will no longer get status emails");
  });
});
