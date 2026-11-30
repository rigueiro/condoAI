"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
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
  /** Shows the item greyed out and not clickable. */
  disabled?: boolean;
  /** Small right-aligned note, e.g. "Coming soon". */
  hint?: string;
  /** Destructive styling (delete, remove). */
  danger?: boolean;
};

type Props = {
  /** Visible label, or the accessible name when `iconOnly`. */
  label: string;
  items: ActionMenuItem[];
  /** Compact "⋯" trigger for table rows. */
  iconOnly?: boolean;
  className?: string;
};

const MENU_WIDTH = 272;
const MENU_GAP = 8;

const ITEM_BASE =
  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-smooth focus-visible:outline-none";
const ITEM_ENABLED =
  "text-text-secondary hover:bg-secondary-50 hover:text-text-primary focus-visible:bg-secondary-50 focus-visible:text-text-primary";
const ITEM_DANGER = "text-error hover:bg-error-50 focus-visible:bg-error-50";
const ITEM_DISABLED = "cursor-not-allowed text-text-secondary opacity-50";

type Position = { top?: number; bottom?: number; left: number };

/**
 * Secondary-actions dropdown. Positioned with `fixed` coordinates so it is
 * never clipped by table or card `overflow` containers. Closes on outside
 * click, Escape, scroll, resize and selection.
 */
export default function ActionMenu({
  label,
  items,
  iconOnly = false,
  className = "",
}: Props) {
  const [position, setPosition] = useState<Position | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const open = position !== null;

  const close = useCallback(() => setPosition(null), []);

  const toggle = () => {
    if (open) return close();
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const left = Math.max(
      8,
      Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8),
    );
    // Flip above the trigger when there is not enough room below.
    const estimatedHeight = items.length * 40 + 16;
    const fitsBelow =
      rect.bottom + MENU_GAP + estimatedHeight < window.innerHeight;
    setPosition(
      fitsBelow
        ? { top: rect.bottom + MENU_GAP, left }
        : { bottom: window.innerHeight - rect.top + MENU_GAP, left },
    );
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open, close]);

  const triggerClass = iconOnly
    ? "inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary transition-smooth hover:bg-secondary-100 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    : "inline-flex items-center gap-2 rounded-lg border border-border-light bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-smooth hover:bg-secondary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        onClick={toggle}
        className={triggerClass}
      >
        <Icon name="MoreHorizontal" size={16} />
        {!iconOnly && (
          <>
            {label}
            <Icon name="ChevronDown" size={14} />
          </>
        )}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          style={{
            position: "fixed",
            top: position.top,
            bottom: position.bottom,
            left: position.left,
            width: MENU_WIDTH,
          }}
          className="z-50 overflow-hidden rounded-lg border border-border-light bg-surface py-1 shadow-modal"
        >
          {items.map((item) => {
            const content = (
              <>
                {item.icon && (
                  <Icon name={item.icon} size={16} className="shrink-0" />
                )}
                <span className="flex-1">{item.label}</span>
                {item.hint && (
                  <span className="shrink-0 whitespace-nowrap text-xs text-text-secondary">
                    {item.hint}
                  </span>
                )}
              </>
            );
            const separator = item.separated
              ? "mt-1 border-t border-border-light pt-3"
              : "";
            const tone = item.disabled
              ? ITEM_DISABLED
              : item.danger
                ? ITEM_DANGER
                : ITEM_ENABLED;
            const className = `${ITEM_BASE} ${tone} ${separator}`;

            if (item.href && !item.disabled) {
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  role="menuitem"
                  onClick={close}
                  className={className}
                >
                  {content}
                </Link>
              );
            }
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                aria-disabled={item.disabled || undefined}
                onClick={() => {
                  close();
                  item.onClick?.();
                }}
                className={className}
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
