import { Bug, LogIn, LogOut, MapPin, Plus, ShieldCheck } from "lucide-react";
import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { useAuth } from "@/features/auth/AuthProvider";
import { RESET_PASSWORD_PATH } from "@/features/auth/recovery";
import { MapAttribution } from "@/features/map/MapAttribution";
import { languages } from "@/i18n/languages";
import { cn } from "@/shared/lib/cn";
import { buttonClasses } from "@/shared/ui/Button";
import { GithubMark } from "@/shared/ui/GithubMark";
import { site } from "../site";
import { IntroSplash } from "./IntroSplash";
import { LogoMark } from "./Logo";
import { adminNavFor, citizenHeaderNav, citizenNav, isAdminPath, type NavItem } from "./navigation";
import { SettingsMenu } from "./SettingsMenu";
import { useThemedFavicon } from "./useThemedFavicon";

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
    <div role="group" aria-label={t("settings.language")} className="flex flex-wrap gap-x-1 gap-y-1">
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
              "min-h-11 rounded-lg px-3 text-sm font-medium transition-colors",
              current ? "bg-on-band text-band" : "text-on-band-muted hover:bg-on-band/10 hover:text-on-band",
            )}
          >
            {language.nativeName}
          </button>
        );
      })}
    </div>
  );
}

const footerLink = "link-underline inline-flex min-h-11 items-center gap-2 font-medium text-on-band";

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
        { to: "/faq", label: t("footer.faq") },
        { to: "/contact", label: t("footer.contact") },
        { to: "/settings", label: t("settings.title") },
      ],
    },
    {
      title: t("footer.legal"),
      links: [
        { to: "/privacy", label: t("footer.privacyLink") },
        { to: "/terms", label: t("footer.terms") },
      ],
    },
  ];
  return (
    <footer className="band pb-24 md:pb-0">
      <div className="container-page grid gap-10 py-16 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.2fr]">
        <div className="max-w-sm space-y-5">
          <Link to="/" className="inline-flex items-center gap-2.5 rounded-lg">
            <LogoMark tone="band" className="size-11" />
            <span className="text-xl font-bold">{t("common.appName")}</span>
          </Link>
          <p className="text-on-band-muted">{t("footer.about")}</p>
          <p className="flex items-center gap-2 text-sm text-on-band-muted">
            <MapPin aria-hidden className="size-4 text-band-accent" />
            {t("footer.coverage")}
          </p>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title} className="space-y-3">
            <h2 className="label-style text-xs font-medium text-on-band-muted">{column.title}</h2>
            <ul className="space-y-0.5">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={footerLink}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div className="space-y-3">
          <h2 className="label-style text-xs font-medium text-on-band-muted">{t("footer.social")}</h2>
          <ul className="space-y-0.5">
            <li>
              <a href={site.repoUrl} target="_blank" rel="noreferrer" className={footerLink}>
                <GithubMark className="size-4" />
                {t("footer.source")}
              </a>
            </li>
            <li>
              <a href={site.issuesUrl} target="_blank" rel="noreferrer" className={footerLink}>
                <Bug aria-hidden className="size-4" />
                {t("footer.issues")}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-on-band/15">
        <div className="container-page flex flex-col gap-4 py-6 lg:flex-row lg:items-center lg:justify-between">
          <FooterLanguages />
          <div className="space-y-1 text-sm text-on-band-muted lg:text-end">
            <p>{t("footer.privacy")}</p>
            <p>{t("footer.rights", { year: new Date().getFullYear() })}</p>
            <MapAttribution />
          </div>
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
  useThemedFavicon();
  const { pathname } = useLocation();
  const { session, isStaff, isAdmin, signOut, recoveryPending } = useAuth();
  const admin = isAdminPath(pathname);
  const adminNav = adminNavFor(isAdmin);
  const scrolled = useScrolled();
  // A recovery link that Supabase sent to another page (e.g. the Site URL fallback) still ends on the reset form.
  const redirectToReset = recoveryPending && pathname !== RESET_PASSWORD_PATH;

  // Pages with a PageHeader replace this title from their own effect.
  useLayoutEffect(() => {
    document.title = t("meta.title");
  }, [t, pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      {!admin && <IntroSplash />}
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
            <LogoMark className={cn("size-10 transition-transform duration-300", scrolled && "scale-90")} />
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
                <span className="hidden sm:inline">{t("auth.signIn")}</span>
                <span className="sr-only sm:hidden">{t("auth.signIn")}</span>
              </Link>
            )}
            {!admin && (
              <Link to="/report" className={buttonClasses({ size: "sm" })}>
                <Plus aria-hidden className="size-4" />
                <span className="md:hidden">{t("nav.reportShort")}</span>
                <span className="hidden md:inline">{t("nav.report")}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className={cn("flex flex-1 flex-col", admin && "lg:grid lg:grid-cols-[16rem_1fr]")}>
        {admin && <AdminSidebar items={adminNav} />}
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
          {redirectToReset ? <Navigate to={RESET_PASSWORD_PATH} replace /> : <Outlet />}
        </main>
      </div>

      {admin ? <div className="pb-24 md:pb-6" /> : <SiteFooter />}

      <MobileTabBar items={admin ? adminNav : citizenNav} label={admin ? t("nav.adminArea") : t("nav.primary")} />

      <ScrollRestoration />
    </div>
  );
}
