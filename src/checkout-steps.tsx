import { StatusChip } from "./dashboard-ui";

// How far people get on the way to paying. The shop sends step names only, never what was typed.
export type Journey = { id: string; app: string; device: string; startedAt: string; lastAt: string; steps: { step: string; detail: string; at: string }[]; reached: string[]; stoppedAt: string };
export type StepSummary = { since: string | null; counts: { step: string; people: number }[]; apps: { app: string; checkout: number; pay: number; paid: number }[]; problems: { kind: string; text: string; people: number }[] };

const STEP: Record<string, string> = {
  product: "Saw the murti's page", bag: "Put it in the bag", checkout: "Opened checkout", name: "Typed their name", phone: "Typed their mobile number", pin: "Typed the PIN code",
  address: "Typed the address", email: "Typed their email", pay: "Pressed Pay", window: "Payment window opened", paid: "Paid",
  missing: "Pressed Pay with a box empty or wrong", error: "Saw an error", failed: "Payment failed", closed: "Closed the payment window", retry: "Pressed Retry payment", coupon: "Used a coupon",
  location: "Used “current location”", signin: "Went to sign in", whatsapp: "Tapped WhatsApp", back: "Pressed Back",
};
/** Where a visit stopped, as the step that didn't happen. */
const STOPPED: Record<string, string> = {
  bag: "before putting it in the bag", checkout: "before checkout", name: "at the name box", phone: "at the mobile number box", pin: "at the PIN code box", address: "at the address box", email: "at the email box",
  pay: "form filled, didn't press Pay", window: "pressed Pay, payment window didn't open", paid: "at the payment window",
};
const PROBLEM: Record<string, string> = { missing: "Box empty or wrong", error: "Error shown", failed: "Payment failed", closed: "Closed the payment window" };
const TROUBLE = new Set(["missing", "error", "failed", "closed", "back"]);
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const people = (count: number) => `${count} ${count === 1 ? "person" : "people"}`;

export function StepsPanel({ summary, dates }: { summary: StepSummary; dates: string }) {
  const most = Math.max(1, ...summary.counts.map(item => item.people)), empty = summary.counts.every(item => !item.people);
  // The biggest loss from checkout onwards: the place worth fixing first.
  const losses = summary.counts.map((item, index) => index ? Math.max(0, summary.counts[index - 1]!.people - item.people) : 0);
  const from = summary.counts.findIndex(item => item.step === "checkout") + 1, worst = Math.max(0, ...losses.slice(from));
  return <section className="panel settings-card" aria-labelledby="steps-title">
    <div className="panel-head"><div><p className="overline">STEP BY STEP</p><h2 id="steps-title">How far people get</h2></div><StatusChip tone="neutral">{dates}</StatusChip></div>
    {empty ? <p className="muted">No visits counted in these dates.{summary.since ? ` Counting started on ${day(summary.since)}.` : " Counting has just started."}</p> : <>
      <ol className="step-bars">{summary.counts.map((item, index) => { const lost = losses[index]!, big = worst > 0 && index >= from && lost === worst; return <li key={item.step}>
        <span>{STEP[item.step] ?? item.step}</span><span className="reason-bar" aria-hidden="true"><i className={item.step === "paid" ? "paid" : ""} style={{ width: `${(item.people / most) * 100}%` }} /></span><b>{item.people}</b>
        <small className={big ? "step-lost big" : "step-lost"}>{lost ? `${lost} left before this` : ""}</small></li>; })}</ol>
      {summary.apps.length > 0 && <><h3 className="reason-notes-title">Where the shop was opened</h3>
        <div className="step-table"><table><thead><tr><th>Opened in</th><th>Checkout</th><th>Pressed Pay</th><th>Paid</th></tr></thead><tbody>{summary.apps.map(item => <tr key={item.app}><th scope="row">{item.app}</th><td>{item.checkout}</td><td>{item.pay}</td><td>{item.paid}</td></tr>)}</tbody></table></div></>}
      {summary.problems.length > 0 && <><h3 className="reason-notes-title">What went wrong</h3>
        <ul className="step-problems">{summary.problems.map(item => <li key={`${item.kind}-${item.text}`}><StatusChip tone={item.kind === "failed" || item.kind === "error" ? "danger" : "warning"}>{PROBLEM[item.kind] ?? item.kind}</StatusChip><span>{item.text}</span><b>{people(item.people)}</b></li>)}</ul></>}
      {summary.since && <p className="muted steps-since">Steps are counted from {day(summary.since)}. People who came before that are not in these numbers.</p>}
    </>}
  </section>;
}

/** One visit: where it stopped, what it was opened in, and every step with its time. */
export function JourneyDetails({ journey, paid = false }: { journey: Journey; paid?: boolean }) {
  return <div className="journey">
    <p className="journey-stop">{paid || !journey.stoppedAt ? <b className="journey-paid">Paid</b> : <>Stopped: <b>{STOPPED[journey.stoppedAt] ?? journey.stoppedAt}</b></>}<span> · {journey.app} on {journey.device}</span></p>
    <details><summary>See every step ({journey.steps.length})</summary>
      <ol>{journey.steps.map((item, index) => <li key={index} className={item.step === "paid" ? "good" : TROUBLE.has(item.step) ? "bad" : ""}><time dateTime={item.at}>{clock(item.at)}</time><span>{STEP[item.step] ?? item.step}{item.detail && <em>: {item.detail}</em>}</span></li>)}</ol>
    </details>
  </div>;
}
