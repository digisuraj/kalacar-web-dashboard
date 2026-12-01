import { useState } from "react";
import { errorText, sendJson } from "./admin-api";
import { ModalDrawer } from "./dashboard-ui";
import { MANUAL_METHODS, type SheetProduct } from "./order-sheet";

type Line = { key: string; variantId: string; quantity: string; price: string };
const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const newLine = (): Line => ({ key: crypto.randomUUID(), variantId: "", quantity: "1", price: "" });

/** An order taken on WhatsApp or the phone. It's saved as paid, with the owner's own prices. */
export function NewOrder({ open, products, onClose, onCreated }: { open: boolean; products: SheetProduct[]; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", pincode: "", date: today(), paymentMethod: "upi", deliveryCost: "", notes: "", takeFromStock: true });
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const variants = products.flatMap(product => product.variants.filter(variant => variant.active).map(variant => ({ ...variant, label: `${product.name}${variant.name !== "Standard" ? ` · ${variant.name}` : ""}` })));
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
      setLines([newLine()]);
      onCreated();
    } catch (cause) { setError(errorText(cause, "The order wasn't saved.")); }
    finally { setSaving(false); }
  }
  return <ModalDrawer open={open} title="New WhatsApp order" onClose={close} wide>
    <form className="new-order" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <p className="muted">For orders taken on WhatsApp or the phone. It's saved as paid and shows in Orders and the Order sheet. The customer gets no email.</p>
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
