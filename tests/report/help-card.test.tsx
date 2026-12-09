// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { HelpCard } from "@/features/report-submit/HelpCard";
import { HELP_CARD_STORAGE_KEY, useHelpCardDismissed } from "@/features/report-submit/helpCardStorage";

vi.mock("@/data/supabase", () => ({ supabase: {} }));
vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({ session: null, profile: null, isStaff: false, signOut: vi.fn() }),
}));
vi.mock("@/shared/ui/Toast", () => ({ useToast: () => vi.fn() }));
vi.mock("@/data/account", () => ({
  FunctionError: class extends Error {},
  useExportMyData: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useDeleteMyAccount: () => ({ mutateAsync: vi.fn(), isPending: false, error: null }),
  useSetEmailNotifications: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));

const { default: SettingsPage } = await import("@/features/settings/SettingsPage");

beforeAll(async () => {
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
  await i18n.changeLanguage("en");
});
beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("first-visit help card", () => {
  it("shows three steps, what happens next and what not to post", () => {
    render(<HelpCard onDismiss={() => undefined} />);
    const card = screen.getByRole("complementary", { name: "Before you report" });
    expect(card.querySelectorAll("ol > li")).toHaveLength(3);
    expect(screen.getByText("What happens next")).toBeTruthy();
    expect(screen.getByText(/Names, phone numbers/)).toBeTruthy();
  });

  it("remembers the dismissal on this device", () => {
    const first = renderHook(() => useHelpCardDismissed());
    expect(first.result.current[0]).toBe(false);
    act(() => first.result.current[1](true));
    expect(window.localStorage.getItem(HELP_CARD_STORAGE_KEY)).toBe("dismissed");
    expect(renderHook(() => useHelpCardDismissed()).result.current[0]).toBe(true);
  });

  it("can be shown again from the settings page", () => {
    window.localStorage.setItem(HELP_CARD_STORAGE_KEY, "dismissed");
    render(
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>,
    );
    expect(screen.getByText("You have hidden the tips.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show the tips again" }));
    expect(window.localStorage.getItem(HELP_CARD_STORAGE_KEY)).toBeNull();
    expect(screen.getByText("The tips are shown on the report form.")).toBeTruthy();
  });

  it("falls back to showing the tips when storage is unavailable", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(renderHook(() => useHelpCardDismissed()).result.current[0]).toBe(false);
    spy.mockRestore();
  });
});
