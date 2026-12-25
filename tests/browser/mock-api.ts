import type { Page, Route } from "@playwright/test";

// The shop's API is answered here, so these tests never read or write the real database.
const colour = (id: string, name: string, stock: number, active = true) => ({ id, name, swatch: "#b5763a", gallery: ["/favicon.svg"], price: 999, originalPrice: 1299, stock, sort: 0, active });
const product = (id: string, name: string, deity: string, variants: ReturnType<typeof colour>[]) => ({ id, name, deity, image: "/favicon.svg", gallery: ["/favicon.svg"], price: 999, stock: variants.reduce((sum, v) => sum + v.stock, 0), variants, specs: [], highlights: [], accordions: [] });
export const order = (id: string, customer: string, status: string, over: object = {}) => ({ id, date: "6 Nov 2026", customer, item: "Test murti · 1", total: 999, status, fulfillmentStatus: "unfulfilled", email: "buyer@example.test", phone: "9876543210", address: "Test address", pincode: "411001", ...over });
const T = (word: string) => ({ whatsapp: `WhatsApp ${word} {order_id}`, sms: `SMS ${word} {order_id}`, emailSubject: `Order {order_id} ${word}`, emailBody: `Hi {customer_name}, ${word}` });
const at = (minute: number, second = 0) => new Date(Date.UTC(2026, 11, 25, 8, minute, second)).toISOString();
const steps = (...list: [string, number, number, string?][]) => list.map(([step, minute, second, detail = ""]) => ({ step, detail, at: at(minute, second) }));
const FORM = ["product", "bag", "checkout", "name", "phone", "pin", "address", "email"];
// Sample numbers, to see the screen with something on it.
const summary = (people: number[]) => ({ since: "2026-12-25T15:00:00.000Z", counts: [...FORM, "pay", "window", "paid"].map((step, index) => ({ step, people: people[index]! })), apps: [{ app: "Instagram", checkout: Math.round(people[2]! * .7), pay: Math.round(people[8]! * .7), paid: Math.floor(people[10]! / 2) }, { app: "Chrome", checkout: people[2]! - Math.round(people[2]! * .7), pay: people[8]! - Math.round(people[8]! * .7), paid: people[10]! - Math.floor(people[10]! / 2) }], problems: [{ kind: "missing", text: "Email", people: 4 }, { kind: "closed", text: "", people: 3 }, { kind: "failed", text: "Payment was declined by your bank", people: 2 }] });
const CHECKOUTS = {
  steps: summary([1700, 210, 128, 90, 84, 76, 57, 48, 44, 43, 28]) as ReturnType<typeof summary> | null,
  unnamed: [{ id: "44444444-4444-4444-8444-444444444444", app: "Instagram", device: "iPhone", startedAt: at(1), lastAt: at(2), steps: steps(["product", 1, 0], ["checkout", 1, 40], ["whatsapp", 2, 5], ["back", 2, 30]), reached: FORM.slice(0, 3), stoppedAt: "name" }],
  leads: [
    { id: "11111111-1111-4111-8111-111111111111", name: "Asha Patil", phone: "9876543210", email: "asha@example.test", pincode: "410502", items: [{ name: "Cute Krishna", colour: "Blue", quantity: 1, price: 699 }], total: 699, contacted: false, createdAt: "2026-11-27T10:00:00Z", updatedAt: "2026-11-27T10:05:00Z", outcome: "none", orderId: null, journey: { id: "11111111-1111-4111-8111-111111111111", app: "Instagram", device: "Android", startedAt: at(20), lastAt: at(24, 41), steps: steps(["product", 20, 4], ["bag", 21, 12], ["checkout", 21, 13], ["name", 21, 40], ["phone", 21, 58], ["pin", 22, 20], ["address", 23, 9], ["missing", 23, 30, "Email"], ["email", 23, 52], ["pay", 23, 55], ["window", 23, 58], ["failed", 24, 32, "Payment was declined by your bank"], ["closed", 24, 41]), reached: [...FORM, "pay", "window"], stoppedAt: "paid" } },
    { id: "22222222-2222-4222-8222-222222222222", name: "Ravi Shah", phone: "9123456780", email: "", pincode: "", items: [{ name: "Cute Krishna", colour: "Blue", quantity: 2, price: 699 }], total: 1398, contacted: false, createdAt: "2026-11-26T10:00:00Z", updatedAt: "2026-11-26T10:05:00Z", outcome: "paid", orderId: "33333333-3333-4333-8333-333333333333" },
  ],
  feedback: [
    { id: 1, leadId: "11111111-1111-4111-8111-111111111111", reasons: ["cod", "trust"], other: "", source: "payment", createdAt: "2026-11-27T10:06:00Z" },
    { id: 2, leadId: null, reasons: ["cod"], other: "Want to see a video first", source: "back", createdAt: "2026-11-27T11:00:00Z" },
  ],
  reasons: [{ key: "cod", label: "I want Cash on Delivery" }, { key: "trust", label: "Not sure about the quality or the shop" }, { key: "price", label: "The price feels high" }],
};
const templates = { unfulfilled: T("received"), processing: T("preparing"), dispatched: { ...T("sent"), sms: "Sent by {courier}, ID {tracking_id}" }, completed: { ...T("done"), sms: "" }, unpaid: T("unpaid"), abandoned: { ...T("left"), whatsapp: "Hi {customer_name}, your bag is waiting" } };
const label = { deliverTo: "{customer_name}", from: "Kalacar", details: "{order_id}" };

export const SLIDE = { productId: "", backgroundImage: "", desktopImage: "", showEyebrow: true, eyebrow: "THE SHOP", showTitle: true, title: "Hero title", showDescription: true, description: "Hero text", buy: { show: true, label: "Buy now", showPrice: true }, explore: { show: true, label: "Explore", link: "#catalogue" } };
/** How the shop sent the hero before slides: one slide's fields directly on the hero. */
export const OLD_HERO = { show: true, ...SLIDE };
export const HOME = { hero: { show: true, autoplay: true, interval: 5, slides: [SLIDE] }, firstLaunch: { show: true, showTitle: true, title: "Our First Launch", showDescription: false, description: "", productIds: [] }, comingSoon: { show: true, showTitle: true, title: "Coming Soon", showDescription: false, description: "", items: [] }, collections: { show: true, showTitle: true, title: "Our Collections", showDescription: false, description: "" }, why: { show: false, showTitle: true, title: "Why", showDescription: false, description: "", items: [] }, reviews: { show: false, showTitle: true, title: "Love", showDescription: false, description: "", showText: true, showVideo: true }, story: { show: false, showTitle: true, title: "Our Story", showText: true, text: "", showImage: true, image: "", showFounder: true, founder: "" } };
const PRODUCT_PAGE = { offer: { show: false, title: "Offer", text: "" }, howMade: { show: false, title: "How it's made", message: "", showImage: true, image: "", founder: "" }, faqs: { show: false, title: "FAQs", items: [] }, viewers: { show: false, minimum: 2 }, recentSales: { show: false, showFirstName: false }, soldThisWeek: { show: false, minimum: 3 }, lowStock: { threshold: 3, text: "Only {count} left." }, stickyBar: { show: true }, endLink: { show: true, label: "Explore", link: "/#catalogue" }, whatsappHelp: { show: true, label: "Chat" } };
const PAGES = [{ slug: "about", title: "About Kalacar", intro: "Intro", content: '<h2>Story</h2><p><mark class="policy-confirm">To confirm: story</mark></p>', seoTitle: "", seoDescription: "About", published: true, inFooter: true, hasForm: false, draft: true }, { slug: "contact", title: "Contact us", intro: "", content: "<p>Reach us</p>", seoTitle: "", seoDescription: "Contact", published: true, inFooter: true, hasForm: true, draft: false }];

export const sheetRow = (id: string, customer: string, over: object = {}) => ({ id, date: "2026-12-01T06:00:00.000Z", customer, phone: "9876543210", address: "12 MG Road, Pune", pincode: "411001", items: [{ name: "Test Krushna", variant: "Gold", quantity: 1, price: 999, cost: 400 }], sellingPrice: 999, refund: 0, status: "paid", fulfillmentStatus: "unfulfilled", trackingCourier: "", trackingId: "", source: "website", paymentMethod: "upi", pickupDate: "", deliveryCost: null, makingCost: null, notes: "", ...over });
export type ApiState = { campaigns: { ads: object[]; other: { orders: number; sales: number }; site: string }; sheet: { rows: object[]; settings: { costs: Record<string, number>; defaultDeliveryCost: number; adSpend?: Record<string, number> } }; home: object; instagram: { show: boolean; username: string };  saved: object[]; reviews: object[]; inquiries: object[];  orders: ReturnType<typeof order>[]; stamp: string; realtime: { key: string | null; cluster: string | null }; calls: Record<string, number>; checkoutDates: string[]; shopLink: string; failing: Set<string>; payment: object };

export async function mockApi(page: Page, over: Partial<ApiState> = {}) {
  const state: ApiState = {
    home: HOME, campaigns: { ads: [], other: { orders: 0, sales: 0 }, site: "https://shop.test" }, saved: [], reviews: [], inquiries: [], sheet: { rows: [], settings: { costs: {}, defaultDeliveryCost: 80 } },
    orders: [order("aaaaaaaa-1", "Paid Buyer", "Paid"), order("bbbbbbbb-2", "No Phone", "Paid", { phone: "", fulfillmentStatus: "processing" }), order("cccccccc-3", "Waiting Buyer", "Awaiting payment")],
    stamp: "1", realtime: { key: null, cluster: null }, calls: {}, checkoutDates: [], shopLink: "http://localhost:3000/", instagram: { show: false, username: "" }, failing: new Set(),
    payment: { mode: "test", secretSet: true, checkoutOpen: true, webhookSet: false }, ...over,
  };
  const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  const products = [product("krushna", "Test Krushna", "Krishna", [colour("gold", "Gold", 5), colour("white", "White", 0), colour("rose", "Rose", 0, false)]), product("ganesh", "Test Ganesh", "Ganesh", [colour("plain", "Plain", 2)]), product("soldout", "Test Soldout", "Shiva", [colour("black", "Black", 0)])];
  await page.route("**/api/**", route => {
    const request = route.request();
    const url = new URL(request.url()), path = url.pathname;
    state.calls[path] = (state.calls[path] ?? 0) + 1;
    if (state.failing.has(path)) return json(route, { error: "Temporarily unavailable" }, 503);
    if (path === "/api/auth/session") return json(route, { user: { name: "Test Owner", email: "owner@example.test" }, isOwner: true });
    if (path === "/api/realtime/config") return json(route, state.realtime);
    if (path === "/api/admin/orders/changes") return json(route, { stamp: state.stamp });
    if (path === "/api/admin/owner-emails/test") return json(route, { sentTo: ["owner@example.test", "partner@example.test"] });
    if (path === "/api/admin/order-sheet" && request.method() === "PUT") { const body = request.postDataJSON() as ApiState["sheet"]["settings"]; state.saved.push({ sheetSettings: body }); state.sheet.settings = body; return json(route, { settings: body }); }
    if (path === "/api/admin/order-sheet") return json(route, state.sheet);
    if (path.startsWith("/api/admin/order-sheet/")) { state.saved.push({ sheet: path.split("/").pop(), ...(request.postDataJSON() as object) }); return json(route, { success: true }); }
    if (path === "/api/admin/orders" && request.method() === "POST") { state.saved.push({ newOrder: request.postDataJSON() }); return json(route, { id: "dddddddd-4" }, 201); }
    if (path === "/api/admin/orders/delete") { const { ids } = request.postDataJSON() as { ids: string[] }; state.saved.push({ deleted: ids }); state.orders = state.orders.filter(o => !ids.includes(o.id)); return json(route, { deleted: ids.length }); }
    if (/^\/api\/admin\/orders\/[^/]+$/.test(path) && request.method() === "PATCH") { state.saved.push({ order: path.split("/").pop(), ...(request.postDataJSON() as object) }); return json(route, { success: true }); }
    if (path === "/api/admin/orders") return json(route, { orders: state.orders, statusCounts: { all: state.orders.length, pending_payment: 1, processing: 2, on_hold: 0, dispatched: 0, completed: 0, cancelled: 0, refunded: 0 }, total: state.orders.length, listLimit: 100 });
    if (path === "/api/admin/products") return json(route, { products });
    if (path === "/api/admin/metrics") return json(route, { todayRevenue: 999, monthRevenue: 1998, totalOrders: 3, paidOrders: 2, averageOrderValue: 999, lowStockProducts: 1, outOfStockProducts: 1, lowStockThreshold: 3, fulfillmentNeeded: 1, paymentRecovery: 1, paymentMode: "test" });
    if (path === "/api/admin/customers") return json(route, { customers: [{ id: "u1", name: "Paid Buyer", email: "buyer@example.test", phone: "9876543210", google: true, isOwner: false, joined: "2026-11-01", paidOrders: 1, allOrders: 2, spent: 999, refunded: 0, lastOrder: "2026-11-06", city: "Pune", pincode: "411001" }] });
    if (path === "/api/admin/coupons") return json(route, { coupons: [{ id: 1, code: "TEST10", type: "percent", amount: 10, maxDiscount: null, minSpend: 0, usageLimit: 5, oncePerCustomer: false, startsOn: null, expiresOn: null, active: true, used: 1, reserved: 1, discountGiven: 100, status: "active" }] });
    if (path === "/api/admin/categories") return json(route, { categories: [{ id: 1, name: "Krishna", productCount: 1, image: "" }, { id: 2, name: "Ganesh", productCount: 1, image: "" }] });
    if (path === "/api/admin/campaigns" && request.method() === "POST") { const body = request.postDataJSON() as { name: string }; state.saved.push({ newAd: body }); return json(route, { code: body.name.toLowerCase().replaceAll(" ", "-") }, 201); }
    if (path === "/api/admin/campaigns" && request.method() === "PATCH") { state.saved.push({ ad: request.postDataJSON() }); return json(route, { ok: true }); }
    if (path === "/api/admin/campaigns") return json(route, state.campaigns);
    if (path === "/api/admin/checkout-leads") {
      const from = url.searchParams.get("from"), to = url.searchParams.get("to");
      state.checkoutDates.push(`${from} ${to}`);
      // One day has its own numbers, so a test can see the dates being used.
      return json(route, from === to ? { ...CHECKOUTS, steps: summary([60, 9, 6, 4, 4, 3, 3, 2, 2, 2, 1]), leads: [], feedback: [], unnamed: [] } : CHECKOUTS);
    }
    if (path.startsWith("/api/admin/checkout-leads/")) { state.saved.push({ lead: path.split("/").pop(), ...(request.postDataJSON() as object) }); return json(route, { ok: true }); }
    if (path === "/api/admin/order-messages") return json(route, { templates, defaults: templates, variables: [{ key: "order_id", label: "Order ID" }, { key: "customer_name", label: "Customer name" }, { key: "courier", label: "Courier" }, { key: "tracking_id", label: "Tracking ID" }] });
    if (path === "/api/admin/print-label") return json(route, { template: label, defaults: label, variables: [{ key: "order_id", label: "Order ID" }] });
    if (path === "/api/admin/payment-status") return json(route, state.payment);
    if (path === "/api/admin/push") return json(route, { publicKey: "" });
    if (path === "/api/admin/site-content" && request.method() === "PATCH") { const body = request.postDataJSON() as object; state.saved.push(body); return json(route, body); }
    if (path === "/api/admin/site-content") return json(route, { home: state.home, productPage: PRODUCT_PAGE });
    if (path === "/api/admin/pages") return json(route, { pages: PAGES });
    if (path.startsWith("/api/admin/pages/") && request.method() === "PATCH") { const body = request.postDataJSON() as object; state.saved.push(body); return json(route, { page: { ...PAGES[0], ...body } }); }
    if (path.startsWith("/api/admin/reviews/") && request.method() === "PATCH") { state.saved.push({ review: request.postDataJSON() }); return json(route, { ok: true }); }
    if (path === "/api/admin/reviews" && request.method() === "POST") { state.saved.push(request.postDataJSON() as object); return json(route, { ok: true }, 201); }
    if (path === "/api/admin/reviews") return json(route, { reviews: state.reviews });
    if (path === "/api/admin/inquiries") return json(route, { inquiries: state.inquiries });
    if (path.startsWith("/api/admin/inquiries/") && request.method() === "PATCH") return json(route, { ok: true });
    if (path === "/api/admin/uploads" && request.method() === "POST") { const logo = logoState(state); logo.uploads += 1; return json(route, { url: `/uploads/site-test-${logo.uploads}.png` }); }
    // Product saves arrive as a form; the test reads the fields it cares about from this.
    if (/^\/api\/admin\/products\/[^/]+$/.test(path) && request.method() === "PATCH") { state.saved.push({ productForm: request.postData() ?? "" }); return json(route, { ok: true }); }
    if (path === "/api/admin/settings" && request.method() === "PATCH" && (request.postDataJSON() as { seo?: unknown }).seo) { const body = request.postDataJSON() as { seo: object }; state.saved.push(body); return json(route, body); }
    if (path === "/api/admin/settings" && request.method() === "PATCH" && (request.postDataJSON() as { ownerEmails?: unknown }).ownerEmails) {
      // The shop splits on commas and refuses an address it can't read; this stands in for that.
      const body = request.postDataJSON() as { ownerEmails: { emails: string; paid: boolean; unpaid: boolean } };
      const emails = body.ownerEmails.emails.split(",").map(item => item.trim().toLowerCase()).filter(Boolean);
      if (emails.some(item => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item))) return json(route, { error: "That isn't an email address." }, 400);
      state.saved.push(body);
      return json(route, { ownerEmails: { ...body.ownerEmails, emails } });
    }
    if (path === "/api/admin/settings" && request.method() === "PATCH") {
      const body = request.postDataJSON() as { shopLink?: string; instagram?: { show: boolean; username: string }; brand?: LogoState["brand"] };
      if (body.brand) { logoState(state).brand = body.brand; return json(route, { brand: body.brand }); }
      // The shop keeps only the IDs; this stands in for that.
      const tracking = (body as { tracking?: { metaPixelId: string; googleTagIds: string; clarityId: string; clarityOn: boolean } }).tracking;
      // The shop drops links without a name or a safe address; this stands in for that.
      const footer = (body as { footer?: { text: string; showWhatsapp: boolean; links: { label: string; link: string }[] | null; business?: unknown } }).footer;
      if (footer) { state.saved.push({ footer }); return json(route, { footer: { ...footer, links: footer.links?.filter(item => item.label && /^(\/|https:\/\/)/.test(item.link)) ?? null } }); }
      if (tracking) { state.saved.push({ tracking }); return json(route, { tracking: { metaPixelId: tracking.metaPixelId.match(/\d{8,20}/)?.[0] ?? "", googleTagIds: tracking.googleTagIds.toUpperCase().match(/\b(?:GTM|G|AW)-[A-Z0-9]{4,15}\b/g) ?? [], clarityId: tracking.clarityId.match(/[a-z0-9]{8,15}$/)?.[0] ?? "", clarityOn: tracking.clarityOn } }); }
      if (body.instagram) {
        if (/[^\w.@]/.test(body.instagram.username)) return json(route, { error: "Enter a valid Instagram username, like kalacar.in" }, 400);
        state.instagram = { show: body.instagram.show, username: body.instagram.username.replace(/^@/, "") };
        return json(route, { instagram: state.instagram });
      }
      if (body.shopLink !== undefined) {
        if (!/^https:\/\//.test(body.shopLink)) return json(route, { error: "The website link must start with https://" }, 400);
        state.shopLink = body.shopLink;
        return json(route, { shopLink: state.shopLink });
      }
      return json(route, body);
    }
    if (path === "/api/admin/settings") return json(route, { giftWrap: { enabled: false, price: 49, title: "Gift-ready packaging", description: "" }, store: { mode: "live", comingSoonMessage: "", announcementEnabled: false, announcementText: "" }, shopLink: state.shopLink, instagram: state.instagram, brand: logoState(state).brand, festive: { overlay: "off" } });
    return json(route, { error: `Not expected in this test: ${path}` }, 500);
  });
  return state;
}

export async function expectFits(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (extra > 0) throw new Error(`Page is ${extra}px wider than the screen`);
}

export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error" && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
  return errors;
}

/** Settings > Logo: what the mock shop has saved, and how many photos were uploaded. */
export type LogoState = { brand: { logo: string; width: number; white: boolean }; uploads: number };
/** The logo part of the mock's state; tests pass `brand` in mockApi's options. */
export function logoState(state: object): LogoState {
  const logo = state as Partial<LogoState>;
  logo.brand ??= { logo: "", width: 0, white: false };
  logo.uploads ??= 0;
  return logo as LogoState;
}
