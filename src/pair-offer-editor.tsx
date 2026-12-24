import type { ReactNode } from "react";
import { TextField } from "./editor-fields";
import { SettingSwitch } from "./setting-switch";
import { TRUST_ICONS, type IconName } from "./site-content-types";

/** The "Buy 2" card on a product's page. Keep in step with src/lib/pair-offer.ts in the shop. */
export type PairOffer = { show: boolean; price: number; title: string; note: string; tag: string; line: string; icon: IconName };
export type PairOfferDraft = Omit<PairOffer, "price"> & { price: string };
const DEFAULTS: PairOffer = { show: false, price: 0, title: "Buy 2", note: "One + One", tag: "Save {amount}", line: "Buy one for yourself and one for a friend", icon: "gift" };

export const pairDraft = (saved?: Partial<PairOffer>): PairOfferDraft => { const offer = { ...DEFAULTS, ...saved }; return { ...offer, price: offer.price ? String(offer.price) : "" }; };
export const pairPayload = (draft: PairOfferDraft): PairOffer => ({ ...draft, price: Number(draft.price) || 0 });

// The same drawings the shop uses, so the preview matches the product page.
const DRAWINGS: Record<IconName, ReactNode> = {
  none: null,
  delivery: <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01" />,
  breakage: <><path d="M12 3 5 6v5.5c0 4.3 3 7.800 7 9.500 4-1.700 7-5.200 7-9.500V6z" /><path d="m9 12 2.200 2.200L15.500 10" /></>,
  secure: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3" /></>,
  photo: <><path d="M4 8h3l1.500-2h7L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  whatsapp: <><path d="M4 18.500 5.300 15A7.500 7.500 0 1 1 9 18.300z" /><path d="M9 11h.01M12 11h.01M15 11h.01" /></>,
  phone: <path d="M6.500 3.500h3l1.500 4-2 1.300a11 11 0 0 0 6.200 6.200l1.300-2 4 1.500v3a2 2 0 0 1-2.200 2A16.500 16.500 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z" />,
  support: <><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><path d="M4 14h3v5H5a1 1 0 0 1-1-1zM20 14h-3v5h2a1 1 0 0 0 1-1z" /><path d="M18.500 19c0 1.400-2 2.500-5 2.500" /></>,
  gift: <><rect x="3.5" y="9" width="17" height="11" rx="1.5" /><path d="M2.500 9h19V6h-19zM12 6v14M12 6C10.500 3 7 2.500 7 4.800 7 6 9.500 6 12 6Zm0 0c1.500-3 5-3.500 5-1.200C17 6 14.500 6 12 6Z" /></>,
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  star: <path d="m12 3.500 2.600 5.300 5.800.8-4.200 4.100 1 5.800L12 16.800l-5.200 2.700 1-5.800-4.200-4.100 5.800-.8z" />,
  heart: <path d="M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z" />,
};
const Drawing = ({ name, size = 20 }: { name: IconName; size?: number }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{DRAWINGS[name]}</svg>;
const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/** Price, words, icon and an on/off switch for the "Buy 2" card, with the card shown as shoppers see it. `price` is one piece's lowest visible price. */
export function PairOfferEditor({ value, onChange, price, image }: { value: PairOfferDraft; onChange: (next: PairOfferDraft) => void; price: number; image?: string }) {
  const set = (patch: Partial<PairOfferDraft>) => onChange({ ...value, ...patch });
  const two = price * 2, offer = Number(value.price) || 0, saving = offer > 0 ? two - offer : 0;
  const hint = !price ? "Enter the selling price first." : !offer ? `Two bought separately cost ${rupees(two)}.` : saving > 0 ? `Shoppers save ${rupees(saving)}.` : `Must be less than ${rupees(two)}.`;
  const tag = value.tag.replaceAll("{amount}", rupees(Math.max(0, saving)));
  return <div className="facts-editor pair-editor">
    <div className="accordion-editor-heading"><div><p className="overline">BUY 2 OFFER</p><h3>Two together at one price</h3><p>A card above the quantity on this product's page. Every two pieces of the same colour are charged at this price, in the bag and at payment.</p></div></div>
    <SettingSwitch label="Show the Buy 2 card" hint="Off: no card, and two pieces cost twice the selling price." checked={value.show} onChange={show => set({ show })} />
    {value.show && <>
      <div className="form-grid">
        <label className="editor-field">Price for two (₹)<input required type="number" min="1" max={two > 1 ? two - 1 : undefined} step="1" inputMode="numeric" value={value.price} onChange={event => set({ price: event.target.value })} /><small className={`field-hint${offer > 0 && saving <= 0 ? " pair-hint-wrong" : ""}`}>{hint}</small></label>
        <TextField label="Title" value={value.title} max={24} placeholder="Buy 2" onChange={title => set({ title })} />
        <TextField label="Small text under the title" value={value.note} max={30} onChange={note => set({ note })} hint="Leave empty to hide it." />
        <TextField label="Green tag" value={value.tag} max={24} onChange={next => set({ tag: next })} hint="{amount} becomes what they save. Leave empty to hide it." />
      </div>
      <TextField label="Line at the bottom" value={value.line} max={60} onChange={line => set({ line })} hint="Leave empty to hide it." />
      <div className="pair-icons" role="group" aria-label="Icon before the line"><span>Icon before the line</span><div>{TRUST_ICONS.map(([name, text]) => <button key={name} type="button" className={value.icon === name ? "selected" : ""} aria-label={text} aria-pressed={value.icon === name} title={text} onClick={() => set({ icon: name })}>{name === "none" ? "None" : <Drawing name={name} />}</button>)}</div></div>
      <div className="pair-preview-wrap"><span>Shoppers will see</span>
        <div className="pair-preview" data-testid="pair-preview">
          {tag && <span className="pair-preview-tag">{tag}</span>}
          <div className="pair-preview-main">{image && <span className="pair-preview-photos"><img src={image} alt="" /><img src={image} alt="" /></span>}<span className="pair-preview-name"><b>{value.title || "Buy 2"}</b>{value.note && <small>{value.note}</small>}</span><span className="pair-preview-price"><b>{rupees(offer)}</b><del>{rupees(two)}</del></span><i /></div>
          {value.line && <div className="pair-preview-line">{value.icon !== "none" && <Drawing name={value.icon} />}<span>{value.line}</span></div>}
        </div>
      </div>
    </>}
  </div>;
}
