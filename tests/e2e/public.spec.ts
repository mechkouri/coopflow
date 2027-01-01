import { expect, test, type Page } from "@playwright/test";

const widths = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const catalogue = "/c/tazart-cooperative";

/** No page may scroll sideways, and no image or script may fail. */
async function checkPage(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  expect(errors).toEqual([]);
}

for (const [device, viewport] of Object.entries(widths)) {
  test.describe(device, () => {
    test.use({ viewport });
    for (const prefix of ["", "/fr", "/ar"]) {
      test(`public pages fit ${prefix || "/en"}`, async ({ page }, info) => {
        for (const [name, path] of [["login", "/login"], ["register", "/register"], ["catalogue", catalogue]]) {
          await checkPage(page, `${prefix}${path}`);
          await expect(page.locator("html")).toHaveAttribute("dir", prefix === "/ar" ? "rtl" : "ltr");
          await page.screenshot({ path: info.outputPath(`${name}.png`) });
        }
      });
    }
  });
}

test("private pages and exports require a session", async ({ page, request }) => {
  for (const path of ["/dashboard", "/products", "/orders", "/settings/team"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
  expect((await request.get("/api/export/buyers")).status()).toBe(401);
});

test("catalogue shows only public product fields", async ({ page }) => {
  await page.goto(catalogue);
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(6);
  await page.getByRole("heading", { level: 3 }).first().getByRole("link").click();
  await expect(page).toHaveURL(/\/p\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Minimum order quantity")).toBeVisible();
  const html = await page.content();
  for (const privateValue of ["Atlas Hospitality", "Opening stock", "ORD-", "Demo Contact"]) expect(html).not.toContain(privateValue);
});

test("inquiry form validates before sending", async ({ page }) => {
  await page.goto(catalogue);
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("This field is required.").first()).toBeVisible();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
});

test("unknown catalogue and traceability links are not found", async ({ page }) => {
  for (const path of ["/c/no-such-cooperative", `/t/${"0".repeat(32)}`]) {
    await page.goto(path);
    await expect(page.getByText("Page not found", { exact: true })).toBeVisible();
  }
});
