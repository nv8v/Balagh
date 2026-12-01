import { LogIn, LogOut, ShieldCheck } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/shared/lib/cn";
import { buttonClasses } from "@/shared/ui/Button";
import { LogoMark } from "./Logo";
import { adminNav, citizenNav, isAdminPath } from "./navigation";
import { SettingsMenu } from "./SettingsMenu";

export function RootLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { session, isStaff, signOut } = useAuth();
  const admin = isAdminPath(pathname);
  const items = admin ? adminNav : citizenNav;

  useEffect(() => {
    document.title = t("meta.title");
  }, [t]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t("common.skipToContent")}
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-3">
          <Link to={admin ? "/admin" : "/"} className="flex items-center gap-2.5 rounded-lg">
            <LogoMark />
            <span className="flex flex-col leading-tight">
              <span className="text-lg font-bold">{t("common.appName")}</span>
              <span className="hidden text-xs text-text-muted sm:block">{admin ? t("nav.adminArea") : t("common.tagline")}</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <nav aria-label={admin ? t("nav.adminArea") : t("nav.primary")} className="hidden md:block">
              <ul className="flex items-center gap-1">
                {items.map((item) => (
                  <li key={item.to + item.labelKey}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        cn(
                          "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium",
                          isActive ? "bg-accent text-on-accent" : "text-text-muted hover:bg-surface-muted hover:text-text",
                        )
                      }
                    >
                      {t(item.labelKey)}
                    </NavLink>
                  </li>
                ))}
                {isStaff && !admin && (
                  <li>
                    <NavLink to="/admin" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-text-muted hover:bg-surface-muted hover:text-text">
                      <ShieldCheck aria-hidden className="size-4" />
                      {t("nav.admin")}
                    </NavLink>
                  </li>
                )}
              </ul>
            </nav>
            <SettingsMenu />
            {session ? (
              <button type="button" onClick={() => void signOut()} className={buttonClasses({ variant: "ghost", size: "sm" })}>
                <LogOut aria-hidden className="size-4 rtl:-scale-x-100" />
                <span className="hidden sm:inline">{t("auth.signOut")}</span>
                <span className="sr-only sm:hidden">{t("auth.signOut")}</span>
              </button>
            ) : (
              <Link to="/auth/sign-in" className={buttonClasses({ variant: "secondary", size: "sm" })}>
                <LogIn aria-hidden className="size-4 rtl:-scale-x-100" />
                <span>{t("auth.signIn")}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-border bg-surface pb-24 md:pb-0">
        <div className="container-page flex flex-col gap-4 py-8 text-sm sm:flex-row sm:justify-between">
          <div className="max-w-md space-y-2">
            <div className="flex items-center gap-2">
              <LogoMark className="size-6" />
              <span className="font-semibold">{t("common.appName")}</span>
            </div>
            <p className="text-text-muted">{t("footer.about")}</p>
          </div>
          <div className="space-y-1 text-text-muted sm:text-end">
            <p>{t("footer.coverage")}</p>
            <p>{t("footer.privacy")}</p>
          </div>
        </div>
      </footer>

      <nav aria-label={admin ? t("nav.adminArea") : t("nav.primary")} className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="mx-auto flex max-w-lg">
          {items.map((item) => (
            <li key={item.to + item.labelKey} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-xs font-medium",
                    isActive ? "text-primary" : "text-text-muted hover:text-text",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", isActive && "bg-accent text-on-accent")}>
                      <item.icon aria-hidden className="size-5" />
                    </span>
                    <span className="truncate">{t(item.labelKey)}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <ScrollRestoration />
    </div>
  );
}
