"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { usePlayground } from "@/lib/playground";

type Variant = "nav" | "menu" | "hero" | "cta" | "footer";

// All interactive targets are >= 44px tall (WCAG 2.5.8 / touch comfort).
const btnBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap transition-colors duration-200 disabled:cursor-wait disabled:opacity-60";
const primaryBtn = `${btnBase} bg-lp-btn-bg text-lp-btn-fg shadow-[0_8px_20px_-8px_rgba(37,99,235,0.55)] hover:bg-lp-btn-hover`;
const secondaryBtn = `${btnBase} border border-lp-line-strong bg-lp-surface text-lp-ink backdrop-blur hover:bg-lp-blue-soft`;
const ghostBtn = `${btnBase} text-lp-ink hover:bg-lp-blue-soft`;
const ctaPrimaryBtn = `${btnBase} bg-lp-cta-bg text-lp-cta-fg hover:bg-lp-cta-hover`;
const ctaSecondaryBtn = `${btnBase} border border-lp-cta-bg/40 text-lp-cta-bg hover:bg-lp-cta-bg/10`;
// Buttons that sit on the solid header bar (blue in light, slate in dark).
const headerPrimaryBtn = `${btnBase} bg-lp-header-btn-bg text-lp-header-btn-fg hover:bg-lp-header-btn-hover`;
const headerGhostBtn = `${btnBase} text-lp-header-fg hover:bg-lp-header-hover`;
const footerLink =
  "inline-flex min-h-11 items-center text-sm font-medium text-lp-muted underline-offset-4 transition-colors hover:text-lp-ink hover:underline";

const large = "min-h-12 w-full px-7 text-base sm:w-auto";

function EnterPlaygroundButton({
  className,
  label,
  icon,
}: {
  className: string;
  label: string;
  icon?: boolean;
}) {
  const t = useTranslations("home");
  const { enterPlayground } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const onClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await enterPlayground();
      router.push("/dashboard");
    } catch {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void onClick()}
      disabled={busy}
      aria-busy={busy}
      className={className}
    >
      {busy ? t("nav.enteringPlayground") : label}
      {icon && !busy ? <ArrowRight aria-hidden size={18} /> : null}
    </button>
  );
}

/** Login / signup (or dashboard) entry points for the landing page. */
export default function AuthActions({
  variant,
  showDashboard,
}: {
  variant: Variant;
  showDashboard: boolean;
}) {
  const t = useTranslations("home");
  const playground = usePlayground();

  if (variant === "nav" || variant === "menu") {
    // `menu` is the stacked, full-width layout used in the mobile drawer,
    // which sits on a normal surface; `nav` sits on the solid header bar.
    const stacked = variant === "menu";
    const size = stacked ? "min-h-12 w-full text-base" : "";
    const primary = stacked ? primaryBtn : headerPrimaryBtn;
    const login = stacked ? secondaryBtn : headerGhostBtn;
    const wrap = (children: React.ReactNode) =>
      stacked ? <div className="flex flex-col gap-2">{children}</div> : children;

    if (showDashboard) {
      return wrap(
        <Link href="/dashboard" className={`${primary} ${size}`}>
          {t("nav.goToDashboard")}
        </Link>,
      );
    }
    if (playground) {
      return wrap(
        <>
          <Link href="/login" className={`${login} ${size}`}>
            {t("nav.login")}
          </Link>
          <EnterPlaygroundButton
            className={`${primary} ${size}`}
            label={t("nav.enterPlayground")}
          />
        </>,
      );
    }
    return wrap(
      <>
        <Link href="/login" className={`${login} ${size}`}>
          {t("nav.login")}
        </Link>
        <Link href="/signup" className={`${primary} ${size}`}>
          {t("nav.signup")}
        </Link>
      </>,
    );
  }

  if (variant === "hero") {
    if (showDashboard) {
      return (
        <Link href="/dashboard" className={`${primaryBtn} ${large}`}>
          <LayoutDashboard aria-hidden size={18} />
          {t("hero.ctaDashboard")}
        </Link>
      );
    }
    if (playground) {
      return (
        <>
          <EnterPlaygroundButton
            className={`${primaryBtn} ${large}`}
            label={t("hero.ctaPlayground")}
            icon
          />
          <a href="#how-it-works" className={`${secondaryBtn} ${large}`}>
            {t("hero.ctaLearn")}
          </a>
        </>
      );
    }
    return (
      <>
        <Link href="/signup" className={`${primaryBtn} ${large}`}>
          {t("hero.ctaPrimary")}
          <ArrowRight aria-hidden size={18} />
        </Link>
        <a href="#how-it-works" className={`${secondaryBtn} ${large}`}>
          {t("hero.ctaLearn")}
        </a>
      </>
    );
  }

  if (variant === "cta") {
    const ctaLarge = "min-h-12 w-full px-7 text-base sm:w-auto";
    if (showDashboard) {
      return (
        <Link href="/dashboard" className={`${ctaPrimaryBtn} ${ctaLarge}`}>
          {t("cta.dashboard")}
          <ArrowRight aria-hidden size={18} />
        </Link>
      );
    }
    if (playground) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <EnterPlaygroundButton
            className={`${ctaPrimaryBtn} ${ctaLarge}`}
            label={t("cta.playground")}
            icon
          />
          <Link href="/login" className={`${ctaSecondaryBtn} ${ctaLarge}`}>
            {t("cta.login")}
          </Link>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link href="/signup" className={`${ctaPrimaryBtn} ${ctaLarge}`}>
          {t("cta.button")}
          <ArrowRight aria-hidden size={18} />
        </Link>
        <Link href="/login" className={`${ctaSecondaryBtn} ${ctaLarge}`}>
          {t("cta.login")}
        </Link>
      </div>
    );
  }

  if (showDashboard) {
    return (
      <Link href="/dashboard" className={footerLink}>
        {t("nav.goToDashboard")}
      </Link>
    );
  }

  if (playground) {
    return (
      <div className="flex items-center gap-5">
        <Link href="/login" className={footerLink}>
          {t("nav.login")}
        </Link>
        <EnterPlaygroundButton
          className={footerLink}
          label={t("nav.enterPlayground")}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-5">
      <Link href="/login" className={footerLink}>
        {t("nav.login")}
      </Link>
      <Link href="/signup" className={footerLink}>
        {t("nav.signup")}
      </Link>
    </div>
  );
}
