import { defineConfig } from "@playwright/test";

const baseURL = process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173";
const jsonOutputFile = process.env.PLAYWRIGHT_JSON_OUTPUT_FILE;

export default defineConfig({
  testDir: "./tests",
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  reporter: jsonOutputFile ? [["list"], ["json", { outputFile: jsonOutputFile }]] : [["list"]],
  use: { baseURL, headless: true, browserName: "chromium", trace: "retain-on-failure" },
});
