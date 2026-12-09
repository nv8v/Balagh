// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Dialog } from "@/shared/ui/Dialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Dialog", () => {
  it("closes on a scrim click by default", () => {
    const onClose = vi.fn();
    const { container } = render(<Dialog open onClose={onClose} title="Title">Body</Dialog>);
    fireEvent.click(container.querySelector("dialog")!);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("keeps typed work when the scrim is clicked if closeOnBackdrop is off", () => {
    const onClose = vi.fn();
    const { container } = render(<Dialog open onClose={onClose} title="Title" closeOnBackdrop={false}>Body</Dialog>);
    fireEvent.click(container.querySelector("dialog")!);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps its content through the exit transition, then unmounts it", () => {
    vi.useFakeTimers();
    const { rerender } = render(<Dialog open onClose={() => undefined} title="Title">Body</Dialog>);
    rerender(<Dialog open={false} onClose={() => undefined} title="Title">Body</Dialog>);
    expect(screen.getByText("Body")).toBeTruthy();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByText("Body")).toBeNull();
  });

  it("closes faster than it opens, with a denser scrim in dark mode and the page scroll locked", () => {
    const css = readFileSync(join(process.cwd(), "src/styles/app.css"), "utf8");
    expect(css).toMatch(/dialog \{[^}]*transition:\s*opacity 140ms/);
    expect(css).toMatch(/dialog\[open\] \{[^}]*transition-duration: 220ms/);
    expect(css).toMatch(/--color-scrim: rgb\(0 0 0 \/ 0\.68\)/);
    expect(css).toContain("html:has(dialog:modal)");
  });
});
