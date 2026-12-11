package jobs

import (
	"context"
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
