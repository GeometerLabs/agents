# Templates

A **template** is a ready, tested agent for one recurring job, tailored by a settings file and run behind Geometer's limits, approvals and record. Deploy them with the [deploy bundle](../bundle/README.md) or run them locally straight from GitHub; the smaller code examples Geometer checks are in [../examples/](../examples/README.md).

Templates are grouped into four clear sections matching [agents.geometer.dev/agents/](https://agents.geometer.dev/agents/).

## Quick start (run any template locally in 2 commands)

Every template runs on your own machine with **zero paid accounts** using stand-in services (requires Go 1.24+ and Node 22+):

```sh
# 1. Build all Go template runtimes once
(cd go && go build -o bin/ ./cmd/...)

# 2. Run any template's tests and compiled-binary hand-check (example: Repair & alteration job card)
node --test templates/commerce/jobs/test/
node templates/commerce/jobs/scripts/hand-check.ts
```

---

## 1. Invoices, dues and credit

| Template | Folder | Go binary | Hand-check | Docs & guides |
| --- | --- | --- | --- | --- |
| **Outstanding invoice follow-up** | [commerce/invoices](commerce/invoices/README.md) | `go/bin/fees` | `Held 10 of 10` | [README](commerce/invoices/README.md) · [Explanation](commerce/invoices/Explanation.md) · [Sell guide](commerce/invoices/sell/guide.en.md) · [Guard spec](commerce/invoices/scripts/guard-spec.ts) |
| **Credit book** (*khata* mode) | [education/fees](education/fees/README.md) | `go/bin/fees` | `Held 5 of 5` | [README](education/fees/README.md) (`creditBook` settings block) |
| **Fee and dues collection** | [education/fees](education/fees/README.md) | `go/bin/fees` | `Held 27 of 27` | [README](education/fees/README.md) · [Explanation](education/fees/Explanation.md) · [Guard spec](education/fees/scripts/guard-spec.ts) |

## 2. Jobs, bookings and orders

| Template | Folder | Go binary | Hand-check | Docs & guides |
| --- | --- | --- | --- | --- |
| **Repair & alteration job card** | [commerce/jobs](commerce/jobs/README.md) | `go/bin/jobs` | `Held 12 of 12` | [README](commerce/jobs/README.md) · [Explanation](commerce/jobs/Explanation.md) · [Sell guide](commerce/jobs/sell/guide.en.md) · [Guard spec](commerce/jobs/scripts/guard-spec.ts) |
| **Bookings** *(incl. equipment rental)* | [commerce/bookings](commerce/bookings/README.md) | `go/bin/bookings` | `Held 36 of 36` | [README](commerce/bookings/README.md) · [Explanation](commerce/bookings/Explanation.md) |
| **Orders** *(incl. bakery batch sheet & pickup holds)* | [commerce/orders](commerce/orders/README.md) | `go/bin/orders` | Stand-in + batch-sheet tests | [README](commerce/orders/README.md) · [Explanation](commerce/orders/Explanation.md) · [Bakery example](commerce/orders/settings/sweet-crumb-bakery.example.json) |
| **Stock orders** | [commerce/stock-orders](commerce/stock-orders/README.md) | `go/bin/stock-orders` | Stand-in checks | [README](commerce/stock-orders/README.md) · [Explanation](commerce/stock-orders/Explanation.md) |
| **Shop of several parts** | [commerce/parts](commerce/parts/README.md) | `go/bin/parts` | Contract suite | [README](commerce/parts/README.md) |
| **Listings** *(free Streetlist shop page)* | [commerce/listings](commerce/listings/README.md) | `go/bin/listings` | Stand-in checks | [README](commerce/listings/README.md) *(no WhatsApp, money, or Guard)* |

## 3. Cohorts and support desks

| Template | Folder | Go binary | Hand-check | Docs & guides |
| --- | --- | --- | --- | --- |
| **Policy-and-refund desk** | [support/policy-refund-desk](support/policy-refund-desk/README.md) | `go/bin/refund-desk` | `Held 10 of 10` | [README](support/policy-refund-desk/README.md) · [Explanation](support/policy-refund-desk/Explanation.md) · [Sell guide](support/policy-refund-desk/sell/guide.en.md) · [OpenAPI](support/policy-refund-desk/openapi/refunds-desk.openapi.json) |
| **Enrolment and access desk** | [education/enrolment-desk](education/enrolment-desk/README.md) | `go/bin/fees` | `Held 8 of 8` | [README](education/enrolment-desk/README.md) · [Explanation](education/enrolment-desk/Explanation.md) · [Sell guide](education/enrolment-desk/sell/guide.en.md) · [Guard spec](education/enrolment-desk/scripts/guard-spec.ts) |

## 4. Village, community and public-access learning

Low-cost templates designed for villages, small towns, committees, families, farmers and students (design specs open for public comment also remain in [community/](community/README.md): [self-help-group](community/self-help-group/README.md), [community-fund](community/community-fund/README.md), [meeting-follow-through](community/meeting-follow-through/README.md)):

| Template | Folder | Go binary | Hand-check | Docs & guides |
| --- | --- | --- | --- | --- |
| **Community & committee fund book** | [public/fund-book](public/fund-book/README.md) | `go/bin/fees` | `Held 8 of 8` | [README](public/fund-book/README.md) · [Explanation](public/fund-book/Explanation.md) · [Guide](public/fund-book/sell/guide.en.md) |
| **Official letter & document checklist desk** | [public/letter-checklist](public/letter-checklist/README.md) | `go/bin/desk` | `Held 8 of 8` | [README](public/letter-checklist/README.md) · [Explanation](public/letter-checklist/Explanation.md) · [Guide](public/letter-checklist/sell/guide.en.md) |
| **Study explainer (Wikipedia & NCERT)** | [education/study-explainer](education/study-explainer/README.md) | `go/bin/study` | `Held 8 of 8` | [README](education/study-explainer/README.md) · [Explanation](education/study-explainer/Explanation.md) · [Guide](education/study-explainer/sell/guide.en.md) |
| **Everyday English practice** | [education/english-practice](education/english-practice/README.md) | `go/bin/study` | `Held 7 of 7` | [README](education/english-practice/README.md) · [Explanation](education/english-practice/Explanation.md) · [Guide](education/english-practice/sell/guide.en.md) |
| **Bill, warranty & renewal vault** | [public/bill-vault](public/bill-vault/README.md) | `go/bin/vault` | `Held 7 of 7` | [README](public/bill-vault/README.md) · [Explanation](public/bill-vault/Explanation.md) · [Guide](public/bill-vault/sell/guide.en.md) |
| **Mandi net-price & season cost tracker** | [public/mandi-tracker](public/mandi-tracker/README.md) | `go/bin/mandi` | `Held 7 of 7` | [README](public/mandi-tracker/README.md) · [Explanation](public/mandi-tracker/Explanation.md) · [Guide](public/mandi-tracker/sell/guide.en.md) |

---

## Contributing and structure

[SELL-GUIDE.md](SELL-GUIDE.md) is the spec every template follows for its local selling/deployment guide; how to add or contribute a template is in [../CONTRIBUTING.md](../CONTRIBUTING.md); shared modules live in [../modules/](../modules/README.md).

Every runnable template follows the same layout: `package.json`, `template.json`, `README.md`, `Explanation.md`, `Deferred.md`, `settings/*.example.json`, `scripts/hand-check.ts`, `scripts/guard-spec.ts`, `sell/guide.en.md`, and `test/`.
