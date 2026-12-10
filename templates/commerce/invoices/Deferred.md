# Deferred items: Outstanding invoice follow-up (`invoices`)

- **Live WhatsApp & Razorpay runs**: Tested against local HTTP stand-ins and stub Guard only; real Meta template approval (`invoice_reminder`, `invoice_owner_notice`, `invoice_buyer_notice`) and live gateway credentials are required before live use.
- **Native-speaker translations**: English messages are deterministic and verified; Hindi, Malayalam, and Kannada invoice packs require native-speaker review before live deployment.
- **Private PDF bill viewer**: `billRef` is carried on reminders when `allowBillAttachment` is enabled; authenticated PDF file hosting via private tokens is deferred to the panel integration step.
- **Tally / Zoho Books auto-sync**: Current intake is deterministic CSV upload and WhatsApp commands; direct ERP connectors are out of scope for Wave 1.
- **Credit book merge**: Merging `creditBook` into `invoices` as `mode: "khata"` is deferred until both lanes have pilot feedback.
