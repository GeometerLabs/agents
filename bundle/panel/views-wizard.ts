// Classic 5-step onboarding wizard (Welcome -> Terms -> Choose -> Connect -> Finish),
// zero-JS scrollable combined Terms with Save/Print + signed acceptance, Live Activation
// feedback banner ("Live now" vs "Activation queued"), and First Real Test Check page.
// 100% zero JavaScript, zero inline styles, strict CSP, HTML-escaped by default.
import { html, raw } from "./html.ts";
import type { Raw } from "./html.ts";
import { csrf, layout, when } from "./views.ts";
import type { Ctx } from "./views.ts";
import type { TermsAcceptanceRecord, TermsDocument } from "./terms.ts";

export type WizardStep = 1 | 2 | 3 | 4 | 5;

const WIZARD_LABELS: readonly { n: WizardStep; label: string }[] = [
  { n: 1, label: "Welcome" },
  { n: 2, label: "Terms" },
  { n: 3, label: "Choose" },
  { n: 4, label: "Connect" },
  { n: 5, label: "Finish" },
];

/** Classic 5-step progress bar rendered across onboarding views (zero-JS). */
export function wizardBar(current: WizardStep): Raw {
  return html`<ol class="wizard-steps" aria-label="Setup step ${current} of 5">${WIZARD_LABELS.map((s) => {
    const cls = s.n < current ? "done" : s.n === current ? "now" : "todo";
    const mark = s.n < current ? "✓ " : `${s.n}. `;
    return html`<li class="${cls}" ${s.n === current ? raw('aria-current="step"') : ""}>${mark}${s.label}</li>`;
  })}</ol>`;
}

/** Render plain markdown terms text cleanly into escaped HTML blocks (headings, lists, horizontal rules, paragraphs). */
export function renderTermsHtml(markdown: string): Raw {
  const blocks = markdown.trim().split(/\n{2,}/u);
  const parts: Raw[] = [];
  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    if (trimmed === "---") {
      parts.push(html`<hr>`);
      continue;
    }
    if (trimmed.startsWith("# ")) {
      parts.push(html`<h2>${trimmed.slice(2).trim()}</h2>`);
      continue;
    }
    if (trimmed.startsWith("## ")) {
      parts.push(html`<h3>${trimmed.slice(3).trim()}</h3>`);
      continue;
    }
    const lines = trimmed.split("\n");
    if (lines[0].startsWith("- ")) {
      const items: string[] = [];
      for (const line of lines) {
        if (line.startsWith("- ")) items.push(line.slice(2).trim());
        else if (items.length > 0) items[items.length - 1] += ` ${line.trim()}`;
      }
      parts.push(html`<ul>${items.map((item) => html`<li>${item}</li>`)}</ul>`);
      continue;
    }
    const paragraph = lines.map((l) => l.trim()).join(" ");
    parts.push(html`<p>${paragraph}</p>`);
  }
  return html`${parts}`;
}

/** Step 1: Welcome — what Geometer Agents does and what it never does (honest limits). */
export function welcomePage(c: Ctx, o: { next?: string; termsUpdated?: boolean } = {}): string {
  const nextQuery = o.next && o.next !== "/setup" ? `?next=${encodeURIComponent(o.next)}` : "";
  return layout(c, "Welcome · Setup", html`${wizardBar(1)}
<h1>Welcome to Geometer Agents</h1>
<p class="big">Set up your shop's booking, order, or fee agent in five clear steps.</p>
${o.termsUpdated ? html`<div class="notice warn" role="status">The software and product terms have been updated. Please review and accept the current terms before creating or saving a shop. Emergency stops, refunds, and cancellations remain open at all times.</div>` : ""}
<h2>What Geometer Agents does</h2>
<ul class="plain">
  <li><span class="mark">✓</span><span>Answers customers on your shop's web page with UPI immediately, with WhatsApp available as an optional second step.</span></li>
  <li><span class="mark">✓</span><span>Checks every money and booking action through Guard against your prices, deposits, refund limits, and opening hours before it happens.</span></li>
  <li><span class="mark">✓</span><span>Holds anything above your limits for the shop owner's approval and keeps signed records, certificates, and monthly reports.</span></li>
</ul>
<h2>What it never does (honest limits)</h2>
<ul class="plain">
  <li class="info"><span class="mark">·</span><span>Never receives or holds money belonging to a shop or its customers — payments go straight to the shop's own UPI ID or payment provider.</span></li>
  <li class="info"><span class="mark">·</span><span>Never promises every AI reply is right — AI can misread a message, which is why Guard enforces hard limits and the owner can press Stop at any time.</span></li>
  <li class="info"><span class="mark">·</span><span>Never blocks emergency stops, refunds, cancellations, or exporting your own records.</span></li>
</ul>
<p class="mt"><a class="btn primary wide" href="/terms${nextQuery}">Continue to Terms</a></p>`);
}

export interface SoftwareTermsView {
  doc: TermsDocument;
  acceptedName: string;
  latest?: TermsAcceptanceRecord;
  updatedNotice?: boolean;
  problems?: string[];
  next?: string;
}

/** Step 2: Terms — scrollable combined terms, Save/Print link, Your Name input, and agree checkbox (no forced scroll-to-bottom). */
export function softwareTermsPage(c: Ctx, v: SoftwareTermsView): string {
  const acceptedCurrent = Boolean(v.latest && v.latest.terms_sha256 === v.doc.sha256);
  const next = v.next || "/setup";
  return layout(c, "Terms · Setup", html`${wizardBar(2)}
<h1>Geometer software &amp; product terms</h1>
<p class="note">Version: <code>${v.doc.version}</code> · SHA-256: <code>${v.doc.sha256.slice(0, 16)}…</code></p>
${v.updatedNotice ? html`<div class="notice warn" role="status">The terms text has changed since your last acceptance. Please review and accept this version before creating or saving a shop.</div>` : ""}
${v.problems && v.problems.length > 0 ? html`<div class="errors" role="alert"><b>Please check before continuing</b><ul>${v.problems.map((p) => html`<li>${p}</li>`)}</ul></div>` : ""}
${acceptedCurrent && v.latest ? html`<div class="notice" role="status">Accepted by <b>${v.latest.accepted_by}</b> on ${when(v.latest.accepted_at, c.lang)} (version <code>${v.latest.terms_version}</code>). <a href="${next}">Continue to Step 3: Choose</a></div>` : ""}
<p><a class="btn" href="/terms/download">Save / Print terms</a></p>
<div class="terms-box" tabindex="0" role="region" aria-label="Geometer software and product terms">${renderTermsHtml(v.doc.text)}</div>
<form method="post" action="/terms/accept" autocomplete="off" class="mt">${csrf(c)}
  <input type="hidden" name="next" value="${next}">
  <label class="field"><span>Your Name</span><input name="acceptedBy" value="${v.acceptedName}" maxlength="120" required></label>
  <fieldset class="field"><legend>Agreement</legend>
    <label class="choice"><input type="checkbox" name="agree" value="yes" required><span>I have read and agree to these terms<small>Your acceptance is recorded with the version, SHA-256 digest, date, and an Ed25519 signature in the panel's ledger.</small></span></label>
  </fieldset>
  <button class="btn primary wide" type="submit">Agree and continue</button>
</form>
<p class="mt"><a class="btn" href="/setup/welcome">Back to Welcome</a></p>`);
}

export interface ActivationView {
  state: "live" | "queued";
  shopId: string;
  shopName: string;
  shopUrl: string;
  qrUrl: string;
  firstCheckUrl: string;
  refreshUrl: string;
  limitsProven: number;
  limitsTotal: number;
  handHeld?: number;
  handTotal?: number;
  certificateUrl?: string;
  certificateCode?: string;
  nextCheck: string;
  checkedAt?: string;
}

/** Explicit live activation status banner shown on Step 5 / Go-Live after pressing "Ready to go live". */
export function activationBanner(c: Ctx, v: ActivationView): Raw {
  if (v.state === "live") {
    return html`<div class="notice activation-banner live" role="status">
  <p class="big"><b>Live now — your shop page &amp; QR are active</b></p>
  <ul class="plain">
    <li><span class="mark">✓</span><span><b>Shop URL:</b> <a href="${v.shopUrl}">${v.shopUrl}</a></span></li>
    <li><span class="mark">✓</span><span><b>Verified limits:</b> ${v.limitsProven} of ${v.limitsTotal} limits verified on live Guard</span></li>
    ${v.handTotal ? html`<li><span class="mark">✓</span><span><b>Signed check summary:</b> ${v.handHeld ?? 0} of ${v.handTotal} situations held${v.certificateCode ? html` · verification code <code>${v.certificateCode}</code>` : ""}</span></li>` : ""}
  </ul>
  <p class="mt"><a class="btn primary" href="${v.firstCheckUrl}">Run first customer check</a> <a class="btn" href="${v.qrUrl}">Counter QR code</a> ${v.certificateUrl ? html`<a class="btn" href="${v.certificateUrl}">${c.w.setup.checks.certificate}</a>` : ""}</p>
</div>`;
  }
  return html`<div class="notice warn activation-banner queued" role="status">
  <p class="big"><b>Activation queued — deployer applying limits</b></p>
  <p>Your go-live certificate is written. The deployer is switching the shop on and verifying Guard limits.</p>
  <p><b>Next check:</b> ${v.nextCheck}</p>
  <p class="note">This page refreshes automatically every 15 seconds while activation finishes (zero JavaScript).</p>
  <p class="mt"><a class="btn primary" href="${v.refreshUrl}">Refresh status</a> <a class="btn" href="${v.firstCheckUrl}">Check activation details</a> ${v.certificateUrl ? html`<a class="btn" href="${v.certificateUrl}">${c.w.setup.checks.certificate}</a>` : ""}</p>
</div>`;
}

export interface FirstCheckView {
  activation: ActivationView;
  qrSvg?: string;
  runtimeStatus: "ready" | "not-ready" | "unreachable" | "not-configured";
  deployState: string;
  deployAt?: string;
  certificateDigest?: string;
  certificateSigned?: boolean;
}

/** Step 5 Finish — First Real Test Check page showing live shop URL, counter QR, verified limits count, and signed check summary. */
export function firstCheckPage(c: Ctx, v: FirstCheckView): string {
  const a = v.activation;
  const runtimeLabel =
    v.runtimeStatus === "ready" ? "Shop runtime /readyz answered ready"
    : v.runtimeStatus === "not-ready" ? "Shop runtime is starting (/readyz not ready yet)"
    : v.runtimeStatus === "unreachable" ? "Shop runtime did not answer yet (deployer starting container)"
    : "Runtime probe not configured on this panel (checked via deployer status file)";
  return layout(
    c,
    `First customer check · ${a.shopName}`,
    html`${wizardBar(5)}
<h1>First real test check</h1>
<p class="big">${a.shopName}</p>
${activationBanner(c, a)}
<h2>Live verification summary</h2>
<ul class="checks">
  <li class="${a.state === "live" ? "" : "wait"}"><span class="mark">${a.state === "live" ? "✓" : "…"}</span><span><b>Deployer state</b><br>${v.deployState}${v.deployAt ? ` (${when(v.deployAt, c.lang)})` : ""}</span></li>
  <li class="${a.limitsTotal > 0 && a.limitsProven >= a.limitsTotal ? "" : "wait"}"><span class="mark">${a.limitsTotal > 0 && a.limitsProven >= a.limitsTotal ? "✓" : "…"}</span><span><b>Verified Guard limits</b><br>${a.limitsProven} of ${a.limitsTotal} limits verified on the running Guard</span></li>
  <li class="${v.runtimeStatus === "ready" || v.runtimeStatus === "not-configured" ? "" : "wait"}"><span class="mark">${v.runtimeStatus === "ready" || v.runtimeStatus === "not-configured" ? "✓" : "…"}</span><span><b>Shop runtime check</b><br>${runtimeLabel}</span></li>
  <li class="${a.handTotal && a.handHeld === a.handTotal ? "" : "wait"}"><span class="mark">${a.handTotal && a.handHeld === a.handTotal ? "✓" : "…"}</span><span><b>Signed check summary</b><br>${a.handTotal ? `${a.handHeld ?? 0} of ${a.handTotal} hand-check situations held` : "Hand check not recorded yet"}${v.certificateDigest ? html`<br><small class="note">Certificate digest: <code>${v.certificateDigest}</code>${v.certificateSigned ? " (Ed25519 signed)" : ""}</small>` : ""}</span></li>
</ul>
<h2>Shop page &amp; counter QR</h2>
<p><a class="btn primary" href="${a.shopUrl}">${a.shopUrl}</a></p>
${v.qrSvg ? html`<figure class="qr">${raw(v.qrSvg)}<figcaption class="note">Counter QR code for ${a.shopName}</figcaption></figure>` : ""}
<p class="mt"><a class="btn" href="${a.firstCheckUrl}">Refresh check</a> <a class="btn" href="/shops/${a.shopId}">Back to shop</a></p>`,
    a.state === "queued" ? { refreshSeconds: 15 } : {},
  );
}
