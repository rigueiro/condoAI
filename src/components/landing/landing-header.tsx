"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Building2, Menu, Moon, Sun, X } from "lucide-react";
import LocaleSwitcher from "@/components/locale-switcher";
import AuthActions from "@/components/landing/auth-actions";
import { useTheme } from "@/lib/theme";

const NAV_LINKS = [
  { href: "#features", key: "features" },
  { href: "#how-it-works", key: "howItWorks" },
] as const;

const iconBtn =
  "inline-flex size-11 items-center justify-center rounded-full text-lp-header-fg transition-colors duration-200 hover:bg-lp-header-hover";

function ThemeToggle() {
  const t = useTranslations("home.nav");
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      className={iconBtn}
      aria-label={t("themeToggle")}
      aria-pressed={isDark}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {/* Icon swap is driven by CSS on <html data-theme> so there is no
          flash before hydration. */}
      <Moon aria-hidden size={18} className="lp-show-light" />
      <Sun aria-hidden size={18} className="lp-show-dark" />
    </button>
  );
}

/** Sticky, floating glass header with a disclosure menu on small screens. */
export default function LandingHeader({
  showDashboard,
}: {
  showDashboard: boolean;
}) {
  const t = useTranslations("home");
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="anim-nav sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="lp-header mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-3xl px-3 py-2 sm:px-4">
        <a
          href="#top"
          className="flex items-center gap-2.5 rounded-full py-1 pr-3 pl-1"
        >
          <span className="relative flex size-9 items-center justify-center rounded-xl bg-lp-header-fg/15 text-lp-header-fg ring-1 ring-lp-header-fg/30">
            <Building2 aria-hidden size={18} />
            <span
              aria-hidden
              className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-lp-cyan ring-2 ring-lp-header-bg"
            />
          </span>
          <span className="font-lp-serif text-xl font-semibold tracking-tight text-lp-header-fg">
            {t("brand")}
          </span>
        </a>

        <nav
          aria-label={t("nav.mainNav")}
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.key}
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-lp-header-muted transition-colors duration-200 hover:bg-lp-header-hover hover:text-lp-header-fg"
            >
              {t(`nav.${link.key}`)}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden md:block">
            <LocaleSwitcher id="locale-switcher" />
          </div>
          <ThemeToggle />
          <div className="hidden items-center gap-2 md:flex">
            <AuthActions variant="nav" showDashboard={showDashboard} />
          </div>
          <button
            ref={toggleRef}
            type="button"
            className={`${iconBtn} md:hidden`}
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? t("nav.menuClose") : t("nav.menuOpen")}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X aria-hidden size={20} /> : <Menu aria-hidden size={20} />}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id={menuId}
          className="mx-auto mt-2 max-w-6xl rounded-3xl border border-lp-line bg-lp-surface-solid p-4 shadow-[var(--lp-shadow-sm)] md:hidden"
        >
          <nav aria-label={t("nav.mainNav")} className="flex flex-col">
            {NAV_LINKS.map((link) => (
              <a
                key={link.key}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center rounded-2xl px-3 text-base font-medium text-lp-ink transition-colors hover:bg-lp-blue-soft"
              >
                {t(`nav.${link.key}`)}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-3 border-t border-lp-line pt-4">
            <LocaleSwitcher id="locale-switcher-mobile" />
            <AuthActions variant="menu" showDashboard={showDashboard} />
          </div>
        </div>
      ) : null}
    </header>
  );
}
