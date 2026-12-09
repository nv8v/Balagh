// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";

vi.mock("@/features/map/LocationPicker", () => ({ default: () => <div /> }));

const { LocationSection } = await import("@/features/report-submit/LocationSection");

const labels = { fr: "Casablanca", ar: "Casablanca", ary: "Casablanca", en: "Casablanca" };
const city = { id: "casablanca", labels, min_lat: 33.4, max_lat: 33.7, min_lng: -7.8, max_lng: -7.4 } as never;

const getCurrentPosition = vi.fn();
let permission: PermissionState = "prompt";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
beforeEach(() => {
  getCurrentPosition.mockReset();
  Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
  Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition }, configurable: true });
  Object.defineProperty(navigator, "permissions", { value: { query: async () => ({ state: permission }) }, configurable: true });
});
afterEach(cleanup);

const renderSection = () =>
  render(
    <MemoryRouter>
      <LocationSection city={city} value={null} onChange={vi.fn()} />
    </MemoryRouter>,
  );

describe("location consent", () => {
  it("never opens the browser's location prompt before the citizen asks", async () => {
    permission = "prompt";
    renderSection();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(screen.getByText(/only asks for your position when you tap/)).toBeTruthy();

    const button = screen.getByRole("button", { name: "Use my position" });
    expect(button.getAttribute("aria-describedby")).toContain("location-consent");
    fireEvent.click(button);
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
  });

  it("reuses a permission granted on an earlier visit", async () => {
    permission = "granted";
    renderSection();
    await waitFor(() => expect(getCurrentPosition).toHaveBeenCalledTimes(1));
  });

  it("links to the privacy policy in a new tab so the draft is kept", () => {
    renderSection();
    const link = screen.getByRole("link", { name: /How we use your data/ });
    expect(link.getAttribute("href")).toBe("/privacy#photos-location");
    expect(link.getAttribute("target")).toBe("_blank");
  });
});
