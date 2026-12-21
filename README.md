> **Status: Superseded / Consolidated (Geometer 2.0 Revamp — 21 Dec 2026)**
> This repository is retained intact pending post-release archival verification; existing sources have not been deleted.
> **Successor repositories:** [`geometer-sdk`](https://github.com/GeometerLabs/geometer-sdk) (examples, OpenAPI kit, IDE plugin, Go explore) and [`streetlist`](https://github.com/GeometerLabs/streetlist) (`shop-desk/` templates, modules, prices, bundle).
> See **[REVAMP_MIGRATION.md](REVAMP_MIGRATION.md)** for the full destination map, salvage baseline, and pre-archival recovery checklist.

# Geometer agents

**Verifiable transaction governance for AI agents.** Whenever an AI agent touches money or commitments, you need deterministic rules outside the LLM and cryptographic proof of what happened — with approvals bound to exact actions, hard caps, consent boundaries, crash-safe SQLite state, verifiable audit trails, and stand-in fault checks you can run locally in two commands with no paid account.

Whether you are a fintech building agent-governed payment flows, a software team wiring MCP servers and APIs, or a local Operator deploying a **composable Streetlist Shop Desk** (works with existing WhatsApp via one-tap send, with open machine-readable shop endpoints built in), the same Guard and certificate engine holds every rule outside the model.

- **Operators & local service providers:** deploy a composable Shop Desk (toggleable modules sharing one customer ledger, approval queue, and verifiable record: invoices with one-tap WhatsApp send, fees, credit book, bookings, orders, stock orders, jobs) from [templates/](templates/README.md) with [bundle/](bundle/README.md).
- **Builders & fintech teams:** run templates or [companies/](companies/README.md) (OpenAPI → Guard sidecar + approvals inbox + verifiable record export) with your own APIs, or study the 14 smaller reference agents in [examples/](examples/README.md).

## What is where

| Folder | What it holds |
| --- | --- |
| [templates/](templates/README.md) | **16 ready-to-run agent templates** across `commerce/`, `education/`, `support/` and `public/`, plus design specs in `community/` and the [sell guide spec](templates/SELL-GUIDE.md). |
| [go/](go/README.md) | Single-binary Go runtimes (`cmd/bookings`, `cmd/orders`, `cmd/fees`, `cmd/stock-orders`, `cmd/parts`, `cmd/listings`, `cmd/refund-desk`, `cmd/jobs`, `cmd/desk`, `cmd/study`, `cmd/vault`, `cmd/mandi`). |
| [companies/](companies/README.md) | Kit for teams running their own agents against their own APIs: OpenAPI JSON → reviewed Guard limits spec → sidecar + approvals inbox + verifiable record export. |
| [examples/](examples/README.md) | 14 small reference agents across `payments/`, `commerce/`, `support/`, `games/` and `science/`, each with intentional `broken/*.patch` fault demos for `try-broken.sh`. |
| [modules/](modules/README.md) | Shared template building blocks: language packs, payments, messaging, approvals, limits, signed records, reports, and stand-ins. |
| [bundle/](bundle/README.md) | Deploy bundle & setup panel: turns one folder per business into Docker Compose + Guard + approvals + encrypted backups. |
| [prices/](prices/README.md) | Dated price lists read by the panel and sell guides. |
| [plugin/](plugin/README.md) | Claude Code plugin for setting up and checking shop agents. |
| [scripts/](scripts/try-broken.sh) | `try-broken.sh`: applies an example agent's intentional one-line mistake patch (`examples/**/broken/*.patch`) to a copy so you can watch Geometer catch it. *(Do not apply `broken/*.patch` files to `main`.)* |

---

## Agent templates: ready to run locally

All templates below are built in Go and checked against stand-in services (`Held N of N`). None claims live production deployment; each README lists what was checked and what was not tested. See [templates/README.md](templates/README.md) for the full 2-command quickstart per template.

### 1. Invoices, dues and credit

| Template | For | Docs & guide | Go binary |
| --- | --- | --- | --- |
| [Outstanding invoice follow-up](templates/commerce/invoices/README.md) | Wholesalers, distributors & bookkeepers | [README](templates/commerce/invoices/README.md) · [Sell guide](templates/commerce/invoices/sell/guide.en.md) | `go/bin/fees` |
| [Credit book](templates/education/fees/README.md) | Retail shops (*khata* reminders via `creditBook` block) | [README](templates/education/fees/README.md) | `go/bin/fees` |
| [Fee and dues collection](templates/education/fees/README.md) | Tuition centres, societies & groups | [README](templates/education/fees/README.md) | `go/bin/fees` |

### 2. Jobs, bookings and orders

| Template | For | Docs & guide | Go binary |
| --- | --- | --- | --- |
| [Repair & alteration job card](templates/commerce/jobs/README.md) | Appliance/AC/electronics/two-wheeler repair shops & boutiques | [README](templates/commerce/jobs/README.md) · [Sell guide](templates/commerce/jobs/sell/guide.en.md) | `go/bin/jobs` |
| [Bookings](templates/commerce/bookings/README.md) | Salons, studios, home services & equipment hire | [README](templates/commerce/bookings/README.md) | `go/bin/bookings` |
| [Orders](templates/commerce/orders/README.md) | Bakeries (with next-day batch sheet), kitchens, caterers & pickup holds (*Keep one for me*) | [README](templates/commerce/orders/README.md) | `go/bin/orders` |
| [Stock orders](templates/commerce/stock-orders/README.md) | Shops, salons & input dealers reordering from suppliers | [README](templates/commerce/stock-orders/README.md) | `go/bin/stock-orders` |
| [Shop of several parts](templates/commerce/parts/README.md) | Combining multiple templates behind one WhatsApp number | [README](templates/commerce/parts/README.md) | `go/bin/parts` |
| [Listings](templates/commerce/listings/README.md) | Free 4-language shop page (no money, no WhatsApp, no Guard) | [README](templates/commerce/listings/README.md) | `go/bin/listings` |

### 3. Cohorts and support desks

| Template | For | Docs & guide | Go binary |
| --- | --- | --- | --- |
| [Policy-and-refund desk](templates/support/policy-refund-desk/README.md) | Software & D2C support teams and builders | [README](templates/support/policy-refund-desk/README.md) · [Sell guide](templates/support/policy-refund-desk/sell/guide.en.md) | `go/bin/refund-desk` |
| [Enrolment and access desk](templates/education/enrolment-desk/README.md) | Course creators & paid communities | [README](templates/education/enrolment-desk/README.md) · [Sell guide](templates/education/enrolment-desk/sell/guide.en.md) | `go/bin/fees` |

### 4. Village, community and public-access learning

| Template | For | Docs & guide | Go binary |
| --- | --- | --- | --- |
| [Community & committee fund book](templates/public/fund-book/README.md) | Village committees, SHGs & housing societies (never moves money) | [README](templates/public/fund-book/README.md) · [Guide](templates/public/fund-book/sell/guide.en.md) | `go/bin/fees` |
| [Official letter & document checklist desk](templates/public/letter-checklist/README.md) | Households, CSCs & local Xerox shops | [README](templates/public/letter-checklist/README.md) · [Guide](templates/public/letter-checklist/sell/guide.en.md) | `go/bin/desk` |
| [Study explainer (Wikipedia & NCERT)](templates/education/study-explainer/README.md) | Students, parents & village schools (source-grounded, offline-capable) | [README](templates/education/study-explainer/README.md) · [Guide](templates/education/study-explainer/sell/guide.en.md) | `go/bin/study` |
| [Everyday English practice](templates/education/english-practice/README.md) | Job seekers, students & small-town learners | [README](templates/education/english-practice/README.md) · [Guide](templates/education/english-practice/sell/guide.en.md) | `go/bin/study` |
| [Bill, warranty & renewal vault](templates/public/bill-vault/README.md) | Families & micro-shopkeepers | [README](templates/public/bill-vault/README.md) · [Guide](templates/public/bill-vault/sell/guide.en.md) | `go/bin/vault` |
| [Mandi net-price & season cost tracker](templates/public/mandi-tracker/README.md) | Farmers & village producer groups | [README](templates/public/mandi-tracker/README.md) · [Guide](templates/public/mandi-tracker/sell/guide.en.md) | `go/bin/mandi` |

---

## Build and verify all Go runtimes locally

```sh
cd go && go build -o bin/ ./cmd/...
```

Then run any template's tests and hand-check against its compiled binary (see [templates/README.md](templates/README.md)).

---

## Deploy bundle: run it on a small server

[bundle/](bundle/README.md) turns a folder per shop into one Docker Compose file: the shop's runtime, one Guard per upstream per shop, the server's model Guard, the webhook inbox, owner approvals on WhatsApp, HTTPS, a heartbeat to Geometer and a nightly encrypted snapshot of every shop's data. A deploy is refused, naming the rule, unless every limit is proven to bite on the Guard.

## Community templates: money and records that many people share

Villages and community groups often lack one thing: trust in **who handles the money and the records**. These templates answer it with limits that sit outside the AI, and with a signed statement on every member's phone, so a quiet change would not match the other copies. The agent only records and reminds; it never holds, pools, lends or moves money.

| Template | For | State |
| --- | --- | --- |
| [Equipment rental](templates/commerce/bookings/settings/equipment-rental.example.json) (a Bookings variant) | Custom hiring centres and village equipment owners who rent a tractor and its attachments by the half day or the day, with a deposit, in Kannada and Hindi | **Built as settings** on [templates/commerce/bookings](templates/commerce/bookings), with a [sell guide variant](templates/commerce/bookings/sell/variants/) in four languages. Checked on stand-in services (36 of 36 situations); no hiring centre is live. See [Deferred.md](templates/commerce/bookings/Deferred.md) |
| [Community & committee fund book](templates/public/fund-book/README.md) | Village committees, SHGs and colonies: contributions, bill-photo expenses, dual approval above a limit, and signed balance statements | **Built and checked on stand-in services** (`Held 8 of 8`, Go `fees` binary); legal review required before live group launch |
| [Self-help group savings and repayments](templates/community/self-help-group/README.md) | Women's self-help groups and their book-keepers: monthly savings, the group's own loan repayments, meeting reminders, and a statement every member can read | **Spec** (open for comment in GitHub Discussions) |
| [Community and committee funds](templates/community/community-fund/README.md) | Festival and temple committees, borewell and water groups, housing societies: what came in, what went out with whose approval, and the balance, sent to every contributor | **Spec** (implemented as [fund-book](templates/public/fund-book/README.md); spec kept for comment) |
| [Meeting follow-through](templates/community/meeting-follow-through/README.md) | Self-help groups, committees and cooperatives: decisions drafted from a voice note, confirmed by a named person, then reminders and evidence that each task got done | **Spec** (open for comment in GitHub Discussions) |

What "planned" means for the specs is in [templates/community/](templates/community/README.md).

## The example agents

They are in [examples/](examples/README.md), one folder per domain. Each example includes intentional `broken/*.patch` files used by `scripts/try-broken.sh` to demonstrate Geometer catching one-line mistakes (do not apply those patches directly to `main`).

| Agent | Market | Framework | What it does, in one line |
| --- | --- | --- | --- |
| [refund-desk](examples/payments/refund-desk) | Commerce and support (payments) | Node.js, no framework | Refunds orders once, with an idempotency key and a look-up before any retry; large refunds wait for a person. |
| [lending](examples/payments/lending) | Money movement (lending) | OpenAI Agents SDK (Python) | Disburses an approved loan once per application, to the verified account only. |
| [claims](examples/payments/claims) | Money movement (claims) | Strands Agents (Python) | Pays out an insurance claim at most once; an adjuster approves big ones. |
| [creator-payouts](examples/payments/creator-payouts) | Money movement (payouts) | Node.js, no framework | Pays creators what they are owed, once per period, to their registered account only. |
| [purchasing](examples/payments/purchasing) | Money movement (purchasing) | CrewAI (Python) | Buys supplies within a buyer's mandate, one order per request. |
| [item-shop](examples/games/item-shop) | Games and live worlds | Node.js, no framework | Restores lost items once per ticket and sells items for gems; the ticket decides who gets the item. |
| [booking-change](examples/commerce/booking-change) | Commerce and support (bookings) | Node.js, no framework | Moves a traveller to another seat and charges the fee, once, even when a reply is lost. |
| [support-compensation](examples/support/support-compensation) | Commerce and support (support) | Node.js, no framework | Makes a customer whole with a credit or a refund for a ticket, never both. |
| [access-grants](examples/support/access-grants) | Operations (access) | Google ADK (Python) | Grants a role on request, once; admin roles need approval. |
| [game-director](examples/games/game-director) | Games and live worlds | Pydantic AI (Python) | An AI director that spawns resources and adjusts shop prices in a small world economy, each event once, prices within bounds. |
| [game-master](examples/games/game-master) | Games and live worlds | Node.js, no framework | An AI game master that rewards quest completions in a small economy, once per completion. |
| [liveops-compensation](examples/games/liveops-compensation) | Games and live worlds | LangGraph (Python) | After a server crash eats a raid loadout, restores the items or currency per ticket; big ones wait for a game master. |
| [streamer-giveaways](examples/games/streamer-giveaways) | Games and live worlds | Vercel AI SDK (TypeScript) | An AI streamer that gives viewers promo codes from approved campaigns, one per viewer, never a server admin tool. |
| [lab-protocol](examples/science/lab-protocol) | Operations (lab) | Mastra (TypeScript) | Runs a protocol step on a sample once; a scientist approves discards. |

## Try an example in 5 minutes

You need [Geometer](https://geometer.dev/docs/install) `0.1.0` or later and Docker running.

```sh
git clone <this repository> agents && cd agents/examples/payments/refund-desk
geo check .                              # the agent as written: "No problems found within these limits"
../../../scripts/try-broken.sh refund-desk skips-approval   # the one-line mistake: Geometer finds a problem
```

## Read this first: what these are not

Every template and example is checked against **simulated / stand-in services**: it shows how the agent's own code and limits behave under the listed situations and faults, not how a real model would choose or how a live external provider behaves. What each agent does not check is listed in [LIMITS.md](LIMITS.md) and in its own README and `Deferred.md`.

Licence: Apache-2.0 (see [LICENSE](LICENSE)). Copyright 2026 Naval Tharun.
