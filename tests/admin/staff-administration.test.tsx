// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { adminNavFor } from "@/app/layout/navigation";
import { csvCell, toCsv } from "@/domain/csv";
import i18n from "@/i18n";

const departments = [
  { id: "roads", labels: { fr: "Voirie", ar: "الطرق", ary: "الطرقان", en: "Roads" }, active: true, sort_order: 1 },
];
const users = {
  isPending: false,
  isError: false,
  isSuccess: true,
  data: {
    total: 2,
    items: [
      { id: "admin-1", email: "admin@example.test", display_name: null, role: "admin", department_id: null, mfa_enrolled: true, last_sign_in_at: null },
      { id: "user-2", email: "fatima@example.test", display_name: "Fatima", role: "citizen", department_id: null, mfa_enrolled: false, last_sign_in_at: null },
    ],
  },
};
const setRole = { mutateAsync: vi.fn(), isPending: false, isError: false, error: null as unknown };
const saveDepartment = { mutateAsync: vi.fn(), isPending: false, isError: false, error: null as unknown };
const saveCategory = { mutateAsync: vi.fn(), isPending: false, isError: false, error: null as unknown };

vi.mock("@/data/supabase", () => ({ supabase: {} }));
vi.mock("@/features/auth/AuthProvider", () => ({ useAuth: () => ({ profile: { id: "admin-1" }, isAdmin: true }) }));
vi.mock("@/shared/ui/Toast", () => ({ useToast: () => vi.fn() }));
vi.mock("@/data/reference", () => ({
  useReferenceData: () => ({ data: { departments, categories: [] } }),
  byId: <T extends { id: string }>(items: readonly T[]) => new Map(items.map((item) => [item.id, item])),
}));
vi.mock("@/data/admin", () => ({
  ADMIN_USERS_PAGE_SIZE: 25,
  useAdminUsers: () => users,
  useSetRole: () => setRole,
  useAdminReference: () => ({ isPending: false, isError: false, data: { departments, categories: [] } }),
  useSaveDepartment: () => saveDepartment,
  useSaveCategory: () => saveCategory,
}));

const { default: AdminUsersPage } = await import("@/features/admin/AdminUsersPage");
const { default: AdminReferencePage } = await import("@/features/admin/AdminReferencePage");

beforeAll(async () => {
  await i18n.changeLanguage("en");
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
beforeEach(() => {
  for (const mutation of [setRole, saveDepartment, saveCategory]) {
    mutation.mutateAsync.mockReset();
    mutation.isError = false;
    mutation.error = null;
  }
});
afterEach(cleanup);

const renderPage = (page: React.ReactElement) => render(<MemoryRouter>{page}</MemoryRouter>);

describe("CSV export helper", () => {
  it("neutralises spreadsheet formulas and quotes separators", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("+212")).toBe("'+212");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell("roads;lighting")).toBe('"roads;lighting"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(3)).toBe("3");
  });

  it("writes a BOM and CRLF line ends so spreadsheets read Arabic and Tifinagh", () => {
    expect(toCsv(["reference", "status"], [["BLG-1", "new"]])).toBe("\uFEFFreference,status\r\nBLG-1,new\r\n");
  });
});

describe("admin navigation", () => {
  it("shows user and reference administration to admins only", () => {
    const paths = (isAdmin: boolean) => adminNavFor(isAdmin).map((item) => item.to);
    expect(paths(true)).toEqual(expect.arrayContaining(["/admin/users", "/admin/reference"]));
    expect(paths(false)).not.toContain("/admin/users");
    expect(paths(false)).not.toContain("/admin/reference");
  });
});

describe("users and roles page", () => {
  it("lists accounts, marks the signed-in admin, and needs a department for agents", async () => {
    renderPage(<AdminUsersPage />);
    expect(screen.getByText("(you)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Change role\s*fatima@example\.test$/ }));
    const dialog = screen.getByRole("dialog", { name: "Change role" });
    fireEvent.click(within(dialog).getByRole("radio", { name: /Agent/ }));
    const save = within(dialog).getByRole("button", { name: "Save role" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(within(dialog).getByText("Choose this agent's department.")).toBeTruthy();
    fireEvent.change(within(dialog).getByRole("combobox"), { target: { value: "roads" } });
    expect(save.disabled).toBe(false);
    setRole.mutateAsync.mockResolvedValue(undefined);
    fireEvent.click(save);
    await waitFor(() => expect(setRole.mutateAsync).toHaveBeenCalledWith({ userId: "user-2", role: "agent", departmentId: "roads" }));
  });

  it("explains the last-admin guard instead of a raw database error", () => {
    setRole.isError = true;
    setRole.error = new Error('P0001: last_admin at "admin_set_role" line 12');
    renderPage(<AdminUsersPage />);
    fireEvent.click(screen.getByRole("button", { name: /^Change role\s*admin@example\.test$/ }));
    const dialog = screen.getByRole("dialog", { name: "Change role" });
    expect(within(dialog).getByText("At least one administrator must remain.")).toBeTruthy();
    expect(dialog.textContent).not.toContain("admin_set_role");
  });
});

describe("departments and categories page", () => {
  it("flags missing translations and refuses incomplete required names", () => {
    renderPage(<AdminReferencePage />);
    expect(screen.getByText("3 languages missing")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add a department" }));
    const dialog = screen.getByRole("dialog", { name: "Add a department" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /Identifier/ }), { target: { value: "lighting" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText("Fix the highlighted fields.")).toBeTruthy();
    expect(within(dialog).getAllByText("This name is required.")).toHaveLength(4);
    expect(saveDepartment.mutateAsync).not.toHaveBeenCalled();
  });

  it("offers only the icons the app can draw for categories", () => {
    renderPage(<AdminReferencePage />);
    fireEvent.click(screen.getByRole("button", { name: "Add a category" }));
    const dialog = screen.getByRole("dialog", { name: "Add a category" });
    const icon = within(dialog).getByRole("combobox", { name: /Icon/ }) as HTMLSelectElement;
    expect(icon.value).toBe("circle-help");
    expect([...icon.options].map((option) => option.value)).toContain("lightbulb");
  });

  it("saves trimmed names and drops empty optional languages", async () => {
    saveDepartment.mutateAsync.mockResolvedValue(undefined);
    renderPage(<AdminReferencePage />);
    fireEvent.click(screen.getByRole("button", { name: "Add a department" }));
    const dialog = screen.getByRole("dialog", { name: "Add a department" });
    const names: Record<string, string> = { Identifier: "Lighting", Français: " Éclairage ", English: "Lighting", "العربية": "الإنارة", "الدارجة": "الضو" };
    for (const [label, value] of Object.entries(names)) {
      fireEvent.change(within(dialog).getByRole("textbox", { name: new RegExp(label) }), { target: { value } });
    }
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(saveDepartment.mutateAsync).toHaveBeenCalledWith({
        id: "lighting",
        labels: { fr: "Éclairage", en: "Lighting", ar: "الإنارة", ary: "الضو" },
        active: true,
      }),
    );
  });
});
