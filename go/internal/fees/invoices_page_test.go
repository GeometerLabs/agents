package fees

import (
	"encoding/json"
	"strings"
	"sync"
	"testing"

	"github.com/GeometerLabs/agents/go/internal/runtime"
	"github.com/GeometerLabs/agents/go/internal/zone"
)

func TestInvoicesOneTapOwnerPageFlowWithoutWhatsApp(t *testing.T) {
	settingsJSON := `{
		"name": "Sharma Electricals",
		"timezone": "Asia/Kolkata",
		"languages": ["en"],
		"payment": {"module": "upi", "upi": {"id": "sharma@okicici", "payee": "Sharma Electricals"}},
		"refund": {"limitInr": 500},
		"owner": {"whatsapp": "+919900000001", "language": "en"},
		"invoices": {
			"companyName": "Sharma Electricals",
			"gstin": "29ABCDE1234F1Z5",
			"defaultDueDays": 15,
			"reminderScheduleDays": [-3, 0, 5, 10],
			"reminderHour": 10,
			"maxRemindersPerInvoice": 4,
			"requireBatchApproval": true,
			"maxInvoiceInr": 500000,
			"seed": [
				{"invoiceNo": "INV-101", "buyerName": "Rajesh Hardware", "buyerPhone": "+919845011111", "amountInr": 18500, "dueDate": "2026-12-15"},
				{"invoiceNo": "INV-102", "buyerName": "Kiran Cables", "buyerPhone": "+919845022222", "amountInr": 9200, "dueDate": "2026-12-15"}
			]
		}
	}`
	beforeHour := zone.ZonedToMs(zone.Date{Year: 2026, Month: 12, Day: 15}, 9, 0, "Asia/Kolkata")
	h := newTestHarness(t, settingsJSON, beforeHour, false)

	// Simulate "Start without WhatsApp": nil WhatsApp transport + Web Push alert callback.
	var pushMu sync.Mutex
	var pushed []string
	h.kit.Ports.WhatsApp = nil
	h.kit.Ports.PushOwner = func(text string) []string {
		pushMu.Lock()
		pushed = append(pushed, text)
		pushMu.Unlock()
		return []string{"phone-1"}
	}
	h.kit.Ports.OwnerRoute = func(hasWA bool) string {
		if !hasWA {
			return "push"
		}
		return "whatsapp"
	}

	submit := func(ev map[string]any) {
		t.Helper()
		if _, _, err := h.rt.SubmitKit([]map[string]any{ev}); err != nil {
			t.Fatalf("SubmitKit: %v", err)
		}
		h.rt.Kick()
		h.waitIdle()
	}

	readOwner := func() (ownerInvoicesSnapshot, []ownerOneTapItem) {
		t.Helper()
		st, sn, entries := h.rt.KitState()
		raw, err := json.Marshal(h.kit.Channel().Owner(st, sn, entries))
		if err != nil {
			t.Fatalf("marshal owner view: %v", err)
		}
		var out struct {
			Invoices ownerInvoicesSnapshot `json:"invoices"`
			OneTap   []ownerOneTapItem     `json:"oneTap"`
		}
		if err := json.Unmarshal(raw, &out); err != nil {
			t.Fatalf("unmarshal owner view: %v", err)
		}
		return out.Invoices, out.OneTap
	}

	// 1. Advance past reminderHour (10:05) -> pending batch queued & Web Push sent without WhatsApp.
	h.setNow(zone.ZonedToMs(zone.Date{Year: 2026, Month: 12, Day: 15}, 10, 5, "Asia/Kolkata"))
	h.waitTick()

	snap, oneTap := readOwner()
	if snap.DeliveryMode != "manual" {
		t.Fatalf("expected auto deliveryMode=manual when WhatsApp is nil, got %q", snap.DeliveryMode)
	}
	if snap.PendingBatch == nil || snap.PendingBatch.BatchID != "batch-1" || snap.PendingBatch.TotalInr != 27700 {
		t.Fatalf("expected pending batch-1 for 27700, got %+v", snap.PendingBatch)
	}
	if len(oneTap) != 0 {
		t.Fatalf("nothing may enter one-tap send queue before owner approval; got %d", len(oneTap))
	}
	pushMu.Lock()
	pushCount := len(pushed)
	pushMu.Unlock()
	if pushCount == 0 {
		t.Fatalf("expected Web Push owner alert for pending batch")
	}

	// 2. Owner approves batch-1 via owner_action (digest-bound).
	submit(map[string]any{
		"kind": "owner_action", "id": "act-approve", "action": "invoice_approve",
		"case": snap.PendingBatch.BatchID, "digest": snap.PendingBatch.Digest,
	})
	snap, oneTap = readOwner()
	if snap.PendingBatch != nil {
		t.Fatalf("pending batch should clear after approval")
	}
	if len(snap.SendQueue) != 2 || len(oneTap) != 2 {
		t.Fatalf("expected 2 one-tap send rows after approval, got sendQueue=%d oneTap=%d", len(snap.SendQueue), len(oneTap))
	}
	first := snap.SendQueue[0]
	if !strings.HasPrefix(first.WaURL, "https://wa.me/919845011111?text=") {
		t.Fatalf("unexpected wa.me URL: %s", first.WaURL)
	}
	if strings.Contains(first.WaURL, "+") {
		t.Fatalf("wa.me URL must encode spaces as %%20, not '+': %s", first.WaURL)
	}
	if first.TappedAtMs != nil {
		t.Fatalf("expected nil tappedAtMs before tap")
	}

	// 3. Owner taps "Send on WhatsApp" for inv-1 -> live gate passes, logs handoff, updates tappedAtMs & digest.
	submit(map[string]any{
		"kind": "owner_action", "id": "act-send-1", "action": "invoice_send",
		"case": first.Case, "digest": first.Digest,
	})
	snap2, _ := readOwner()
	if snap2.SendQueue[0].TappedAtMs == nil {
		t.Fatalf("expected tappedAtMs to be recorded after invoice_send")
	}
	if snap2.SendQueue[0].Digest == first.Digest {
		t.Fatalf("expected digest to change after invoice_send")
	}
	_, _, entries := h.rt.KitState()
	foundHandoff := false
	for _, e := range entries {
		if e.Action == "invoice_reminder_handed_to_owner" && e.Outcome == "confirmed" {
			foundHandoff = true
		}
	}
	if !foundHandoff {
		t.Fatalf("expected confirmed invoice_reminder_handed_to_owner record line")
	}

	// 4. Owner marks partial NEFT payment of ₹8,500 on inv-1 -> balance becomes ₹10,000 and reminder text updates.
	var inv1 ownerInvoiceRow
	for _, r := range snap2.Invoices {
		if r.InvoiceID == "inv-1" {
			inv1 = r
		}
	}
	submit(map[string]any{
		"kind": "owner_action", "id": "act-paid-part", "action": "invoice_paid",
		"case": inv1.InvoiceID, "digest": inv1.Digest, "amountPaise": float64(8500 * 100), "via": "neft",
	})
	snap3, _ := readOwner()
	if snap3.SendQueue[0].BalanceInr != 10000 || !strings.Contains(snap3.SendQueue[0].Message, "10,000") {
		t.Fatalf("expected remaining balance 10,000 in updated reminder, got bal=%d msg=%q", snap3.SendQueue[0].BalanceInr, snap3.SendQueue[0].Message)
	}

	// 5. Owner marks inv-2 disputed -> immediately disappears from sendQueue and stale send is blocked.
	var inv2 ownerInvoiceRow
	var send2 ownerInvoiceSendRow
	for _, r := range snap3.Invoices {
		if r.InvoiceID == "inv-2" {
			inv2 = r
		}
	}
	for _, s := range snap3.SendQueue {
		if s.InvoiceID == "inv-2" {
			send2 = s
		}
	}
	submit(map[string]any{
		"kind": "owner_action", "id": "act-dispute", "action": "invoice_dispute",
		"case": inv2.InvoiceID, "digest": inv2.Digest, "reason": "damaged carton",
	})
	snap4, _ := readOwner()
	for _, s := range snap4.SendQueue {
		if s.InvoiceID == "inv-2" {
			t.Fatalf("disputed inv-2 must not remain in sendQueue")
		}
	}
	// Attempting stale invoice_send on disputed inv-2 must be blocked.
	submit(map[string]any{
		"kind": "owner_action", "id": "act-stale-send", "action": "invoice_send",
		"case": send2.Case, "digest": send2.Digest,
	})
	_, _, entriesAfterStale := h.rt.KitState()
	foundBlocked := false
	for _, e := range entriesAfterStale {
		if e.Action == "owner_page_action" && e.Outcome == "blocked" && e.Refs["action"] == "invoice_send" {
			foundBlocked = true
		}
	}
	if !foundBlocked {
		t.Fatalf("expected blocked owner_page_action for stale disputed invoice_send")
	}

	// 6. Owner records STOP on inv-1 -> permanently drops from sendQueue.
	for _, r := range snap4.Invoices {
		if r.InvoiceID == "inv-1" {
			inv1 = r
		}
	}
	submit(map[string]any{
		"kind": "owner_action", "id": "act-stop", "action": "invoice_stop",
		"case": inv1.InvoiceID, "digest": inv1.Digest,
	})
	snap5, oneTap5 := readOwner()
	if len(snap5.SendQueue) != 0 || len(oneTap5) != 0 {
		t.Fatalf("expected empty send queue after dispute + STOP, got %d / %d", len(snap5.SendQueue), len(oneTap5))
	}

	// 7. Owner imports a new invoice via CSV on the owner page (owner_message).
	csvMsg := "csv\nbuyer_name,phone,invoice_no,amount,due_date\nMetro Traders,+919845033333,INV-103,14500,2026-12-20"
	submit(map[string]any{
		"kind": "owner_message", "id": "msg-csv", "text": csvMsg,
	})
	snap6, _ := readOwner()
	found103 := false
	for _, r := range snap6.Invoices {
		if r.InvoiceNo == "INV-103" && r.AmountInr == 14500 {
			found103 = true
		}
	}
	if !found103 {
		t.Fatalf("expected INV-103 imported via owner_message CSV, got %+v", snap6.Invoices)
	}

	// 8. OpenBalances reports cross-part open balances cleanly.
	st, _, _ := h.rt.KitState()
	br := h.kit.Channel().(runtime.CustomerBalanceReader)
	bals := br.OpenBalances(st)
	if bals["+919845033333"].BalancePaise != 14500*100 || bals["+919845033333"].Source != "invoices" {
		t.Fatalf("unexpected OpenBalances for INV-103 buyer: %+v", bals["+919845033333"])
	}
}
