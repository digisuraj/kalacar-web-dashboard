import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test("order emails to the owner: addresses and which orders", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/settings?tab=orders");
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Order emails to you" }) });
  const emails = card.getByRole("textbox", { name: /^Send order emails to/ });
  await expect(emails).toHaveValue("");
  await expect(card.getByRole("checkbox", { name: /Email me every paid order/ })).toBeChecked();
  await expect(card.getByRole("checkbox", { name: /Email me orders that weren't paid/ })).toBeChecked();
  await emails.fill("owner@example.test, not-an-email");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(card.getByRole("alert")).toContainText("isn't an email address");
  await emails.fill("Owner@Example.test, partner@example.test");
  await card.getByRole("checkbox", { name: /Email me orders that weren't paid/ }).uncheck();
  await card.getByRole("button", { name: "Save" }).click();
  await expect(card.getByRole("status")).toContainText("Saved");
  await expect(emails).toHaveValue("owner@example.test, partner@example.test");
  expect(state.saved).toContainEqual({ ownerEmails: { emails: "Owner@Example.test, partner@example.test", paid: true, unpaid: false, left: true } });
  await expect(card.getByRole("checkbox", { name: /Email me when someone leaves checkout/ })).toBeChecked();
  await card.getByRole("button", { name: "Send test email" }).click();
  await expect(card.getByRole("status")).toHaveText("Test email sent to owner@example.test, partner@example.test. If it isn't in the inbox in a few minutes, check spam.");
  state.failing.add("/api/admin/owner-emails/test");
  await card.getByRole("button", { name: "Send test email" }).click();
  await expect(card.getByRole("alert")).toHaveText("Temporarily unavailable");
});

test("an unpaid order can be followed up on WhatsApp with the Not paid message", async ({ page }) => {
  await mockApi(page);
  await page.goto("/orders");
  // The shop lists only paid orders now; an unpaid one still gets the Not paid message if it's shown.
  const row = page.locator("tr", { hasText: "Waiting Buyer" });
  await expect(row.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/919876543210\?text=WhatsApp%20unpaid%20CCCCCCCC/);
  await expect(row.getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+919876543210");
});

test("Not paid has its own customer message template", async ({ page }) => {
  await mockApi(page);
  await page.goto("/settings?tab=orders");
  await expect(page.getByRole("button", { name: "Not paid" })).toBeVisible();
});
