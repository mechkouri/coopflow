import { defineConfig } from "@playwright/test";

// Runs against a production build and the database in .env.local, loaded with supabase/seed.sql.
// Uses the installed Google Chrome, so no browser download is needed.
// Set E2E_BASE_URL to run the same tests against a deployed site.
const live = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  reporter: "list",
  outputDir: "test-results",
  use: { baseURL: live ?? "http://localhost:3000", channel: "chrome" },
  webServer: live ? undefined : { command: "npm run start -- -p 3000", url: "http://localhost:3000/login", reuseExistingServer: true },
});
