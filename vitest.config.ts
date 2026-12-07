import { defineConfig } from "vitest/config";

// Date tests read "local" year/month/day (ADR 0012). Pin a non-UTC zone so
// local runs and CI (UTC) agree; workers inherit this environment.
// tests/timezone.test.ts proves it took effect.
process.env.TZ = "Asia/Shanghai";

export default defineConfig({
  test: {
    environment: "node",
    // Test files share one module graph per worker: about 4x faster. A test
    // that stubs a global or mocks a module must undo it in afterEach.
    isolate: false,
    fsModuleCache: true,
    tags: [
      {
        name: "slow",
        description:
          "Exhaustive checks, skipped by test:changed; run by the full test",
      },
    ],
    projects: [
      {
        extends: true,
        test: {
          name: "logic",
          include: [
            "src/domain/**/*.test.ts",
            "src/application/**/*.test.ts",
            "src/infra/**/*.test.ts",
            "src/shared/**/*.test.ts",
          ],
        },
      },
      {
        extends: true,
        test: { name: "ui", include: ["src/ui/**/*.test.ts"] },
      },
      {
        extends: true,
        test: { name: "rules", include: ["tests/**/*.test.ts"] },
      },
    ],
  },
});
