// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { ToastProvider, useToast } from "@/shared/ui/Toast";

let counter = 0;
function Trigger() {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast(`Saved ${++counter}`)}>
      show
    </button>
  );
}

const slots = () => Array.from(document.querySelectorAll<HTMLElement>(".toast-slot"));

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
beforeEach(() => {
  counter = 0;
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("toasts", () => {
  it("keep at most three, the newest in front and the older ones stacked behind it", () => {
    render(<ToastProvider><Trigger /></ToastProvider>);
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: "show" }));
    expect(slots().map((slot) => slot.textContent)).toEqual([expect.stringContaining("Saved 2"), expect.stringContaining("Saved 3"), expect.stringContaining("Saved 4")]);
    expect(slots().map((slot) => slot.dataset.behind)).toEqual(["true", "true", "false"]);
    expect(slots()[0]!.style.transform).toBe("translateY(-28px) scale(0.9)");
  });

  it("leave on their own after six seconds", () => {
    render(<ToastProvider><Trigger /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "show" }));
    act(() => vi.advanceTimersByTime(6200));
    expect(slots()).toHaveLength(0);
  });

  it("spread out and pause while focused, then resume with the time that was left", () => {
    render(<ToastProvider><Trigger /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "show" }));
    fireEvent.click(screen.getByRole("button", { name: "show" }));
    const close = screen.getAllByRole("button", { name: "Close" }).at(-1)!;
    act(() => vi.advanceTimersByTime(2000));
    fireEvent.focus(close);
    expect(slots().map((slot) => slot.dataset.behind)).toEqual(["false", "false"]);
    act(() => vi.advanceTimersByTime(20_000));
    expect(slots()).toHaveLength(2);
    fireEvent.blur(close);
    act(() => vi.advanceTimersByTime(4200));
    expect(slots()).toHaveLength(0);
  });

  it("can be dismissed by hand", () => {
    render(<ToastProvider><Trigger /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "show" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    act(() => vi.advanceTimersByTime(200));
    expect(slots()).toHaveLength(0);
  });
});
