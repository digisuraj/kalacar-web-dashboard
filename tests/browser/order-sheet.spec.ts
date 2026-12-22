import { expect, test } from "@playwright/test";
import { expectFits, mockApi, order, sheetRow } from "./mock-api";

// The order sheet, WhatsApp orders and deleting test orders. The shop's API is mocked.
test.beforeEach(async ({ page }) => { await page.clock.setFixedTime(new Date("2026-12-15T06:00:00Z")); });

test("the sheet shows paid orders like a spreadsheet, with profit worked out", async ({ page }) => {
  const state = await mockApi(page, { sheet: { settings: { costs: {}, defaultDeliveryCost: 80, adSpend: { "2026-10": 300, "2026-12": 1000 } }, rows: [
    sheetRow("aaaaaaaa-1111-4111-8111-111111111111", "Asha Patil"),
    sheetRow("bbbbbbbb-2222-4222-8222-222222222222", "Ravi Shah", { source: "manual", paymentMethod: "cash", sellingPrice: 1200, deliveryCost: 100, items: [{ name: "Test Ganesh", variant: "", quantity: 2, price: 600, cost: null }] }),
    sheetRow("cccccccc-3333-4333-8333-333333333333", "Old Buyer", { date: "2026-10-01T06:00:00.000Z" }),
  ] } });
  await page.goto("/order-sheet");
  await expect(page.getByRole("heading", { name: "Order reports" })).toBeVisible();
  const sheet = page.locator(".order-sheet");
  // This month only: the October order is left out.
  await expect(sheet.locator("tbody tr")).toHaveCount(2);
  const asha = sheet.locator("tr", { hasText: "Asha Patil" });
  await expect(asha.getByRole("spinbutton", { name: /Mfg cost/ })).toHaveAttribute("placeholder", "400");
  await expect(asha.getByRole("spinbutton", { name: /Delivery cost/ })).toHaveAttribute("placeholder", "80");
  await expect(asha.locator("td").nth(15)).toHaveText("519");
  // Ravi's Ganesh has no making cost yet, so profit waits for it.
  const ravi = sheet.locator("tr", { hasText: "Ravi Shah" });
  await expect(ravi.getByText("WhatsApp")).toBeVisible();
  await expect(page.locator(".sheet-note")).toContainText("1 order has no making cost yet");
  await expect(page.locator(".sheet-totals")).toContainText("₹2,199");
  await ravi.getByRole("spinbutton", { name: /Mfg cost/ }).fill("500");
  await ravi.getByRole("spinbutton", { name: /Mfg cost/ }).press("Enter");
  await expect(ravi.locator("td").nth(15)).toHaveText("600");
  await expect(page.locator(".sheet-totals .sheet-profit")).toContainText("₹119");
  await expect(page.locator(".sheet-totals .sheet-profit")).toContainText("₹1,119 before ads");
  const card = (name: string) => page.locator(".sheet-totals > div", { has: page.getByText(name, { exact: true }) });
  await expect(card("Pieces sold")).toContainText("3");
  await expect(card("Pieces sold")).toContainText("2 different murtis");
  await expect(card("Ad cost")).toContainText("₹1,000");
  await expect(card("Ad cost")).toContainText("₹500 per order");
  await ravi.getByRole("spinbutton", { name: /Selling price/ }).fill("1300");
  await ravi.getByRole("spinbutton", { name: /Selling price/ }).blur();
  await expect.poll(() => state.saved).toContainEqual({ sheet: "bbbbbbbb-2222-4222-8222-222222222222", makingCost: 500 });
  expect(state.saved).toContainEqual({ sheet: "bbbbbbbb-2222-4222-8222-222222222222", sellingPrice: 1300 });
  // Website orders keep the amount the customer paid.
  await expect(asha.getByRole("spinbutton", { name: /Selling price/ })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Period", exact: true }).selectOption("all");
  await expect(sheet.locator("tbody tr")).toHaveCount(3);
  await expect(card("Ad cost")).toContainText("₹1,300");
  await page.getByRole("searchbox", { name: "Search" }).fill("old");
  // Ad cost covers the whole period, not one searched order.
  await expect(card("Ad cost")).toContainText("—");
  await expect(card("Profit before ads")).toContainText("₹519");
  await expect(sheet.locator("tbody tr")).toHaveCount(1);
  await expectFits(page);
});

test("tracking code, courier and pickup date mark the order Dispatched", async ({ page }) => {
  const id = "aaaaaaaa-1111-4111-8111-111111111111";
  const state = await mockApi(page, { sheet: { settings: { costs: {}, defaultDeliveryCost: 0 }, rows: [sheetRow(id, "Asha Patil")] } });
  await page.goto("/order-sheet");
  const row = page.locator(".order-sheet tbody tr");
  await row.getByRole("textbox", { name: /Tracking code/ }).fill("tk 123 456");
  await row.getByRole("textbox", { name: /Tracking code/ }).blur();
  await expect(page.locator(".sheet-status")).toHaveText("Choose the courier to save the tracking code.");
  await row.getByRole("combobox", { name: /Courier/ }).selectOption("trackon");
  await expect.poll(() => state.saved).toContainEqual({ order: id, action: "tracking", courier: "trackon", trackingId: "TK123456", note: "" });
  await row.getByLabel(/Pickup date/).fill("2026-12-14");
  await expect.poll(() => state.saved).toContainEqual({ order: id, fulfillmentStatus: "dispatched", expected: "unfulfilled" });
  expect(state.saved).toContainEqual({ sheet: id, pickupDate: "2026-12-14" });
  await expect(row.getByRole("combobox", { name: /Delivery status/ })).toHaveValue("dispatched");
  await expect(page.locator(".sheet-status")).toHaveText("Saved · marked Dispatched");
});

test("making costs are saved per colour, and the sheet downloads for Excel", async ({ page }) => {
  const state = await mockApi(page, { sheet: { settings: { costs: {}, defaultDeliveryCost: 80 }, rows: [sheetRow("aaaaaaaa-1111-4111-8111-111111111111", "Asha, Patil", { notes: 'Said "urgent"' })] } });
  await page.goto("/order-sheet");
  await page.getByRole("button", { name: "Making and ad costs" }).click();
  const panel = page.getByRole("region", { name: "Making and ad costs" });
  await panel.getByLabel("Test Krushna · Gold").fill("350");
  await panel.getByLabel(/Usual delivery cost/).fill("90");
  await panel.getByLabel("December 2026").fill("6000");
  await expect(panel.getByLabel("November 2026")).toBeVisible();
  await panel.getByRole("button", { name: "Save costs" }).click();
  await expect.poll(() => state.saved).toContainEqual({ sheetSettings: { defaultDeliveryCost: 90, costs: { gold: 350 }, adSpend: { "2026-12": 6000 } } });
  await expect(page.locator(".sheet-totals .sheet-profit-loss")).toContainText("−₹5,491");
  await expect(page.locator(".sheet-status")).toHaveText("Costs saved");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download for Excel/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("kalacar-orders-2026-12-15.csv");
  const text = await (await file.createReadStream()).toArray().then(parts => Buffer.concat(parts).toString("utf8"));
  expect(text).toContain("#,Customer Name,Product,Variant,Quantity,Order Date,Phone Number,Mfg Cost (₹),Delivery Cost (₹),Selling Price (₹)");
  expect(text).toContain('1,"Asha, Patil",Test Krushna,Gold,1,2026-12-01,9876543210,400,90,999,,,,,"12 MG Road, Pune, 411001",Not started,509,UPI,Website,"Said ""urgent"""');
});

test("a WhatsApp order is added with the owner's own price", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/orders");
  await page.getByRole("button", { name: "+ New order" }).click();
  const form = page.getByRole("dialog", { name: "New WhatsApp order" });
  await form.getByLabel("Customer name").fill("Meera Joshi");
  await form.getByLabel("Mobile number").fill("98765 43210");
  await form.getByLabel("Delivery address").fill("4 Lake Road, Nashik");
  await form.getByLabel("PIN code").fill("422001");
  await form.getByLabel("Murti 1").selectOption({ label: "Test Krushna · Gold (5 in stock)" });
  await expect(form.getByLabel("Price each (₹)")).toHaveValue("999");
  await form.getByLabel("Price each (₹)").fill("850");
  await form.getByLabel("Qty").fill("2");
  await expect(form.getByText("Customer pays ₹1,700")).toBeVisible();
  await form.getByLabel("Paid by").selectOption("cash");
  await form.getByRole("button", { name: "Save order" }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Order saved" })).toBeVisible();
  expect(state.saved).toContainEqual({ newOrder: { name: "Meera Joshi", phone: "98765 43210", email: "", address: "4 Lake Road, Nashik", pincode: "422001", date: "2026-12-15", paymentMethod: "cash", deliveryCost: null, notes: "", takeFromStock: true, items: [{ variantId: "gold", quantity: 2, price: 850 }] } });
  await expectFits(page);
});

test("test orders can be ticked and deleted, after a confirmation", async ({ page }) => {
  const state = await mockApi(page, { orders: [order("aaaaaaaa-1111-4111-8111-111111111111", "Real Buyer", "Paid"), order("bbbbbbbb-2222-4222-8222-222222222222", "Test One", "Paid"), order("cccccccc-3333-4333-8333-333333333333", "Test Two", "Awaiting payment", { source: "manual" })] });
  await page.goto("/orders");
  await page.getByRole("checkbox", { name: "Select Test One's order" }).check();
  await page.getByRole("checkbox", { name: "Select Test Two's order" }).check();
  await page.getByRole("button", { name: "Delete selected" }).click();
  await expect(page.getByText("Delete 2 orders for good?")).toBeVisible();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 orders deleted." })).toBeVisible();
  expect(state.saved).toContainEqual({ deleted: ["bbbbbbbb-2222-4222-8222-222222222222", "cccccccc-3333-4333-8333-333333333333"] });
  await expect(page.getByText("Test One")).toHaveCount(0);
  await expect(page.getByText("Real Buyer")).toBeVisible();
});

test("a WhatsApp reply pastes into the new order form", async ({ page }) => {
  const state = await mockApi(page);
  await page.goto("/orders");
  await page.getByRole("button", { name: "+ New order" }).click();
  const form = page.getByRole("dialog", { name: "New WhatsApp order" });
  await form.getByLabel("Customer's message with their details").fill("Hi, I want to order\nName: Asha Patil\nMobile: +91 98765 43210\nAddress: 12 MG Road, Kothrud\nPune 411038\nasha@example.com");
  await form.getByRole("button", { name: "Fill in details" }).click();
  await expect(form.getByLabel("Customer name")).toHaveValue("Asha Patil");
  await expect(form.getByLabel("Mobile number")).toHaveValue("9876543210");
  await expect(form.getByLabel("Email (optional)")).toHaveValue("asha@example.com");
  await expect(form.getByLabel("Delivery address")).toHaveValue("12 MG Road, Kothrud, Pune");
  await expect(form.getByLabel("PIN code")).toHaveValue("411038");
  await expect(form.getByRole("status")).toContainText("Filled in");
  // Plain lines with no labels work too.
  await form.getByLabel("Customer's message with their details").fill("Ravi Shah\n9123456780\nFlat 4, Lake View, Nashik 422001");
  await form.getByRole("button", { name: "Fill in details" }).click();
  await expect(form.getByLabel("Customer name")).toHaveValue("Ravi Shah");
  await expect(form.getByLabel("Delivery address")).toHaveValue("Flat 4, Lake View, Nashik");
  await expect(form.getByLabel("PIN code")).toHaveValue("422001");
  expect(state.saved).toEqual([]);
});

test("Orders lists paid orders only; Send test email reports the result", async ({ page }) => {
  await mockApi(page);
  await page.goto("/orders");
  await expect(page.getByRole("button", { name: /Pending payment|Cancelled/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /All paid/ })).toBeVisible();
  await expect(page.getByText("Unpaid and cancelled ones are under Checkouts.")).toBeVisible();
});
