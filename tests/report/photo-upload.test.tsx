// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";

vi.mock("@/domain/images", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/domain/images")>()),
  processPhoto: vi.fn(async () => ({ blob: new Blob(["x"], { type: "image/jpeg" }), width: 10, height: 10, mime: "image/jpeg" })),
}));

const { PhotoPicker } = await import("@/features/report-submit/PhotoPicker");

beforeAll(async () => {
  await i18n.changeLanguage("en");
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

const file = (name: string, type: string, size = 100) => new File([new Uint8Array(size)], name, { type });
const input = () => document.querySelector<HTMLInputElement>('input[type="file"]')!;

describe("photo upload from the gallery", () => {
  it("adds chosen pictures as uploads", async () => {
    const onAdd = vi.fn();
    render(<MemoryRouter><PhotoPicker photos={[]} onAdd={onAdd} onRemove={vi.fn()} /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /gallery/i })).toBeTruthy();
    fireEvent.change(input(), { target: { files: [file("a.jpg", "image/jpeg"), file("b.png", "image/png")] } });
    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(2));
    expect(onAdd.mock.calls[0]![0]).toMatchObject({ source: "upload" });
  });

  it("refuses files that are not pictures and says so", async () => {
    const onAdd = vi.fn();
    render(<MemoryRouter><PhotoPicker photos={[]} onAdd={onAdd} onRemove={vi.fn()} /></MemoryRouter>);
    fireEvent.change(input(), { target: { files: [file("notes.pdf", "application/pdf")] } });
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(onAdd).not.toHaveBeenCalled();
  });
});
