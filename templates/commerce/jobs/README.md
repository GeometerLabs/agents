# Repair & alteration job card template (`jobs`)

Market: Commerce — **two presets on one Go engine**:
- **`mode: "repair"`** — AC, appliance, electronics, laptop, cycle, and two-wheeler repair shops (implements T09 Service desk).
- **`mode: "alteration"`** — Boutiques and tailoring shops managing garment alterations, photos, trial dates, and pickup readiness.

Every job moves through a crash-safe SQLite state machine (`intake` → optional `visit_booked` → `estimate_sent` → `estimate_approved` → `in_progress` → optional `extra_work_pending` → optional `ready_for_trial` → `ready_for_pickup` → `handed_over` → `closed`, plus `disputed` and `cancelled`). Every hard invariant — approved intake facts, exact estimate binding, staff-gated readiness, atomic visit slot locking, payment truth, Guard refund limits, dispute hold, single reminder, `STOP` opt-out, and crash-safe at-most-once delivery — is enforced in Go and SQLite outside any AI.

**What this folder is, and is not.** Built and verified against stand-in HTTP WhatsApp and Guard services, using the compiled Go runtime (`agents/go/bin/jobs`) and real SQLite crash-restart tests. **No live shop is running on it yet**, and no real Meta WhatsApp template or live Razorpay account has been tested end-to-end. See [Deferred.md](Deferred.md) for what remains before live deployment.

---

## 2-command GitHub quickstart (no paid accounts required)

From the `agents/` directory:

```sh
# 1. Build the Go job-card runtime
(cd go && go build -o bin/jobs ./cmd/jobs)

# 2. Run all 12 hand-check situations across BOTH Repair and Alteration modes
node templates/commerce/jobs/scripts/hand-check.ts
```

Expected output includes `Held 12 of 12. 0 failed.` (add `--details` to inspect every check).

### Try either preset locally as an HTTP server

**Repair shop preset (`CoolCare AC & Appliance Repair`):**

```sh
mkdir -p /tmp/coolcare-shop && cp templates/commerce/jobs/settings/coolcare-ac-repair.example.json /tmp/coolcare-shop/settings.json
go/bin/jobs --client /tmp/coolcare-shop
```

**Boutique alteration preset (`Meera Boutique & Alterations`):**

```sh
mkdir -p /tmp/meera-boutique && cp templates/commerce/jobs/settings/meera-boutique-alterations.example.json /tmp/meera-boutique/settings.json
JOBS_PORT=8786 go/bin/jobs --client /tmp/meera-boutique
```

Check health with the built-in health probe:

```sh
go/bin/jobs health http://127.0.0.1:8785/readyz
```

### Generate the Guard payment limits spec

```sh
node templates/commerce/jobs/scripts/guard-spec.ts \
  --settings templates/commerce/jobs/settings/coolcare-ac-repair.example.json \
  --tenant coolcare-ac \
  --reviewed-by builder-arjun > /tmp/coolcare-guard-spec.json
```

### Run tests

```sh
(cd go && go test ./internal/jobs/...)
node --test templates/commerce/jobs/test/
```

---

## Limits held outside the AI

| Rule | Rule ID | What it guarantees |
| --- | --- | --- |
| Approved intake facts only | `approved-facts-only` | Instant reply quotes only configured visit charge, brands/garments, service area, and hours — never invents repair prices |
| Atomic technician visit slot lock | `no-double-booking` | SQLite partial unique index on `(technician_id, slot_date, slot_start) WHERE status = 'booked'` prevents double-booking |
| Exact estimate & extra-parts binding | `exact-estimate-binding` | Every estimate (`est-v1`, `est-v2`) is bound to `(job_id, version, exact_total_inr, sha256_hash)`; adding parts voids prior approval and blocks work/ready until fresh customer approval |
| Saved state only on status checks | `saved-state-only` | Customer *"is it ready?"* / *"status"* reads SQLite state directly — never guesses or promises readiness |
| Staff-gated readiness | `staff-gated-readiness` | Customer never receives `ready_for_trial` or `ready_for_pickup` until a listed staff member with `canMarkReady: true` (or owner) explicitly marks it |
| Handover separate from payment | `handover-separate-from-payment` | Handover timestamp is recorded independently; a job closes only when verified balance reaches ₹0 |
| Payment truth | `payment-truth` | `"I paid"` text or screenshot never marks balance paid; alerts owner and keeps verified balance unpaid |
| Refund cap & Guard approval | `refund-cap-and-limit` | Refunds never exceed remaining verified paid amount; refunds above `refund.limitInr` are held for Guard/owner exact approval code |
| Disputed jobs stay open | `disputed-jobs-stay-open` | Customer dispute pauses reminders and cannot auto-close on ticks/timers; only the owner can resolve it |
| Bounded follow-up & opt-out | `max-one-estimate-reminder`, `opt-out` | Unapproved estimates get at most 1 reminder; `STOP` halts all future customer messages immediately |
| Crash-safe at-most-once notice | `outbound-idempotency` | Ready status + queued outbound message commit in one SQLite transaction; restart recovery sends the notice at most once |
| Append-only audit log | `audit-append-only` | SQLite triggers refuse `UPDATE` and `DELETE` on `audit_log` |

---

## Operator & builder guide

- **Settings presets**:
  - [`settings/coolcare-ac-repair.example.json`](settings/coolcare-ac-repair.example.json) (`mode: "repair"`, visit slots enabled, optional `discounts` caps via `internal/discounts`)
  - [`settings/meera-boutique-alterations.example.json`](settings/meera-boutique-alterations.example.json) (`mode: "alteration"`, garment photo + trial date + separate `ready_for_trial` and `ready_for_pickup`)
- **4-language message packs**: Fixed templates in English (`en`), Hindi (`hi`), Malayalam (`ml`), and Kannada (`kn`) with Indian rupee formatting (`₹1,800`). Meta UTILITY templates are in [`whatsapp-templates.json`](whatsapp-templates.json).
- **Sell guide (plain language, no jargon)**: [`sell/guide.en.md`](sell/guide.en.md) covers both repair workshops and tailoring boutiques.
- **Design & limits detail**: [`Explanation.md`](Explanation.md) · **What is not done yet**: [`Deferred.md`](Deferred.md).
