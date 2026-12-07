import { useEffect, useMemo, useState } from "react";
import { errorText, getJson, sendJson } from "./admin-api";

// The order sheet: every paid order (website and WhatsApp) as one spreadsheet row, with costs and profit.

export type SheetProduct = { id: string; name: string; variants: { id: string; name: string; price: number; stock: number; active: boolean }[] };
type Item = { name: string; variant: string; quantity: number; price: number; cost: number | null };
export type SheetRow = {
  id: string; date: string; customer: string; phone: string; address: string; pincode: string; items: Item[];
  sellingPrice: number; refund: number; status: string; fulfillmentStatus: string; trackingCourier: string; trackingId: string;
  source: "website" | "manual"; paymentMethod: string; pickupDate: string; deliveryCost: number | null; makingCost: number | null; notes: string;
};
type Settings = { costs: Record<string, number>; defaultDeliveryCost: number };
type Period = "month" | "last_month" | "three_months" | "year" | "all";

export const MANUAL_METHODS = [["upi", "UPI"], ["cash", "Cash"], ["bank", "Bank transfer"], ["cod", "Cash on delivery"], ["card", "Card"], ["other", "Other"]] as const;
const METHOD_LABELS: Record<string, string> = { ...Object.fromEntries(MANUAL_METHODS), netbanking: "Net banking", wallet: "Wallet", emi: "EMI", paylater: "Pay later" };
const STATUSES = [["unfulfilled", "Not started"], ["processing", "Preparing"], ["dispatched", "Dispatched"], ["completed", "Delivered"]] as const;
const COURIERS = [["", "—"], ["trackon", "Trackon"], ["india_post", "India Post"], ["delhivery", "Delhivery"]] as const;
const PERIODS: { key: Period; label: string }[] = [{ key: "month", label: "This month" }, { key: "last_month", label: "Last month" }, { key: "three_months", label: "Last 3 months" }, { key: "year", label: "This year" }, { key: "all", label: "All time" }];

/** India date of an order, YYYY-MM-DD. */
const indiaDay = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
const showDay = (day: string) => day ? new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "";
const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;
const paymentLabel = (row: SheetRow) => METHOD_LABELS[row.paymentMethod] ?? (row.source === "website" ? "Online (Razorpay)" : row.paymentMethod || "—");

/** Making cost from the costs saved with each colour; null when a colour has no cost yet. */
const autoMaking = (row: SheetRow) => row.items.every(item => item.cost !== null) ? row.items.reduce((sum, item) => sum + (item.cost ?? 0) * item.quantity, 0) : null;
export function money(row: SheetRow, settings: Settings) {
  const making = row.makingCost ?? autoMaking(row), delivery = row.deliveryCost ?? settings.defaultDeliveryCost;
  const received = row.sellingPrice - row.refund;
  return { making, delivery, received, profit: making === null ? null : received - making - delivery };
}

function inPeriod(day: string, period: Period, today: string) {
  if (period === "all") return true;
  const [year, month] = today.split("-").map(Number);
  const monthStart = (back: number) => { const d = new Date(Date.UTC(year, month - 1 - back, 1)); return d.toISOString().slice(0, 10); };
  if (period === "month") return day >= monthStart(0);
  if (period === "last_month") return day >= monthStart(1) && day < monthStart(0);
  if (period === "three_months") return day >= monthStart(2);
  return day >= `${year}-01-01`;
}

/** Spreadsheet-safe CSV with the same columns as the sheet. */
function toCsv(rows: SheetRow[], settings: Settings) {
  const head = ["#", "Customer Name", "Product", "Variant", "Quantity", "Order Date", "Phone Number", "Mfg Cost (₹)", "Delivery Cost (₹)", "Selling Price (₹)", "Refund (₹)", "Pickup Date", "Tracking Code", "Courier Partner", "Address", "Delivery Status", "Profit (₹)", "Payment Method", "Source", "Notes"];
  const cell = (value: string | number | null) => { const text = value === null ? "" : String(value); return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text; };
  const lines = rows.map((row, index) => {
    const m = money(row, settings);
    return [rows.length - index, row.customer, row.items.map(item => item.name).join(" | "), row.items.map(item => item.variant || "-").join(" | "), row.items.map(item => item.quantity).join(" | "), indiaDay(row.date), row.phone, m.making, m.delivery, row.sellingPrice, row.refund || "", row.pickupDate, row.trackingId, COURIERS.find(c => c[0] === row.trackingCourier)?.[1].replace("—", "") ?? "", [row.address, row.pincode].filter(Boolean).join(", "), statusLabel(row), m.profit, paymentLabel(row), row.source === "manual" ? "WhatsApp" : "Website", row.notes].map(cell).join(",");
  });
  return "﻿" + [head.join(","), ...lines].join("\r\n");
}
const statusLabel = (row: SheetRow) => row.status === "refunded" ? "Refunded" : STATUSES.find(s => s[0] === row.fulfillmentStatus)?.[1] ?? row.fulfillmentStatus;

export function OrderSheet({ products, revision }: { products: SheetProduct[]; revision: number }) {
  const [rows, setRows] = useState<SheetRow[] | null>(null);
  const [settings, setSettings] = useState<Settings>({ costs: {}, defaultDeliveryCost: 0 });
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [period, setPeriod] = useState<Period>("month");
  const [search, setSearch] = useState("");
  const [costsOpen, setCostsOpen] = useState(false);
  useEffect(() => {
    let active = true;
    getJson<{ rows: SheetRow[]; settings: Settings }>("/api/admin/order-sheet", "The order sheet is unavailable right now.")
      .then(data => { if (active) { setRows(data.rows); setSettings(data.settings); setError(""); } })
      .catch(cause => { if (active) setError(errorText(cause, "The order sheet is unavailable right now.")); });
    return () => { active = false; };
  }, [revision]);
  const today = indiaDay(new Date().toISOString());
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (rows ?? []).filter(row => inPeriod(indiaDay(row.date), period, today) && (!words || [row.customer, row.phone, row.trackingId, row.notes, ...row.items.map(item => item.name)].join(" ").toLowerCase().includes(words)));
  }, [rows, period, search, today]);
  const totals = useMemo(() => shown.reduce((sum, row) => {
    const m = money(row, settings);
    return { sales: sum.sales + m.received, making: sum.making + (m.making ?? 0), delivery: sum.delivery + m.delivery, profit: sum.profit + (m.profit ?? 0), missing: sum.missing + (m.making === null ? 1 : 0) };
  }, { sales: 0, making: 0, delivery: 0, profit: 0, missing: 0 }), [shown, settings]);

  const patchRow = (id: string, change: Partial<SheetRow>) => setRows(current => current && current.map(row => row.id === id ? { ...row, ...change } : row));
  /** Saves a cell at once; puts it back if the shop refuses. */
  async function save(row: SheetRow, change: Partial<SheetRow>, body: Record<string, unknown>) {
    patchRow(row.id, change);
    setStatus("Saving…");
    try {
      await sendJson(`/api/admin/order-sheet/${row.id}`, "PATCH", body);
      setStatus("Saved");
      await autoDispatch({ ...row, ...change });
    } catch (cause) { patchRow(row.id, Object.fromEntries(Object.keys(change).map(key => [key, row[key as keyof SheetRow]]))); setStatus(errorText(cause, "That didn't save.")); }
  }
  async function saveTracking(row: SheetRow, courier: string, trackingId: string) {
    const id = trackingId.replace(/\s+/g, "").toUpperCase();
    patchRow(row.id, { trackingCourier: courier, trackingId: id });
    if (Boolean(courier) !== Boolean(id)) { setStatus(id ? "Choose the courier to save the tracking code." : "Type the tracking code to save the courier."); return; }
    setStatus("Saving…");
    try {
      await sendJson(`/api/admin/orders/${row.id}`, "PATCH", { action: "tracking", courier, trackingId: id, note: "" });
      setStatus("Saved");
      await autoDispatch({ ...row, trackingCourier: courier, trackingId: id });
    } catch (cause) { patchRow(row.id, { trackingCourier: row.trackingCourier, trackingId: row.trackingId }); setStatus(errorText(cause, "That didn't save.")); }
  }
  async function saveStatus(row: SheetRow, next: string) {
    patchRow(row.id, { fulfillmentStatus: next });
    setStatus("Saving…");
    try { await sendJson(`/api/admin/orders/${row.id}`, "PATCH", { fulfillmentStatus: next, expected: row.fulfillmentStatus }); setStatus("Saved"); return true; }
    catch (cause) { patchRow(row.id, { fulfillmentStatus: row.fulfillmentStatus }); setStatus(errorText(cause, "That didn't save.")); return false; }
  }
  /** With a tracking code and a pickup date, a not-yet-sent order becomes Dispatched. */
  async function autoDispatch(row: SheetRow) {
    if (row.status !== "paid" || !row.trackingId || !row.pickupDate || !["unfulfilled", "processing"].includes(row.fulfillmentStatus)) return;
    if (await saveStatus(row, "dispatched")) setStatus("Saved · marked Dispatched");
  }
  function download() {
    const blob = new Blob([toCsv(shown, settings)], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob); link.download = `kalacar-orders-${today}.csv`; link.click();
    URL.revokeObjectURL(link.href);
  }

  return <>
    <div className="page-heading"><div><p className="overline">RECORDS</p><h1>Order sheet</h1><p className="muted">Every paid order from the website and WhatsApp, like a spreadsheet. Grey numbers are filled in for you; type over them to change. Changes save by themselves.</p></div></div>
    <section className="panel sheet-toolbar">
      <label className="editor-field">Period<select value={period} onChange={event => setPeriod(event.target.value as Period)}>{PERIODS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
      <label className="editor-field sheet-search">Search<input type="search" placeholder="Name, phone, tracking code…" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <div className="sheet-buttons"><button className="secondary" type="button" aria-expanded={costsOpen} onClick={() => setCostsOpen(!costsOpen)}>Making costs</button><button className="secondary" type="button" disabled={!shown.length} onClick={download}>Download for Excel (CSV)</button></div>
    </section>
    {costsOpen && <CostsPanel products={products} settings={settings} onSaved={next => { setSettings(next); setCostsOpen(false); setStatus("Costs saved"); }} />}
    <section className="sheet-totals" aria-label="Totals for this period">
      <div><span>Orders</span><b>{shown.length}</b></div><div><span>Sales</span><b>{rupees(totals.sales)}</b></div><div><span>Making cost</span><b>{rupees(totals.making)}</b></div><div><span>Delivery cost</span><b>{rupees(totals.delivery)}</b></div><div className="sheet-profit"><span>Profit</span><b>{rupees(totals.profit)}</b></div>
    </section>
    {totals.missing > 0 && <p className="sheet-note" role="note">{totals.missing} {totals.missing === 1 ? "order has" : "orders have"} no making cost yet, so profit leaves {totals.missing === 1 ? "it" : "them"} out. Add costs under “Making costs”, or type the cost in the row.</p>}
    <p className="sheet-status" role="status" aria-live="polite">{status}</p>
    <section className="panel sheet-panel">{error ? <p className="empty-orders" role="alert">{error}</p> : !rows ? <p className="empty-orders">Loading the order sheet…</p> : !shown.length ? <p className="empty-orders">No paid orders {period === "all" ? "yet" : "in this period"}.</p> :
      <div className="sheet-wrap"><table className="order-sheet">
        <thead><tr><th>#</th><th>Customer name</th><th>Product</th><th>Variant</th><th>Qty</th><th>Order date</th><th>Phone</th><th>Mfg cost (₹)<small>auto</small></th><th>Delivery cost (₹)<small>you pay</small></th><th>Selling price (₹)<small>customer pays</small></th><th>Pickup date</th><th>Tracking code</th><th>Courier</th><th>Address</th><th>Delivery status</th><th>Profit (₹)<small>auto</small></th><th>Payment</th><th>Notes</th></tr></thead>
        <tbody>{shown.map((row, index) => <SheetLine key={row.id} number={shown.length - index} row={row} settings={settings} onSave={save} onTracking={saveTracking} onStatus={saveStatus} />)}</tbody>
      </table></div>}
    </section>
  </>;
}

function SheetLine({ number, row, settings, onSave, onTracking, onStatus }: { number: number; row: SheetRow; settings: Settings; onSave: (row: SheetRow, change: Partial<SheetRow>, body: Record<string, unknown>) => Promise<void>; onTracking: (row: SheetRow, courier: string, id: string) => Promise<void>; onStatus: (row: SheetRow, status: string) => Promise<boolean> }) {
  const m = money(row, settings), auto = autoMaking(row), manual = row.source === "manual";
  const name = `${row.customer} order`;
  const lines = (pick: (item: Item) => string | number) => row.items.map((item, i) => <span className="sheet-line" key={i}>{pick(item)}</span>);
  const amount = (value: string) => value === "" ? null : Number(value);
  return <tr>
    <td className="sheet-number">{number}{manual && <small className="sheet-source">WhatsApp</small>}</td>
    <td className="sheet-strong">{row.customer}</td>
    <td>{lines(item => item.name)}</td>
    <td>{lines(item => item.variant || "—")}</td>
    <td className="sheet-num">{lines(item => item.quantity)}</td>
    <td className="sheet-nowrap">{showDay(indiaDay(row.date))}</td>
    <td className="sheet-nowrap"><a href={`tel:${row.phone}`}>{row.phone}</a></td>
    <td><MoneyCell key={`m${row.makingCost}`} label={`Mfg cost, ${name}`} value={row.makingCost} placeholder={auto === null ? "add" : String(auto)} onSave={value => onSave(row, { makingCost: amount(value) }, { makingCost: amount(value) })} /></td>
    <td><MoneyCell key={`d${row.deliveryCost}`} label={`Delivery cost, ${name}`} value={row.deliveryCost} placeholder={String(settings.defaultDeliveryCost)} onSave={value => onSave(row, { deliveryCost: amount(value) }, { deliveryCost: amount(value) })} /></td>
    <td>{manual ? <MoneyCell key={`s${row.sellingPrice}`} label={`Selling price, ${name}`} value={row.sellingPrice} placeholder="" required onSave={value => value !== "" ? onSave(row, { sellingPrice: Number(value) }, { sellingPrice: Number(value) }) : Promise.resolve()} /> : <span className="sheet-num">{row.sellingPrice.toLocaleString("en-IN")}</span>}{row.refund > 0 && <small className="sheet-refund">−{row.refund.toLocaleString("en-IN")} refunded</small>}</td>
    <td><input className="sheet-input" type="date" aria-label={`Pickup date, ${name}`} value={row.pickupDate} max={indiaDay(new Date().toISOString())} onChange={event => void onSave(row, { pickupDate: event.target.value }, { pickupDate: event.target.value })} /></td>
    <td><TextCell key={`t${row.trackingId}`} label={`Tracking code, ${name}`} value={row.trackingId} placeholder="Tracking code" disabled={row.status !== "paid"} onSave={value => onTracking(row, row.trackingCourier, value)} /></td>
    <td><select className="sheet-input" aria-label={`Courier, ${name}`} value={row.trackingCourier} disabled={row.status !== "paid"} onChange={event => void onTracking(row, event.target.value, event.target.value ? row.trackingId : "")}>{COURIERS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></td>
    <td className="sheet-address">{[row.address, row.pincode].filter(Boolean).join(", ")}</td>
    <td>{row.status === "paid" ? <select className={`sheet-input sheet-status-${row.fulfillmentStatus}`} aria-label={`Delivery status, ${name}`} value={row.fulfillmentStatus} onChange={event => void onStatus(row, event.target.value)}>{STATUSES.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select> : <span className="sheet-muted">{statusLabel(row)}</span>}</td>
    <td className={`sheet-num sheet-strong ${m.profit !== null && m.profit < 0 ? "sheet-loss" : ""}`}>{m.profit === null ? <span className="sheet-muted" title="Add the making cost">—</span> : m.profit.toLocaleString("en-IN")}</td>
    <td>{manual ? <select className="sheet-input" aria-label={`Payment, ${name}`} value={row.paymentMethod} onChange={event => void onSave(row, { paymentMethod: event.target.value }, { paymentMethod: event.target.value })}>{MANUAL_METHODS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select> : <span className="sheet-nowrap">{paymentLabel(row)}</span>}</td>
    <td><TextCell key={`n${row.notes}`} label={`Notes, ${name}`} value={row.notes} placeholder="Add a note" wide onSave={value => onSave(row, { notes: value }, { notes: value })} /></td>
  </tr>;
}

/** A number cell: empty shows the worked-out amount in grey; saves when you leave the cell. Keyed by the saved value, so a reload resets the draft. */
function MoneyCell({ label, value, placeholder, required = false, onSave }: { label: string; value: number | null; placeholder: string; required?: boolean; onSave: (value: string) => Promise<void> }) {
  const [draft, setDraft] = useState(value === null ? "" : String(value));
  const commit = () => { const next = draft.trim(); if (next === (value === null ? "" : String(value)) || (required && !next)) { setDraft(value === null ? "" : String(value)); return; } void onSave(next); };
  return <input className="sheet-input sheet-money" type="number" min="0" step="1" inputMode="numeric" aria-label={label} value={draft} placeholder={placeholder} onChange={event => setDraft(event.target.value)} onBlur={commit} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />;
}
function TextCell({ label, value, placeholder, disabled = false, wide = false, onSave }: { label: string; value: string; placeholder: string; disabled?: boolean; wide?: boolean; onSave: (value: string) => Promise<void> }) {
  const [draft, setDraft] = useState(value);
  return <input className={`sheet-input${wide ? " sheet-wide" : ""}`} aria-label={label} value={draft} placeholder={placeholder} disabled={disabled} maxLength={500} onChange={event => setDraft(event.target.value)} onBlur={() => { if (draft.trim() !== value) void onSave(draft.trim()); }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />;
}

/** Making cost for each murti colour, and the usual delivery cost. Saved costs are kept with each new order. */
function CostsPanel({ products, settings, onSaved }: { products: SheetProduct[]; settings: Settings; onSaved: (settings: Settings) => void }) {
  const [costs, setCosts] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(settings.costs).map(([id, cost]) => [id, String(cost)])));
  const [delivery, setDelivery] = useState(String(settings.defaultDeliveryCost));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit() {
    setSaving(true); setError("");
    try {
      const body = { defaultDeliveryCost: Number(delivery || 0), costs: Object.fromEntries(Object.entries(costs).filter(([, cost]) => cost.trim() !== "").map(([id, cost]) => [id, Number(cost)])) };
      const data = await sendJson<{ settings: Settings }>("/api/admin/order-sheet", "PUT", body);
      onSaved(data.settings);
    } catch (cause) { setError(errorText(cause, "Costs weren't saved.")); }
    finally { setSaving(false); }
  }
  return <section className="panel sheet-costs" aria-label="Making costs">
    <h2>Making costs</h2>
    <p className="muted">What one murti costs you to make or buy, per colour. Kept private: shoppers never see it. New orders keep the cost from the day they're placed.</p>
    <label className="editor-field sheet-cost-delivery">Usual delivery cost per order (₹)<input type="number" min="0" step="1" value={delivery} onChange={event => setDelivery(event.target.value)} /><small className="field-hint">Used until you type the real cost in a row.</small></label>
    <div className="sheet-cost-list">{products.flatMap(product => product.variants.map(variant => <label className="editor-field" key={variant.id}>{product.name}{variant.name !== "Standard" ? ` · ${variant.name}` : ""}<span className="sheet-cost-input">₹<input type="number" min="0" step="1" placeholder="Cost" value={costs[variant.id] ?? ""} onChange={event => setCosts(current => ({ ...current, [variant.id]: event.target.value }))} /></span><small className="field-hint">Sells at ₹{variant.price}</small></label>))}</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="primary" type="button" disabled={saving} onClick={() => void submit()}>{saving ? "Saving…" : "Save costs"}</button>
  </section>;
}
