"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/components/icon";
import LocaleSwitcher from "@/components/locale-switcher";
import BrandMark from "@/components/ui/brand-mark";
import { Link } from "@/i18n/navigation";

interface AuthShellProps {
  children: ReactNode;
  footer?: ReactNode;
  /** Wider card for multi-step flows (e.g. onboarding). */
  wide?: boolean;
}

/**
 * Shared chrome for unauthenticated auth screens (login, forgot, reset).
 */
export function AuthShell({ children, footer, wide = false }: AuthShellProps) {
  const tCommon = useTranslations("common");

  return (
    <div className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-24 sm:py-16">
      {/* Ambient glows, same language as the landing hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-48 -left-40 -z-10 size-[44rem] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-primary)_18%,transparent),transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -bottom-48 -z-10 size-[40rem] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-accent-500)_18%,transparent),transparent)]"
      />

      <div className="absolute top-4 right-4 left-4 z-10 flex items-center justify-between gap-4 sm:top-6 sm:right-6 sm:left-6">
        <Link
          href="/"
          className="rounded-xl transition-smooth hover:opacity-80"
        >
          <BrandMark label={tCommon("brand")} />
        </Link>
        <LocaleSwitcher />
      </div>

      <main className={`relative w-full ${wide ? "max-w-xl" : "max-w-md"}`}>
        <div className="rounded-3xl border border-border-light bg-surface p-8 shadow-modal sm:p-10">
          {children}
        </div>
        {footer}
      </main>
    </div>
  );
}

interface AuthCardHeaderProps {
  icon: string;
  title: string;
  subtitle?: ReactNode;
  className?: string;
}

export function AuthCardHeader({
  icon,
  title,
  subtitle,
  className = "text-center mb-8",
}: AuthCardHeaderProps) {
  return (
    <div className={className}>
      <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary shadow-sm">
        <Icon name={icon} size={28} color="white" />
      </div>
      <h1 className="mb-2 text-3xl font-semibold tracking-tight text-text-primary">
        {title}
      </h1>
      {subtitle ? (
        <p className="text-text-secondary">{subtitle}</p>
      ) : null}
    </div>
  );
}

interface AuthStatusPanelProps {
  icon: string;
  title: string;
  body: string;
  actions: ReactNode;
}

export function AuthStatusPanel({
  icon,
  title,
  body,
  actions,
}: AuthStatusPanelProps) {
  return (
    <div className="space-y-6 text-center">
      <AuthCardHeader
        icon={icon}
        title={title}
        subtitle={body}
        className="text-center"
      />
      {actions}
    </div>
  );
}
