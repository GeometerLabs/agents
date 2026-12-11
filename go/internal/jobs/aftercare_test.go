package jobs

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/GeometerLabs/agents/go/internal/zone"
)

// aftercareSettingsJSON is the repair shop with the aftercare block switched on. Built by string
// replacement so the shared fixture stays the single source of the rest of the settings.
func aftercareSettingsJSON(block string) string {
	return strings.Replace(repairSettingsJSON, `"refund": { "limitInr": 200 }`, `"refund": { "limitInr": 200 }, "aftercare": `+block, 1)
}

const aftercareOn = `{ "warrantyDays": 90, "serviceEveryMonths": 6, "remindDaysBefore": 7 }`

// handedOverJob runs one repair job all the way to handover and returns its id.
func handedOverJob(t *testing.T, ag *Agent, phone, text string) string {
	t.Helper()
	ctx := context.Background()
	r, _ := ag.HandleInbound(ctx, InboundMessage{ID: "in-" + phone + text, From: phone, Text: text})
	if _, err := ag.SubmitEstimate(ctx, "+919000000010", r.JobID, []EstimateItem{{Description: "Part", Qty: 1, UnitInr: 500}}, "", "", false); err != nil {
		t.Fatal(err)
	}
	if _, _, err := ag.ApproveEstimate(ctx, phone, r.JobID, "est-v1", 500); err != nil {
		t.Fatal(err)
	}
	if _, err := ag.MarkReadyForPickup(ctx, "+919000000010", r.JobID); err != nil {
		t.Fatal(err)
	}
	if _, _, err := ag.RecordHandover(ctx, "+919000000010", r.JobID); err != nil {
		t.Fatal(err)
	}
	return r.JobID
}

func TestAftercareSettingsValidation(t *testing.T) {
	cfg, errs := ParseSettings([]byte(aftercareSettingsJSON(aftercareOn)))
	if len(errs) > 0 || cfg.Aftercare == nil || cfg.Aftercare.WarrantyDays != 90 || cfg.Aftercare.ServiceEveryMonths != 6 || cfg.Aftercare.RemindDaysBefore != 7 {
		t.Fatalf("valid block rejected: %v %+v", errs, cfg)
	}
	// Absent block, and a block of all zeros, both mean off.
	if cfg, _ := ParseSettings([]byte(repairSettingsJSON)); cfg.Aftercare != nil {
		t.Fatal("aftercare must be off when absent")
	}
	if cfg, errs := ParseSettings([]byte(aftercareSettingsJSON(`{ "warrantyDays": 0 }`))); len(errs) > 0 || cfg.Aftercare != nil {
		t.Fatalf("all-zero block must be off: %v", errs)
	}
	// remindDaysBefore defaults to 7.
	if cfg, _ := ParseSettings([]byte(aftercareSettingsJSON(`{ "warrantyDays": 30 }`))); cfg.Aftercare.RemindDaysBefore != 7 {
		t.Fatal("remindDaysBefore should default to 7")
	}
	for _, bad := range []string{`{ "warrantyDays": -1 }`, `{ "warrantyDays": 1.5 }`, `{ "serviceEveryMonths": 999 }`, `{ "remindDaysBefore": 100 }`, `"yes"`} {
		if _, errs := ParseSettings([]byte(aftercareSettingsJSON(bad))); len(errs) == 0 {
			t.Fatalf("expected a plain reason for %s", bad)
		}
	}
	// Alteration shops cannot turn it on.
	alt := strings.Replace(alterationSettingsJSON, `"refund": { "limitInr": 250 }`, `"refund": { "limitInr": 250 }, "aftercare": `+aftercareOn, 1)
	if _, errs := ParseSettings([]byte(alt)); len(errs) == 0 || !strings.Contains(errs[0], "repair") {
		t.Fatalf("alteration must refuse aftercare, got %v", errs)
	}
}

func TestAftercareHandoverSetsDatesAndIsOffByDefault(t *testing.T) {
	ag, _, now, _ := setupTestAgent(t, aftercareSettingsJSON(aftercareOn))
	// 20:00 UTC on 30 Aug is 01:30 on 31 Aug in Kolkata, so this also proves the shop's own calendar day is used.
	*now = time.Date(2026, 8, 30, 20, 0, 0, 0, time.UTC).UnixMilli()
	id := handedOverJob(t, ag, "+919811111111", "LG AC repair")
	j, _ := ag.Store.GetJob(id)
	if j.WarrantyUntil != "2026-11-29" || j.NextServiceOn != "2027-02-28" {
		t.Fatalf("dates wrong: warranty=%s service=%s", j.WarrantyUntil, j.NextServiceOn)
	}

	// Off by default: no dates written.
	ag2, _, _, _ := setupTestAgent(t, repairSettingsJSON)
	id2 := handedOverJob(t, ag2, "+919822222222", "LG AC repair")
	j2, _ := ag2.Store.GetJob(id2)
	if j2.WarrantyUntil != "" || j2.NextServiceOn != "" {
		t.Fatalf("aftercare must be off by default, got %+v", j2)
	}
}

func TestAftercareAddMonthsClampsToMonthEnd(t *testing.T) {
	got := formatDate(addMonths(zone.Date{Year: 2026, Month: 8, Day: 31}, 6))
	if got != "2027-02-28" {
		t.Fatalf("31 Aug + 6 months = %s, want 2027-02-28", got)
	}
}

// kindsSent counts delivered messages of one kind.
func kindsSent(tr *MemoryTransport, kind string) int {
	n := 0
	for _, m := range tr.Sent {
		if m.Kind == kind {
			n++
		}
	}
	return n
}

func days(n int) int64 { return int64(n) * 24 * int64(time.Hour/time.Millisecond) }

func TestAftercareOffByDefaultSendsNothing(t *testing.T) {
	ag, tr, now, _ := setupTestAgent(t, repairSettingsJSON)
	handedOverJob(t, ag, "+919811111111", "LG AC repair")
	*now += days(400)
	if n, err := ag.Tick(context.Background()); err != nil || n != 0 {
		t.Fatalf("aftercare off must send nothing, got %d, %v", n, err)
	}
	if kindsSent(tr, "warranty_reminder")+kindsSent(tr, "service_reminder") != 0 {
		t.Fatal("no aftercare message may go out when the block is absent")
	}
}

func TestAftercareEachReminderSentOnceAcrossRestart(t *testing.T) {
	ag, tr, now, dir := setupTestAgent(t, aftercareSettingsJSON(aftercareOn))
	ctx := context.Background()
	handedOverJob(t, ag, "+919811111111", "LG AC repair") // 10 Dec 2026: warranty to 10 Mar 2027, service 10 Jun 2027

	*now += days(80) // 9 days left: too early
	if n, _ := ag.Tick(ctx); n != 0 {
		t.Fatalf("too early, got %d reminders", n)
	}
	*now += days(4) // 5 days left: warranty reminder due
	if n, err := ag.Tick(ctx); err != nil || n != 1 {
		t.Fatalf("expected 1 warranty reminder, got %d, %v", n, err)
	}
	body := tr.Sent[len(tr.Sent)-1].Body
	if !strings.Contains(body, "warranty") || !strings.Contains(body, "10 Mar 2027") || !strings.Contains(body, "LG") {
		t.Fatalf("warranty words wrong: %q", body)
	}

	// Restart the process: a fresh store and agent must not send it again.
	_ = ag.Store.Close()
	st2, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer st2.Close()
	tr2 := &MemoryTransport{}
	ag2 := NewAgent(ag.Settings, st2, tr2, nil, func() int64 { return *now })
	if n, _ := ag2.Tick(ctx); n != 0 || len(tr2.Sent) != 0 {
		t.Fatalf("restart must not repeat the warranty reminder (%d, %d sent)", n, len(tr2.Sent))
	}

	// Later: the service reminder, once, and the warranty one still not repeated.
	*now += days(91) // 3 Jun 2027: 7 days to the service date
	if n, err := ag2.Tick(ctx); err != nil || n != 1 {
		t.Fatalf("expected 1 service reminder, got %d, %v", n, err)
	}
	sb := tr2.Sent[len(tr2.Sent)-1]
	if sb.Kind != "service_reminder" || !strings.Contains(sb.Body, "10 Jun 2027") || !strings.Contains(sb.Body, "book a visit") {
		t.Fatalf("service words wrong: %+v", sb)
	}
	if n, _ := ag2.Tick(ctx); n != 0 {
		t.Fatalf("service reminder must be sent once, got %d more", n)
	}
	if kindsSent(tr2, "warranty_reminder") != 0 || kindsSent(tr2, "service_reminder") != 1 {
		t.Fatalf("unexpected sends: %+v", tr2.Sent)
	}
}

func TestAftercareCrashAfterClaimStillSendsOnce(t *testing.T) {
	ag, tr, now, dir := setupTestAgent(t, aftercareSettingsJSON(aftercareOn))
	ctx := context.Background()
	handedOverJob(t, ag, "+919811111111", "LG AC repair")
	*now += days(84)
	tr.FailNext = true // the transport dies after the claim was saved
	if _, err := ag.Tick(ctx); err == nil {
		t.Fatal("expected the simulated outage")
	}
	_ = ag.Store.Close()
	st2, _ := OpenStore(dir)
	defer st2.Close()
	tr2 := &MemoryTransport{}
	ag2 := NewAgent(ag.Settings, st2, tr2, nil, func() int64 { return *now })
	_, _ = ag2.Tick(ctx)
	_, _ = ag2.Tick(ctx)
	if kindsSent(tr2, "warranty_reminder") != 1 {
		t.Fatalf("expected exactly one recovered warranty reminder, got %+v", tr2.Sent)
	}
}

func TestAftercareNoReminderAfterStopOrDispute(t *testing.T) {
	ag, tr, now, _ := setupTestAgent(t, aftercareSettingsJSON(aftercareOn))
	ctx := context.Background()
	handedOverJob(t, ag, "+919811111111", "LG AC repair")
	idB := handedOverJob(t, ag, "+919822222222", "Samsung fridge repair")
	if _, err := ag.HandleInbound(ctx, InboundMessage{ID: "stop", From: "+919811111111", Text: "STOP"}); err != nil {
		t.Fatal(err)
	}
	if _, err := ag.RaiseDispute(ctx, "+919822222222", idB, "wrong bill"); err != nil {
		t.Fatal(err)
	}
	*now += days(84)
	before := len(tr.Sent)
	if n, _ := ag.Tick(ctx); n != 0 {
		t.Fatalf("no reminder for STOP or disputed customers, got %d", n)
	}
	for _, m := range tr.Sent[before:] {
		if m.Kind == "warranty_reminder" {
			t.Fatalf("reminder leaked: %+v", m)
		}
	}
}

func TestAftercareWarrantyQuestionActiveThenEnded(t *testing.T) {
	ag, tr, now, _ := setupTestAgent(t, aftercareSettingsJSON(aftercareOn))
	ctx := context.Background()
	handedOverJob(t, ag, "+919811111111", "LG AC repair") // warranty to 10 Mar 2027

	ask := func(id, text string) InboundResult {
		r, err := ag.HandleInbound(ctx, InboundMessage{ID: id, From: "+919811111111", Text: text})
		if err != nil {
			t.Fatal(err)
		}
		return r
	}
	r := ask("w1", "What about my warranty?")
	if r.Action != "warranty_reply" || !strings.Contains(r.Reply, "active until 10 Mar 2027") {
		t.Fatalf("expected active answer, got %+v", r)
	}
	*now += days(120)
	r = ask("w2", "warranty")
	if r.Action != "warranty_reply" || !strings.Contains(r.Reply, "ended on 10 Mar 2027") {
		t.Fatalf("expected ended answer, got %+v", r)
	}
	if kindsSent(tr, "warranty_reply") != 2 {
		t.Fatalf("both answers must be sent, got %+v", tr.Sent)
	}
	// Other languages are recognised too.
	if r := ask("w3", "वारंटी"); r.Action != "warranty_reply" {
		t.Fatalf("hindi word not recognised: %+v", r)
	}
	// A customer with no warranty on file gets the old behaviour (a normal intake), not a new reply type.
	r2, _ := ag.HandleInbound(ctx, InboundMessage{ID: "x", From: "+919833333333", Text: "warranty"})
	if r2.Action != "intake_created" {
		t.Fatalf("no warranty on file must fall through to intake, got %+v", r2)
	}
}

func TestAftercareWarrantyQuestionOffByDefault(t *testing.T) {
	ag, _, _, _ := setupTestAgent(t, repairSettingsJSON)
	handedOverJob(t, ag, "+919811111111", "LG AC repair")
	r, _ := ag.HandleInbound(context.Background(), InboundMessage{ID: "w", From: "+919811111111", Text: "warranty"})
	if r.Action == "warranty_reply" {
		t.Fatalf("warranty answers must be off by default, got %+v", r)
	}
}

// The shipped example must stay valid for the Go runtime, with the aftercare block on.
func TestAftercareExampleSettingsParse(t *testing.T) {
	raw, err := os.ReadFile("../../../templates/commerce/jobs/settings/coolcare-ac-repair.example.json")
	if err != nil {
		t.Fatal(err)
	}
	cfg, errs := ParseSettings(raw)
	if len(errs) > 0 || cfg.Aftercare == nil || cfg.Aftercare.WarrantyDays != 90 {
		t.Fatalf("example settings: %v %+v", errs, cfg)
	}
}
