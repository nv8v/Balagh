// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";

const labels = (en: string) => ({ fr: en, ar: en, ary: en, en });

const data = {
  cities: [{ id: "casablanca", labels: labels("Casablanca"), min_lat: 33.4, max_lat: 33.7, min_lng: -7.8, max_lng: -7.4 }],
  prefectures: [{ id: "p1", city_id: "casablanca", labels: labels("Prefecture") }],
  arrondissements: [{ id: "a1", prefecture_id: "p1", labels: labels("Maarif") }],
  neighborhoods: [],
  categories: [{ id: "pothole", icon: "construction", labels: labels("Pothole") }],
  departments: [],
};

const mutateAsync = vi.fn(async () => ({ id: "r1", reference: "CAS-1", failedPhotos: 0 }));

vi.mock("@/data/reference", () => ({
  useReferenceData: () => ({ isPending: false, isError: false, data }),
  defaultCity: (value: typeof data) => value.cities[0],
}));
vi.mock("@/data/reports", () => ({ useCreateReport: () => ({ mutateAsync, isError: false }) }));
vi.mock("@/shared/ui/Toast", () => ({ useToast: () => vi.fn() }));
vi.mock("@/features/report-submit/LocationSection", () => ({
  LocationSection: ({ onChange }: { onChange: (value: { lat: number; lng: number }) => void }) => (
    <button type="button" onClick={() => onChange({ lat: 33.58, lng: -7.62 })}>
      place-pin
    </button>
  ),
}));

const photo = { blob: new Blob(["x"]), mime: "image/webp" as const, extension: "webp" as const, width: 10, height: 10 };
const capturedAt = "2026-12-10T10:00:00.000Z";
vi.mock("@/features/report-submit/PhotoPicker", () => ({
  PhotoPicker: ({ onAdd }: { onAdd: (item: unknown) => void }) => (
    <button type="button" onClick={() => onAdd({ id: crypto.randomUUID(), photo, previewUrl: "blob:test", capturedAt, source: "upload" })}>
      add-photo
    </button>
  ),
}));

vi.mock("@/features/map/ReportsMap", () => ({
  default: ({ points }: { points: Array<{ lat: number; lng: number }> }) => <div data-testid="review-map">{`${points[0]?.lat},${points[0]?.lng}`}</div>,
}));

const { default: SubmitReportPage } = await import("@/features/report-submit/SubmitReportPage");

beforeAll(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  URL.revokeObjectURL = vi.fn();
  await i18n.changeLanguage("en");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** People take more than a few seconds to fill the form; the minimum-fill-time trap expects that. */
function letTimePass(ms = 6000) {
  const realNow = Date.now.bind(Date);
  vi.spyOn(Date, "now").mockImplementation(() => realNow() + ms);
}

const heading = (name: string) => screen.findByRole("heading", { level: 2, name });
const description = "Deep pothole in front of the school gate";

async function fillWhat() {
  fireEvent.click(screen.getByRole("radio", { name: /Pothole/ }));
  fireEvent.click(screen.getByRole("button", { name: "add-photo" }));
  fireEvent.change(screen.getByLabelText("Description"), { target: { value: description } });
  fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
  await heading("Where is it?");
}

async function fillWhere() {
  fireEvent.change(screen.getByLabelText("Arrondissement"), { target: { value: "a1" } });
  fireEvent.click(screen.getByRole("button", { name: "place-pin" }));
  fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
  await heading("Check and send");
}

describe("stepped report form", () => {
  it("validates each step before moving on and keeps values when going back", async () => {
    render(<MemoryRouter><SubmitReportPage /></MemoryRouter>);
    expect(await heading("What is the problem?")).toBeTruthy();
    expect(screen.getByText("Step 1 of 3")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    await waitFor(() => expect(screen.getByLabelText("Description").getAttribute("aria-invalid")).toBe("true"));
    expect(screen.getByRole("heading", { level: 2, name: "What is the problem?" })).toBeTruthy();

    await fillWhat();
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    await waitFor(() => expect(screen.getByLabelText("Arrondissement").getAttribute("aria-invalid")).toBe("true"));

    await fillWhere();
    expect(screen.getByText(description)).toBeTruthy();
    expect(screen.getByText("Maarif")).toBeTruthy();
    expect(screen.getByText("Pin placed on the map")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Change: Description/ }));
    await heading("What is the problem?");
    expect((screen.getByLabelText("Description") as HTMLTextAreaElement).value).toBe(description);
  });

  it("will not move on without at least one photo of the problem", async () => {
    render(<MemoryRouter><SubmitReportPage /></MemoryRouter>);
    await heading("What is the problem?");
    fireEvent.click(screen.getByRole("radio", { name: /Pothole/ }));
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: description } });
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    expect(await screen.findByText("Add at least one photo of the problem.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "What is the problem?" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "add-photo" }));
    await waitFor(() => expect(document.getElementById("field-photos-error")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    await heading("Where is it?");
  });

  it("submits the same payload as before from the review step", async () => {
    mutateAsync.mockClear();
    render(<MemoryRouter><SubmitReportPage /></MemoryRouter>);
    await heading("What is the problem?");
    await fillWhat();
    await fillWhere();
    letTimePass();
    fireEvent.click(screen.getByRole("button", { name: /Send report|Send/ }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith({
      cityId: "casablanca",
      arrondissementId: "a1",
      neighborhoodId: undefined,
      categoryId: "pothole",
      description,
      address: "",
      lat: 33.58,
      lng: -7.62,
      photos: [{ ...photo, capturedAt, source: "upload" }],
    });
  });

  it("goes from step 2 to the review step without sending, even on a double click", async () => {
    mutateAsync.mockClear();
    render(<MemoryRouter><SubmitReportPage /></MemoryRouter>);
    await heading("What is the problem?");
    await fillWhat();
    fireEvent.change(screen.getByLabelText("Arrondissement"), { target: { value: "a1" } });
    fireEvent.click(screen.getByRole("button", { name: "place-pin" }));
    const proceed = screen.getByRole("button", { name: /Continue/ });
    fireEvent.click(proceed, { detail: 1 });
    fireEvent.click(proceed, { detail: 2 });
    await heading("Check and send");
    expect(await screen.findByTestId("review-map")).toBeTruthy();
    expect(screen.getByText("33.58000, -7.62000")).toBeTruthy();
    const send = screen.getByRole("button", { name: /Send/ });
    fireEvent.click(send, { detail: 2 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 2, name: "Check and send" })).toBeTruthy();
  });

  it("never submits from the Enter key and sends only once on repeated clicks", async () => {
    mutateAsync.mockClear();
    render(<MemoryRouter><SubmitReportPage /></MemoryRouter>);
    await heading("What is the problem?");
    await fillWhat();
    await fillWhere();
    fireEvent.submit(screen.getByRole("heading", { level: 2, name: "Check and send" }).closest("form")!);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mutateAsync).not.toHaveBeenCalled();

    letTimePass();
    const send = screen.getByRole("button", { name: /Send/ });
    fireEvent.click(send, { detail: 1 });
    fireEvent.click(send, { detail: 1 });
    fireEvent.click(send, { detail: 1 });
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mutateAsync).toHaveBeenCalledTimes(1);
  });
});

describe("bot traps on the report form", () => {
  it("drops a submission sent faster than a person can fill the form", async () => {
    mutateAsync.mockClear();
    vi.spyOn(Math, "random").mockReturnValue(0);
    render(<MemoryRouter><SubmitReportPage /></MemoryRouter>);
    await heading("What is the problem?");
    await fillWhat();
    await fillWhere();
    fireEvent.click(screen.getByRole("button", { name: /Send/ }), { detail: 1 });
    await new Promise((resolve) => setTimeout(resolve, 800));
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("drops a submission whose hidden honeypot field was filled", async () => {
    mutateAsync.mockClear();
    vi.spyOn(Math, "random").mockReturnValue(0);
    render(<MemoryRouter><SubmitReportPage /></MemoryRouter>);
    await heading("What is the problem?");
    const honeypot = document.getElementById("website_url") as HTMLInputElement;
    expect(honeypot.closest("[aria-hidden='true']")).toBeTruthy();
    expect(honeypot.tabIndex).toBe(-1);
    fireEvent.change(honeypot, { target: { value: "https://spam.example" } });
    await fillWhat();
    await fillWhere();
    letTimePass();
    fireEvent.click(screen.getByRole("button", { name: /Send/ }), { detail: 1 });
    await new Promise((resolve) => setTimeout(resolve, 800));
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});
