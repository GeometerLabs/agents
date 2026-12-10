# Deferred: Repair & alteration job card (`jobs`)

Items explicitly left for follow-up streams before live shop rollout (not claimed as complete today):

1. **Bundle & panel integration**: Registering `jobs` in `agents/bundle/panel/templates.ts`, adding the owner job-card board view in the web panel, and wiring `geometer shop add --template jobs` (outside W2.1 file ownership in this stream).
2. **Multi-part shop registration**: Registering `internal/jobs` in `agents/go/internal/parts/parts.go` so one WhatsApp number can run `jobs` alongside `stock-orders` and `invoices` (`internal/jobs/part.go` is already ready).
3. **Storefront flip**: Moving `jobs` from `state: "plan"` to `state: "now"` in `public-web/src/components/home/data.ts` and `agents/templates/README.md` once panel wiring and live Guard binary test are completed.
4. **Live `geo-guard` binary compilation test**: Verifying `scripts/guard-spec.ts` output directly with `geo-guard compile` in CI where the Rust `geo-guard` binary is installed (currently verified against `modules/payments/guard-limits.ts` evaluators and HTTP stand-in Guard).
5. **Live WhatsApp & Razorpay soak test**: Real Meta template approval (`whatsapp-templates.json`), Gupshup/Cloud API webhook verification, and live Razorpay settlement reconciliation.
6. **Native speaker review**: Native review of the Hindi (`hi`), Malayalam (`ml`), and Kannada (`kn`) wording in `internal/jobs/words.go` and `whatsapp-templates.json` (machine-written on 9 December 2026).
7. **Localized sell guides & one-pagers**: Translating `sell/guide.en.md` into `hi`, `ml`, `kn` and creating printable `sell/one-pager.<lang>.html` sheets.
8. **Voice note intake**: Wiring `internal/voice` transcription for spoken fault descriptions or alteration notes.
