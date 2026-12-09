import { BarChart3, FilePlus2, House, ListChecks, Map, Tags, UsersRound, type LucideIcon } from "lucide-react";

type NavLabelKey =
  | "nav.home"
  | "nav.report"
  | "nav.reportShort"
  | "nav.map"
  | "nav.mapShort"
  | "nav.howItWorks"
  | "nav.myReports"
  | "nav.dashboard"
  | "nav.manageReports"
  | "nav.users"
  | "nav.reference"
  | "nav.citizenSite";

export interface NavItem {
  to: string;
  labelKey: NavLabelKey;
  /** Shorter label for the mobile tab bar. */
  shortLabelKey?: NavLabelKey;
  icon: LucideIcon;
  end?: boolean;
  adminOnly?: boolean;
}

/** Mobile tab bar for citizens. */
export const citizenNav: NavItem[] = [
  { to: "/", labelKey: "nav.home", icon: House, end: true },
  { to: "/report", labelKey: "nav.report", shortLabelKey: "nav.reportShort", icon: FilePlus2 },
  { to: "/map", labelKey: "nav.map", shortLabelKey: "nav.mapShort", icon: Map },
  { to: "/my-reports", labelKey: "nav.myReports", icon: ListChecks },
];

/** Desktop header links for citizens; "Report an issue" is the separate primary button. */
export const citizenHeaderNav: Array<Omit<NavItem, "icon">> = [
  { to: "/map", labelKey: "nav.map" },
  { to: "/#how-it-works", labelKey: "nav.howItWorks" },
  { to: "/my-reports", labelKey: "nav.myReports" },
];

export const adminNav: NavItem[] = [
  { to: "/admin", labelKey: "nav.dashboard", icon: BarChart3, end: true },
  { to: "/admin/reports", labelKey: "nav.manageReports", icon: ListChecks },
  { to: "/admin/users", labelKey: "nav.users", icon: UsersRound, adminOnly: true },
  { to: "/admin/reference", labelKey: "nav.reference", icon: Tags, adminOnly: true },
  { to: "/", labelKey: "nav.citizenSite", icon: House, end: true },
];

/** Agents do not see the administrator-only pages (the database refuses them anyway). */
export function adminNavFor(isAdmin: boolean): NavItem[] {
  return adminNav.filter((item) => isAdmin || !item.adminOnly);
}

export function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}
