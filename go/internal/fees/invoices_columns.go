package fees

// Column mapping for the Outstanding invoice follow-up CSV intake (owner, 11 Dec 2026: "build only the --columns flag for now").
//
// Why: an accountant's export from Tally, Zoho Books or Vyapar names its columns in its own words ("Party Name", "Bill No",
// "Pending Amount"), while ParseInvoicesCSV wants buyer_name, phone, invoice_no, amount and due_date. Guessed presets for each
// tool would map the wrong column on any changed export, so instead the owner or Operator says which of their headers is which,
// once, with --columns. The rows are then checked by the same ParseInvoicesCSV the live agent uses, so a file that passes here
// imports the same way on WhatsApp. Presets can be added later from real export headers.
//
// Only headers are mapped. Values still have to be in the formats ParseInvoicesCSV accepts (whole rupees, YYYY-MM-DD dates,
// +country-code phone numbers); a row that is not is reported with its line number, never changed silently.

import (
	"encoding/csv"
	"fmt"
	"sort"
	"strconv"
	"strings"
)

// InvoiceColumns are the standard invoice CSV columns, in the order WriteInvoicesCSV writes them.
var InvoiceColumns = []string{"buyer_name", "phone", "invoice_no", "amount", "due_date", "bill_ref", "language"}

// columnAliases are the short names --columns also accepts for the longer standard names.
var columnAliases = map[string]string{"buyer": "buyer_name", "invoice": "invoice_no", "due": "due_date", "bill": "bill_ref", "lang": "language"}

// ParseColumnsFlag reads a --columns value such as `buyer_name=Party Name,phone=Mobile,invoice_no=Bill No`. Each key is a standard
// column (or its short alias) and each value is the header in the owner's own file. An unknown key or a key given twice is refused.
func ParseColumnsFlag(s string) (map[string]string, error) {
	out := map[string]string{}
	if strings.TrimSpace(s) == "" {
		return nil, fmt.Errorf("--columns is empty; give pairs like buyer_name=Party Name,amount=Pending Amount")
	}
	for _, pair := range strings.Split(s, ",") {
		key, value, ok := strings.Cut(pair, "=")
		key, value = strings.ToLower(strings.TrimSpace(key)), strings.TrimSpace(value)
		if !ok || key == "" || value == "" {
			return nil, fmt.Errorf("--columns pair %q must look like column=Your Header", strings.TrimSpace(pair))
		}
		if alias, isAlias := columnAliases[key]; isAlias {
			key = alias
		}
		if !isInvoiceColumn(key) {
			return nil, fmt.Errorf("--columns names unknown column %q; use one of %s", key, strings.Join(InvoiceColumns, ", "))
		}
		if _, dup := out[key]; dup {
			return nil, fmt.Errorf("--columns gives %q twice", key)
		}
		out[key] = value
	}
	return out, nil
}

func isInvoiceColumn(name string) bool {
	for _, c := range InvoiceColumns {
		if c == name {
			return true
		}
	}
	return false
}

// RemapInvoicesCSV renames the header row of the owner's own export to the standard column names, as columns says, and returns
// the CSV unchanged otherwise. A header named in columns but missing from the file is an error naming it. A column of the file
// that already carries a standard name, while columns maps that name to another header, is renamed out of the way so the mapped
// header wins.
func RemapInvoicesCSV(raw string, columns map[string]string) (string, error) {
	r := csv.NewReader(strings.NewReader(strings.ReplaceAll(raw, "\r\n", "\n")))
	r.FieldsPerRecord = -1
	r.TrimLeadingSpace = true
	rows, err := r.ReadAll()
	if err != nil {
		return "", fmt.Errorf("could not read the CSV: %v", err)
	}
	if len(rows) == 0 {
		return "", fmt.Errorf("the CSV is empty")
	}
	header := rows[0]
	find := func(name string) int {
		for i, h := range header {
			if strings.EqualFold(strings.TrimSpace(strings.TrimPrefix(h, "\ufeff")), name) {
				return i
			}
		}
		return -1
	}
	// Resolve every mapping before renaming anything, so one rename cannot hide another header.
	target := map[int]string{}
	var missing []string
	for _, std := range sortedKeys(columns) {
		idx := find(columns[std])
		if idx < 0 {
			missing = append(missing, fmt.Sprintf("%q (for %s)", columns[std], std))
			continue
		}
		if prev, taken := target[idx]; taken {
			return "", fmt.Errorf("header %q is given for both %s and %s", columns[std], prev, std)
		}
		target[idx] = std
	}
	if len(missing) > 0 {
		return "", fmt.Errorf("header(s) not found in the file: %s", strings.Join(missing, ", "))
	}
	for i := range header {
		name := strings.ToLower(strings.TrimSpace(strings.TrimPrefix(header[i], "\ufeff")))
		if std, mapped := target[i]; mapped {
			header[i] = std
		} else if _, claimed := columns[name]; claimed {
			header[i] = "unused_" + strconv.Itoa(i+1)
		}
	}
	var b strings.Builder
	w := csv.NewWriter(&b)
	if err := w.WriteAll(rows); err != nil {
		return "", err
	}
	return b.String(), nil
}

// WriteInvoicesCSV writes checked invoices in the standard layout, the text the owner sends after "csv" on WhatsApp.
func WriteInvoicesCSV(seeds []InvoiceSeed) string {
	var b strings.Builder
	w := csv.NewWriter(&b)
	_ = w.Write(InvoiceColumns)
	for _, s := range seeds {
		_ = w.Write([]string{s.BuyerName, s.BuyerPhone, s.InvoiceNo, strconv.FormatInt(s.AmountInr, 10), s.DueDate, s.BillRef, s.Language})
	}
	w.Flush()
	return b.String()
}

func sortedKeys(m map[string]string) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}
