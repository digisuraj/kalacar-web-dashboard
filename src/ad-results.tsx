import { useEffect, useState } from "react";
import { errorText, getJson, sendJson } from "./admin-api";
import { StatusChip } from "./dashboard-ui";

// Which ad brings visitors, bags and paid orders. Every ad's link carries its name; the shop does the counting.
// (Addresses and class names here avoid "ad-": ad blockers hide or stop those.)

type Ad = { code: string; name: string; campaign: string; path: string; spend: number | null; hidden: boolean; named: boolean; visitors: number; product: number; bag: number; checkout: number; whatsapp: number; orders: number; sales: number };
type Data = { ads: Ad[]; other: { orders: number; sales: number }; site: string };
export type AdProduct = { id: string; slug?: string; name: string };

const PERIODS = [{ days: 0, label: "All time" }, { days: 30, label: "Last 30 days" }, { days: 7, label: "Last 7 days" }, { days: 1, label: "Last 24 hours" }] as const;
/** Paste once in Meta Ads Manager; Meta fills in each ad's own name. */
export const META_PARAMETERS = "utm_source={{site_source_name}}&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}";
const ENOUGH_VISITORS = 100, ENOUGH_ORDERS = 5;
const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const percent = (part: number, whole: number) => whole ? `${((part / whole) * 100).toFixed(part / whole < 0.1 ? 1 : 0)}%` : "";

export function adLink(site: string, ad: Pick<Ad, "path" | "campaign" | "code">) {
  const params = new URLSearchParams({ utm_source: "instagram", utm_medium: "paid", ...(ad.campaign ? { utm_campaign: ad.campaign } : {}), utm_content: ad.code });
  return `${site}${ad.path}?${params}`;
}

/** The ad with the most orders per visitor, once at least two ads have enough visitors to compare. */
export function bestAd(ads: Ad[]) {
  const ready = ads.filter(ad => ad.named && ad.visitors >= ENOUGH_VISITORS);
  if (ready.length < 2) return "";
  const [first, second] = [...ready].sort((a, b) => b.orders / b.visitors - a.orders / a.visitors);
  return first.orders >= ENOUGH_ORDERS && first.orders / first.visitors > second.orders / second.visitors ? first.code : "";
}

export function AdResults({ products }: { products: AdProduct[] }) {
  const [data, setData] = useState<Data | null>(null);
  const [days, setDays] = useState<number>(0);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  useEffect(() => {
    let active = true;
    getJson<Data>(`/api/admin/campaigns?days=${days}`, "Ad results are unavailable right now.")
      .then(next => { if (active) { setData(next); setError(""); } })
      .catch(cause => { if (active) setError(errorText(cause, "Ad results are unavailable right now.")); });
    return () => { active = false; };
  }, [days, reload]);
  async function change(ad: Ad, edit: Partial<Pick<Ad, "spend" | "hidden">>) {
    const patch = (next: Partial<Ad>) => setData(current => current && { ...current, ads: current.ads.map(other => other.code === ad.code ? { ...other, ...next } : other) });
    patch(edit); setStatus("Saving…");
    try { await sendJson("/api/admin/campaigns", "PATCH", { code: ad.code, ...edit }); setStatus("Saved"); }
    catch (cause) { patch({ spend: ad.spend, hidden: ad.hidden }); setStatus(errorText(cause, "That didn't save.")); }
  }
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setStatus(`${what} copied`); }
    catch { setStatus("Could not copy. Select the text and copy it yourself."); }
  }
  const ads = (data?.ads ?? []).filter(ad => showHidden || !ad.hidden), hidden = (data?.ads ?? []).filter(ad => ad.hidden).length;
  const total = ads.reduce((sum, ad) => ({ visitors: sum.visitors + ad.visitors, bag: sum.bag + ad.bag, orders: sum.orders + ad.orders, sales: sum.sales + ad.sales }), { visitors: 0, bag: 0, orders: 0, sales: 0 });
  const best = bestAd(ads), allTime = days === 0;
  return <>
    <div className="page-heading"><div><p className="overline">MARKETING</p><h1>Ad results</h1><p className="muted">See which ad brings visitors, bags and paid orders. An order counts for the ad the customer clicked last, up to 7 days before.</p></div></div>
    <section className="panel sheet-toolbar">
      <label className="editor-field">Period<select value={days} onChange={event => setDays(Number(event.target.value))}>{PERIODS.map(item => <option key={item.days} value={item.days}>{item.label}</option>)}</select></label>
      <div className="sheet-buttons"><button className="secondary" type="button" onClick={() => setReload(n => n + 1)}>Refresh</button>{hidden > 0 && <button className="secondary" type="button" aria-pressed={showHidden} onClick={() => setShowHidden(!showHidden)}>{showHidden ? "Hide hidden ads" : `Show hidden ads (${hidden})`}</button>}</div>
    </section>
    <section className="sheet-totals" aria-label="Totals from ads">
      <div><span>Visitors from ads</span><b>{total.visitors.toLocaleString("en-IN")}</b></div><div><span>Added to bag</span><b>{total.bag.toLocaleString("en-IN")}</b></div><div><span>Orders from ads</span><b>{total.orders}</b></div><div><span>Orders without an ad</span><b>{data?.other.orders ?? 0}</b></div><div className="sheet-profit"><span>Sales from ads</span><b>{rupees(total.sales)}</b></div>
    </section>
    <p className="sheet-status" role="status" aria-live="polite">{status}</p>
    <section className="panel sheet-panel" aria-label="Results per ad">{error ? <p className="empty-orders" role="alert">{error}</p> : !data ? <p className="empty-orders">Loading ad results…</p> : !ads.length ? <p className="empty-orders">No visitors from ads {allTime ? "yet. Add names to your ads below" : "in this period"}.</p> :
      <div className="sheet-wrap"><table className="order-sheet promo-table">
        <thead><tr><th>Ad</th><th>Visitors</th><th>Saw a murti</th><th>Added to bag</th><th>Checkout</th><th>WhatsApp</th><th>Paid orders</th><th>Sales</th>{allTime && <><th>Money spent (₹)<small>type it from Meta</small></th><th>Cost per order</th><th>Sales per ₹1 spent</th></>}<th>Link</th></tr></thead>
        <tbody>{ads.map(ad => <tr key={ad.code} className={ad.hidden ? "promo-hidden" : undefined}>
          <td className="promo-name"><b>{ad.name}</b>{ad.campaign && <small>{ad.campaign}</small>}{best === ad.code ? <StatusChip tone="success">Best so far</StatusChip> : ad.named && ad.visitors < ENOUGH_VISITORS && <small>Too early to judge</small>}</td>
          <td className="sheet-num sheet-strong">{ad.visitors.toLocaleString("en-IN")}</td>
          {[ad.product, ad.bag, ad.checkout, ad.whatsapp].map((count, index) => <td className="sheet-num" key={index}>{count}<small>{percent(count, ad.visitors)}</small></td>)}
          <td className="sheet-num sheet-strong">{ad.orders}<small>{percent(ad.orders, ad.visitors)}</small></td>
          <td className="sheet-num">{rupees(ad.sales)}</td>
          {allTime && <><td><SpendCell key={ad.spend} ad={ad} onSave={spend => change(ad, { spend })} /></td><td className="sheet-num">{ad.spend && ad.orders ? rupees(ad.spend / ad.orders) : "—"}</td><td className="sheet-num">{ad.spend ? `₹${(ad.sales / ad.spend).toFixed(2)}` : "—"}</td></>}
          <td className="promo-actions">{ad.named && data && <button className="text-button" type="button" aria-label={`Copy link, ${ad.name}`} onClick={() => void copy(adLink(data.site, ad), "Link")}>Copy link</button>}<button className="text-button" type="button" aria-label={`${ad.hidden ? "Show" : "Hide"} ${ad.name}`} onClick={() => void change(ad, { hidden: !ad.hidden })}>{ad.hidden ? "Show" : "Hide"}</button></td>
        </tr>)}</tbody>
      </table></div>}
    </section>
    <p className="muted promo-note">Percentages are out of that ad's visitors. Judge an ad after about {ENOUGH_VISITORS} visitors; before that, one order can change everything.</p>
    <section className="panel settings-card" aria-labelledby="meta-setup-title">
      <div className="panel-head"><div><p className="overline">ADS MADE IN META ADS MANAGER</p><h2 id="meta-setup-title">Paste this once in each ad</h2></div></div>
      <p className="muted">In Ads Manager open the ad, go to Tracking → URL parameters, and paste this line. Meta fills in the ad's name by itself, and the ad appears in the table after its first visitor. Give every ad a different name before you publish it: Meta keeps using the first name.</p>
      <div className="promo-copy"><code>{META_PARAMETERS}</code><button className="secondary" type="button" onClick={() => void copy(META_PARAMETERS, "Line")}>Copy line</button></div>
    </section>
    {data && <NewLink site={data.site} products={products} onCopy={copy} onSaved={() => setReload(n => n + 1)} />}
  </>;
}

/** Saves when you leave the cell. Keyed by the saved value, so a reload resets the draft. */
function SpendCell({ ad, onSave }: { ad: Ad; onSave: (spend: number | null) => Promise<void> }) {
  const saved = ad.spend === null ? "" : String(ad.spend);
  const [draft, setDraft] = useState(saved);
  return <input className="sheet-input sheet-money" type="number" min="0" step="1" inputMode="numeric" placeholder="add" aria-label={`Money spent, ${ad.name}`} value={draft} onChange={event => setDraft(event.target.value)} onBlur={() => { if (draft.trim() !== saved) void onSave(draft.trim() ? Number(draft) : null); }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />;
}

/** A link for boosted posts, stories, the bio or an influencer, where Meta's URL parameters aren't available. */
function NewLink({ site, products, onCopy, onSaved }: { site: string; products: AdProduct[]; onCopy: (text: string, what: string) => Promise<void>; onSaved: () => void }) {
  const [name, setName] = useState("");
  const [campaign, setCampaign] = useState("");
  const [path, setPath] = useState("/");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  async function save() {
    setBusy(true); setError(""); setLink("");
    try {
      const { code } = await sendJson<{ code: string }>("/api/admin/campaigns", "POST", { name, campaign, path });
      setLink(adLink(site, { code, campaign: campaign.trim(), path })); setName(""); onSaved();
    } catch (cause) { setError(errorText(cause, "The link wasn't made.")); }
    finally { setBusy(false); }
  }
  return <section className="panel settings-card" aria-labelledby="new-link-title">
    <div className="panel-head"><div><p className="overline">BOOSTED POSTS, STORIES, BIO, INFLUENCERS</p><h2 id="new-link-title">Make a link</h2></div></div>
    <p className="muted">Use a different link for every ad or post you want to compare, and put it as that ad's website link.</p>
    <form className="promo-form" onSubmit={event => { event.preventDefault(); void save(); }}>
      <label className="editor-field">Ad name<input value={name} maxLength={80} placeholder="Krishna reel 1" onChange={event => { setName(event.target.value); setError(""); }} /></label>
      <label className="editor-field">Campaign (optional)<input value={campaign} maxLength={80} placeholder="New year" onChange={event => setCampaign(event.target.value)} /></label>
      <label className="editor-field">Opens<select value={path} onChange={event => setPath(event.target.value)}><option value="/">Home page</option>{products.map(product => <option key={product.id} value={`/products/${product.slug || product.id}`}>{product.name}</option>)}</select></label>
      <button className="primary" type="submit" disabled={busy || !name.trim()}>{busy ? "Making…" : "Make link"}</button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    {link && <div className="promo-copy"><code>{link}</code><button className="secondary" type="button" onClick={() => void onCopy(link, "Link")}>Copy new link</button></div>}
  </section>;
}
