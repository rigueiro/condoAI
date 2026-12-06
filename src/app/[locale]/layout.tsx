import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import "../globals.css";
import { AuthProvider } from "@/lib/auth";
import { PortfolioProvider } from "@/lib/portfolio";
import { CollectionsProvider } from "@/lib/collections";
import { ComplianceProvider } from "@/lib/compliance";
import { FinanceProvider } from "@/lib/finance";
import { OccurrencesProvider } from "@/lib/occurrences";
import { AssembliesProvider } from "@/lib/assemblies";
import { OperationsProvider } from "@/lib/operations";
import { WorksProvider } from "@/lib/works";
import { BoardProvider } from "@/lib/board";
import { MembershipsProvider } from "@/lib/memberships";
import { RequestsProvider } from "@/lib/requests";
import { DocumentsProvider } from "@/lib/documents";
import { ThemeProvider, ThemeScript } from "@/lib/theme";
import { PlaygroundProvider } from "@/lib/playground";
import { isPlaygroundMode } from "@/lib/server/playground-mode";
import RouteAccessGuard from "@/components/route-access-guard";
import { routing } from "@/i18n/routing";
import { inter, newsreader } from "@/lib/fonts";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1A7A72" },
    { media: "(prefers-color-scheme: dark)", color: "#14665F" },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "common" });

  return {
    title: t("metadata.title"),
    description: t("metadata.description"),
    openGraph: {
      title: t("metadata.title"),
      description: t("metadata.description"),
      type: "website",
      locale: locale === "pt" ? "pt_PT" : "en_GB",
      siteName: "CondoAI",
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        className={`${inter.variable} ${newsreader.variable} antialiased`}
      >
        <ThemeScript />
        <NextIntlClientProvider messages={messages}>
          <ThemeProvider>
            <PlaygroundProvider enabled={isPlaygroundMode()}>
              <AuthProvider>
                <MembershipsProvider>
                <PortfolioProvider>
                  <CollectionsProvider>
                    <ComplianceProvider>
                      <FinanceProvider>
                        <OccurrencesProvider>
                          <AssembliesProvider>
                            <OperationsProvider>
                              <WorksProvider>
                                <BoardProvider>
                                  <RequestsProvider>
                                    <DocumentsProvider>
                                      <RouteAccessGuard>{children}</RouteAccessGuard>
                                    </DocumentsProvider>
                                  </RequestsProvider>
                                </BoardProvider>
                              </WorksProvider>
                            </OperationsProvider>
                          </AssembliesProvider>
                        </OccurrencesProvider>
                      </FinanceProvider>
                    </ComplianceProvider>
                  </CollectionsProvider>
                </PortfolioProvider>
                </MembershipsProvider>
              </AuthProvider>
            </PlaygroundProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
