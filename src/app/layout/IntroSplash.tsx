import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CityMap } from "@/features/landing/CityMap";
import { cn } from "@/shared/lib/cn";
import { LogoMark } from "./Logo";

const SESSION_KEY = "balagh.intro";
const DURATION_MS = 1900;

function shouldPlay() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === null;
  } catch {
    return false;
  }
}

/**
 * Brand intro shown once per session before the first page: the city map draws in behind
 * the logo, then the panel lifts away. Any key or tap skips it. Purely decorative, so it is
 * hidden from assistive technology and never shown with reduced motion.
 */
export function IntroSplash() {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<"playing" | "leaving" | "done">(() => (shouldPlay() ? "playing" : "done"));

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (phase === "playing") root.dataset.intro = "playing";
    else delete root.dataset.intro;
  }, [phase]);

  useEffect(() => {
    if (phase !== "playing") return;
    try {
      window.sessionStorage.setItem(SESSION_KEY, "seen");
    } catch {
      // Storage unavailable: the intro may play again on the next load.
    }
    const leave = () => setPhase("leaving");
    const timer = window.setTimeout(leave, DURATION_MS);
    window.addEventListener("keydown", leave);
    window.addEventListener("pointerdown", leave);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", leave);
      window.removeEventListener("pointerdown", leave);
    };
  }, [phase]);

  if (phase === "done") return null;

  return (
    <div
      aria-hidden
      className={cn("band fixed inset-0 z-[80] flex items-center justify-center", phase === "leaving" && "animate-splash-out")}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setPhase("done");
      }}
    >
      <CityMap pinsOnly className="absolute inset-0 opacity-60" />
      <div className="relative flex flex-col items-center gap-5 text-center">
        <span className="relative flex">
          <span className="absolute inset-0 rounded-[28%] bg-band-accent/40 animate-ring-pulse" style={{ animationDelay: "500ms" }} />
          <LogoMark tone="band" className="relative size-20 animate-pop-in" />
        </span>
        <p className="text-4xl font-bold tracking-tight animate-rise-in sm:text-5xl" style={{ animationDelay: "250ms" }}>
          {t("common.appName")}
        </p>
        <p className="label-style text-sm text-on-band-muted animate-rise-in" style={{ animationDelay: "450ms" }}>
          {t("common.tagline")}
        </p>
        <span className="mt-2 block h-px w-48 overflow-hidden bg-on-band/15">
          <span className="block h-full bg-band-accent [animation:grow-width_1700ms_var(--ease-civic)_both]" />
        </span>
      </div>
    </div>
  );
}
