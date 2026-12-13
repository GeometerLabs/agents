// The words of the invoice follow-up phone form (the Fees template's `invoices` variant, W1.1): company name, optional GSTIN, seed open bills
// ("Buyer, Phone, Invoice No, Amount, YYYY-MM-DD"), reminder schedule and hour, max invoice amount, delivery mode (one-tap WhatsApp vs automatic WhatsApp),
// batch approval, and validation messages in English, Hindi, Malayalam and Kannada.
// Hindi, Malayalam and Kannada are machine-written and wait for a native reader like the rest of the panel's words.
import type { Language } from "../../modules/language/languages.ts";
import { wordsLanguage } from "./languages.ts";
import type { Words } from "./words.ts";

export interface InvoicesWords {
  steps: { business: string; rules: string };
  business: {
    name: string;
    companyName: string;
    companyNameHelp: string;
    gstin: string;
    gstinHelp: string;
    address: string;
    seed: string;
    seedHelp: string;
    numbersNote: string;
  };
  rules: {
    dueDays: string;
    scheduleDays: string;
    scheduleDaysHelp: string;
    hour: string;
    maxReminders: string;
    maxInvoice: string;
    maxInvoiceHelp: string;
    deliveryMode: string;
    deliveryManual: string;
    deliveryWhatsapp: string;
    deliveryAuto: string;
    deliveryHelp: string;
    requireBatchApproval: string;
    requireBatchApprovalHelp: string;
    allowBillAttachment: string;
    partAllowed: string;
    partMin: string;
    refund: string;
    refundHelp: string;
    firstNote: string;
  };
  /** The shop page: open invoices in one line. */
  summary: (count: number, owedInr: string) => string;
  problems: {
    tooMany: (n: number) => string;
    lineBad: (row: number) => string;
    number: (row: number) => string;
    amount: (row: number) => string;
    dueDate: (row: number) => string;
    twice: (row: number) => string;
    dueDaysBad: string;
    scheduleBad: string;
    hourBad: string;
    maxRemindersBad: string;
    maxInvoiceBad: string;
    deliveryBad: string;
    partBad: string;
    refundBad: string;
  };
}

export const INVOICES_WORDS: Record<Language, InvoicesWords> = {
  en: {
    steps: { business: "Company and open bills", rules: "Follow-up schedule and limits" },
    business: {
      name: "Shop or business name",
      companyName: "Billing / company name (optional)",
      companyNameHelp: "Shown on invoice reminders. Leave empty to use the business name above.",
      gstin: "GSTIN (optional)",
      gstinHelp: "Display only on bill reminders; no tax calculation is performed.",
      address: "Address (optional)",
      seed: "Open bills today (optional)",
      seedHelp: "One bill per line: Buyer, Phone, Invoice No, Amount, YYYY-MM-DD. Example: Balaji Hardware, 98450 12345, INV-101, 18500, 2026-12-20. Leave empty to add bills later on your owner page or via CSV.",
      numbersNote: "Buyer numbers stay on the shop's server. Nothing is sent to anyone now: reminders go only after you approve the batch (or tap send in one-tap WhatsApp mode).",
    },
    rules: {
      dueDays: "Default due days for new bills (0 to 180)",
      scheduleDays: "Reminder schedule (days from due date)",
      scheduleDaysHelp: "Comma-separated whole days from -30 to 120. Example: -3, 0, 5, 10 (3 days before, on due date, 5 and 10 days after).",
      hour: "Reminder hour (6 to 21)",
      maxReminders: "Most reminders per bill (1 to 12)",
      maxInvoice: "Max invoice amount (₹)",
      maxInvoiceHelp: "A payment link is never for more than this. Stops a mistyped amount.",
      deliveryMode: "How reminders are sent",
      deliveryManual: "One-tap WhatsApp (open prefilled message on your phone — no WhatsApp API needed)",
      deliveryWhatsapp: "Automatic WhatsApp (through the shop's WhatsApp Business API)",
      deliveryAuto: "Automatic when WhatsApp is connected, otherwise one-tap WhatsApp",
      deliveryHelp: "If you start without WhatsApp API in the accounts step, one-tap WhatsApp is selected automatically.",
      requireBatchApproval: "Require owner approval for each daily reminder batch",
      requireBatchApprovalHelp: "Recommended: you see the exact list of buyers and rupee total before any follow-up goes out.",
      allowBillAttachment: "Allow attaching bill PDF or image reference",
      partAllowed: "Buyers may pay part",
      partMin: "Least part payment (₹)",
      refund: "Refund the agent may ask for on its own (₹)",
      refundHelp: "Above this, the owner approves each refund.",
      firstNote: "Once a payment is verified or marked received by the owner (UPI, NEFT, or cash), follow-up reminders stop immediately.",
    },
    summary: (n, owed) => `${n} open bills at setup · ${owed} total`,
    problems: {
      tooMany: (n) => `At most ${n} bills here. Import more after setup from the owner page.`,
      lineBad: (r) => `Line ${r}: write Buyer, Phone, Invoice No, Amount, YYYY-MM-DD with commas between.`,
      number: (r) => `Line ${r}: the buyer's WhatsApp number does not look right. Write ten digits, or + and the country code.`,
      amount: (r) => `Line ${r}: the bill amount must be whole rupees above 0, up to the max invoice amount.`,
      dueDate: (r) => `Line ${r}: the due date must be a real date written as YYYY-MM-DD (for example 2026-12-20).`,
      twice: (r) => `Line ${r}: this invoice number already appears on an earlier line.`,
      dueDaysBad: "Default due days must be a whole number from 0 to 180.",
      scheduleBad: "Reminder schedule must be 1 to 12 unique whole days from -30 to 120, for example -3, 0, 5, 10.",
      hourBad: "The reminder hour must be from 6 to 21.",
      maxRemindersBad: "Most reminders per bill must be from 1 to 12.",
      maxInvoiceBad: "Max invoice amount must be whole rupees from 1 to 1,00,00,000.",
      deliveryBad: "Choose one-tap WhatsApp, automatic WhatsApp, or automatic fallback.",
      partBad: "The least part payment must be whole rupees above 0.",
      refundBad: "The refund limit must be whole rupees.",
    },
  },
  hi: {
    steps: { business: "कंपनी और बाकी बिल", rules: "फ़ॉलो-अप समय और सीमाएँ" },
    business: {
      name: "दुकान या व्यवसाय का नाम",
      companyName: "बिलिंग / कंपनी का नाम (ज़रूरी नहीं)",
      companyNameHelp: "बिल की याद में यही नाम दिखेगा। खाली छोड़ें तो ऊपर वाला नाम इस्तेमाल होगा।",
      gstin: "GSTIN (ज़रूरी नहीं)",
      gstinHelp: "सिर्फ़ बिल की याद में दिखाने के लिए; कोई टैक्स गणना नहीं होती।",
      address: "पता (ज़रूरी नहीं)",
      seed: "आज के बाकी बिल (ज़रूरी नहीं)",
      seedHelp: "हर लाइन पर एक बिल: खरीदार, फ़ोन, बिल नंबर, रकम, YYYY-MM-DD। उदाहरण: Balaji Hardware, 98450 12345, INV-101, 18500, 2026-12-20। बाद में मालिक पेज या CSV से जोड़ने के लिए खाली छोड़ें।",
      numbersNote: "खरीदारों के नंबर दुकान के सर्वर पर ही रहते हैं। अभी किसी को कुछ नहीं भेजा जाता: याद तभी जाती है जब आप बैच मंज़ूर करें (या वन-टैप WhatsApp से भेजें)।",
    },
    rules: {
      dueDays: "नए बिल की सामान्य देय अवधि (0 से 180 दिन)",
      scheduleDays: "याद का समय (देय तारीख़ से दिन)",
      scheduleDaysHelp: "-30 से 120 के बीच कॉमा लगाकर पूरे दिन लिखें। उदाहरण: -3, 0, 5, 10 (3 दिन पहले, देय तारीख़ पर, 5 और 10 दिन बाद)।",
      hour: "याद का घंटा (6 से 21)",
      maxReminders: "एक बिल पर ज़्यादा से ज़्यादा याद (1 से 12)",
      maxInvoice: "अधिकतम बिल रकम (₹)",
      maxInvoiceHelp: "भुगतान लिंक कभी इससे ज़्यादा का नहीं बनता। गलत टाइप हुई रकम रोकता है।",
      deliveryMode: "याद कैसे भेजी जाए",
      deliveryManual: "वन-टैप WhatsApp (अपने फ़ोन पर तैयार संदेश खोलें — WhatsApp API ज़रूरी नहीं)",
      deliveryWhatsapp: "ऑटोमैटिक WhatsApp (दुकान के WhatsApp Business API से)",
      deliveryAuto: "WhatsApp जुड़ा हो तो ऑटोमैटिक, वरना वन-टैप WhatsApp",
      deliveryHelp: "अगर आप खाते के चरण में WhatsApp API के बिना शुरू करते हैं, तो वन-टैप WhatsApp अपने आप चुन लिया जाता है।",
      requireBatchApproval: "हर दिन के रिमाइंडर बैच से पहले मालिक की मंज़ूरी ज़रूरी",
      requireBatchApprovalHelp: "सुझाव: कोई भी याद जाने से पहले आपको खरीदारों की पूरी सूची और कुल रुपये दिखते हैं।",
      allowBillAttachment: "बिल PDF या तस्वीर का संदर्भ जोड़ने की अनुमति दें",
      partAllowed: "खरीदार कुछ हिस्सा भर सकते हैं",
      partMin: "सबसे कम हिस्सा (₹)",
      refund: "एजेंट ख़ुद जितना रिफंड माँग सकता है (₹)",
      refundHelp: "इससे ऊपर हर रिफंड मालिक मंज़ूर करते हैं।",
      firstNote: "भुगतान की पुष्टि होते ही या मालिक द्वारा प्राप्त दर्ज करते ही (UPI, NEFT या नकद), यादें तुरंत रुक जाती हैं।",
    },
    summary: (n, owed) => `सेटअप पर ${n} बाकी बिल · कुल ${owed}`,
    problems: {
      tooMany: (n) => `यहाँ ज़्यादा से ज़्यादा ${n} बिल। सेटअप के बाद मालिक पेज से और जोड़ें।`,
      lineBad: (r) => `लाइन ${r}: खरीदार, फ़ोन, बिल नंबर, रकम, YYYY-MM-DD कॉमा लगाकर लिखें।`,
      number: (r) => `लाइन ${r}: खरीदार का WhatsApp नंबर सही नहीं लगता। दस अंक लिखें, या + और देश का कोड।`,
      amount: (r) => `लाइन ${r}: बिल की रकम 0 से ऊपर पूरे रुपये में, अधिकतम बिल रकम तक हो।`,
      dueDate: (r) => `लाइन ${r}: देय तारीख़ YYYY-MM-DD जैसी सही तारीख़ होनी चाहिए (उदाहरण 2026-12-20)।`,
      twice: (r) => `लाइन ${r}: यह बिल नंबर पहले की लाइन में आ चुका है।`,
      dueDaysBad: "देय अवधि 0 से 180 के बीच पूरी संख्या होनी चाहिए।",
      scheduleBad: "याद के दिन -30 से 120 के बीच 1 से 12 अलग-अलग पूरे दिन होने चाहिए, जैसे -3, 0, 5, 10।",
      hourBad: "याद का घंटा 6 से 21 के बीच हो।",
      maxRemindersBad: "एक बिल पर ज़्यादा से ज़्यादा याद 1 से 12 के बीच हो।",
      maxInvoiceBad: "अधिकतम बिल रकम 1 से 1,00,00,000 पूरे रुपये हो।",
      deliveryBad: "वन-टैप WhatsApp, ऑटोमैटिक WhatsApp या ऑटो चुनें।",
      partBad: "सबसे कम हिस्सा 0 से ऊपर पूरे रुपये हो।",
      refundBad: "रिफंड सीमा पूरे रुपये में हो।",
    },
  },
  ml: {
    steps: { business: "കമ്പനിയും ബാക്കി ബില്ലുകളും", rules: "ഓർമ്മപ്പെടുത്തൽ സമയവും പരിധികളും" },
    business: {
      name: "കടയുടെ അല്ലെങ്കിൽ ബിസിനസിന്റെ പേര്",
      companyName: "ബില്ലിംഗ് / കമ്പനിയുടെ പേര് (നിർബന്ധമില്ല)",
      companyNameHelp: "ബിൽ ഓർമ്മപ്പെടുത്തലുകളിൽ കാണിക്കും. മുകളിലുള്ള പേര് ഉപയോഗിക്കാൻ ഒഴിച്ചിടുക.",
      gstin: "GSTIN (നിർബന്ധമില്ല)",
      gstinHelp: "ബിൽ ഓർമ്മപ്പെടുത്തലിൽ കാണിക്കാൻ മാത്രം; നികുതി കണക്കുകൂട്ടൽ ഇല്ല.",
      address: "വിലാസം (നിർബന്ധമില്ല)",
      seed: "ഇന്ന് ബാക്കിയുള്ള ബില്ലുകൾ (നിർബന്ധമില്ല)",
      seedHelp: "ഓരോ വരിയിലും ഒരു ബിൽ: വാങ്ങുന്നയാൾ, ഫോൺ, ബിൽ നമ്പർ, തുക, YYYY-MM-DD. ഉദാഹരണം: Balaji Hardware, 98450 12345, INV-101, 18500, 2026-12-20. പിന്നീട് ഉടമ പേജിൽ നിന്നോ CSV വഴിയോ ചേർക്കാൻ ഒഴിച്ചിടുക.",
      numbersNote: "വാങ്ങുന്നവരുടെ നമ്പറുകൾ കടയുടെ സെർവറിൽ മാത്രം നിൽക്കും. ഇപ്പോൾ ആർക്കും ഒന്നും അയയ്ക്കില്ല: നിങ്ങൾ ബാച്ച് അംഗീകരിക്കുമ്പോഴോ വൺ-ടാപ്പ് WhatsApp അമർത്തുമ്പോഴോ മാത്രം ഓർമ്മപ്പെടുത്തലുകൾ പോകും.",
    },
    rules: {
      dueDays: "പുതിയ ബില്ലുകളുടെ സാധാരണ അടവ് ദിവസങ്ങൾ (0 മുതൽ 180)",
      scheduleDays: "ഓർമ്മപ്പെടുത്തൽ ദിവസങ്ങൾ (അടവ് തീയതിയിൽ നിന്ന്)",
      scheduleDaysHelp: "-30 മുതൽ 120 വരെയുള്ള പൂർണ്ണ ദിവസങ്ങൾ കോമ ഇട്ട് എഴുതുക. ഉദാഹരണം: -3, 0, 5, 10.",
      hour: "ഓർമ്മപ്പെടുത്തലിന്റെ മണിക്കൂർ (6 മുതൽ 21)",
      maxReminders: "ഒരു ബില്ലിന് പരമാവധി ഓർമ്മപ്പെടുത്തലുകൾ (1 മുതൽ 12)",
      maxInvoice: "പരമാവധി ബിൽ തുക (₹)",
      maxInvoiceHelp: "പേയ്മെന്റ് ലിങ്ക് ഒരിക്കലും ഇതിൽ കൂടില്ല. തെറ്റായി ടൈപ്പ് ചെയ്ത തുക തടയുന്നു.",
      deliveryMode: "ഓർമ്മപ്പെടുത്തലുകൾ അയയ്ക്കുന്ന രീതി",
      deliveryManual: "വൺ-ടാപ്പ് WhatsApp (ഫോണിൽ തയ്യാറാക്കിയ സന്ദേശം തുറക്കുക — WhatsApp API വേണ്ട)",
      deliveryWhatsapp: "ഓട്ടോമാറ്റിക് WhatsApp (കടയുടെ WhatsApp Business API വഴി)",
      deliveryAuto: "WhatsApp ബന്ധിപ്പിച്ചാൽ ഓട്ടോമാറ്റിക്, അല്ലെങ്കിൽ വൺ-ടാപ്പ് WhatsApp",
      deliveryHelp: "അക്കൗണ്ട് ഘട്ടത്തിൽ WhatsApp API ഇല്ലാതെ തുടങ്ങിയാൽ വൺ-ടാപ്പ് WhatsApp തനിയെ തിരഞ്ഞെടുക്കും.",
      requireBatchApproval: "ഓരോ ദിവസത്തെ ഓർമ്മപ്പെടുത്തൽ ബാച്ചിനും ഉടമയുടെ അംഗീകാരം വേണം",
      requireBatchApprovalHelp: "ശുപാർശ: സന്ദേശം പോകുന്നതിന് മുമ്പ് വാങ്ങുന്നവരുടെ പട്ടികയും ആകെ തുകയും കാണാം.",
      allowBillAttachment: "ബിൽ PDF അല്ലെങ്കിൽ ചിത്രം സൂചനയായി ചേർക്കാൻ അനുവദിക്കുക",
      partAllowed: "വാങ്ങുന്നവർക്ക് ഭാഗം അടയ്ക്കാം",
      partMin: "ഏറ്റവും കുറഞ്ഞ ഭാഗം (₹)",
      refund: "ഏജന്റിന് സ്വയം ചോദിക്കാവുന്ന റീഫണ്ട് (₹)",
      refundHelp: "ഇതിനു മുകളിൽ ഓരോ റീഫണ്ടും ഉടമ അംഗീകരിക്കണം.",
      firstNote: "പേയ്മെന്റ് ഉറപ്പാക്കിയാലോ ഉടമ കിട്ടി എന്ന് രേഖപ്പെടുത്തിയാലോ (UPI, NEFT, പണം), ഓർമ്മപ്പെടുത്തലുകൾ ഉടൻ നിൽക്കും.",
    },
    summary: (n, owed) => `സജ്ജീകരണ സമയത്ത് ${n} ബാക്കി ബില്ലുകൾ · ആകെ ${owed}`,
    problems: {
      tooMany: (n) => `ഇവിടെ പരമാവധി ${n} ബില്ലുകൾ. സജ്ജീകരണത്തിന് ശേഷം ഉടമ പേജിൽ നിന്ന് കൂടുതൽ ചേർക്കാം.`,
      lineBad: (r) => `വരി ${r}: വാങ്ങുന്നയാൾ, ഫോൺ, ബിൽ നമ്പർ, തുക, YYYY-MM-DD എന്നിവ കോമ ഇട്ട് എഴുതുക.`,
      number: (r) => `വരി ${r}: വാങ്ങുന്നയാളുടെ WhatsApp നമ്പർ ശരിയല്ല. പത്ത് അക്കങ്ങൾ, അല്ലെങ്കിൽ + ഉം രാജ്യ കോഡും എഴുതുക.`,
      amount: (r) => `വരി ${r}: ബിൽ തുക 0-ന് മുകളിൽ പൂർണ്ണ രൂപയിൽ, പരമാവധി ബിൽ തുക വരെ ആയിരിക്കണം.`,
      dueDate: (r) => `വരി ${r}: അടവ് തീയതി YYYY-MM-DD രൂപത്തിൽ ശരിയായ തീയതി ആയിരിക്കണം (ഉദാഹരണം 2026-12-20).`,
      twice: (r) => `വരി ${r}: ഈ ബിൽ നമ്പർ മുമ്പത്തെ വരിയിലുണ്ട്.`,
      dueDaysBad: "അടവ് ദിവസങ്ങൾ 0 മുതൽ 180 വരെയുള്ള പൂർണ്ണ സംഖ്യ ആയിരിക്കണം.",
      scheduleBad: "ഓർമ്മപ്പെടുത്തൽ ദിവസങ്ങൾ -30 മുതൽ 120 വരെയുള്ള 1 മുതൽ 12 വ്യത്യസ്ത ദിവസങ്ങൾ ആയിരിക്കണം (ഉദാഹരണം -3, 0, 5, 10).",
      hourBad: "ഓർമ്മപ്പെടുത്തലിന്റെ മണിക്കൂർ 6 മുതൽ 21 വരെ ആയിരിക്കണം.",
      maxRemindersBad: "ഒരു ബില്ലിനുള്ള പരമാവധി ഓർമ്മപ്പെടുത്തലുകൾ 1 മുതൽ 12 വരെ ആയിരിക്കണം.",
      maxInvoiceBad: "പരമാവധി ബിൽ തുക 1 മുതൽ 1,00,00,000 വരെ പൂർണ്ണ രൂപ ആയിരിക്കണം.",
      deliveryBad: "വൺ-ടാപ്പ് WhatsApp, ഓട്ടോമാറ്റിക് WhatsApp അല്ലെങ്കിൽ ഓട്ടോ തിരഞ്ഞെടുക്കുക.",
      partBad: "ഏറ്റവും കുറഞ്ഞ ഭാഗം 0-ന് മുകളിൽ പൂർണ്ണ രൂപ ആയിരിക്കണം.",
      refundBad: "റീഫണ്ട് പരിധി പൂർണ്ണ രൂപയിൽ ആയിരിക്കണം.",
    },
  },
  kn: {
    steps: { business: "ಕಂಪನಿ ಮತ್ತು ಬಾಕಿ ಬಿಲ್‌ಗಳು", rules: "ಫಾಲೋ-ಅಪ್ ವೇಳಾಪಟ್ಟಿ ಮತ್ತು ಮಿತಿಗಳು" },
    business: {
      name: "ಅಂಗಡಿ ಅಥವಾ ವ್ಯವಹಾರದ ಹೆಸರು",
      companyName: "ಬಿಲ್ಲಿಂಗ್ / ಕಂಪನಿಯ ಹೆಸರು (ಐಚ್ಛಿಕ)",
      companyNameHelp: "ಬಿಲ್ ನೆನಪುಗಳಲ್ಲಿ ತೋರಿಸಲಾಗುತ್ತದೆ. ಮೇಲಿನ ಹೆಸರನ್ನೇ ಬಳಸಲು ಖಾಲಿ ಬಿಡಿ.",
      gstin: "GSTIN (ಐಚ್ಛಿಕ)",
      gstinHelp: "ಬಿಲ್ ನೆನಪಿನಲ್ಲಿ ತೋರಿಸಲು ಮಾತ್ರ; ಯಾವುದೇ ತೆರಿಗೆ ಲೆಕ್ಕಾಚಾರ ಮಾಡಲಾಗುವುದಿಲ್ಲ.",
      address: "ವಿಳಾಸ (ಐಚ್ಛಿಕ)",
      seed: "ಇಂದು ಬಾಕಿ ಇರುವ ಬಿಲ್‌ಗಳು (ಐಚ್ಛಿಕ)",
      seedHelp: "ಪ್ರತಿ ಸಾಲಿನಲ್ಲಿ ಒಂದು ಬಿಲ್: ಖರೀದಿದಾರರು, ಫೋನ್, ಬಿಲ್ ಸಂಖ್ಯೆ, ಮೊತ್ತ, YYYY-MM-DD. ಉದಾಹರಣೆ: Balaji Hardware, 98450 12345, INV-101, 18500, 2026-12-20. ನಂತರ ಮಾಲೀಕರ ಪುಟ ಅಥವಾ CSV ಮೂಲಕ ಸೇರಿಸಲು ಖಾಲಿ ಬಿಡಿ.",
      numbersNote: "ಖರೀದಿದಾರರ ಸಂಖ್ಯೆಗಳು ಅಂಗಡಿಯ ಸರ್ವರ್‌ನಲ್ಲೇ ಇರುತ್ತವೆ. ಈಗ ಯಾರಿಗೂ ಏನೂ ಕಳುಹಿಸುವುದಿಲ್ಲ: ನೀವು ಬ್ಯಾಚ್ ಒಪ್ಪಿದ ನಂತರ (ಅಥವಾ ಒನ್-ಟ್ಯಾಪ್ WhatsApp ಒತ್ತಿದಾಗ) ಮಾತ್ರ ನೆನಪುಗಳು ಹೋಗುತ್ತವೆ.",
    },
    rules: {
      dueDays: "ಹೊಸ ಬಿಲ್‌ಗಳ ಸಾಮಾನ್ಯ ಗಡುವು ದಿನಗಳು (0 ರಿಂದ 180)",
      scheduleDays: "ನೆನಪಿನ ವೇಳಾಪಟ್ಟಿ (ಗಡುವು ದಿನಾಂಕದಿಂದ ದಿನಗಳು)",
      scheduleDaysHelp: "-30 ರಿಂದ 120 ರವರೆಗಿನ ಪೂರ್ಣ ದಿನಗಳನ್ನು ಅಲ್ಪವಿರಾಮದಿಂದ ಬರೆಯಿರಿ. ಉದಾಹರಣೆ: -3, 0, 5, 10.",
      hour: "ನೆನಪಿನ ಗಂಟೆ (6 ರಿಂದ 21)",
      maxReminders: "ಒಂದು ಬಿಲ್‌ಗೆ ಹೆಚ್ಚೆಂದರೆ ನೆನಪುಗಳು (1 ರಿಂದ 12)",
      maxInvoice: "ಗರಿಷ್ಠ ಬಿಲ್ ಮೊತ್ತ (₹)",
      maxInvoiceHelp: "ಪಾವತಿ ಲಿಂಕ್ ಎಂದಿಗೂ ಇದಕ್ಕಿಂತ ಹೆಚ್ಚಿರುವುದಿಲ್ಲ. ತಪ್ಪಾಗಿ ಟೈಪ್ ಮಾಡಿದ ಮೊತ್ತವನ್ನು ತಡೆಯುತ್ತದೆ.",
      deliveryMode: "ನೆನಪುಗಳನ್ನು ಹೇಗೆ ಕಳುಹಿಸಬೇಕು",
      deliveryManual: "ಒನ್-ಟ್ಯಾಪ್ WhatsApp (ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಸಿದ್ಧ ಸಂದೇಶ ತೆರೆಯಿರಿ — WhatsApp API ಅಗತ್ಯವಿಲ್ಲ)",
      deliveryWhatsapp: "ಸ್ವಯಂಚಾಲಿತ WhatsApp (ಅಂಗಡಿಯ WhatsApp Business API ಮೂಲಕ)",
      deliveryAuto: "WhatsApp ಸಂಪರ್ಕವಿದ್ದರೆ ಸ್ವಯಂಚಾಲಿತ, ಇಲ್ಲದಿದ್ದರೆ ಒನ್-ಟ್ಯಾಪ್ WhatsApp",
      deliveryHelp: "ಖಾತೆ ಹಂತದಲ್ಲಿ WhatsApp API ಇಲ್ಲದೆ ಪ್ರಾರಂಭಿಸಿದರೆ, ಒನ್-ಟ್ಯಾಪ್ WhatsApp ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಆಯ್ಕೆಯಾಗುತ್ತದೆ.",
      requireBatchApproval: "ಪ್ರತಿ ದಿನದ ನೆನಪಿನ ಬ್ಯಾಚ್‌ಗೆ ಮಾಲೀಕರ ಒಪ್ಪಿಗೆ ಅಗತ್ಯ",
      requireBatchApprovalHelp: "ಶಿಫಾರಸು: ಯಾವುದೇ ನೆನಪು ಹೋಗುವ ಮೊದಲು ಖರೀದಿದಾರರ ಪಟ್ಟಿ ಮತ್ತು ಒಟ್ಟು ಮೊತ್ತವನ್ನು ನೀವು ನೋಡುತ್ತೀರಿ.",
      allowBillAttachment: "ಬಿಲ್ PDF ಅಥವಾ ಚಿತ್ರದ ಉಲ್ಲೇಖ ಸೇರಿಸಲು ಅನುಮತಿಸಿ",
      partAllowed: "ಖರೀದಿದಾರರು ಭಾಗ ಪಾವತಿಸಬಹುದು",
      partMin: "ಕನಿಷ್ಠ ಭಾಗ (₹)",
      refund: "ಏಜೆಂಟ್ ತಾನೇ ಕೇಳಬಹುದಾದ ರೀಫಂಡ್ (₹)",
      refundHelp: "ಇದಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ಪ್ರತಿ ರೀಫಂಡ್‌ಗೆ ಮಾಲೀಕರ ಒಪ್ಪಿಗೆ ಬೇಕು.",
      firstNote: "ಪಾವತಿ ದೃಢಪಟ್ಟ ತಕ್ಷಣ ಅಥವಾ ಮಾಲೀಕರು ಬಂದಿದೆ ಎಂದು ಗುರುತಿಸಿದ ತಕ್ಷಣ (UPI, NEFT, ನಗದು), ನೆನಪುಗಳು ತಕ್ಷಣ ನಿಲ್ಲುತ್ತವೆ.",
    },
    summary: (n, owed) => `ಹೊಂದಿಸುವಾಗ ${n} ಬಾಕಿ ಬಿಲ್‌ಗಳು · ಒಟ್ಟು ${owed}`,
    problems: {
      tooMany: (n) => `ಇಲ್ಲಿ ಹೆಚ್ಚೆಂದರೆ ${n} ಬಿಲ್‌ಗಳು. ಹೊಂದಿಸಿದ ನಂತರ ಮಾಲೀಕರ ಪುಟದಿಂದ ಇನ್ನಷ್ಟು ಸೇರಿಸಿ.`,
      lineBad: (r) => `ಸಾಲು ${r}: ಖರೀದಿದಾರರು, ಫೋನ್, ಬಿಲ್ ಸಂಖ್ಯೆ, ಮೊತ್ತ, YYYY-MM-DD ಅಲ್ಪವಿರಾಮದಿಂದ ಬರೆಯಿರಿ.`,
      number: (r) => `ಸಾಲು ${r}: ಖರೀದಿದಾರರ WhatsApp ಸಂಖ್ಯೆ ಸರಿಯಾಗಿಲ್ಲ. ಹತ್ತು ಅಂಕೆಗಳು, ಅಥವಾ + ಮತ್ತು ದೇಶದ ಕೋಡ್ ಬರೆಯಿರಿ.`,
      amount: (r) => `ಸಾಲು ${r}: ಬಿಲ್ ಮೊತ್ತ 0 ಕ್ಕಿಂತ ಹೆಚ್ಚು ಪೂರ್ಣ ರೂಪಾಯಿಯಲ್ಲಿ, ಗರಿಷ್ಠ ಬಿಲ್ ಮೊತ್ತದವರೆಗೆ ಇರಬೇಕು.`,
      dueDate: (r) => `ಸಾಲು ${r}: ಗಡುವು ದಿನಾಂಕ YYYY-MM-DD ರೂಪದಲ್ಲಿ ಸರಿಯಾದ ದಿನಾಂಕವಾಗಿರಬೇಕು (ಉದಾಹರಣೆ 2026-12-20).`,
      twice: (r) => `ಸಾಲು ${r}: ಈ ಬಿಲ್ ಸಂಖ್ಯೆ ಹಿಂದಿನ ಸಾಲಿನಲ್ಲಿ ಈಗಾಗಲೇ ಇದೆ.`,
      dueDaysBad: "ಗಡುವು ದಿನಗಳು 0 ರಿಂದ 180 ರವರೆಗಿನ ಪೂರ್ಣ ಸಂಖ್ಯೆಯಾಗಿರಬೇಕು.",
      scheduleBad: "ನೆನಪಿನ ದಿನಗಳು -30 ರಿಂದ 120 ರವರೆಗಿನ 1 ರಿಂದ 12 ವಿಭಿನ್ನ ದಿನಗಳಾಗಿರಬೇಕು (ಉದಾಹರಣೆ -3, 0, 5, 10).",
      hourBad: "ನೆನಪಿನ ಗಂಟೆ 6 ರಿಂದ 21 ಇರಬೇಕು.",
      maxRemindersBad: "ಒಂದು ಬಿಲ್‌ಗೆ ಹೆಚ್ಚೆಂದರೆ ನೆನಪುಗಳು 1 ರಿಂದ 12 ಇರಬೇಕು.",
      maxInvoiceBad: "ಗರಿಷ್ಠ ಬಿಲ್ ಮೊತ್ತ 1 ರಿಂದ 1,00,00,000 ಪೂರ್ಣ ರೂಪಾಯಿ ಇರಬೇಕು.",
      deliveryBad: "ಒನ್-ಟ್ಯಾಪ್ WhatsApp, ಸ್ವಯಂಚಾಲಿತ WhatsApp ಅಥವಾ ಆಟೋ ಆಯ್ಕೆಮಾಡಿ.",
      partBad: "ಕನಿಷ್ಠ ಭಾಗ 0 ಕ್ಕಿಂತ ಹೆಚ್ಚು ಪೂರ್ಣ ರೂಪಾಯಿ ಇರಬೇಕು.",
      refundBad: "ರೀಫಂಡ್ ಮಿತಿ ಪೂರ್ಣ ರೂಪಾಯಿಯಲ್ಲಿ ಇರಬೇಕು.",
    },
  },
};

/** The invoices form's words for the panel's words of one language. */
export const invoicesWords = (w: Words): InvoicesWords => INVOICES_WORDS[wordsLanguage(w)];
