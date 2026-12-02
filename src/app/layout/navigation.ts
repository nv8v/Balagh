import { BarChart3, FilePlus2, House, ListChecks, Map, type LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  labelKey: "nav.home" | "nav.report" | "nav.map" | "nav.myReports" | "nav.dashboard" | "nav.manageReports" | "nav.citizenSite";
  icon: LucideIcon;
  end?: boolean;
}

export const citizenNav: NavItem[] = [
  { to: "/", labelKey: "nav.home", icon: House, end: true },
  { to: "/report", labelKey: "nav.report", icon: FilePlus2 },
  { to: "/map", labelKey: "nav.map", icon: Map },
  { to: "/my-reports", labelKey: "nav.myReports", icon: ListChecks },
];

export const adminNav: NavItem[] = [
  { to: "/admin", labelKey: "nav.dashboard", icon: BarChart3, end: true },
  { to: "/admin/reports", labelKey: "nav.manageReports", icon: ListChecks },
  { to: "/", labelKey: "nav.citizenSite", icon: House, end: true },
];

export function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}
