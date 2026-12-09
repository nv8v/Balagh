// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";

const auth = { session: null as unknown, profile: null as unknown, isStaff: false, signOut: vi.fn(async () => undefined) };
const deletion = { mutateAsync: vi.fn(), isPending: false, error: null as unknown };
const emailPreference = { mutate: vi.fn(), isPending: false, isError: false, variables: undefined as boolean | undefined, error: null };

vi.mock("@/data/supabase", () => ({ supabase: {} }));
vi.mock("@/features/auth/AuthProvider", () => ({ useAuth: () => auth }));
vi.mock("@/shared/ui/Toast", () => ({ useToast: () => vi.fn() }));
vi.mock("@/data/account", async () => {
  class FunctionError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return {
    FunctionError,
    useExportMyData: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
    useDeleteMyAccount: () => deletion,
    useSetEmailNotifications: () => emailPreference,
  };
});

const { default: SettingsPage } = await import("@/features/settings/SettingsPage");
const { FunctionError } = await import("@/data/account");

beforeAll(async () => {
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  await i18n.changeLanguage("en");
});
beforeEach(() => {
  auth.session = null;
  auth.profile = null;
  auth.isStaff = false;
  deletion.error = null;
  emailPreference.mutate.mockClear();
});
afterEach(cleanup);

const renderPage = () =>
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );

describe("settings page", () => {
  it("offers the seven languages and the three appearances, signed in or not", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeTruthy();
    expect(screen.getAllByRole("radio", { name: /Français|العربية|الدارجة|ⵜⴰⵎⴰⵣⵉⵖⵜ|English|Español|Deutsch/ })).toHaveLength(7);
    expect(screen.getByRole("radio", { name: "Aïn Diab Dark" })).toBeTruthy();
    expect(screen.getByText("Sign in to download or delete your data.")).toBeTruthy();
  });

  it("asks for explicit confirmation before deleting an account", () => {
    auth.session = { user: { id: "u1" } };
    auth.profile = { id: "u1", role: "citizen" };
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Delete my account…" }));
    const submit = screen.getByRole("button", { name: "Delete my account permanently" });
    expect(submit.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /deleted permanently/ }));
    expect(submit.hasAttribute("disabled")).toBe(false);
  });

  it("explains that a recent sign-in is needed when the server asks for it", () => {
    auth.session = { user: { id: "u1" } };
    auth.profile = { id: "u1", role: "citizen" };
    deletion.error = new FunctionError("reauthentication_required");
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Delete my account…" }));
    expect(screen.getByText(/sign in again, then delete your account within 15 minutes/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in again" })).toBeTruthy();
  });

  it("does not offer self-deletion to staff", () => {
    auth.session = { user: { id: "s1" } };
    auth.profile = { id: "s1", role: "agent" };
    auth.isStaff = true;
    renderPage();
    expect(screen.queryByRole("button", { name: "Delete my account…" })).toBeNull();
    expect(screen.getByText(/Staff accounts are closed by an administrator/)).toBeTruthy();
  });

  it("lets a signed-in person turn status emails off and explains what they contain", () => {
    auth.session = { user: { id: "u1" } };
    auth.profile = { id: "u1", role: "citizen", email_notifications: true };
    renderPage();
    const toggle = screen.getByRole("switch", { name: "Email me when the status of my reports changes" }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    expect(toggle.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText(/never contains the location, photos or internal notes/)).toBeTruthy();
    fireEvent.click(toggle);
    expect(emailPreference.mutate).toHaveBeenCalledWith(false, expect.anything());
  });

  it("asks signed-out visitors to sign in before choosing status emails", () => {
    renderPage();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.getByText("Sign in to choose whether you get status emails.")).toBeTruthy();
  });
});
