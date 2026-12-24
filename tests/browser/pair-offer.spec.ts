import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test("the owner sets the Buy 2 price, words and icon, and sees the card before saving", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/products");
  await page.getByRole("button", { name: "Edit details" }).first().click();
  await expect(page.getByTestId("pair-preview")).toHaveCount(0);
  await page.getByRole("switch", { name: /Show the Buy 2 card/ }).click();
  const preview = page.getByTestId("pair-preview");
  await expect(preview).toContainText("Buy one for yourself and one for a friend");
  await page.getByLabel("Price for two (₹)").fill("1998");
  await expect(page.getByText("Must be less than ₹1,998.")).toBeVisible();
  await page.getByLabel("Price for two (₹)").fill("1799");
  await expect(page.getByText("Shoppers save ₹199.")).toBeVisible();
  await expect(preview).toContainText("Save ₹199");
  await page.getByLabel("Title", { exact: true }).fill("Get 2");
  await page.getByLabel("Line at the bottom").fill("One for home, one for the car");
  await page.getByRole("button", { name: "Heart" }).click();
  await expect(preview).toContainText("Get 2");
  await preview.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: "test-results/pair-offer.png" });
  await page.getByRole("button", { name: "Save product" }).click();
  await expect.poll(() => state.saved.find(item => "productForm" in item)).toBeTruthy();
  const sent = /name="pairOffer"\r\n\r\n(.+)\r\n/.exec((state.saved.find(item => "productForm" in item) as { productForm: string }).productForm)?.[1] ?? "{}";
  expect(JSON.parse(sent)).toEqual({ show: true, price: 1799, title: "Get 2", note: "One + One", tag: "Save {amount}", line: "One for home, one for the car", icon: "heart" });
});
