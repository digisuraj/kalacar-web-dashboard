import { expect, test } from "@playwright/test";
import { indiaToday, periodRange } from "../../src/date-range";
import { mockApi } from "./mock-api";

test("Checkouts: how far people get, what went wrong, and each person's steps", async ({ page }, info) => {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await mockApi(page);
  await page.goto("/checkouts");
  const panel = page.locator("section", { has: page.getByRole("heading", { name: "How far people get" }) }).last();
  await expect(panel.locator(".step-bars li")).toHaveCount(11);
  await expect(panel.locator(".step-bars li", { hasText: "Pressed Pay" })).toContainText("44");
  await expect(panel.locator(".step-lost.big")).toHaveText("38 left before this");
  await expect(panel.locator(".step-table")).toContainText("Instagram");
  await expect(panel.locator(".step-problems")).toContainText("Payment was declined by your bank");
  await expect(panel).toContainText("Steps are counted from");
  await page.screenshot({ path: `test-results/steps-${info.project.name}.png`, fullPage: true });
  const lead = page.locator(".checkout-lead", { hasText: "Asha Patil" });
  await expect(lead).toContainText("Stopped: at the payment window · Instagram on Android");
  await expect(lead).toContainText("Why they left: I want Cash on Delivery, Not sure about the quality or the shop");
  await lead.getByText("See every step").click();
  await expect(lead.locator(".journey li")).toHaveCount(13);
  await expect(lead.locator(".journey li.bad").first()).toContainText("Pressed Pay with a box empty or wrong: Email");
  await lead.screenshot({ path: `test-results/lead-${info.project.name}.png` });
  await page.getByRole("button", { name: /No name given/ }).click();
  await expect(page.locator(".checkout-lead")).toHaveCount(1);
  await expect(page.locator(".checkout-lead")).toContainText("Stopped: at the name box");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("Checkouts: ready periods and chosen dates change everything on the page", async ({ page }) => {
  const state = await mockApi(page), today = indiaToday();
  const asked = (key: Parameters<typeof periodRange>[0]) => { const { from, to } = periodRange(key, today); return `${from} ${to}`; };
  await page.goto("/checkouts");
  await expect.poll(() => state.checkoutDates.at(-1)).toBe(asked("days30"));
  await page.getByLabel("Period").selectOption("Last year");
  await expect.poll(() => state.checkoutDates.at(-1)).toBe(asked("last_year"));
  await page.getByLabel("Period").selectOption("Today");
  await expect.poll(() => state.checkoutDates.at(-1)).toBe(asked("today"));
  await expect(page.locator(".step-bars li").first()).toContainText("60");
  await expect(page.getByText("No answers in these dates.")).toBeVisible();
  await expect(page.locator(".checkout-lead")).toHaveCount(0);
  await page.getByLabel("Start date").fill("2026-12-01");
  await expect(page.getByLabel("Period")).toHaveValue("custom");
  await expect.poll(() => state.checkoutDates.at(-1)).toBe(`2026-12-01 ${today}`);
  await page.getByLabel("End date").fill("2026-12-20");
  await expect.poll(() => state.checkoutDates.at(-1)).toBe("2026-12-01 2026-12-20");
  await expect(page.getByText("Everything on this page is for 1 Dec 2026 to 20 Dec 2026.")).toBeVisible();
  // Dates the wrong way round ask for a fix instead of loading.
  const before = state.checkoutDates.length;
  await page.getByLabel("End date").fill("2026-11-01");
  await expect(page.getByText("Choose a start date that is not after the end date.")).toBeVisible();
  expect(state.checkoutDates.length).toBe(before);
});
