import { expect, test } from "@playwright/test";
import { mockApi, order } from "./mock-api";

test("a printed label is named after the customer and order, and the page title comes back", async ({ page }) => {
  await mockApi(page, { orders: [order("e15e5bed-1111-4111-8111-111111111111", "Mr.Asha  R. Patil", "Paid"), order("bbbbbbbb-2222-4222-8222-222222222222", 'A/B: "Shop"', "Paid")] });
  await page.addInitScript(() => {
    const names: string[] = [];
    Object.assign(window, { printedNames: names });
    window.print = () => { names.push(document.title); window.dispatchEvent(new Event("afterprint")); };
  });
  await page.goto("/orders");
  const buttons = page.getByRole("button", { name: "Print label" });
  await expect(buttons).toHaveCount(2);
  const names = () => page.evaluate(() => (window as unknown as { printedNames: string[] }).printedNames);
  await buttons.nth(0).click();
  await expect.poll(names).toEqual(["Mr Asha R Patil - Order e15e5bed"]);
  await expect(page).toHaveTitle(/Orders · Kalacar owner$/);
  await expect(page.locator(".print-sheet")).toHaveCount(0);
  // Characters Windows doesn't allow in a file name are left out.
  await buttons.nth(1).click();
  await expect.poll(names).toEqual(["Mr Asha R Patil - Order e15e5bed", "A B Shop - Order bbbbbbbb"]);
  await expect(page).toHaveTitle(/Orders · Kalacar owner$/);
});
