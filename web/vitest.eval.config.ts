import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config";

// The interviewer's quality suite (src/**/*.eval.ts): real Claude calls, so slow and not part of `npm test`.
export default mergeConfig(
  base,
  defineConfig({
    test: { include: ["src/**/*.eval.ts"], testTimeout: 15 * 60_000, maxConcurrency: 3 },
  }),
);
