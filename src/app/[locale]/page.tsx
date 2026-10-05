"use client";

import { useTranslations } from "next-intl";
import {
  BarChart3,
  Building2,
  DoorOpen,
  Eye,
  FolderOpen,
  Gavel,
  Landmark,
  ScrollText,
  ShieldCheck,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import AuthActions from "@/components/landing/auth-actions";
import { inter, newsreader } from "@/components/landing/fonts";
import LandingHeader from "@/components/landing/landing-header";
import ProductPreview from "@/components/landing/product-preview";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/lib/auth";

const FEATURES = [
  { key: "properties", icon: Building2 },
  { key: "owners", icon: Users },
  { key: "payments", icon: Wallet },
  { key: "assemblies", icon: Gavel },
  { key: "occurrences", icon: Wrench },
  { key: "compliance", icon: ScrollText },
  { key: "portal", icon: DoorOpen },
  { key: "documents", icon: FolderOpen },
  { key: "reports", icon: BarChart3 },
] as const;

const STEPS = ["step1", "step2", "step3"] as const;

const TRUST = [
  { key: "secure", icon: ShieldCheck },
  { key: "clarity", icon: Eye },
  { key: "local", icon: Landmark },
] as const;

const SECTION = "mx-auto max-w-6xl px-4 sm:px-6";
const SECTION_PAD = "py-20 sm:py-28 lg:py-32";
const HEADING =
  "font-lp-serif text-3xl leading-[1.1] font-medium tracking-tight text-balance text-lp-ink sm:text-4xl lg:text-[2.75rem]";
const LEDE =
  "mt-4 text-base leading-relaxed text-pretty text-lp-muted sm:text-lg";

/** Short cyan rule that sits above section headings. */
function Ornament() {
  return <span aria-hidden className="lp-cyan-rule mx-auto mb-6 block" />;
}

export default function HomePage() {
  const t = useTranslations("home");
  const { isAuthenticated, isLoading } = useAuth();
  // Prefer guest CTAs until auth resolves so entry points never flash empty.
  const showDashboard = !isLoading && isAuthenticated;
  const year = new Date().getFullYear();

  return (
    <div
      id="top"
      className={`landing-page ${inter.variable} ${newsreader.variable} font-lp-sans relative min-h-screen overflow-x-clip bg-lp-bg text-lp-ink antialiased`}
    >
      <a
        href="#main-content"
        className="sr-only z-50 rounded-full bg-lp-btn-bg px-5 py-3 text-sm font-semibold text-lp-btn-fg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t("nav.skipToContent")}
      </a>

      {/* Ambient background: blue + cyan glows over a faint dot grid */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[60rem] overflow-hidden"
        aria-hidden
      >
        <div className="lp-dots absolute inset-0" />
        <div className="lp-glow absolute -top-60 -left-60 size-[56rem] [--glow-a:26%] [--glow:var(--lp-blue)]" />
        <div className="lp-glow absolute -top-20 -right-64 size-[50rem] [--glow-a:16%] [--glow:var(--lp-cyan)]" />
      </div>

      <LandingHeader showDashboard={showDashboard} />

      <main id="main-content" tabIndex={-1} className="relative z-10 outline-none">
        {/* Hero */}
        <section
          aria-labelledby="hero-heading"
          className={`${SECTION} pt-14 sm:pt-20 lg:pt-24`}
        >
          <div className="mx-auto max-w-3xl text-center">
            <p className="anim-fade-up lp-glass mb-7 inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 text-sm font-semibold tracking-tight text-lp-blue-text">
              <span aria-hidden className="size-1.5 rounded-full bg-lp-cyan" />
              {t("hero.badge")}
            </p>
            <h1
              id="hero-heading"
              className="anim-fade-up-delay font-lp-serif text-[2.6rem] leading-[1.04] font-medium tracking-tight text-balance text-lp-ink sm:text-6xl lg:text-7xl"
            >
              {t("hero.headline")}
            </h1>
            <p className="anim-fade-up-delay-2 mx-auto mt-6 max-w-2xl text-base leading-relaxed text-pretty text-lp-muted sm:text-lg lg:text-xl">
              {t("hero.subtitle")}
            </p>
            <div className="anim-fade-up-delay-2 mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <AuthActions variant="hero" showDashboard={showDashboard} />
            </div>
          </div>

          <div className="anim-preview mt-16 sm:mt-20">
            <ProductPreview />
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className={`${SECTION} ${SECTION_PAD}`}
        >
          <div className="mx-auto max-w-2xl text-center">
            <Ornament />
            <h2 id="features-heading" className={HEADING}>
              {t("features.title")}
            </h2>
            <p className={LEDE}>{t("features.subtitle")}</p>
          </div>
          <ul className="mt-14 grid gap-4 sm:grid-cols-2 sm:gap-5 lg:mt-16 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <li
                key={feature.key}
                className="lp-card flex flex-col gap-5 p-6 sm:max-lg:last:col-span-2 sm:p-8"
              >
                <span className="flex size-12 items-center justify-center rounded-2xl bg-lp-blue-soft text-lp-blue-text ring-1 ring-lp-line ring-inset">
                  <feature.icon aria-hidden size={22} />
                </span>
                <div>
                  <h3 className="text-lg font-semibold tracking-tight text-lp-ink">
                    {t(`features.${feature.key}.title`)}
                  </h3>
                  <p className="mt-2 text-[0.95rem] leading-relaxed text-lp-muted">
                    {t(`features.${feature.key}.description`)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="border-y border-lp-line bg-lp-bg-alt"
        >
          <div className={`${SECTION} ${SECTION_PAD}`}>
            <div className="mx-auto max-w-2xl text-center">
              <Ornament />
              <h2 id="how-heading" className={HEADING}>
                {t("howItWorks.title")}
              </h2>
              <p className={LEDE}>{t("howItWorks.subtitle")}</p>
            </div>
            <ol className="mt-14 grid gap-4 sm:gap-5 md:grid-cols-3 lg:mt-16">
              {STEPS.map((step, index) => (
                <li key={step} className="lp-card relative flex flex-col p-6 sm:p-8">
                  <span
                    aria-hidden
                    className="font-lp-serif text-5xl leading-none font-medium text-lp-cyan-text tabular-nums"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="sr-only">{index + 1}.</span>
                  <h3 className="mt-6 text-lg font-semibold tracking-tight text-lp-ink">
                    {t(`howItWorks.${step}.title`)}
                  </h3>
                  <p className="mt-2 text-[0.95rem] leading-relaxed text-lp-muted">
                    {t(`howItWorks.${step}.description`)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Trust */}
        <section
          aria-labelledby="trust-heading"
          className={`${SECTION} ${SECTION_PAD}`}
        >
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-20">
            <div className="text-center lg:text-left">
              <span aria-hidden className="lp-cyan-rule mx-auto mb-6 block lg:mx-0" />
              <h2 id="trust-heading" className={`${HEADING} lg:sticky lg:top-32`}>
                {t("trust.title")}
              </h2>
            </div>
            <ul className="lp-card divide-y divide-lp-line overflow-hidden">
              {TRUST.map((item) => (
                <li
                  key={item.key}
                  className="flex flex-col gap-4 p-6 sm:flex-row sm:gap-6 sm:p-8"
                >
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-lp-cyan-soft text-lp-cyan-text ring-1 ring-lp-line ring-inset">
                    <item.icon aria-hidden size={22} />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight text-lp-ink">
                      {t(`trust.${item.key}.title`)}
                    </h3>
                    <p className="mt-2 text-[0.95rem] leading-relaxed text-lp-muted">
                      {t(`trust.${item.key}.description`)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Closing CTA */}
        <section
          aria-labelledby="cta-heading"
          className={`${SECTION} pb-20 sm:pb-28 lg:pb-32`}
        >
          <div className="lp-panel relative isolate overflow-hidden rounded-[2rem] px-6 py-16 text-center ring-1 ring-lp-panel-cyan/25 ring-inset sm:rounded-[2.5rem] sm:px-16 sm:py-24">
            <div
              className="lp-glow pointer-events-none absolute -top-48 -right-40 -z-10 size-[32rem] [--glow-a:30%] [--glow:var(--lp-blue)]"
              aria-hidden
            />
            <div
              className="lp-glow pointer-events-none absolute -bottom-56 -left-40 -z-10 size-[32rem] [--glow-a:22%] [--glow:var(--lp-panel-cyan)]"
              aria-hidden
            />
            <span
              aria-hidden
              className="lp-cyan-rule mx-auto mb-6 block"
              style={{
                background:
                  "linear-gradient(90deg, transparent, var(--lp-panel-cyan), transparent)",
              }}
            />
            <h2
              id="cta-heading"
              className="mx-auto max-w-2xl font-lp-serif text-3xl leading-[1.1] font-medium tracking-tight text-balance text-lp-cta-bg sm:text-5xl"
            >
              {t("cta.title")}
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-pretty text-lp-panel-text sm:text-lg">
              {t("cta.subtitle")}
            </p>
            <div className="mt-10">
              <AuthActions variant="cta" showDashboard={showDashboard} />
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-lp-line">
        <div
          className={`${SECTION} flex flex-col items-center justify-between gap-6 py-10 text-center md:flex-row md:text-left`}
        >
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-lp-btn-bg text-lp-btn-fg">
              <Building2 aria-hidden size={16} />
            </span>
            <div>
              <p className="font-lp-serif text-lg leading-tight font-semibold">
                {t("brand")}
              </p>
              <p className="text-sm text-lp-muted">{t("footer.tagline")}</p>
            </div>
          </div>
          <div className="flex items-center gap-5">
            <AuthActions variant="footer" showDashboard={showDashboard} />
            <Link
              href="/help"
              className="inline-flex min-h-11 items-center text-sm font-medium text-lp-muted underline-offset-4 transition-colors hover:text-lp-ink hover:underline"
            >
              {t("footer.help")}
            </Link>
          </div>
          <p className="text-sm text-lp-muted">
            {t("footer.copyright", { year })}
          </p>
        </div>
      </footer>
    </div>
  );
}
