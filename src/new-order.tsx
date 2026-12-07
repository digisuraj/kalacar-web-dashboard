import { useEffect, useState } from "react";
import { errorText, sendJson } from "./admin-api";
import { ModalDrawer } from "./dashboard-ui";
import { MANUAL_METHODS, type SheetProduct } from "./order-sheet";

type Line = { key: string; variantId: string; quantity: string; price: string };
const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const newLine = (): Line => ({ key: crypto.randomUUID(), variantId: "", quantity: "1", price: "" });

/** The message to send a WhatsApp customer, so their reply pastes straight into this form. */
export const DETAILS_REQUEST = "To place your order, please send:\nName:\nMobile:\nAddress:\nPIN code:";
type Customer = { name: string; phone: string; email: string; address: string; pincode: string };
const LABEL = /^\s*(name|naam|mobile|mob|phone|ph|contact|number|no|email|e-mail|mail|address|addr|pata|pin|pin ?code|pincode)\s*[:\-–]\s*/i;

/** Reads a customer's WhatsApp message ("Name: …", "Mobile: …" or just lines) into the form's fields. */
export function readCustomer(text: string): Partial<Customer> {
  const found: Partial<Customer> = {};
  const email = text.match(/[^\s@,;:]+@[^\s@,;:]+\.[a-z]{2,}/i)?.[0];
  if (email) found.email = email.toLowerCase();
  const phoneText = text.replace(email ?? "", "").match(/(?:\+?91[\s-]*|0)?[6-9]\d{4}[\s-]?\d{5}/)?.[0];
  if (phoneText) found.phone = phoneText.replace(/\D/g, "").slice(-10);
  const pin = text.replace(phoneText ?? "", "").match(/\b[1-9]\d{2}\s?\d{3}\b/)?.[0];
  if (pin) found.pincode = pin.replace(/\s/g, "");
  const address: string[] = [];
  let inAddress = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const label = line.match(LABEL)?.[1].toLowerCase() ?? "";
    const value = line.replace(LABEL, "").trim();
    if (/^(name|naam)$/.test(label)) { found.name = value; inAddress = false; continue; }
    if (/^(address|addr|pata)$/.test(label)) { if (value) address.push(value); inAddress = true; continue; }
    if (label) { inAddress = false; continue; }
    const onlyDetails = line.replace(email ?? "\u0000", "").replace(phoneText ?? "\u0000", "").replace(pin ?? "\u0000", "").replace(/[\s,.-]/g, "");
    if (!onlyDetails) continue;
    if (/^(hi|hello|hey|namaste|namaskar|jai shri krishna|thanks|thank you)\b/i.test(line) && !inAddress) continue;
    if (!found.name && !inAddress && !/\d/.test(line) && line.length <= 40 && !address.length) { found.name = line; continue; }
    address.push(line.replace(pin ?? "\u0000", "").replace(/[\s,-]+$/, ""));
  }
  const joined = address.filter(Boolean).join(", ").replace(/,\s*,/g, ",").trim();
  if (joined) found.address = joined;
  return found;
}

/** An order taken on WhatsApp or the phone. It's saved as paid, with the owner's own prices. */
export function NewOrder({ open, products, onClose, onCreated }: { open: boolean; products: SheetProduct[]; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", pincode: "", date: today(), paymentMethod: "upi", deliveryCost: "", notes: "", takeFromStock: true });
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pasted, setPasted] = useState("");
  const [pasteNote, setPasteNote] = useState("");
  const variants = products.flatMap(product => product.variants.filter(variant => variant.active).map(variant => ({ ...variant, label: `${product.name}${variant.name !== "Standard" ? ` · ${variant.name}` : ""}` })));
  // With one murti in the shop, it's chosen and priced already.
  const only = variants.length === 1 ? variants[0] : null;
  useEffect(() => {
    if (open && only) setLines(current => current.length === 1 && !current[0].variantId ? [{ ...current[0], variantId: only.id, price: String(only.price) }] : current);
  }, [open, only]);
  function fillFromPaste() {
    const found = readCustomer(pasted);
    const names: Record<keyof Customer, string> = { name: "name", phone: "mobile", email: "email", address: "address", pincode: "PIN code" };
    const keys = (Object.keys(found) as (keyof Customer)[]).filter(key => found[key]);
    if (!keys.length) { setPasteNote("Couldn't find a name, mobile or address in that text. Type them below."); return; }
    setForm(current => ({ ...current, ...found }));
    const missing = (["name", "phone", "address", "pincode"] as const).filter(key => !found[key]);
    setPasteNote(`Filled in ${keys.map(key => names[key]).join(", ")}.${missing.length ? ` Check or add the ${missing.map(key => names[key]).join(", ")}.` : " Check them before saving."}`);
  }
  async function copyRequest() {
    try { await navigator.clipboard.writeText(DETAILS_REQUEST); setPasteNote("Copied. Send it to the customer on WhatsApp, then paste their reply here."); }
    catch { setPasteNote("Couldn't copy. Type: Name, Mobile, Address, PIN code."); }
  }
  const set = (change: Partial<typeof form>) => setForm(current => ({ ...current, ...change }));
  const setLine = (key: string, change: Partial<Line>) => setLines(current => current.map(line => line.key === key ? { ...line, ...change } : line));
  const total = lines.reduce((sum, line) => sum + (Number(line.price) || 0) * (Number(line.quantity) || 0), 0);
  function close() { setError(""); onClose(); }
  async function submit() {
    setError("");
    if (lines.some(line => !line.variantId)) { setError("Choose the murti for every line."); return; }
    setSaving(true);
    try {
      await sendJson("/api/admin/orders", "POST", { ...form, deliveryCost: form.deliveryCost === "" ? null : Number(form.deliveryCost), items: lines.map(line => ({ variantId: line.variantId, quantity: Number(line.quantity), price: Number(line.price) })) });
      setForm({ name: "", phone: "", email: "", address: "", pincode: "", date: today(), paymentMethod: "upi", deliveryCost: "", notes: "", takeFromStock: true });
      setLines([newLine()]); setPasted(""); setPasteNote("");
      onCreated();
    } catch (cause) { setError(errorText(cause, "The order wasn't saved.")); }
    finally { setSaving(false); }
  }
  return <ModalDrawer open={open} title="New WhatsApp order" onClose={close} wide>
    <form className="new-order" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <p className="muted">For orders taken on WhatsApp or the phone. It's saved as paid and shows in Orders and the Order sheet. The customer gets no email.</p>
      <fieldset className="editor-group"><legend>Paste from WhatsApp</legend>
        <label className="editor-field new-order-wide">Customer's message with their details<textarea rows={4} value={pasted} placeholder={"Asha Patil\n9876543210\n12 MG Road, Kothrud, Pune\n411038"} onChange={event => { setPasted(event.target.value); setPasteNote(""); }} /></label>
        <div className="new-order-paste-actions new-order-wide"><button className="primary" type="button" disabled={!pasted.trim()} onClick={fillFromPaste}>Fill in details</button><button className="text-button" type="button" onClick={() => void copyRequest()}>Copy the message that asks for details</button></div>
        {pasteNote && <p className="muted new-order-wide" role="status">{pasteNote}</p>}
      </fieldset>
      <fieldset className="editor-group"><legend>Customer</legend>
        <label className="editor-field">Customer name<input required value={form.name} maxLength={160} onChange={event => set({ name: event.target.value })} /></label>
        <label className="editor-field">Mobile number<input required inputMode="tel" value={form.phone} maxLength={16} onChange={event => set({ phone: event.target.value })} /></label>
        <label className="editor-field">Email (optional)<input type="email" value={form.email} maxLength={190} onChange={event => set({ email: event.target.value })} /></label>
        <label className="editor-field new-order-wide">Delivery address<textarea required rows={3} value={form.address} maxLength={500} onChange={event => set({ address: event.target.value })} /></label>
        <label className="editor-field">PIN code<input inputMode="numeric" value={form.pincode} maxLength={6} onChange={event => set({ pincode: event.target.value.replace(/\D/g, "") })} /></label>
        <label className="editor-field">Order date<input type="date" value={form.date} max={today()} onChange={event => set({ date: event.target.value })} /></label>
      </fieldset>
      <fieldset className="editor-group"><legend>Murtis</legend>
        {lines.map((line, index) => <div className="new-order-line" key={line.key}>
          <label className="editor-field">Murti {index + 1}<select value={line.variantId} onChange={event => { const chosen = variants.find(variant => variant.id === event.target.value); setLine(line.key, { variantId: event.target.value, price: line.price || String(chosen?.price ?? "") }); }}><option value="">Choose a murti</option>{variants.map(variant => <option key={variant.id} value={variant.id}>{variant.label} ({variant.stock} in stock)</option>)}</select></label>
          <label className="editor-field">Qty<input type="number" min="1" max="99" step="1" value={line.quantity} onChange={event => setLine(line.key, { quantity: event.target.value })} /></label>
          <label className="editor-field">Price each (₹)<input type="number" min="0" step="1" required value={line.price} onChange={event => setLine(line.key, { price: event.target.value })} /></label>
          <button className="text-button" type="button" disabled={lines.length === 1} onClick={() => setLines(current => current.filter(other => other.key !== line.key))}>Remove</button>
        </div>)}
        <button className="secondary" type="button" disabled={lines.length >= 20} onClick={() => setLines(current => [...current, newLine()])}>+ Add murti</button>
        <p className="new-order-total">Customer pays <b>₹{total.toLocaleString("en-IN")}</b></p>
        <label className="toggle-row"><input type="checkbox" checked={form.takeFromStock} onChange={event => set({ takeFromStock: event.target.checked })} /> Take these murtis from stock</label>
      </fieldset>
      <fieldset className="editor-group"><legend>Payment and delivery</legend>
        <label className="editor-field">Paid by<select value={form.paymentMethod} onChange={event => set({ paymentMethod: event.target.value })}>{MANUAL_METHODS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
        <label className="editor-field">Delivery cost you pay (₹, optional)<input type="number" min="0" step="1" value={form.deliveryCost} onChange={event => set({ deliveryCost: event.target.value })} /></label>
        <label className="editor-field new-order-wide">Notes (optional)<input value={form.notes} maxLength={500} onChange={event => set({ notes: event.target.value })} /></label>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="new-order-actions"><button className="secondary" type="button" onClick={close}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save order"}</button></div>
    </form>
  </ModalDrawer>;
}
