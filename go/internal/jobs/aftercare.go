package jobs

import (
	"time"

	"github.com/GeometerLabs/agents/go/internal/zone"
)

// AftercareDates are the two shop-local dates (YYYY-MM-DD) written on a job at handover.
// Empty string = that part of the aftercare block is off, so nothing is stored or reminded.
type AftercareDates struct {
	WarrantyUntil string
	NextServiceOn string
}

// dateLayout is the stored date format. billvault.CheckWarrantyStatus reads the same format, which
// is why we store plain dates rather than timestamps: a warranty ends on a calendar day in the
// shop's own time zone, not at an instant.
const dateLayout = "2006-01-02"

func formatDate(d zone.Date) string {
	return time.Date(d.Year, time.Month(d.Month), d.Day, 0, 0, 0, 0, time.UTC).Format(dateLayout)
}

// addMonths adds whole months and clamps to the month's last day (31 Aug + 6 months = 28 Feb, not
// 3 Mar). A service "every 6 months" must never slip into the month after the one the customer expects.
func addMonths(d zone.Date, months int) zone.Date {
	first := time.Date(d.Year, time.Month(d.Month)+time.Month(months), 1, 0, 0, 0, 0, time.UTC)
	last := time.Date(first.Year(), first.Month()+1, 0, 0, 0, 0, 0, time.UTC).Day()
	day := d.Day
	if day > last {
		day = last
	}
	return zone.Date{Year: first.Year(), Month: int(first.Month()), Day: day}
}

// aftercareDatesAt works out the warranty and next-service dates for a handover happening at nowMs.
// It returns empty dates unless the shop is in repair mode with the aftercare block on, so the
// default (off) path writes nothing and existing shops behave exactly as before.
func (a *Agent) aftercareDatesAt(nowMs int64) AftercareDates {
	ac := a.Settings.Aftercare
	if ac == nil || a.Settings.Mode != ModeRepair {
		return AftercareDates{}
	}
	// The shop's calendar day at handover, not UTC: a 23:30 handover in Kochi is still "today" there.
	today := zone.LocalParts(nowMs, a.Settings.Timezone).Date
	var out AftercareDates
	if ac.WarrantyDays > 0 {
		out.WarrantyUntil = formatDate(zone.AddDays(today, ac.WarrantyDays))
	}
	if ac.ServiceEveryMonths > 0 {
		out.NextServiceOn = formatDate(addMonths(today, ac.ServiceEveryMonths))
	}
	return out
}
