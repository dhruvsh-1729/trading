import path from "node:path";
import { defineConfig } from "vitest/config";

const resolveFromRoot = (relativePath: string): string =>
  path.resolve(process.cwd(), relativePath);

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    coverage: {
      reporter: ["text", "html"],
    },
  },
  resolve: {
    alias: {
      "@trading/core": resolveFromRoot("packages/core/src/index.ts"),
      "@trading/events": resolveFromRoot("packages/events/src/index.ts"),
      "@trading/execution": resolveFromRoot("packages/execution/src/index.ts"),
      "@trading/simulator": resolveFromRoot("packages/simulator/src/index.ts"),
      "@trading/broker-kite": resolveFromRoot("packages/broker-kite/src/index.ts"),
      "@trading/market-data": resolveFromRoot("packages/market-data/src/index.ts"),
      "@trading/storage": resolveFromRoot("packages/storage/src/index.ts"),
      "@trading/notifications": resolveFromRoot("packages/notifications/src/index.ts"),
    },
  },
});
