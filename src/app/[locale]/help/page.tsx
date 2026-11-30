"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Header from "@/components/ui/header";
import Breadcrumb from "@/components/ui/breadcrumb";
import Icon from "@/components/icon";
import SectionCard from "@/components/ui/section-card";

import HelpSearch from "./components/help-search";
import HelpCategories, {
  type HelpCategory,
  type HelpCategoryId,
} from "./components/help-categories";
import FaqSection from "./components/faq-section";
import ContactSupportSection from "./components/contact-support-section";
import ResourcesSection, {
  type HelpResource,
} from "./components/resources-section";
import { useMemberships } from "@/lib/memberships";

const CATEGORIES: HelpCategory[] = [
  {
    id: "gettingStarted",
    icon: "Rocket",
    articleCount: 12,
    accent: "primary",
  },
  { id: "properties", icon: "Building2", articleCount: 18, accent: "accent" },
  { id: "owners", icon: "Users", articleCount: 14, accent: "success" },
  { id: "payments", icon: "CreditCard", articleCount: 22, accent: "warning" },
  { id: "reports", icon: "BarChart3", articleCount: 9, accent: "secondary" },
  { id: "account", icon: "Settings", articleCount: 11, accent: "error" },
];

const FAQ_ITEMS = [
  { id: "portalAccess" },
  { id: "resetPassword" },
  { id: "inviteTeam" },
  { id: "importPayments" },
  { id: "changePlan" },
  { id: "exportData" },
  { id: "languages" },
];

const MANAGER_ONLY_FAQ = new Set([
  "inviteTeam",
  "importPayments",
  "changePlan",
  "exportData",
]);

const MANAGER_ONLY_CATEGORIES = new Set([
  "gettingStarted",
  "properties",
  "payments",
  "reports",
  "account",
]);

/** FAQ entries shown when a browse-by-topic card is selected. */
const CATEGORY_FAQ: Record<HelpCategoryId, string[]> = {
  gettingStarted: ["resetPassword", "inviteTeam", "languages", "portalAccess"],
  properties: [],
  owners: ["portalAccess"],
  payments: ["importPayments"],
  reports: ["exportData"],
  account: ["resetPassword", "inviteTeam", "changePlan", "portalAccess"],
};

const RESOURCES: HelpResource[] = [
  {
    id: "docs",
    icon: "BookOpen",
    href: "https://condoai.pt/docs",
  },
  {
    id: "videos",
    icon: "Play",
    href: "https://condoai.pt/videos",
  },
  {
    id: "changelog",
    icon: "Sparkles",
    href: "https://condoai.pt/changelog",
  },
  {
    id: "status",
    icon: "Activity",
    href: "https://status.condoai.pt",
  },
  {
    id: "community",
    icon: "Users",
    href: "https://community.condoai.pt",
  },
  {
    id: "roadmap",
    icon: "Map",
    href: "https://condoai.pt/roadmap",
  },
];

const APP_VERSION = "1.0.0";

function HelpPage() {
  const t = useTranslations("help");
  const tCategories = useTranslations("help.categories.items");
  const tFaqItems = useTranslations("help.faq.items");
  const tSystem = useTranslations("help.system");
  const { mode, isReady } = useMemberships();
  const isManager = !isReady || mode === "manager";

  const [query, setQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] =
    useState<HelpCategoryId | null>(null);
  const faqSectionRef = useRef<HTMLDivElement>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    if (value.trim()) {
      setSelectedCategoryId(null);
    }
  }, []);

  const handleCategorySelect = useCallback(
    (category: HelpCategory) => {
      if (selectedCategoryId === category.id) {
        setSelectedCategoryId(null);
        return;
      }

      const faqIds = CATEGORY_FAQ[category.id];
      if (faqIds.length > 0) {
        setSelectedCategoryId(category.id);
        setQuery("");
      } else {
        setSelectedCategoryId(null);
        setQuery(tCategories(`${category.id}.title`));
      }

      requestAnimationFrame(() => {
        faqSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    },
    [selectedCategoryId, tCategories],
  );

  const visibleCategories = useMemo(() => {
    if (isManager) return CATEGORIES;
    return CATEGORIES.filter((category) => !MANAGER_ONLY_CATEGORIES.has(category.id));
  }, [isManager]);

  const visibleFaqItems = useMemo(() => {
    if (isManager) return FAQ_ITEMS;
    return FAQ_ITEMS.filter((item) => !MANAGER_ONLY_FAQ.has(item.id));
  }, [isManager]);

  const filteredCategories = useMemo(() => {
    if (!normalizedQuery) return visibleCategories;
    return visibleCategories.filter((category) => {
      const title = tCategories(`${category.id}.title`).toLowerCase();
      const description = tCategories(
        `${category.id}.description`,
      ).toLowerCase();
      return (
        title.includes(normalizedQuery) ||
        description.includes(normalizedQuery)
      );
    });
  }, [normalizedQuery, tCategories, visibleCategories]);

  const filteredFaq = useMemo(() => {
    if (selectedCategoryId && !normalizedQuery) {
      const allowed = new Set(CATEGORY_FAQ[selectedCategoryId]);
      return visibleFaqItems.filter((item) => allowed.has(item.id));
    }
    if (!normalizedQuery) return visibleFaqItems;
    return visibleFaqItems.filter((item) => {
      const question = tFaqItems(`${item.id}.question`).toLowerCase();
      const answer = tFaqItems(`${item.id}.answer`).toLowerCase();
      return (
        question.includes(normalizedQuery) ||
        answer.includes(normalizedQuery)
      );
    });
  }, [normalizedQuery, selectedCategoryId, tFaqItems, visibleFaqItems]);

  const totalResults = filteredCategories.length + filteredFaq.length;
  const showEmptyState = Boolean(normalizedQuery) && totalResults === 0;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="px-6 pb-8">
        <div className="max-w-6xl mx-auto px-6 py-8">
          <Breadcrumb />

          <div className="mb-8 text-center max-w-2xl mx-auto">
            <div className="inline-flex w-14 h-14 rounded-2xl bg-primary text-white items-center justify-center mb-4">
              <Icon name="LifeBuoy" size={28} />
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-text-primary mb-2">
              {t("title")}
            </h1>
            <p className="text-text-secondary">{t("subtitle")}</p>
          </div>

          <div className="max-w-2xl mx-auto mb-6">
            <HelpSearch value={query} onChange={handleQueryChange} />
            {normalizedQuery && !showEmptyState && (
              <p className="mt-3 text-center text-sm text-text-secondary">
                {t("search.resultsTitle", {
                  count: totalResults,
                  query,
                })}
              </p>
            )}
          </div>

          {showEmptyState ? (
            <div className="bg-surface rounded-2xl shadow-card border border-border-light p-10 text-center max-w-2xl mx-auto">
              <div className="w-12 h-12 mx-auto rounded-full bg-secondary-100 flex items-center justify-center text-text-secondary">
                <Icon name="SearchX" size={20} />
              </div>
              <h2 className="mt-3 text-sm font-medium text-text-primary">
                {t("search.noResults", { query })}
              </h2>
              <p className="mt-1 text-xs text-text-secondary">
                {t("search.noResultsHint")}
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {filteredCategories.length > 0 && (
                <SectionCard
                  title={t("categories.title")}
                  description={t("categories.subtitle")}
                >
                  <HelpCategories
                    categories={filteredCategories}
                    selectedId={selectedCategoryId}
                    onSelect={handleCategorySelect}
                  />
                </SectionCard>
              )}

              {filteredFaq.length > 0 && (
                <div ref={faqSectionRef}>
                  <SectionCard
                    title={t("faq.title")}
                    description={
                      selectedCategoryId && !normalizedQuery
                        ? t("faq.filteredSubtitle", {
                            topic: tCategories(`${selectedCategoryId}.title`),
                          })
                        : t("faq.subtitle")
                    }
                  >
                    <FaqSection items={filteredFaq} />
                  </SectionCard>
                </div>
              )}

              {!normalizedQuery && (
                <SectionCard
                  title={t("contact.title")}
                  description={t("contact.subtitle")}
                >
                  <ContactSupportSection />
                </SectionCard>
              )}

              {!normalizedQuery && (
                <SectionCard
                  title={t("resources.title")}
                  description={t("resources.subtitle")}
                >
                  <ResourcesSection resources={RESOURCES} />
                </SectionCard>
              )}
            </div>
          )}

          <footer className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-secondary">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-success" />
              </span>
              <span className="font-medium text-success">
                {tSystem("allOperational")}
              </span>
            </div>
            <span>{tSystem("version", { version: APP_VERSION })}</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default HelpPage;
