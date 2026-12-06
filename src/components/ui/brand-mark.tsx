import { Building2 } from "lucide-react";

interface BrandMarkProps {
  /** Wordmark text; omit to render the tile only. */
  label?: string;
  /** `md` for app chrome, `lg` for auth/hero contexts. */
  size?: "md" | "lg";
  className?: string;
}

const TILE = {
  md: { tile: "size-9 rounded-xl", icon: 18, text: "text-xl" },
  lg: { tile: "size-14 rounded-2xl", icon: 28, text: "text-2xl" },
} as const;

/** Brand teal fill — kept fixed so theme/landing remaps never wash out the mark. */
const BRAND_TILE = "#1A7A72";
const BRAND_DOT = "#D4A017";

/** Brand lockup shared across landing, auth and app chrome: teal tile, gold dot, serif wordmark. */
export default function BrandMark({
  label,
  size = "md",
  className = "",
}: BrandMarkProps) {
  const s = TILE[size];

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        className={`relative flex shrink-0 items-center justify-center text-white shadow-sm ${s.tile}`}
        style={{ backgroundColor: BRAND_TILE }}
      >
        <Building2 aria-hidden size={s.icon} />
        <span
          aria-hidden
          className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-surface"
          style={{ backgroundColor: BRAND_DOT }}
        />
      </span>
      {label && (
        <span
          className={`truncate font-display font-semibold tracking-tight text-text-primary ${s.text}`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
