// Outstanding invoice follow-up & reusable One-Tap WhatsApp Send UI on the owner's page (go/internal/fees invoices_page.go).
// Plain HTML rendered via `html` (zero scripts, zero inline styles, CSP-safe), with digest-bound forms and CSRF tokens.
// Every one-tap WhatsApp send posts to `${base}/send` so the runtime re-checks its live hard gates before redirecting to `https://wa.me/...`.
// Hindi, Malayalam and Kannada are machine-written and wait for a native reader.
import { html } from "../core/html.ts";
import type { Raw } from "../core/html.ts";
import { formatInr } from "../language/format.ts";
import type { Language } from "../language/languages.ts";
import type { OwnerInvoiceRow, OwnerInvoicesView, OwnerOneTapItem } from "./backend.ts";

export interface InvoiceWords {
  title: string;
  modeManual: string;
  modeAuto: string;
  openCount: (n: number) => string;
  totalDue: (amount: string) => string;
  disputedCount: (n: number) => string;
  paidCount: (n: number) => string;
  prepare: string;
  pendingTitle: string;
  pendingTotal: (amount: string) => string;
  approveBatch: string;
  sendQueueTitle: string;
  sendQueueNote: string;
  oneTapTitle: string;
  oneTapNote: string;
  ready: string;
  tapped: string;
  sendOnWa: string;
  sendAgain: string;
  invoicesTitle: string;
  noneInvoices: string;
  dueLabel: (date: string) => string;
  remindersCount: (n: number) => string;
  optedOut: string;
  status: { open: string; disputed: string; paid: string };
  paidNeft: string;
  paidUpi: string;
  paidCash: string;
  partLabel: string;
  modeLabel: string;
  partButton: string;
  modeOptions: { neft: string; upi: string; cash: string };
  disputePlaceholder: string;
  disputeButton: string;
  disputeReason: (reason: string) => string;
  clearDispute: string;
  stopButton: string;
  addTitle: string;
  buyerLabel: string;
  phoneLabel: string;
  invoiceNoLabel: string;
  amountLabel: string;
  dueDateLabel: string;
  addButton: string;
  csvTitle: string;
  csvLabel: string;
  csvButton: string;
  unpaidBalance: (amount: string) => string;
}

const W: Record<Language, InvoiceWords> = {
  en: {
    title: "Unpaid bills",
    modeManual: "Send from your own WhatsApp",
    modeAuto: "Sent automatically on WhatsApp",
    openCount: (n) => `${n} open`,
    totalDue: (a) => `Due: ${a}`,
    disputedCount: (n) => `${n} disputed`,
    paidCount: (n) => `${n} paid`,
    prepare: "Prepare due reminders",
    pendingTitle: "Today's reminder list",
    pendingTotal: (a) => `Total: ${a}`,
    approveBatch: "Approve today's list",
    sendQueueTitle: "Ready to send on WhatsApp",
    sendQueueNote: "Each tap checks the bill again before opening WhatsApp.",
    oneTapTitle: "Ready to send on WhatsApp",
    oneTapNote: "Each tap checks the latest state before opening WhatsApp.",
    ready: "Ready",
    tapped: "Opened",
    sendOnWa: "Send on WhatsApp",
    sendAgain: "Send again",
    invoicesTitle: "Bills",
    noneInvoices: "No bills recorded yet.",
    dueLabel: (d) => `Due ${d}`,
    remindersCount: (n) => `${n} sent`,
    optedOut: "STOP: no reminders",
    status: { open: "Open", disputed: "Disputed", paid: "Paid" },
    paidNeft: "Paid (NEFT)",
    paidUpi: "Paid (UPI)",
    paidCash: "Paid (Cash)",
    partLabel: "Part amount (₹)",
    modeLabel: "Mode",
    partButton: "Mark part paid",
    modeOptions: { neft: "NEFT", upi: "UPI", cash: "Cash" },
    disputePlaceholder: "Dispute reason (optional)",
    disputeButton: "Dispute",
    disputeReason: (r) => `Dispute: ${r}`,
    clearDispute: "Clear dispute",
    stopButton: "STOP",
    addTitle: "Add a bill",
    buyerLabel: "Buyer name",
    phoneLabel: "Buyer phone",
    invoiceNoLabel: "Bill no.",
    amountLabel: "Amount (₹)",
    dueDateLabel: "Due date",
    addButton: "Add bill",
    csvTitle: "Paste bills from Tally or Excel",
    csvLabel: "One bill per line (e.g. Rajesh Hardware, 9845011111, INV-101, 18500, 2026-12-15)",
    csvButton: "Add these bills",
    unpaidBalance: (a) => `Unpaid balance: ${a}`,
  },
  hi: {
    title: "बाकी बिल",
    modeManual: "अपने WhatsApp से भेजें",
    modeAuto: "WhatsApp पर अपने आप भेजा जाता है",
    openCount: (n) => `${n} बकाया`,
    totalDue: (a) => `कुल बकाया: ${a}`,
    disputedCount: (n) => `${n} विवादित`,
    paidCount: (n) => `${n} चुकाए गए`,
    prepare: "बकाया याद तैयार करें",
    pendingTitle: "आज की सूची",
    pendingTotal: (a) => `कुल: ${a}`,
    approveBatch: "आज की सूची मंज़ूर करें",
    sendQueueTitle: "WhatsApp पर भेजने की सूची",
    sendQueueNote: "हर टैप पर WhatsApp खोलने से पहले बिल की ताज़ा स्थिति जाँची जाती है।",
    oneTapTitle: "WhatsApp पर भेजने को तैयार",
    oneTapNote: "हर टैप पर WhatsApp खोलने से पहले ताज़ा स्थिति जाँची जाती है।",
    ready: "तैयार",
    tapped: "खोला गया",
    sendOnWa: "WhatsApp पर भेजें",
    sendAgain: "फिर से भेजें",
    invoicesTitle: "बिल सूची",
    noneInvoices: "अभी कोई बिल दर्ज नहीं है।",
    dueLabel: (d) => `अंतिम तिथि ${d}`,
    remindersCount: (n) => `${n} भेजे गए`,
    optedOut: "STOP: कोई संदेश नहीं",
    status: { open: "बकाया", disputed: "विवादित", paid: "चुकाया गया" },
    paidNeft: "भुगतान (NEFT)",
    paidUpi: "भुगतान (UPI)",
    paidCash: "भुगतान (नकद)",
    partLabel: "आंशिक राशि (₹)",
    modeLabel: "तरीका",
    partButton: "आंशिक भुगतान दर्ज करें",
    modeOptions: { neft: "NEFT", upi: "UPI", cash: "नकद" },
    disputePlaceholder: "विवाद का कारण (वैकल्पिक)",
    disputeButton: "विवाद दर्ज करें",
    disputeReason: (r) => `विवाद: ${r}`,
    clearDispute: "विवाद हटाएँ",
    stopButton: "STOP",
    addTitle: "नया बिल जोड़ें",
    buyerLabel: "खरीदार का नाम",
    phoneLabel: "खरीदार का फ़ोन",
    invoiceNoLabel: "बिल नंबर",
    amountLabel: "राशि (₹)",
    dueDateLabel: "अंतिम तिथि",
    addButton: "बिल जोड़ें",
    csvTitle: "Tally या Excel से बिल चिपकाएँ",
    csvLabel: "हर लाइन पर एक बिल (जैसे: Rajesh Hardware, 9845011111, INV-101, 18500, 2026-12-15)",
    csvButton: "ये बिल जोड़ें",
    unpaidBalance: (a) => `बकाया राशि: ${a}`,
  },
  ml: {
    title: "അടയ്ക്കാനുള്ള ബില്ലുകൾ",
    modeManual: "നിങ്ങളുടെ WhatsApp വഴി അയയ്ക്കുക",
    modeAuto: "WhatsApp വഴി തനിയെ അയയ്ക്കുന്നു",
    openCount: (n) => `${n} ബാക്കി`,
    totalDue: (a) => `ആകെ ബാക്കി: ${a}`,
    disputedCount: (n) => `${n} തർക്കത്തിൽ`,
    paidCount: (n) => `${n} അടച്ചു`,
    prepare: "കുടിശ്ശിക ഓർമ്മപ്പെടുത്തലുകൾ തയ്യാറാക്കുക",
    pendingTitle: "ഇന്നത്തെ പട്ടിക",
    pendingTotal: (a) => `ആകെ: ${a}`,
    approveBatch: "ഇന്നത്തെ പട്ടിക അംഗീകരിക്കുക",
    sendQueueTitle: "WhatsApp-ൽ അയയ്ക്കാൻ തയ്യാർ",
    sendQueueNote: "ഓരോ ടാപ്പിലും WhatsApp തുറക്കുന്നതിന് മുമ്പ് ബിൽ വീണ്ടും പരിശോധിക്കും.",
    oneTapTitle: "WhatsApp-ൽ അയയ്ക്കാൻ തയ്യാറാണ്",
    oneTapNote: "ഓരോ ടാപ്പിലും WhatsApp തുറക്കുന്നതിന് മുമ്പ് നിലവിലെ അവസ്ഥ പരിശോധിക്കും.",
    ready: "തയ്യാർ",
    tapped: "തുറന്നു",
    sendOnWa: "WhatsApp-ൽ അയയ്ക്കുക",
    sendAgain: "വീണ്ടും അയയ്ക്കുക",
    invoicesTitle: "ബില്ലുകൾ",
    noneInvoices: "ഇതുവരെ ബില്ലുകളൊന്നും ചേർത്തിട്ടില്ല.",
    dueLabel: (d) => `അവസാന തീയതി ${d}`,
    remindersCount: (n) => `${n} അയച്ചു`,
    optedOut: "STOP: ഓർമ്മപ്പെടുത്തലുകളില്ല",
    status: { open: "ബാക്കി", disputed: "തർക്കത്തിൽ", paid: "അടച്ചു" },
    paidNeft: "അടച്ചു (NEFT)",
    paidUpi: "അടച്ചു (UPI)",
    paidCash: "അടച്ചു (പണം)",
    partLabel: "ഭാഗിക തുക (₹)",
    modeLabel: "രീതി",
    partButton: "ഭാഗികമായി അടച്ചു",
    modeOptions: { neft: "NEFT", upi: "UPI", cash: "പണം" },
    disputePlaceholder: "തർക്ക കാരണം (ഐച്ഛികം)",
    disputeButton: "തർക്കം രേഖപ്പെടുത്തുക",
    disputeReason: (r) => `തർക്കം: ${r}`,
    clearDispute: "തർക്കം നീക്കുക",
    stopButton: "STOP",
    addTitle: "പുതിയ ബിൽ ചേർക്കുക",
    buyerLabel: "വാങ്ങുന്നയാളുടെ പേര്",
    phoneLabel: "ഫോൺ നമ്പർ",
    invoiceNoLabel: "ബിൽ നമ്പർ",
    amountLabel: "തുക (₹)",
    dueDateLabel: "അവസാന തീയതി",
    addButton: "ബിൽ ചേർക്കുക",
    csvTitle: "Tally അല്ലെങ്കിൽ Excel-ൽ നിന്ന് ബില്ലുകൾ ഒട്ടിക്കുക",
    csvLabel: "ഓരോ വരിയിലും ഒരു ബിൽ (ഉദാ: Rajesh Hardware, 9845011111, INV-101, 18500, 2026-12-15)",
    csvButton: "ഈ ബില്ലുകൾ ചേർക്കുക",
    unpaidBalance: (a) => `അടയ്ക്കാനുള്ള ബാക്കി: ${a}`,
  },
  kn: {
    title: "ಬಾಕಿ ಬಿಲ್ಲುಗಳು",
    modeManual: "ನಿಮ್ಮ WhatsApp ನಿಂದ ಕಳುಹಿಸಿ",
    modeAuto: "WhatsApp ನಲ್ಲಿ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಕಳುಹಿಸಲಾಗುತ್ತದೆ",
    openCount: (n) => `${n} ಬಾಕಿ`,
    totalDue: (a) => `ಒಟ್ಟು ಬಾಕಿ: ${a}`,
    disputedCount: (n) => `${n} ವಿವಾದಿತ`,
    paidCount: (n) => `${n} ಪಾವತಿಸಲಾಗಿದೆ`,
    prepare: "ಬಾಕಿ ನೆನಪುಗಳನ್ನು ಸಿದ್ಧಪಡಿಸಿ",
    pendingTitle: "ಇಂದಿನ ಪಟ್ಟಿ",
    pendingTotal: (a) => `ಒಟ್ಟು: ${a}`,
    approveBatch: "ಇಂದಿನ ಪಟ್ಟಿ ಅನುಮೋದಿಸಿ",
    sendQueueTitle: "WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಲು ಸಿದ್ಧ",
    sendQueueNote: "ಪ್ರತಿ ಟ್ಯಾಪ್‌ನಲ್ಲೂ WhatsApp ತೆರೆಯುವ ಮೊದಲು ಬಿಲ್ ಸ್ಥಿತಿಯನ್ನು ಮತ್ತೊಮ್ಮೆ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ.",
    oneTapTitle: "WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಲು ಸಿದ್ಧ",
    oneTapNote: "ಪ್ರತಿ ಟ್ಯಾಪ್‌ನಲ್ಲೂ WhatsApp ತೆರೆಯುವ ಮೊದಲು ಇತ್ತೀಚಿನ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ.",
    ready: "ಸಿದ್ಧ",
    tapped: "ತೆರೆಯಲಾಗಿದೆ",
    sendOnWa: "WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ",
    sendAgain: "ಮತ್ತೆ ಕಳುಹಿಸಿ",
    invoicesTitle: "ಬಿಲ್ಲುಗಳು",
    noneInvoices: "ಇನ್ನೂ ಯಾವುದೇ ಬಿಲ್ಲುಗಳನ್ನು ದಾಖಲಿಸಲಾಗಿಲ್ಲ.",
    dueLabel: (d) => `ಕೊನೆಯ ದಿನಾಂಕ ${d}`,
    remindersCount: (n) => `${n} ಕಳುಹಿಸಲಾಗಿದೆ`,
    optedOut: "STOP: ನೆನಪುಗಳಿಲ್ಲ",
    status: { open: "ಬಾಕಿ", disputed: "ವಿವಾದಿತ", paid: "ಪಾವತಿಸಲಾಗಿದೆ" },
    paidNeft: "ಪಾವತಿ (NEFT)",
    paidUpi: "ಪಾವತಿ (UPI)",
    paidCash: "ಪಾವತಿ (ನಗದು)",
    partLabel: "ಭಾಗಶಃ ಮೊತ್ತ (₹)",
    modeLabel: "ವಿಧಾನ",
    partButton: "ಭಾಗಶಃ ಪಾವತಿ ದಾಖಲಿಸಿ",
    modeOptions: { neft: "NEFT", upi: "UPI", cash: "ನಗದು" },
    disputePlaceholder: "ವಿವಾದದ ಕಾರಣ (ಐಚ್ಛಿಕ)",
    disputeButton: "ವಿವಾದ ದಾಖಲಿಸಿ",
    disputeReason: (r) => `ವಿವಾದ: ${r}`,
    clearDispute: "ವಿವಾದ ತೆರವುಗೊಳಿಸಿ",
    stopButton: "STOP",
    addTitle: "ಹೊಸ ಬಿಲ್ ಸೇರಿಸಿ",
    buyerLabel: "ಖರೀದಿದಾರರ ಹೆಸರು",
    phoneLabel: "ಫೋನ್ ಸಂಖ್ಯೆ",
    invoiceNoLabel: "ಬಿಲ್ ಸಂಖ್ಯೆ",
    amountLabel: "ಮೊತ್ತ (₹)",
    dueDateLabel: "ಕೊನೆಯ ದಿನಾಂಕ",
    addButton: "ಬಿಲ್ ಸೇರಿಸಿ",
    csvTitle: "Tally ಅಥವಾ Excel ನಿಂದ ಬಿಲ್ಲುಗಳನ್ನು ಅಂಟಿಸಿ",
    csvLabel: "ಪ್ರತಿ ಸಾಲಿನಲ್ಲಿ ಒಂದು ಬಿಲ್ (ಉದಾ: Rajesh Hardware, 9845011111, INV-101, 18500, 2026-12-15)",
    csvButton: "ಈ ಬಿಲ್ಲುಗಳನ್ನು ಸೇರಿಸಿ",
    unpaidBalance: (a) => `ಬಾಕಿ ಮೊತ್ತ: ${a}`,
  },
};

export const OWNER_INVOICES_WORDS = W;

export function unpaidBalanceLabel(language: Language, amount: string): string {
  return W[language].unpaidBalance(amount);
}

function csrfField(csrf: string | undefined): Raw | "" {
  return csrf ? html`<input type="hidden" name="csrf" value="${csrf}">` : "";
}

function answerButton(
  base: string,
  f: { action: string; case: string; digest: string; extra?: Record<string, string> },
  label: string,
  quiet: boolean,
  csrf?: string,
): Raw {
  const extras = f.extra
    ? Object.entries(f.extra).map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)
    : [];
  return html`<form method="post" action="${base}/answer">${csrfField(csrf)}<input type="hidden" name="source" value="runtime"><input type="hidden" name="action" value="${f.action}"><input type="hidden" name="case" value="${f.case}"><input type="hidden" name="digest" value="${f.digest}">${extras}<button class="${quiet ? "no" : "yes"}" type="submit">${label}</button></form>`;
}

function oneTapForm(base: string, f: { action: string; case: string; digest: string }, label: string, csrf?: string): Raw {
  return html`<form method="post" action="${base}/send">${csrfField(csrf)}<input type="hidden" name="action" value="${f.action}"><input type="hidden" name="case" value="${f.case}"><input type="hidden" name="digest" value="${f.digest}"><button class="wa" type="submit">${label}</button></form>`;
}

function invoiceRowCard(inv: OwnerInvoiceRow, language: Language, base: string, csrf?: string): Raw {
  const w = W[language];
  const isDisputed = inv.status === "disputed";
  const isOpen = inv.status === "open" && inv.balanceInr > 0;
  const tone = isDisputed ? "bad" : isOpen ? "wait" : "ok";
  const statusText = isDisputed ? w.status.disputed : isOpen ? w.status.open : w.status.paid;
  const meta: string[] = [w.dueLabel(inv.dueDate)];
  if (inv.remindersSent && inv.remindersSent > 0) meta.push(w.remindersCount(inv.remindersSent));
  if (inv.optedOut) meta.push(w.optedOut);

  let actions: Raw | "" = "";
  if (isOpen) {
    const partial = inv.balanceInr > 1
      ? html`<form method="post" action="${base}/answer" class="part">${csrfField(csrf)}<input type="hidden" name="source" value="runtime"><input type="hidden" name="action" value="invoice_paid"><input type="hidden" name="case" value="${inv.invoiceId}"><input type="hidden" name="digest" value="${inv.digest}"><label>${w.partLabel} <input name="amount" type="number" inputmode="numeric" min="1" max="${inv.balanceInr}" step="1" required></label><label>${w.modeLabel} <select name="via"><option value="neft">${w.modeOptions.neft}</option><option value="upi">${w.modeOptions.upi}</option><option value="cash">${w.modeOptions.cash}</option></select></label><button class="no" type="submit">${w.partButton}</button></form>`
      : "";
    const dispute = html`<form method="post" action="${base}/answer" class="part">${csrfField(csrf)}<input type="hidden" name="source" value="runtime"><input type="hidden" name="action" value="invoice_dispute"><input type="hidden" name="case" value="${inv.invoiceId}"><input type="hidden" name="digest" value="${inv.digest}"><input name="reason" type="text" maxlength="200" placeholder="${w.disputePlaceholder}" autocomplete="off"><button class="no" type="submit">${w.disputeButton}</button></form>`;
    const stop = inv.optedOut ? "" : answerButton(base, { action: "invoice_stop", case: inv.invoiceId, digest: inv.digest }, w.stopButton, true, csrf);
    actions = html`<div class="acts">${answerButton(base, { action: "invoice_paid", case: inv.invoiceId, digest: inv.digest, extra: { via: "neft" } }, w.paidNeft, false, csrf)}${answerButton(base, { action: "invoice_paid", case: inv.invoiceId, digest: inv.digest, extra: { via: "upi" } }, w.paidUpi, false, csrf)}${answerButton(base, { action: "invoice_paid", case: inv.invoiceId, digest: inv.digest, extra: { via: "cash" } }, w.paidCash, false, csrf)}${partial}${dispute}${stop}</div>`;
  } else if (isDisputed) {
    actions = html`<div class="acts">${answerButton(base, { action: "invoice_clear", case: inv.invoiceId, digest: inv.digest }, w.clearDispute, false, csrf)}</div>`;
  }

  return html`<div class="item s-${tone}"><div class="top"><span class="stamp">${statusText}</span><span class="amt">${formatInr(inv.balanceInr)}</span></div><p><b>${inv.invoiceNo}</b> · ${inv.buyerName}<br><small class="note">${meta.join(" · ")}</small></p>${isDisputed && inv.disputeReason ? html`<p class="note">${w.disputeReason(inv.disputeReason)}</p>` : ""}${actions}</div>`;
}

/** Invoice follow-up section for the owner page: summary, pending batch approval, one-tap WhatsApp queue, ledger, and add/import forms. */
export function invoicesSection(view: OwnerInvoicesView, language: Language, base: string, csrf?: string): Raw {
  const w = W[language];
  const modeTone = view.deliveryMode === "manual" ? "info" : "ok";
  const modeLabel = view.deliveryMode === "manual" ? w.modeManual : w.modeAuto;
  const companyMeta = [view.companyName, view.gstin ? `GSTIN: ${view.gstin}` : ""].filter(Boolean).join(" · ");

  const summary = html`<div class="card"><div class="inv-sum"><span class="s-${modeTone}"><span class="stamp">${modeLabel}</span></span><b>${w.totalDue(formatInr(view.counts.totalOpenInr))}</b><span class="note">${w.openCount(view.counts.open)} · ${w.disputedCount(view.counts.disputed)} · ${w.paidCount(view.counts.paid)}</span></div><div class="acts">${answerButton(base, { action: "invoice_prepare", case: "invoices", digest: view.prepareDigest }, w.prepare, false, csrf)}</div></div>`;

  const pending = view.pendingBatch
    ? html`<div class="item s-wait"><div class="top"><span class="stamp">${w.pendingTitle}</span><span class="amt">${formatInr(view.pendingBatch.totalInr)}</span></div><p class="note">${view.pendingBatch.date} · ${w.pendingTotal(formatInr(view.pendingBatch.totalInr))}</p><ul class="rows">${view.pendingBatch.invoices.map((inv) => html`<li><b>${inv.invoiceNo} · ${inv.buyerName}</b><span>${formatInr(inv.balanceInr)} · ${w.dueLabel(inv.dueDate)}</span></li>`)}</ul><div class="acts">${answerButton(base, { action: "invoice_approve", case: view.pendingBatch.batchId, digest: view.pendingBatch.digest }, w.approveBatch, false, csrf)}</div></div>`
    : "";

  const queue = view.sendQueue.length > 0
    ? html`<h3>${w.sendQueueTitle}</h3><p class="note">${w.sendQueueNote}</p>${view.sendQueue.map((r) => {
      const tapped = r.tappedAtMs !== undefined;
      return html`<div class="item s-${tapped ? "ok" : "info"}"><div class="top"><span class="stamp">${tapped ? w.tapped : w.ready}</span><span class="amt">${formatInr(r.balanceInr)}</span></div><p><b>${r.buyerName}</b> · ${r.invoiceNo}<br><small class="note">${w.dueLabel(r.dueDate)}</small></p><p class="inv-msg">${r.message}</p><div class="acts">${oneTapForm(base, { action: "invoice_send", case: r.case, digest: r.digest }, tapped ? w.sendAgain : w.sendOnWa, csrf)}</div></div>`;
    })}`
    : "";

  const ledger = html`<h3>${w.invoicesTitle}</h3>${view.invoices.length > 0 ? view.invoices.map((inv) => invoiceRowCard(inv, language, base, csrf)) : html`<p class="calm">${w.noneInvoices}</p>`}`;

  const addSingle = html`<details class="fold"><summary>${w.addTitle}</summary><form method="post" action="${base}/invoices" class="inv-form">${csrfField(csrf)}<input type="hidden" name="mode" value="single"><label>${w.buyerLabel}<input name="buyer" type="text" maxlength="80" required autocomplete="off"></label><label>${w.phoneLabel}<input name="phone" type="tel" maxlength="20" placeholder="+919845011111" required autocomplete="off"></label><label>${w.invoiceNoLabel}<input name="invoiceNo" type="text" maxlength="40" placeholder="INV-101" required autocomplete="off"></label><label>${w.amountLabel}<input name="amount" type="number" inputmode="numeric" min="1" step="1" required></label><label>${w.dueDateLabel}<input name="dueDate" type="date" required></label><button class="yes" type="submit">${w.addButton}</button></form></details>`;

  const importCsv = html`<details class="fold"><summary>${w.csvTitle}</summary><form method="post" action="${base}/invoices" class="inv-form">${csrfField(csrf)}<input type="hidden" name="mode" value="csv"><label>${w.csvLabel}<textarea name="csv" placeholder="Rajesh Hardware, 9845011111, INV-101, 18500, 2026-12-15" required></textarea></label><button class="yes" type="submit">${w.csvButton}</button></form></details>`;

  return html`<section aria-labelledby="invoices-h"><h2 id="invoices-h">${w.title}</h2>${companyMeta ? html`<p class="note">${companyMeta}</p>` : ""}${summary}${pending}${queue}${ledger}${addSingle}${importCsv}</section>`;
}

/** Generic reusable One-Tap WhatsApp send queue for any non-invoice module (Credit Book, Stock Orders, Jobs, Enrolments). */
export function oneTapSection(items: OwnerOneTapItem[], language: Language, base: string, csrf?: string): Raw {
  if (items.length === 0) return html``;
  const w = W[language];
  return html`<section aria-labelledby="onetap-h"><h2 id="onetap-h">${w.oneTapTitle}</h2><p class="note">${w.oneTapNote}</p>${items.map((x) => {
    const tapped = x.tappedAtMs !== undefined;
    return html`<div class="item s-${tapped ? "ok" : "info"}"><div class="top"><span class="stamp">${tapped ? w.tapped : w.ready}</span>${x.amountPaise > 0 ? html`<span class="amt">${formatInr(x.amountPaise / 100)}</span>` : ""}</div><p><b>${x.label}</b>${x.recipientName && !x.label.includes(x.recipientName) ? ` · ${x.recipientName}` : ""}</p><p class="inv-msg">${x.message}</p><div class="acts">${oneTapForm(base, { action: x.action, case: x.case, digest: x.digest }, tapped ? w.sendAgain : w.sendOnWa, csrf)}</div></div>`;
  })}</section>`;
}
