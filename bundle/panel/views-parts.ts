// The shop's parts page (decision 65): which template parts the shop runs behind its one number, a form to add one (its own settings, started from its template's example),
// and a button to take one out. Plain forms, no script. The rules are bundle/panel/parts.ts; what it says when it refuses comes from there. The few words here are in four
// languages, Hindi, Malayalam and Kannada machine-written and waiting for a native reader like the rest of the panel's.
import type { Language } from "../../modules/language/languages.ts";
import { html, raw } from "./html.ts";
import type { Raw } from "./html.ts";
import { layout } from "./views.ts";
import type { Ctx } from "./views.ts";

interface Words { title: string; link: string; intro: string; runs: string; add: string; addButton: string; settings: string; settingsNote: string; remove: string; carried: string; limit: (n: number) => string; none: string; saved: string; problems: string; names: Record<string, string>; variantNames: Record<string, string> }

const NAMES_EN = { fees: "Fees, credit book, or invoice follow-up", orders: "Orders or pickup hold", "stock-orders": "Stock orders (supplier reorders)" };
const VARIANT_NAMES_EN = {
  fees: "Fees (monthly batches)",
  classes: "Fees & classes",
  creditBook: "Credit book (khata)",
  invoices: "Invoice follow-up (B2B bills)",
  orders: "Orders",
  hold: "Pickup hold",
  "stock-orders": "Stock orders (supplier reorders)",
};
const WORDS: Record<Language, Words> = {
  en: { title: "Shop Desk modules", link: "Parts of this shop", intro: "One shop can run several Shop Desk modules (Fees / Credit book / Invoices, Orders / Holds, Stock orders) behind its one number and one assistant. The owner never picks a module: the shop reads each message and routes it to the right one, and asks when it cannot tell.", runs: "This shop runs", add: "Add a module", addButton: "Add the part", settings: "The part's own settings (JSON)", settingsNote: "Only the part's own keys: the shop's name, time zone, languages, owner and assistant are the shop's, set once.", remove: "Take this part out", carried: "the part the shop was before it had parts", limit: (n) => `The shop's plan allows ${n} parts.`, none: "Every part a shop can run is here already.", saved: "Saved. The next deploy runs the shop with its new parts.", problems: "Not saved:", names: NAMES_EN, variantNames: VARIANT_NAMES_EN },
  hi: { title: "दुकान के हिस्से", link: "इस दुकान के हिस्से", intro: "एक दुकान अपने एक नंबर और एक सहायक के पीछे कई हिस्से (फ़ीस / उधार खाता / बिल फ़ॉलो-अप, ऑर्डर / होल्ड, स्टॉक ऑर्डर) चला सकती है। मालिक कभी हिस्सा नहीं चुनते: दुकान हर संदेश पढ़कर उसे उसके हिस्से को देती है, और जब तय न कर पाए तो पूछती है।", runs: "यह दुकान चलाती है", add: "हिस्सा जोड़ें", addButton: "हिस्सा जोड़ें", settings: "हिस्से की अपनी सेटिंग्स (JSON)", settingsNote: "सिर्फ़ हिस्से की अपनी चीज़ें: दुकान का नाम, समय क्षेत्र, भाषाएँ, मालिक और सहायक दुकान के हैं, एक बार तय।", remove: "यह हिस्सा हटाएँ", carried: "वह हिस्सा जो दुकान हिस्सों से पहले थी", limit: (n) => `दुकान का प्लान ${n} हिस्सों की अनुमति देता है।`, none: "दुकान जो भी हिस्सा चला सकती है, सब यहाँ पहले से हैं।", saved: "सेव हो गया। अगली डिप्लॉय दुकान को नए हिस्सों के साथ चलाएगी।", problems: "सेव नहीं हुआ:", names: { fees: "फ़ीस, उधार खाता या बिल फ़ॉलो-अप", orders: "ऑर्डर या सामान रखवाना", "stock-orders": "स्टॉक ऑर्डर (सप्लायर से दोबारा मँगाना)" }, variantNames: { fees: "फ़ीस (मासिक बैच)", classes: "फ़ीस और कक्षाएँ", creditBook: "उधार खाता", invoices: "बिल फ़ॉलो-अप (B2B बिल)", orders: "ऑर्डर", hold: "सामान रखवाना (होल्ड)", "stock-orders": "स्टॉक ऑर्डर (सप्लायर से दोबारा मँगाना)" } },
  ml: { title: "കടയുടെ ഭാഗങ്ങൾ", link: "ഈ കടയുടെ ഭാഗങ്ങൾ", intro: "ഒരു കടയ്ക്ക് അതിന്റെ ഒരേ നമ്പറിനും ഒരേ സഹായിക്കും പിന്നിൽ പല ഭാഗങ്ങൾ (ഫീസ് / കടം കണക്ക് / ബിൽ ഫോളോ-അപ്പ്, ഓർഡറുകൾ / ഹോൾഡ്, സ്റ്റോക്ക് ഓർഡറുകൾ) നടത്താം. ഉടമ ഒരിക്കലും ഭാഗം തിരഞ്ഞെടുക്കുന്നില്ല: കട ഓരോ സന്ദേശവും വായിച്ച് അതിന്റെ ഭാഗത്തിന് നൽകുന്നു, തീരുമാനിക്കാനാകാത്തപ്പോൾ ചോദിക്കുന്നു.", runs: "ഈ കട നടത്തുന്നത്", add: "ഭാഗം ചേർക്കുക", addButton: "ഭാഗം ചേർക്കുക", settings: "ഭാഗത്തിന്റെ സ്വന്തം ക്രമീകരണങ്ങൾ (JSON)", settingsNote: "ഭാഗത്തിന്റെ സ്വന്തം കാര്യങ്ങൾ മാത്രം: കടയുടെ പേര്, സമയമേഖല, ഭാഷകൾ, ഉടമ, സഹായി എന്നിവ കടയുടേതാണ്, ഒരിക്കൽ മാത്രം.", remove: "ഈ ഭാഗം നീക്കുക", carried: "ഭാഗങ്ങൾ വരുന്നതിനു മുമ്പ് കട ആയിരുന്ന ഭാഗം", limit: (n) => `കടയുടെ പ്ലാൻ ${n} ഭാഗങ്ങൾ അനുവദിക്കുന്നു.`, none: "ഒരു കടയ്ക്ക് നടത്താവുന്ന എല്ലാ ഭാഗങ്ങളും ഇവിടെ ഇതിനകം ഉണ്ട്.", saved: "സേവ് ചെയ്തു. അടുത്ത ഡിപ്ലോയ് കടയെ പുതിയ ഭാഗങ്ങളോടെ നടത്തും.", problems: "സേവ് ചെയ്തില്ല:", names: { fees: "ഫീസ്, കടം കണക്ക് അല്ലെങ്കിൽ ബിൽ ഫോളോ-അപ്പ്", orders: "ഓർഡറുകൾ അല്ലെങ്കിൽ സാധനം മാറ്റിവയ്ക്കൽ", "stock-orders": "സ്റ്റോക്ക് ഓർഡറുകൾ (വിതരണക്കാരിൽ നിന്ന് വീണ്ടും)" }, variantNames: { fees: "ഫീസ് (മാസ ബാച്ചുകൾ)", classes: "ഫീസും ക്ലാസുകളും", creditBook: "കടം കണക്ക്", invoices: "ബിൽ ഫോളോ-അപ്പ് (B2B ബില്ലുകൾ)", orders: "ഓർഡറുകൾ", hold: "സാധനം മാറ്റിവയ്ക്കൽ", "stock-orders": "സ്റ്റോക്ക് ഓർഡറുകൾ (വിതരണക്കാരിൽ നിന്ന് വീണ്ടും)" } },
  kn: { title: "ಅಂಗಡಿಯ ಭಾಗಗಳು", link: "ಈ ಅಂಗಡಿಯ ಭಾಗಗಳು", intro: "ಒಂದು ಅಂಗಡಿ ತನ್ನ ಒಂದೇ ಸಂಖ್ಯೆ ಮತ್ತು ಒಂದೇ ಸಹಾಯಕನ ಹಿಂದೆ ಹಲವು ಭಾಗಗಳನ್ನು (ಶುಲ್ಕ / ಸಾಲದ ಲೆಕ್ಕ / ಬಿಲ್ ಫಾಲೋ-ಅಪ್, ಆರ್ಡರ್ / ಹೋಲ್ಡ್, ಸ್ಟಾಕ್ ಆರ್ಡರ್) ನಡೆಸಬಹುದು. ಮಾಲೀಕರು ಎಂದೂ ಭಾಗ ಆರಿಸುವುದಿಲ್ಲ: ಅಂಗಡಿ ಪ್ರತಿ ಸಂದೇಶ ಓದಿ ಅದರ ಭಾಗಕ್ಕೆ ಕೊಡುತ್ತದೆ, ತಿಳಿಯದಿದ್ದಾಗ ಕೇಳುತ್ತದೆ.", runs: "ಈ ಅಂಗಡಿ ನಡೆಸುವುದು", add: "ಭಾಗ ಸೇರಿಸಿ", addButton: "ಭಾಗ ಸೇರಿಸಿ", settings: "ಭಾಗದ ಸ್ವಂತ ಸೆಟ್ಟಿಂಗ್‌ಗಳು (JSON)", settingsNote: "ಭಾಗದ ಸ್ವಂತ ವಿಷಯಗಳು ಮಾತ್ರ: ಅಂಗಡಿಯ ಹೆಸರು, ಸಮಯ ವಲಯ, ಭಾಷೆಗಳು, ಮಾಲೀಕರು ಮತ್ತು ಸಹಾಯಕ ಅಂಗಡಿಯವು, ಒಮ್ಮೆ ಮಾತ್ರ.", remove: "ಈ ಭಾಗ ತೆಗೆಯಿರಿ", carried: "ಭಾಗಗಳು ಬರುವ ಮೊದಲು ಅಂಗಡಿ ಆಗಿದ್ದ ಭಾಗ", limit: (n) => `ಅಂಗಡಿಯ ಯೋಜನೆ ${n} ಭಾಗಗಳನ್ನು ಅನುಮತಿಸುತ್ತದೆ.`, none: "ಅಂಗಡಿ ನಡೆಸಬಹುದಾದ ಎಲ್ಲ ಭಾಗಗಳು ಇಲ್ಲಿ ಈಗಾಗಲೇ ಇವೆ.", saved: "ಸೇವ್ ಆಯಿತು. ಮುಂದಿನ ಡಿಪ್ಲಾಯ್ ಅಂಗಡಿಯನ್ನು ಹೊಸ ಭಾಗಗಳೊಂದಿಗೆ ನಡೆಸುತ್ತದೆ.", problems: "ಸೇವ್ ಆಗಲಿಲ್ಲ:", names: { fees: "ಶುಲ್ಕ, ಸಾಲದ ಲೆಕ್ಕ ಅಥವಾ ಬಿಲ್ ಫಾಲೋ-ಅಪ್", orders: "ಆರ್ಡರ್ ಅಥವಾ ವಸ್ತು ಕಾಯ್ದಿರಿಸುವಿಕೆ", "stock-orders": "ಸ್ಟಾಕ್ ಆರ್ಡರ್ (ಪೂರೈಕೆದಾರರಿಂದ ಮರು ಆರ್ಡರ್)" }, variantNames: { fees: "ಶುಲ್ಕ (ತಿಂಗಳ ಬ್ಯಾಚ್‌ಗಳು)", classes: "ಶುಲ್ಕ ಮತ್ತು ತರಗತಿಗಳು", creditBook: "ಸಾಲದ ಲೆಕ್ಕ", invoices: "ಬಿಲ್ ಫಾಲೋ-ಅಪ್ (B2B ಬಿಲ್‌ಗಳು)", orders: "ಆರ್ಡರ್", hold: "ವಸ್ತು ಕಾಯ್ದಿರಿಸುವಿಕೆ", "stock-orders": "ಸ್ಟಾಕ್ ಆರ್ಡರ್ (ಪೂರೈಕೆದಾರರಿಂದ ಮರು ಆರ್ಡರ್)" } },
};

export const partsLinkWord = (lang: Language): string => WORDS[lang].link;

export interface PartsPageView { id: string; name: string; parts: string[]; variants?: Record<string, string>; carried?: string; addable: { part: string; block: string; values?: Record<string, string | undefined> }[]; limit?: number; saved?: boolean; problems?: string[] }

function structuredPartFields(part: string, values: Record<string, string | undefined> = {}): Raw {
  if (part === "orders") {
    return html`
  <label class="field"><span>Menu items (one per line: Name, Price, Daily stock)</span><textarea name="orders_menu" rows="5" spellcheck="false" placeholder="Veg Thali, 120, 20">${values.orders_menu ?? ""}</textarea></label>
  <label class="field"><span>Pickup slots (one per line: HH:MM-HH:MM, Name)</span><textarea name="orders_pickup" rows="3" spellcheck="false" placeholder="12:00-13:00, lunch">${values.orders_pickup ?? ""}</textarea></label>
  <div class="row">
    <label class="field"><span>Cut-off days before</span><input name="orders_cutoff_days" inputmode="numeric" maxlength="2" value="${values.orders_cutoff_days ?? "0"}"></label>
    <label class="field"><span>Cut-off time</span><input name="orders_cutoff_time" maxlength="5" value="${values.orders_cutoff_time ?? "18:00"}"></label>
  </div>
  <label class="field"><span>Advance</span><select name="orders_advance">
    <option value="none" ${(values.orders_advance ?? "none") === "none" ? raw("selected") : ""}>No advance (pickup hold)</option>
    <option value="part" ${values.orders_advance === "part" ? raw("selected") : ""}>50% advance</option>
    <option value="full" ${values.orders_advance === "full" ? raw("selected") : ""}>Full advance</option>
  </select></label>`;
  }
  if (part === "fees") {
    return html`
  <label class="field"><span>Mode</span><select name="fees_mode">
    <option value="credit" ${(values.fees_mode ?? "credit") === "credit" ? raw("selected") : ""}>Credit book (khata)</option>
    <option value="invoices" ${values.fees_mode === "invoices" ? raw("selected") : ""}>Invoice follow-up (B2B bills &amp; one-tap WhatsApp)</option>
    <option value="batches" ${values.fees_mode === "batches" ? raw("selected") : ""}>Monthly batches &amp; students</option>
  </select></label>
  <label class="field"><span>Credit book people (for credit mode: Name, Phone, Amount)</span><textarea name="fees_people" rows="4" spellcheck="false" placeholder="Ramesh, 98450 12345, 2400">${values.fees_people ?? ""}</textarea></label>
  <div class="row">
    <label class="field"><span>Company name (for invoices mode, optional)</span><input name="fees_invoices_company" maxlength="80" value="${values.fees_invoices_company ?? ""}"></label>
    <label class="field"><span>GSTIN (for invoices mode, optional)</span><input name="fees_invoices_gstin" maxlength="30" value="${values.fees_invoices_gstin ?? ""}"></label>
  </div>
  <label class="field"><span>Open bills (for invoices mode: Buyer, Phone, Invoice No, Amount, YYYY-MM-DD)</span><textarea name="fees_invoices_seed" rows="4" spellcheck="false" placeholder="Balaji Hardware, 98450 12345, INV-101, 18500, 2026-12-20">${values.fees_invoices_seed ?? ""}</textarea></label>
  <div class="row">
    <label class="field"><span>Invoice delivery mode</span><select name="fees_invoices_delivery">
      <option value="manual" ${(values.fees_invoices_delivery ?? "manual") === "manual" ? raw("selected") : ""}>One-tap WhatsApp (no API needed)</option>
      <option value="whatsapp" ${values.fees_invoices_delivery === "whatsapp" ? raw("selected") : ""}>Automatic WhatsApp</option>
      <option value="" ${values.fees_invoices_delivery === "" ? raw("selected") : ""}>Automatic when connected</option>
    </select></label>
    <label class="field"><span>Max invoice (INR)</span><input name="fees_invoices_max_inr" inputmode="numeric" maxlength="10" value="${values.fees_invoices_max_inr ?? "500000"}"></label>
  </div>
  <label class="field"><span>Batches (for batches mode: Batch Name, Monthly Fee)</span><textarea name="fees_batches" rows="3" spellcheck="false" placeholder="Class 8, 1200">${values.fees_batches ?? ""}</textarea></label>
  <label class="field"><span>Students (for batches mode: Name, Parent Phone, Batch)</span><textarea name="fees_students" rows="4" spellcheck="false" placeholder="Aarav, 98111 11111, Class 8">${values.fees_students ?? ""}</textarea></label>`;
  }
  return html`
  <div class="row">
    <label class="field"><span>Supplier name</span><input name="stock_supplier_name" maxlength="80" value="${values.stock_supplier_name ?? ""}"></label>
    <label class="field"><span>Supplier WhatsApp</span><input name="stock_supplier_phone" type="tel" inputmode="tel" maxlength="30" value="${values.stock_supplier_phone ?? ""}"></label>
  </div>
  <label class="field"><span>Catalogue (one per line: Item, Unit, Price)</span><textarea name="stock_catalogue" rows="5" spellcheck="false" placeholder="LED bulb 9W, box, 450">${values.stock_catalogue ?? ""}</textarea></label>
  <div class="row">
    <label class="field"><span>Max per order (INR)</span><input name="stock_max_order" inputmode="numeric" maxlength="8" value="${values.stock_max_order ?? "10000"}"></label>
    <label class="field"><span>Monthly budget (INR)</span><input name="stock_monthly_budget" inputmode="numeric" maxlength="8" value="${values.stock_monthly_budget ?? "50000"}"></label>
  </div>`;
}

export function partsPage(c: Ctx, v: PartsPageView): string {
  const p = WORDS[c.lang];
  const nameOf = (part: string): string => p.names[part] ?? part;
  const runningNameOf = (part: string): string => {
    const variant = v.variants?.[part];
    return (variant ? p.variantNames[variant] : undefined) ?? nameOf(part);
  };
  const csrf = html`<input type="hidden" name="_csrf" value="${c.csrf}">`;
  return layout(c, p.title, html`<h1>${p.title}</h1>
<p class="big">${v.name}</p>
<p>${p.intro}</p>
${v.saved ? html`<div class="notice" role="status">${p.saved}</div>` : ""}
${v.problems && v.problems.length > 0 ? html`<div class="errors" role="alert"><p>${p.problems}</p><ul>${v.problems.map((x) => html`<li>${x}</li>`)}</ul></div>` : ""}
<h2>${p.runs}</h2>
<ul>${v.parts.map((part) => html`<li>${runningNameOf(part)}${v.carried === part ? html` (${p.carried})` : ""}${v.parts.length > 1 && v.carried !== part ? html` <form method="post" action="/shops/${v.id}/parts/remove" class="inline">${csrf}<input type="hidden" name="part" value="${part}"><button class="btn" type="submit">${p.remove}</button></form>` : ""}</li>`)}</ul>
${v.limit !== undefined ? html`<p>${p.limit(v.limit)}</p>` : ""}
<h2>${p.add}</h2>
${v.addable.length === 0 ? html`<p>${p.none}</p>` : v.addable.map((a) => html`<form method="post" action="/shops/${v.id}/parts/add" autocomplete="off">${csrf}<input type="hidden" name="part" value="${a.part}"><input type="hidden" name="mode" value="form">
  <h3>${nameOf(a.part)}</h3>
  ${structuredPartFields(a.part, a.values)}
  <button class="btn primary" type="submit">${p.addButton}</button></form>
  <details><summary>${p.settings}</summary>
  <form method="post" action="/shops/${v.id}/parts/add" autocomplete="off">${csrf}<input type="hidden" name="part" value="${a.part}"><input type="hidden" name="mode" value="json">
  <label class="field"><span>${p.settings}</span><textarea name="block" rows="12" spellcheck="false">${a.block}</textarea></label>
  <p class="hint">${p.settingsNote}</p>
  <button class="btn" type="submit">${p.addButton}</button></form></details>`)}
<p><a href="/shops/${v.id}">${c.w.common.back}</a></p>`);
}
