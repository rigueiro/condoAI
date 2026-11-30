import { THEME_STORAGE_KEY } from "./theme-constants";

/**
 * Inline script executed before React hydrates so the correct theme is
 * applied on first paint and we avoid a light/dark flash on reload.
 *
 * Must stay a server component (no "use client"): React 19 warns when a
 * client component renders a <script> tag, and the script would never run
 * on a client-side render anyway.
 */
const SCRIPT = `(function () {
  try {
    var stored = window.localStorage.getItem("${THEME_STORAGE_KEY}");
    var resolved;
    if (stored === "light" || stored === "dark") {
      resolved = stored;
    } else {
      resolved = window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    var root = document.documentElement;
    root.setAttribute("data-theme", resolved);
    root.style.colorScheme = resolved;
  } catch (_) {}
})();`;

export function ThemeScript() {
  return (
    <script
      // The script needs to run before React paints, hence inline injection.
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
    />
  );
}
