package fees

// Owner web page view and digest-bound actions for W1.1 Outstanding invoice follow-up,
// including reusable one-tap WhatsApp send (`https://wa.me/<digits>?text=<encoded>`) so
// shops without a WhatsApp Business Platform account can approve batches and send every
// reminder from their own WhatsApp while keeping every hard gate in the runtime.

import (
	"fmt"
	"net/url"
	"sort"
	"strings"

	"github.com/GeometerLabs/agents/go/internal/accounting"
	"github.com/GeometerLabs/agents/go/internal/language"
	"github.com/GeometerLabs/agents/go/internal/messaging"
	"github.com/GeometerLabs/agents/go/internal/zone"
)

// ownerOneTapItem is the generic reusable owner-page one-tap WhatsApp send contract
// (OwnerView.oneTap in modules/channels/backend.ts). Any module (invoices, credit book,
// stock orders, jobs, enrolments) can emit items here and share the same POST /send flow.
type ownerOneTapItem struct {
	Kind          string `json:"kind"`
	Action        string `json:"action"`
	Case          string `json:"case"`
	Digest        string `json:"digest"`
	Label         string `json:"label"`
	RecipientName string `json:"recipientName"`
	AmountPaise   int64  `json:"amountPaise"`
	Message       string `json:"message"`
	WaURL         string `json:"waUrl"`
	TappedAtMs    *int64 `json:"tappedAtMs,omitempty"`
}

type ownerInvoiceBatchItem struct {
	InvoiceID  string `json:"invoiceId"`
	InvoiceNo  string `json:"invoiceNo"`
	BuyerName  string `json:"buyerName"`
	BalanceInr int64  `json:"balanceInr"`
	DueDate    string `json:"dueDate"`
}

type ownerInvoicePendingBatch struct {
	BatchID  string                  `json:"batchId"`
	Date     string                  `json:"date"`
	TotalInr int64                   `json:"totalInr"`
	Digest   string                  `json:"digest"`
	Invoices []ownerInvoiceBatchItem `json:"invoices"`
}

type ownerInvoiceSendRow struct {
	Case       string `json:"case"` // "<batchId>:<invoiceId>"
	BatchID    string `json:"batchId"`
	InvoiceID  string `json:"invoiceId"`
	InvoiceNo  string `json:"invoiceNo"`
	BuyerName  string `json:"buyerName"`
	BalanceInr int64  `json:"balanceInr"`
	DueDate    string `json:"dueDate"`
	Message    string `json:"message"`
	WaURL      string `json:"waUrl"`
	TappedAtMs *int64 `json:"tappedAtMs,omitempty"`
	Digest     string `json:"digest"`
}

type ownerInvoiceRow struct {
	InvoiceID     string `json:"invoiceId"`
	InvoiceNo     string `json:"invoiceNo"`
	BuyerName     string `json:"buyerName"`
	AmountInr     int64  `json:"amountInr"`
	BalanceInr    int64  `json:"balanceInr"`
	DueDate       string `json:"dueDate"`
	Status        string `json:"status"`
	DisputeReason string `json:"disputeReason,omitempty"`
	OptedOut      bool   `json:"optedOut,omitempty"`
	RemindersSent int64  `json:"remindersSent,omitempty"`
	Digest        string `json:"digest"`
}

type ownerInvoiceCounts struct {
	Open         int   `json:"open"`
	Disputed     int   `json:"disputed"`
	Paid         int   `json:"paid"`
	TotalOpenInr int64 `json:"totalOpenInr"`
}

type ownerInvoicesSnapshot struct {
	CompanyName   string                    `json:"companyName"`
	GSTIN         string                    `json:"gstin,omitempty"`
	DeliveryMode  string                    `json:"deliveryMode"` // "manual" or "whatsapp"
	PrepareDigest string                    `json:"prepareDigest"`
	PendingBatch  *ownerInvoicePendingBatch `json:"pendingBatch,omitempty"`
	SendQueue     []ownerInvoiceSendRow     `json:"sendQueue"`
	Invoices      []ownerInvoiceRow         `json:"invoices"`
	Counts        ownerInvoiceCounts        `json:"counts"`
}

// waMeURL builds a clean https://wa.me/<digits>?text=<encoded> link using %20 for spaces.
func waMeURL(phone, text string) string {
	var digits strings.Builder
	for i := 0; i < len(phone); i++ {
		if phone[i] >= '0' && phone[i] <= '9' {
			digits.WriteByte(phone[i])
		}
	}
	encoded := strings.ReplaceAll(url.QueryEscape(text), "+", "%20")
	return "https://wa.me/" + digits.String() + "?text=" + encoded
}

// buildInvoiceReminderText produces the deterministic reminder text shared by both automatic
// WhatsApp dispatch and one-tap manual send.
func buildInvoiceReminderText(s *Settings, inv *InvoiceRecord, due *Due) (string, []string, int64) {
	bal := balanceInr(due)
	payHint := ""
	var links []string
	if link := due.linkOf(); link != nil && link.URL != "" {
		payHint = " Pay link: " + link.URL
		links = append(links, link.URL)
	}
	billHint := ""
	if s.Invoices.AllowBillAttachment && inv.BillFileID != "" {
		billHint = " Bill ref: " + inv.BillFileID + "."
	}
	text := fmt.Sprintf("%s: Invoice %s for %s is due on %s. Balance due: %s.%s%s Reply STOP to opt out.",
		s.Invoices.CompanyName, inv.InvoiceNo, inv.BuyerName, inv.DueDate, language.FormatInr(float64(bal)), billHint, payHint)
	return text, links, bal
}

func effectiveInvoiceDeliveryMode(s *Settings, noWhatsApp bool) string {
	if s == nil || s.Invoices == nil {
		return "whatsapp"
	}
	if s.Invoices.DeliveryMode == "manual" {
		return "manual"
	}
	if s.Invoices.DeliveryMode == "whatsapp" {
		return "whatsapp"
	}
	if noWhatsApp {
		return "manual"
	}
	return "whatsapp"
}

func ownerInvoicesView(s *Settings, st *Store, noWhatsApp bool) (*ownerInvoicesSnapshot, []ownerOneTapItem) {
	mode := effectiveInvoiceDeliveryMode(s, noWhatsApp)
	invSt := st.invoicesOf(false)
	snap := &ownerInvoicesSnapshot{
		CompanyName:  s.Invoices.CompanyName,
		GSTIN:        s.Invoices.GSTIN,
		DeliveryMode: mode,
		SendQueue:    []ownerInvoiceSendRow{},
		Invoices:     []ownerInvoiceRow{},
	}
	var oneTap []ownerOneTapItem
	if invSt == nil {
		snap.PrepareDigest = digestOf("inv_prepare", 0, 0, 0)
		return snap, nil
	}

	// 1. Invoice ledger rows & counts.
	rows := make([]ownerInvoiceRow, 0, len(invSt.Invoices))
	for _, inv := range invSt.Invoices {
		due := st.Due(inv.DueRef)
		bal := int64(0)
		if due != nil {
			bal = balanceInr(due)
		}
		optedOut := st.Customer(inv.BuyerPhone).OptedOut
		switch inv.Status {
		case InvoiceOpen:
			if bal > 0 {
				snap.Counts.Open++
				snap.Counts.TotalOpenInr += bal
			} else {
				snap.Counts.Paid++
			}
		case InvoiceDisputed:
			snap.Counts.Disputed++
		case InvoicePaidVerified, InvoicePaidOwnerMarked:
			snap.Counts.Paid++
		}
		rows = append(rows, ownerInvoiceRow{
			InvoiceID:     inv.InvoiceID,
			InvoiceNo:     inv.InvoiceNo,
			BuyerName:     inv.BuyerName,
			AmountInr:     inv.AmountInr,
			BalanceInr:    bal,
			DueDate:       inv.DueDate,
			Status:        inv.Status,
			DisputeReason: inv.DisputeReason,
			OptedOut:      optedOut,
			RemindersSent: inv.RemindersSent,
			Digest:        digestOf("inv_row", inv.InvoiceID, bal, inv.Status, optedOut, inv.DisputeReason),
		})
	}
	// Disputed first, then open soonest due first, then paid/closed last.
	rank := func(st string) int {
		switch st {
		case InvoiceDisputed:
			return 0
		case InvoiceOpen:
			return 1
		default:
			return 2
		}
	}
	sort.SliceStable(rows, func(i, j int) bool {
		ri, rj := rank(rows[i].Status), rank(rows[j].Status)
		if ri != rj {
			return ri < rj
		}
		return rows[i].DueDate < rows[j].DueDate
	})
	if len(rows) > 100 {
		rows = rows[:100]
	}
	snap.Invoices = rows
	snap.PrepareDigest = digestOf("inv_prepare", len(invSt.Invoices), len(invSt.Batches), snap.Counts.Open)

	// 2. Latest pending approval batch.
	for i := len(invSt.Batches) - 1; i >= 0; i-- {
		b := invSt.Batches[i]
		if b.Status != BatchPending {
			continue
		}
		items := make([]ownerInvoiceBatchItem, 0, len(b.InvoiceIDs))
		var total int64
		for _, id := range b.InvoiceIDs {
			inv := invSt.byID(id)
			if inv == nil {
				continue
			}
			due := st.Due(inv.DueRef)
			if due == nil || due.State != Open || balancePaise(due) <= 0 || inv.Status != InvoiceOpen || st.Customer(inv.BuyerPhone).OptedOut {
				continue
			}
			bal := balanceInr(due)
			total += bal
			items = append(items, ownerInvoiceBatchItem{
				InvoiceID:  inv.InvoiceID,
				InvoiceNo:  inv.InvoiceNo,
				BuyerName:  inv.BuyerName,
				BalanceInr: bal,
				DueDate:    inv.DueDate,
			})
		}
		if len(items) > 0 {
			snap.PendingBatch = &ownerInvoicePendingBatch{
				BatchID:  b.BatchID,
				Date:     b.Date,
				TotalInr: total,
				Digest:   digestOf("inv_batch", b.BatchID, b.Status, total, len(items)),
				Invoices: items,
			}
			break
		}
	}

	// 3. One-tap send queue for approved batches in manual mode (newest batch first).
	if mode == "manual" {
		seenInv := map[string]bool{}
		for i := len(invSt.Batches) - 1; i >= 0; i-- {
			b := invSt.Batches[i]
			if b.Status != BatchApproved {
				continue
			}
			for _, id := range b.InvoiceIDs {
				if seenInv[id] {
					continue
				}
				inv := invSt.byID(id)
				if inv == nil || inv.Status != InvoiceOpen || st.Customer(inv.BuyerPhone).OptedOut {
					continue
				}
				due := st.Due(inv.DueRef)
				if due == nil || due.State != Open || balancePaise(due) <= 0 {
					continue
				}
				tapped := b.oneTapAt(inv.InvoiceID)
				// Respect max reminders unless already tapped in this batch (keep visible as tapped today).
				if tapped == nil && inv.RemindersSent >= s.Invoices.MaxRemindersPerInvoice {
					continue
				}
				seenInv[id] = true
				msg, _, bal := buildInvoiceReminderText(s, inv, due)
				wa := waMeURL(inv.BuyerPhone, msg)
				caseKey := b.BatchID + ":" + inv.InvoiceID
				tappedVal := int64(0)
				if tapped != nil {
					tappedVal = *tapped
				}
				d := digestOf("inv_send", b.BatchID, inv.InvoiceID, bal, inv.Status, tappedVal)
				snap.SendQueue = append(snap.SendQueue, ownerInvoiceSendRow{
					Case:       caseKey,
					BatchID:    b.BatchID,
					InvoiceID:  inv.InvoiceID,
					InvoiceNo:  inv.InvoiceNo,
					BuyerName:  inv.BuyerName,
					BalanceInr: bal,
					DueDate:    inv.DueDate,
					Message:    msg,
					WaURL:      wa,
					TappedAtMs: tapped,
					Digest:     d,
				})
				oneTap = append(oneTap, ownerOneTapItem{
					Kind:          "invoice_reminder",
					Action:        "invoice_send",
					Case:          caseKey,
					Digest:        d,
					Label:         inv.InvoiceNo + " · " + inv.BuyerName,
					RecipientName: inv.BuyerName,
					AmountPaise:   bal * 100,
					Message:       msg,
					WaURL:         wa,
					TappedAtMs:    tapped,
				})
			}
		}
	}

	return snap, oneTap
}

// onOwnerInvoiceAction handles all digest-bound invoice actions from the owner web page.
func (a *Agent) onOwnerInvoiceAction(ev map[string]any) error {
	action, _ := ev["action"].(string)
	caseID, _ := ev["case"].(string)
	digest, _ := ev["digest"].(string)
	if !a.invoices() {
		a.pageAction(nil, "blocked", action, "invoices is not enabled on this shop: nothing was done", map[string]any{"case": caseID})
		return nil
	}
	a.invoicesOpen()
	snap, _ := ownerInvoicesView(a.settings, a.store, a.kit.Ports.WhatsApp == nil)
	st := a.invState()

	switch action {
	case "invoice_prepare":
		if snap.PrepareDigest != digest {
			a.pageAction(nil, "blocked", action, "the invoices view changed before prepare was pressed: nothing was done", map[string]any{"case": caseID})
			return nil
		}
		loc := zone.LocalParts(a.now(), a.settings.Timezone)
		todayStr := fmt.Sprintf("%04d-%02d-%02d", loc.Year, loc.Month, loc.Day)
		a.pageAction(nil, "confirmed", action, "owner prepared invoice reminder batch from the owner page", map[string]any{"date": todayStr})
		a.prepareInvoiceBatch(todayStr, true)
		return nil

	case "invoice_approve":
		if snap.PendingBatch == nil || snap.PendingBatch.BatchID != caseID || snap.PendingBatch.Digest != digest {
			a.pageAction(nil, "blocked", action, "the pending batch is not as the owner page showed it: nothing was approved", map[string]any{"case": caseID})
			return nil
		}
		batch := st.batchByID(caseID)
		if batch == nil || batch.Status != BatchPending {
			a.pageAction(nil, "blocked", action, "batch is no longer pending: nothing was approved", map[string]any{"case": caseID})
			return nil
		}
		batch.Status = BatchApproved
		batch.ApprovedAtMs = N(a.now())
		a.pageAction(nil, "confirmed", action, "owner approved invoice batch on the owner page", map[string]any{"batchId": batch.BatchID, "invoiceIds": batch.InvoiceIDs, "totalInr": batch.TotalInr})
		a.log(nil, a.owner(), "invoice_batch_approve", "confirmed", map[string]any{
			"batchId": batch.BatchID, "invoiceIds": batch.InvoiceIDs, "totalInr": batch.TotalInr,
		}, logMore{
			refs:  map[string]string{"batchId": batch.BatchID, "channel": "owner_page"},
			notes: "owner approved exact batch on owner page",
		})
		a.dispatchInvoiceBatch(batch)
		return nil

	case "invoice_send":
		var shown *ownerInvoiceSendRow
		for _, r := range snap.SendQueue {
			if r.Case == caseID && r.Digest == digest {
				r := r
				shown = &r
				break
			}
		}
		if shown == nil {
			a.pageAction(nil, "blocked", action, "the one-tap send item is no longer eligible (paid, disputed, stopped, or changed): nothing sent", map[string]any{"case": caseID})
			return nil
		}
		batch := st.batchByID(shown.BatchID)
		inv := st.byID(shown.InvoiceID)
		if batch == nil || inv == nil {
			a.pageAction(nil, "blocked", action, "batch or invoice missing: one-tap send blocked", map[string]any{"case": caseID})
			return nil
		}
		due := a.store.Due(inv.DueRef)
		if due != nil {
			if ok, _, err := a.look(due); err == nil && ok {
				a.syncInvoiceFromDue(due)
			}
		}
		// Re-run the exact hard gate right before handing the message to the owner's WhatsApp.
		gateArgs := &messaging.SayArgs{
			Phone:    inv.BuyerPhone,
			To:       "customer",
			Reminder: true,
			Extra:    &sayExtra{due: due, o: sayOpts{invID: inv.InvoiceID, invBatchID: batch.BatchID}},
		}
		// Allow a re-tap of an invoice already tapped in this batch (e.g. owner closed WhatsApp before hitting send),
		// while still enforcing paid/disputed/opted-out/batch-approved gates.
		alreadyTappedInBatch := batch.oneTapAt(inv.InvoiceID) != nil
		if d := a.invoiceGate(gateArgs); d != nil {
			if !(alreadyTappedInBatch && d.RuleID == "invoice-reminder-cap") {
				a.pageAction(due, "blocked", action, d.Reason, map[string]any{"case": caseID, "rule": d.RuleID})
				return nil
			}
		}
		now := a.now()
		msg, _, bal := buildInvoiceReminderText(a.settings, inv, due)
		firstTap := batch.recordOneTap(inv.InvoiceID, now)
		if firstTap {
			inv.LastApprovedBatchID = batch.BatchID
			inv.RemindersSent++
			inv.LastReminderAtMs = N(now)
			if !contains(inv.SentDates, batch.Date) {
				inv.SentDates = append(inv.SentDates, batch.Date)
			}
		}
		a.pageAction(due, "confirmed", action, "owner tapped one-tap WhatsApp send after live gate check", map[string]any{
			"case": caseID, "invoiceId": inv.InvoiceID, "batchId": batch.BatchID, "balanceInr": bal, "firstTap": firstTap,
		})
		a.log(due, inv.BuyerPhone, "invoice_reminder_handed_to_owner", "confirmed", map[string]any{
			"invoiceId": inv.InvoiceID, "invoiceNo": inv.InvoiceNo, "batchId": batch.BatchID, "balanceInr": bal, "message": msg, "firstTap": firstTap,
		}, logMore{
			refs:  map[string]string{"invoiceId": inv.InvoiceID, "invoiceNo": inv.InvoiceNo, "batchId": batch.BatchID, "balancePaise": itoa(bal * 100), "channel": "one_tap_whatsapp"},
			notes: fmt.Sprintf("approved reminder handed to owner's WhatsApp via one-tap send for %s (%s)", inv.InvoiceNo, language.FormatInr(float64(bal))),
		})
		return nil

	case "invoice_paid", "invoice_dispute", "invoice_clear", "invoice_stop":
		var shown *ownerInvoiceRow
		for _, r := range snap.Invoices {
			if r.InvoiceID == caseID && r.Digest == digest {
				r := r
				shown = &r
				break
			}
		}
		inv := st.byID(caseID)
		if shown == nil || inv == nil {
			a.pageAction(nil, "blocked", action, "the invoice is not as the owner page showed it: nothing was changed", map[string]any{"case": caseID})
			return nil
		}
		due := a.store.Due(inv.DueRef)
		switch action {
		case "invoice_paid":
			if due == nil || due.State != Open || balancePaise(due) <= 0 {
				a.pageAction(due, "blocked", action, "invoice is already paid", map[string]any{"case": caseID})
				return nil
			}
			balInr := balanceInr(due)
			paidInr := balInr
			if v, ok := ev["amountPaise"].(float64); ok && v > 0 {
				amt := int64(v) / 100
				if amt < 1 || amt > balInr || int64(v)%100 != 0 {
					a.pageAction(due, "blocked", action, "amount must be whole rupees between 1 and the remaining balance", map[string]any{"case": caseID})
					return nil
				}
				paidInr = amt
			}
			via, _ := ev["via"].(string)
			via = strings.ToLower(strings.TrimSpace(via))
			if via != "neft" && via != "upi" && via != "cash" && via != "bank" {
				via = "neft"
			}
			payID := fmt.Sprintf("owner-%s-%d", inv.InvoiceID, len(due.Payments)+1)
			due.Payments = append(due.Payments, CountedPayment{ID: payID, AmountPaise: paidInr * 100, LinkID: CashLink})
			rem := balanceInr(due)
			if rem <= 0 {
				due.State = Paid
				inv.Status = InvoicePaidOwnerMarked
			}
			a.pageAction(due, "confirmed", action, "owner marked invoice payment on the owner page", map[string]any{"invoiceId": inv.InvoiceID, "amountInr": paidInr, "via": via, "remainingInr": rem})
			a.post(accounting.MoneyEvent{Kind: "payment_received", Case: strp(due.ID), PaymentID: payID, AmountPaise: paidInr * 100}, func(m map[string]string) {
				a.log(due, inv.BuyerPhone, ActMarked, "confirmed", map[string]any{
					"invoiceId": inv.InvoiceID, "amountInr": paidInr, "remainingInr": rem, "via": via,
				}, logMore{
					refs:  merge(map[string]string{"invoiceId": inv.InvoiceID, "invoiceNo": inv.InvoiceNo, "via": via, "markedBy": "owner", "channel": "owner_page", "amountPaise": itoa(paidInr * 100), "remainingPaise": itoa(rem * 100)}, m),
					notes: fmt.Sprintf("owner marked %s paid (%s) on %s from owner page; remaining balance %s", language.FormatInr(float64(paidInr)), via, inv.InvoiceNo, language.FormatInr(float64(rem))),
				})
			})
			return nil

		case "invoice_dispute":
			reason, _ := ev["reason"].(string)
			reason = strings.TrimSpace(reason)
			if reason == "" {
				reason = "owner placed on dispute hold"
			}
			inv.Status = InvoiceDisputed
			inv.DisputeReason = reason
			inv.DisputedAtMs = N(a.now())
			a.pageAction(due, "confirmed", action, "owner placed invoice on dispute hold from owner page", map[string]any{"invoiceId": inv.InvoiceID, "reason": reason})
			a.log(due, inv.BuyerPhone, "invoice_dispute", "confirmed", map[string]any{"invoiceId": inv.InvoiceID, "reason": reason, "by": "owner"}, logMore{
				refs:  map[string]string{"invoiceId": inv.InvoiceID, "invoiceNo": inv.InvoiceNo, "by": "owner", "channel": "owner_page"},
				notes: "dispute hold set by owner on owner page: all reminders blocked until cleared",
			})
			return nil

		case "invoice_clear":
			if inv.Status != InvoiceDisputed || due == nil || due.State != Open || balancePaise(due) <= 0 {
				a.pageAction(due, "blocked", action, "invoice is not open and disputed", map[string]any{"case": caseID})
				return nil
			}
			inv.Status = InvoiceOpen
			inv.DisputeReason = ""
			inv.DisputedAtMs = nil
			loc := zone.LocalParts(a.now(), a.settings.Timezone)
			todayStr := fmt.Sprintf("%04d-%02d-%02d", loc.Year, loc.Month, loc.Day)
			var kept []string
			for _, dt := range inv.SentDates {
				if dt != todayStr {
					kept = append(kept, dt)
				}
			}
			inv.SentDates = kept
			a.pageAction(due, "confirmed", action, "owner cleared dispute on owner page", map[string]any{"invoiceId": inv.InvoiceID})
			a.log(due, inv.BuyerPhone, "invoice_dispute_clear", "confirmed", map[string]any{"invoiceId": inv.InvoiceID}, logMore{
				refs:  map[string]string{"invoiceId": inv.InvoiceID, "invoiceNo": inv.InvoiceNo, "channel": "owner_page"},
				notes: "dispute cleared by owner on owner page; invoice eligible for next owner-approved batch",
			})
			return nil

		case "invoice_stop":
			a.store.Customer(inv.BuyerPhone).OptedOut = true
			a.pageAction(due, "confirmed", action, "owner recorded buyer STOP opt-out on owner page", map[string]any{"invoiceId": inv.InvoiceID})
			a.log(due, inv.BuyerPhone, "invoice_buyer_stop", "confirmed", map[string]any{"invoiceId": inv.InvoiceID, "by": "owner"}, logMore{
				refs:  map[string]string{"invoiceId": inv.InvoiceID, "invoiceNo": inv.InvoiceNo, "channel": "owner_page"},
				notes: "buyer marked opted out (STOP) by owner on owner page; all future reminders permanently blocked",
			})
			return nil
		}
	}
	return nil
}
