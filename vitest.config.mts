import { fileURLToPath } from "node:url";

// Unit tests only. Playwright specs under tests/e2e run through `pnpm test:e2e`.
const config = {
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    passWithNoTests: true,
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**", "tests/e2e/**"],
  },
};

export default config;
