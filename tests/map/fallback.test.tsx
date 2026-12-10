// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";

const { default: ReportsMap } = await import("@/features/map/ReportsMap");
const { moveCamera } = await import("@/features/map/useMapLibre");

const view = { center: [33.57, -7.59] as [number, number], zoom: 12, bounds: [[33.45, -7.76], [33.67, -7.4]] as [[number, number], [number, number]] };

beforeAll(async () => {
  await i18n.changeLanguage("en");
  // jsdom has no WebGL, like the devices the fallback is for.
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query.includes("reduce"), media: query }));
}

describe("map without WebGL", () => {
  it("shows a translated notice and the fallback content instead of a canvas", () => {
    const { container } = render(<ReportsMap view={view} points={[]} label="Map" fallback={<p>list below</p>} />);
    expect(screen.getByText("This device cannot display the interactive map.")).toBeTruthy();
    expect(screen.getByText("list below")).toBeTruthy();
    expect(container.querySelector("canvas")).toBeNull();
  });
});

describe("camera moves", () => {
  const camera = () => ({ easeTo: vi.fn(), flyTo: vi.fn(), jumpTo: vi.fn() });

  it("animate normally", () => {
    stubReducedMotion(false);
    const map = camera();
    moveCamera(map as never, { zoom: 16 }, "fly");
    expect(map.flyTo).toHaveBeenCalledOnce();
    moveCamera(map as never, { zoom: 15 });
    expect(map.easeTo).toHaveBeenCalledWith(expect.objectContaining({ zoom: 15, duration: 450 }));
  });

  it("are instant under prefers-reduced-motion", () => {
    stubReducedMotion(true);
    const map = camera();
    moveCamera(map as never, { zoom: 16, offset: [10, 0] }, "fly");
    expect(map.flyTo).not.toHaveBeenCalled();
    expect(map.easeTo).toHaveBeenCalledWith({ zoom: 16, offset: [10, 0], duration: 0 });
  });
});
