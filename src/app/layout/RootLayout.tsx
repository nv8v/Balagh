import { FilePlus2, LogIn, LogOut, MapPin, ShieldCheck } from "lucide-react";
import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { useAuth } from "@/features/auth/AuthProvider";
import { languages } from "@/i18n/languages";
import { cn } from "@/shared/lib/cn";
import { buttonClasses } from "@/shared/ui/Button";
import { LogoMark } from "./Logo";
import { adminNav, citizenHeaderNav, citizenNav, isAdminPath, type NavItem } from "./navigation";
import { SettingsMenu } from "./SettingsMenu";

const headerLink = "link-underline inline-flex min-h-11 items-center px-1 font-medium text-text-muted transition-colors hover:text-text";

function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return scrolled;
}

function AdminSidebar({ items }: { items: NavItem[] }) {
  const { t } = useTranslation();
  return (
    <aside className="hidden border-e border-border bg-surface lg:block">
      <nav aria-label={t("nav.adminArea")} className="sticky top-16 space-y-1 p-4">
        <p className="eyebrow px-3 pb-2">{t("nav.adminArea")}</p>
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.to + item.labelKey}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "relative flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium transition-colors",
                    isActive
                      ? "bg-accent text-on-accent before:absolute before:inset-y-2 before:start-0 before:w-1 before:rounded-full before:bg-primary"
                      : "text-text-muted hover:bg-surface-muted hover:text-text",
                  )
                }
              >
                <item.icon aria-hidden className="size-5 shrink-0" />
                {t(item.labelKey)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

function FooterLanguages() {
  const { t, i18n } = useTranslation();
  return (
    <div role="group" aria-label={t("settings.language")} className="flex flex-wrap gap-2">
      {languages.map((language) => {
        const current = language.code === i18n.language;
        return (
          <button
            key={language.code}
            type="button"
            lang={language.htmlLang}
            dir={language.dir}
            aria-pressed={current}
            onClick={() => void i18n.changeLanguage(language.code)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors",
              current ? "border-primary bg-accent text-on-accent" : "border-border text-text-muted hover:border-border-strong hover:text-text",
            )}
          >
            {language.nativeName}
          </button>
        );
      })}
    </div>
  );
}

function SiteFooter() {
  const { t } = useTranslation();
  const columns = [
    {
      title: t("footer.explore"),
      links: [
        { to: "/report", label: t("nav.report") },
        { to: "/map", label: t("nav.map") },
        { to: "/#how-it-works", label: t("nav.howItWorks") },
      ],
    },
    {
      title: t("footer.help"),
      links: [
        { to: "/#faq", label: t("footer.faq") },
        { to: "/#privacy", label: t("footer.privacyLink") },
      ],
    },
  ];
  return (
    <footer className="border-t border-border bg-surface pb-24 md:pb-0">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm space-y-4">
          <Link to="/" className="inline-flex items-center gap-2.5 rounded-lg">
            <LogoMark />
            <span className="text-lg font-bold">{t("common.appName")}</span>
          </Link>
          <p className="text-text-muted">{t("footer.about")}</p>
          <p className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-sm font-medium text-on-accent">
            <MapPin aria-hidden className="size-4" />
            {t("footer.coverage")}
          </p>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title} className="space-y-3">
            <h2 className="text-sm font-semibold tracking-wide text-text-muted uppercase rtl:tracking-normal">{column.title}</h2>
            <ul className="space-y-1">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="link-underline inline-flex min-h-11 items-center font-medium">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
          <FooterLanguages />
          <p className="text-sm text-text-muted">{t("footer.privacy")}</p>
        </div>
      </div>
    </footer>
  );
}

function MobileTabBar({ items, label }: { items: NavItem[]; label: string }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="mx-auto flex max-w-lg">
        {items.map((item) => {
          const emphasised = item.to === "/report";
          return (
            <li key={item.to + item.labelKey} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-xs font-medium transition-colors",
                    isActive ? "text-primary" : "text-text-muted hover:text-text",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        "flex h-8 w-14 items-center justify-center rounded-full transition-colors",
                        emphasised ? "bg-primary text-on-primary shadow-card" : isActive && "bg-accent text-on-accent",
                      )}
                    >
                      <item.icon aria-hidden className="size-5" />
                    </span>
                    <span className="max-w-full truncate">{t(item.shortLabelKey ?? item.labelKey)}</span>
                  </>
                )}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function RootLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { session, isStaff, signOut } = useAuth();
  const admin = isAdminPath(pathname);
  const scrolled = useScrolled();

  // Pages with a PageHeader replace this title from their own effect.
  useLayoutEffect(() => {
    document.title = t("meta.title");
  }, [t, pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t("common.skipToContent")}
      </a>

      <header
        data-scrolled={scrolled}
        className={cn(
          "sticky top-0 z-40 border-b bg-surface/95 transition-[box-shadow,border-color] duration-300",
          scrolled ? "border-border shadow-lift" : "border-transparent",
        )}
      >
        <div className={cn("container-page flex items-center justify-between gap-3 transition-[height] duration-300", scrolled ? "h-14" : "h-16 md:h-18")}>
          <Link to={admin ? "/admin" : "/"} className="flex items-center gap-2.5 rounded-lg">
            <LogoMark className={cn("transition-transform duration-300", scrolled && "scale-90")} />
            <span className="flex flex-col leading-tight">
              <span className="text-lg font-bold">{t("common.appName")}</span>
              <span className={cn("hidden text-xs text-text-muted sm:block", scrolled && "sm:hidden")}>{admin ? t("nav.adminArea") : t("common.tagline")}</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            {admin ? (
              <nav aria-label={t("nav.adminArea")} className="me-2 hidden md:block lg:hidden">
                <ul className="flex items-center gap-4">
                  {adminNav.map((item) => (
                    <li key={item.to + item.labelKey}>
                      <NavLink to={item.to} end={item.end} className={({ isActive }) => cn(headerLink, isActive && "text-text")}>
                        {t(item.labelKey)}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : (
              <nav aria-label={t("nav.primary")} className="me-2 hidden lg:block">
                <ul className="flex items-center gap-5">
                  {citizenHeaderNav.map((item) => (
                    <li key={item.to}>
                      {item.to.includes("#") ? (
                        <Link to={item.to} className={headerLink}>
                          {t(item.labelKey)}
                        </Link>
                      ) : (
                        <NavLink to={item.to} className={({ isActive }) => cn(headerLink, isActive && "text-text")}>
                          {t(item.labelKey)}
                        </NavLink>
                      )}
                    </li>
                  ))}
                  {isStaff && (
                    <li>
                      <NavLink to="/admin" className={cn(headerLink, "gap-1.5")}>
                        <ShieldCheck aria-hidden className="size-4" />
                        {t("nav.admin")}
                      </NavLink>
                    </li>
                  )}
                </ul>
              </nav>
            )}
            <SettingsMenu />
            {session ? (
              <button type="button" onClick={() => void signOut()} className={buttonClasses({ variant: "ghost", size: "sm" })}>
                <LogOut aria-hidden className="size-4 rtl:-scale-x-100" />
                <span className="hidden sm:inline">{t("auth.signOut")}</span>
                <span className="sr-only sm:hidden">{t("auth.signOut")}</span>
              </button>
            ) : (
              <Link to="/auth/sign-in" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                <LogIn aria-hidden className="size-4 rtl:-scale-x-100" />
                <span>{t("auth.signIn")}</span>
              </Link>
            )}
            {!admin && (
              <span className="hidden md:contents">
                <Link to="/report" className={buttonClasses({ size: "sm" })}>
                  <FilePlus2 aria-hidden className="size-4" />
                  {t("nav.report")}
                </Link>
              </span>
            )}
          </div>
        </div>
      </header>

      <div className={cn("flex flex-1 flex-col", admin && "lg:grid lg:grid-cols-[16rem_1fr]")}>
        {admin && <AdminSidebar items={adminNav} />}
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
          <Outlet />
        </main>
      </div>

      {admin ? <div className="pb-24 md:pb-6" /> : <SiteFooter />}

      <MobileTabBar items={admin ? adminNav : citizenNav} label={admin ? t("nav.adminArea") : t("nav.primary")} />

      <ScrollRestoration />
    </div>
  );
}
