import { BarChart3, FilePlus2, House, ListChecks, Map, type LucideIcon } from "lucide-react";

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
  | "nav.citizenSite";

export interface NavItem {
  to: string;
  labelKey: NavLabelKey;
  /** Shorter label for the mobile tab bar. */
  shortLabelKey?: NavLabelKey;
  icon: LucideIcon;
  end?: boolean;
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
  { to: "/", labelKey: "nav.citizenSite", icon: House, end: true },
];

export function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}
