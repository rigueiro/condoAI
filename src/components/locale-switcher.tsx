"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import Select from "@/components/ui/select";

export default function LocaleSwitcher({
  id = "locale-switcher",
}: {
  /** Override when the switcher is rendered more than once on a page. */
  id?: string;
}) {
  const t = useTranslations("common.locale");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const handleChange = (nextLocale: Locale) => {
    router.replace(pathname, { locale: nextLocale });
  };

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="sr-only">
        {t("label")}
      </label>
      <Select
        id={id}
        value={locale}
        onChange={(e) => handleChange(e.target.value as Locale)}
        selectSize="sm"
        aria-label={t("label")}
      >
        {routing.locales.map((loc) => (
          <option key={loc} value={loc}>
            {t(loc)}
          </option>
        ))}
      </Select>
    </div>
  );
}
