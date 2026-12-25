import { useEffect, useMemo, useState } from "react";
import { errorText, getJson, sendJson } from "./admin-api";
import { JourneyDetails, StepsPanel, type Journey, type StepSummary } from "./checkout-steps";
import { indiaToday, isDay, PERIODS, periodRange, showDay, type DateRange, type PeriodKey } from "./date-range";
import { StatusChip } from "./dashboard-ui";
import { MessageButtons, useMessageConfig } from "./messages";

type Line = { name: string; colour: string; quantity: number; price: number };
type Lead = { id: string; name: string; phone: string; email: string; pincode: string; items: Line[]; total: number; contacted: boolean; createdAt: string; updatedAt: string; outcome: "paid" | "unpaid" | "none"; orderId: string | null; journey?: Journey | null };
type Feedback = { id: number; leadId: string | null; reasons: string[]; other: string; source: string; createdAt: string };
type Data = { leads: Lead[]; feedback: Feedback[]; reasons: { key: string; label: string }[]; steps?: StepSummary | null; unnamed?: Journey[] };
type Filter = "none" | "unpaid" | "paid" | "all" | "unnamed";

const FILTERS: { key: Filter; label: string }[] = [{ key: "none", label: "Left before paying" }, { key: "unpaid", label: "Order not paid" }, { key: "paid", label: "Paid later" }, { key: "all", label: "All" }, { key: "unnamed", label: "No name given" }];
const OUTCOME: Record<Lead["outcome"], { label: string; tone: "warning" | "danger" | "success" }> = { none: { label: "Left before paying", tone: "warning" }, unpaid: { label: "Order not paid", tone: "danger" }, paid: { label: "Paid", tone: "success" } };
const SOURCE: Record<string, string> = { payment: "closed the payment window", back: "pressed Back", mouse: "moved to leave the page" };
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
const PAGE = 50;
const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

/**
 * Shoppers who typed a name and mobile number at checkout in the chosen dates, matched to any order from the same number,
 * with a ready WhatsApp message for those who didn't pay. Above them, how far people get and why they said they left.
 */
export function CheckoutsSection({ onOpenOrder }: { onOpenOrder: (id: string) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("none");
  const [period, setPeriod] = useState<PeriodKey>("days30");
  // The dates in the boxes. They change with the period, and typing in them chooses "Choose dates".
  const [range, setRange] = useState<DateRange>(() => periodRange("days30", indiaToday()));
  const [loading, setLoading] = useState(true);
  const [shown, setShown] = useState(PAGE);
  const today = indiaToday(), valid = isDay(range.from) && isDay(range.to) && range.from <= range.to;
  const { config, error: configError } = useMessageConfig();
  useEffect(() => {
    if (!valid) return;
    let active = true;
    setLoading(true);
    getJson<Data>(`/api/admin/checkout-leads?from=${range.from}&to=${range.to}`, "Checkouts are unavailable right now.").then(next => { if (active) { setData(next); setError(""); setShown(PAGE); } }).catch(cause => { if (active) setError(errorText(cause, "Checkouts are unavailable right now.")); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [range.from, range.to, valid]);
  function choosePeriod(next: PeriodKey) { setPeriod(next); if (next !== "custom") setRange(periodRange(next, today)); }
  function chooseDay(change: Partial<DateRange>) { setPeriod("custom"); setRange(current => ({ ...current, ...change })); }
  const dates = !valid ? "" : range.from === range.to ? showDay(range.from) : `${showDay(range.from)} to ${showDay(range.to)}`;
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const answer of data?.feedback ?? []) for (const reason of answer.reasons) result.set(reason, (result.get(reason) ?? 0) + 1);
    return result;
  }, [data]);
  // Ticks at once; goes back if the save fails.
  async function toggle(lead: Lead) {
    const mark = (contacted: boolean) => setData(current => current && { ...current, leads: current.leads.map(other => other.id === lead.id ? { ...other, contacted } : other) });
    mark(!lead.contacted);
    try { await sendJson(`/api/admin/checkout-leads/${lead.id}`, "PATCH", { contacted: !lead.contacted }); }
    catch (cause) { mark(lead.contacted); setError(errorText(cause, "Could not save.")); }
  }
  const leads = (data?.leads ?? []).filter(lead => filter === "all" || lead.outcome === filter);
  const unnamed = data?.unnamed ?? [], listed = filter === "unnamed" ? unnamed.length : leads.length;
  // What a person ticked in "Before you go", shown with their own checkout too.
  const label = (key: string) => data?.reasons.find(reason => reason.key === key)?.label ?? key;
  const said = (id: string) => (data?.feedback ?? []).filter(answer => answer.leadId === id).flatMap(answer => [...answer.reasons.map(label), ...(answer.other ? [`“${answer.other}”`] : [])]);
  const answers = data?.feedback.length ?? 0;
  const most = Math.max(1, ...counts.values());
  return <>
    <div className="page-heading"><div><p className="overline">FOLLOW UP</p><h1>Checkouts</h1><p className="muted">People who typed their name and mobile number at checkout. Message the ones who didn't pay: a short, friendly WhatsApp often brings the order back.</p></div></div>
    <section className="panel sheet-toolbar checkout-dates" aria-label="Dates">
      <label className="editor-field">Period<select value={period} onChange={event => choosePeriod(event.target.value as PeriodKey)}>{PERIODS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
      <label className="editor-field">Start date<input type="date" value={range.from} max={range.to || today} onChange={event => chooseDay({ from: event.target.value })} /></label>
      <label className="editor-field">End date<input type="date" value={range.to} min={range.from || undefined} max={today} onChange={event => chooseDay({ to: event.target.value })} /></label>
      <p className="muted" role="status">{!valid ? "Choose a start date that is not after the end date." : loading ? "Loading…" : `Everything on this page is for ${dates}.`}</p>
    </section>
    {error && <p className="order-detail-error" role="alert">{error}</p>}
    {data?.steps && <StepsPanel summary={data.steps} dates={dates} />}
    <section className="panel settings-card" aria-labelledby="leave-reasons-title">
      <div className="panel-head"><div><p className="overline">LEAVING SURVEY</p><h2 id="leave-reasons-title">Why people left checkout</h2></div><StatusChip tone="neutral">{answers} answer{answers === 1 ? "" : "s"}</StatusChip></div>
      {!data ? !error && <p className="muted">Loading…</p> : !answers ? <p className="muted">No answers in these dates. The question appears when someone presses Back at checkout, at most once in 24 hours.</p> : <>
        <ul className="reason-bars">{data.reasons.map(reason => { const count = counts.get(reason.key) ?? 0; return <li key={reason.key}><span>{reason.label}</span><span className="reason-bar" aria-hidden="true"><i style={{ width: `${(count / most) * 100}%` }} /></span><b>{count}</b></li>; })}</ul>
        {data.feedback.some(answer => answer.other) && <><h3 className="reason-notes-title">In their words</h3><ul className="reason-notes">{data.feedback.filter(answer => answer.other).slice(0, 20).map(answer => <li key={answer.id}>“{answer.other}”<small>{when(answer.createdAt)}{SOURCE[answer.source] ? ` · ${SOURCE[answer.source]}` : ""}</small></li>)}</ul></>}
      </>}
    </section>
    <section className="panel order-filters" role="group" aria-label="Show checkouts">{FILTERS.map(item => <button key={item.key} type="button" className={filter === item.key ? "order-filter selected" : "order-filter"} aria-pressed={filter === item.key} onClick={() => { setFilter(item.key); setShown(PAGE); }}>{item.label}<span>{data ? item.key === "unnamed" ? unnamed.length : data.leads.filter(lead => item.key === "all" || lead.outcome === item.key).length : "—"}</span></button>)}</section>
    <section className="panel editor-list">{!data ? !error && <p className="empty-orders">Loading checkouts…</p> : filter === "unnamed" ? !unnamed.length ? <p className="empty-orders">Nothing here.</p> : unnamed.slice(0, shown).map(visit => <article className="editor-list-row checkout-lead" key={visit.id}>
      <div><div className="checkout-lead-head"><b>No name given</b></div><small>{when(visit.lastAt)}</small><JourneyDetails journey={visit} /></div>
    </article>) : !leads.length ? <p className="empty-orders">Nothing here.</p> : leads.slice(0, shown).map(lead => <article className={lead.contacted ? "editor-list-row handled checkout-lead" : "editor-list-row checkout-lead"} key={lead.id}>
      <div>
        <div className="checkout-lead-head"><b>{lead.name}</b><StatusChip tone={OUTCOME[lead.outcome].tone}>{OUTCOME[lead.outcome].label}</StatusChip></div>
        <small>{when(lead.updatedAt)} · <a href={`tel:+91${lead.phone}`}>+91 {lead.phone}</a>{lead.email && <> · <a href={`mailto:${lead.email}`}>{lead.email}</a></>}{lead.pincode && ` · PIN ${lead.pincode}`}</small>
        <p className="checkout-lead-items">{lead.items.map(line => `${line.name}${line.colour && line.colour !== "Standard" ? ` (${line.colour})` : ""} × ${line.quantity}`).join(", ")} · <b>{rupees(lead.total)}</b></p>
        {lead.journey && <JourneyDetails journey={lead.journey} paid={lead.outcome === "paid"} />}
        {said(lead.id).length > 0 && <p className="checkout-lead-said">Why they left: <b>{said(lead.id).join(", ")}</b></p>}
        {lead.orderId && <button type="button" className="text-button" onClick={() => onOpenOrder(lead.orderId!)}>Open the order</button>}
        {lead.outcome !== "paid" && <MessageButtons order={{ id: lead.id, customer: lead.name, phone: lead.phone, email: lead.email, total: lead.total, items: lead.items.map(line => ({ name: line.name, variant: line.colour, quantity: line.quantity })) }} status="abandoned" unsaved={false} config={config} configError={configError} showCopy />}
      </div>
      <label className="address-check"><input type="checkbox" checked={lead.contacted} onChange={() => void toggle(lead)} />Contacted</label>
    </article>)}
      {data && listed > shown && <button type="button" className="secondary show-more" onClick={() => setShown(shown + PAGE)}>Show more ({listed - shown} left)</button>}</section>
  </>;
}
