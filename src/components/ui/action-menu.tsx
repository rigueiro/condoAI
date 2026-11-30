"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";

export type ActionMenuItem = {
  label: string;
  icon?: string;
  /** Renders a button. */
  onClick?: () => void;
  /** Renders a link instead of a button. */
  href?: string;
  /** Draws a separator line above this item. */
  separated?: boolean;
};

type Props = {
  label: string;
  items: ActionMenuItem[];
  className?: string;
};

const ITEM_CLASS =
  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-text-secondary transition-smooth hover:bg-secondary-50 hover:text-text-primary focus-visible:bg-secondary-50 focus-visible:text-text-primary focus-visible:outline-none";

/** Secondary-actions dropdown: closes on outside click, Escape and selection. */
export default function ActionMenu({ label, items, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 rounded-lg border border-border-light bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-smooth hover:bg-secondary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Icon name="MoreHorizontal" size={16} />
        {label}
        <Icon name="ChevronDown" size={14} />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-lg border border-border-light bg-surface py-1 shadow-modal"
        >
          {items.map((item) => {
            const content = (
              <>
                {item.icon && (
                  <Icon name={item.icon} size={16} className="shrink-0" />
                )}
                {item.label}
              </>
            );
            const separator = item.separated
              ? "border-t border-border-light mt-1 pt-3"
              : "";
            return item.href ? (
              <Link
                key={item.label}
                href={item.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={`${ITEM_CLASS} ${separator}`}
              >
                {content}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className={`${ITEM_CLASS} ${separator}`}
              >
                {content}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
