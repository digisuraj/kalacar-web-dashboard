import { expect, test } from "@playwright/test";
import { expectFits, mockApi } from "./mock-api";

// Results per ad. The shop's API is mocked.
const ad = (code: string, name: string, over: object = {}) => ({ code, name, campaign: "Launch", path: "/products/krushna", spend: null, hidden: false, named: true, visitors: 200, product: 150, bag: 20, checkout: 12, whatsapp: 3, orders: 2, sales: 1398, ...over });
const campaigns = { site: "https://shop.test", other: { orders: 4, sales: 2796 }, ads: [
  ad("reel-1", "Reel 1", { orders: 8, sales: 5592, spend: 1600 }), ad("reel-2", "Reel 2"), ad("reel-3", "Reel 3", { visitors: 12, product: 6, bag: 0, checkout: 0, whatsapp: 0, orders: 0, sales: 0 }),
  ad("old", "Old test", { hidden: true }), ad("instagram-or-facebook", "Instagram or Facebook, no ad name", { named: false, campaign: "", visitors: 5, orders: 0, sales: 0 }),
] };

test("each ad shows its visitors, bags, orders and cost, and the best one", async ({ page }) => {
  const state = await mockApi(page, { campaigns });
  await page.goto("/campaigns");
  await expect(page.getByRole("heading", { name: "Ad results", exact: true })).toBeVisible();
  const rows = page.locator(".promo-table tbody tr");
  await expect(rows).toHaveCount(4);
  const first = rows.filter({ hasText: "Reel 1" });
  await expect(first).toContainText("Best so far");
  await expect(first.locator("td").nth(6)).toHaveText("84.0%");
  await expect(first.locator("td").nth(9)).toHaveText("₹200");
  await expect(first.locator("td").nth(10)).toHaveText("₹3.50");
  await expect(rows.filter({ hasText: "Reel 3" })).toContainText("Too early to judge");
  await expect(rows.filter({ hasText: "no ad name" }).getByRole("button", { name: /Copy link/ })).toHaveCount(0);
  await expect(page.locator(".sheet-totals")).toContainText("₹6,990");
  await rows.filter({ hasText: "Reel 2" }).getByRole("spinbutton", { name: /Money spent/ }).fill("900");
  await rows.filter({ hasText: "Reel 2" }).getByRole("spinbutton", { name: /Money spent/ }).press("Enter");
  await expect(rows.filter({ hasText: "Reel 2" }).locator("td").nth(9)).toHaveText("₹450");
  await rows.filter({ hasText: "Reel 3" }).getByRole("button", { name: "Hide Reel 3" }).click();
  await expect(rows).toHaveCount(3);
  await page.getByRole("button", { name: "Show hidden ads (2)" }).click();
  await expect(rows).toHaveCount(5);
  expect(state.saved).toEqual([{ ad: { code: "reel-2", spend: 900 } }, { ad: { code: "reel-3", hidden: true } }]);
  // Money spent is a running total, so it's only compared with all-time orders.
  await page.getByRole("combobox", { name: "Period" }).selectOption("7");
  await expect(page.getByRole("columnheader", { name: /Money spent/ })).toHaveCount(0);
  await expectFits(page);
});

test("a new link carries the ad's name to the chosen page", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/campaigns");
  await expect(page.getByText("No visitors from ads yet")).toBeVisible();
  await expect(page.locator("code").first()).toContainText("utm_content={{ad.name}}");
  await page.getByRole("textbox", { name: "Ad name" }).fill("Krishna reel 1");
  await page.getByRole("textbox", { name: "Campaign (optional)" }).fill("New year");
  await page.getByRole("combobox", { name: "Opens" }).selectOption({ label: "Test Krushna" });
  await page.getByRole("button", { name: "Make link" }).click();
  await expect(page.getByText("https://shop.test/products/krushna?utm_source=instagram&utm_medium=paid&utm_campaign=New+year&utm_content=krishna-reel-1")).toBeVisible();
  expect(state.saved).toEqual([{ newAd: { name: "Krishna reel 1", campaign: "New year", path: "/products/krushna" } }]);
  await expectFits(page);
});
