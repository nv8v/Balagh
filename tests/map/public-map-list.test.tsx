// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";

const labels = (en: string) => ({ fr: en, ar: en, ary: en, en });
const city = { id: "casablanca", labels: labels("Casablanca"), center_lat: 33.57, center_lng: -7.59, default_zoom: 12, min_lat: 33.4, max_lat: 33.7, min_lng: -7.8, max_lng: -7.4 };
const reference = { cities: [city], categories: [{ id: "pothole", icon: "construction", labels: labels("Pothole") }] };
const reports = Array.from({ length: 35 }, (_, index) => ({
  id: `r${index}`,
  reference: `CAS-${index}`,
  status: index % 2 ? "resolved" : "submitted",
  created_at: "2026-12-01T10:00:00Z",
  category_id: "pothole",
  thumbnail_path: null,
  lat: 33.57,
  lng: -7.59,
}));
const mapProps: { selectedId?: string; onSelect?: (point: { id: string }) => void } = {};

vi.mock("@/data/reference", () => ({
  useReferenceData: () => ({ isPending: false, isError: false, data: reference }),
  defaultCity: () => city,
  byId: <T extends { id: string }>(items: readonly T[]) => new Map(items.map((item) => [item.id, item])),
}));
vi.mock("@/data/reports", () => ({
  usePublicReports: () => ({ isSuccess: true, isError: false, data: reports }),
  useSignedUrls: () => ({ data: new Map() }),
  signedUrlMap: async () => new Map(),
}));
vi.mock("@/features/map/ReportsMap", () => ({
  default: (props: typeof mapProps) => {
    Object.assign(mapProps, props);
    return <div data-testid="map">{props.selectedId ?? "none"}</div>;
  },
}));

const { default: PublicMapPage } = await import("@/features/public-map/PublicMapPage");

beforeAll(async () => {
  await i18n.changeLanguage("en");
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
});
afterEach(cleanup);

function renderPage() {
  return render(
    <MemoryRouter>
      <PublicMapPage />
    </MemoryRouter>,
  );
}

describe("public map report list", () => {
  it("lists the reports in pages and keeps the list and the map selection in sync", async () => {
    renderPage();
    const list = await screen.findByRole("region", { name: "Reports list" });
    expect(list.querySelectorAll("li")).toHaveLength(30);
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(list.querySelectorAll("li")).toHaveLength(35);

    const entry = list.querySelectorAll("button")[3]!;
    fireEvent.click(entry);
    expect(screen.getByTestId("map").textContent).toBe("r3");
    expect(entry.getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("complementary", { name: "Selected report" })).toBeTruthy();

    act(() => mapProps.onSelect?.({ id: "r5" }));
    expect(list.querySelectorAll("button")[5]!.getAttribute("aria-current")).toBe("true");
    expect(entry.getAttribute("aria-current")).toBeNull();
  });

  it("closes the panel with Escape and returns focus to the list entry that opened it", async () => {
    renderPage();
    const list = await screen.findByRole("region", { name: "Reports list" });
    const entry = list.querySelectorAll("button")[1]!;
    entry.focus();
    fireEvent.click(entry);
    const panel = screen.getByRole("complementary", { name: "Selected report" });
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Selected report" }));
    fireEvent.keyDown(panel, { key: "Escape" });
    expect(screen.queryByRole("complementary", { name: "Selected report" })).toBeNull();
    expect(document.activeElement).toBe(entry);
  });
});
