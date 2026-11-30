// Unit tests only. Playwright specs under tests/e2e run through `pnpm test:e2e`.
export default {
  test: {
    passWithNoTests: true,
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**", "tests/e2e/**"],
  },
};
