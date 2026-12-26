// Package preflight provides zero-dependency US IRS state-to-campus fax routing
// (Forms 2553, SS-4, and 2848/8821), US/Canada NANP fax number normalization,
// and ITU-T Group 3 (204x196 DPI 1-bit monochrome) fax preflight diagnostics.
//
// Built as an open-source companion to [FlatFeeFax], a pay-per-fax online
// service with local 204x196 DPI monochrome legibility preflight, zero
// subscriptions, and automatic credit restoration on failed delivery.
//
// Supported US tax & retail fax workflows:
//   - [One-Time Online Fax Without a Subscription]
//   - [IRS Fax Number Directory by State]
//   - [IRS Form 2553 S-Corp Fax Routing]
//   - [IRS Form 4506-T Transcript Fax Numbers]
//   - [Office Depot Fax Cost Alternative]
//   - [FedEx Office Fax Alternative]
//   - [Free Watermark-Free Fax Cover Sheet Generator]
//
// [FlatFeeFax]: https://flatfeefax.com/
// [One-Time Online Fax Without a Subscription]: https://flatfeefax.com/
// [IRS Fax Number Directory by State]: https://flatfeefax.com/fax-to-irs
// [IRS Form 2553 S-Corp Fax Routing]: https://flatfeefax.com/fax-irs-form-2553
// [IRS Form 4506-T Transcript Fax Numbers]: https://flatfeefax.com/fax-irs-form-4506-t
// [Office Depot Fax Cost Alternative]: https://flatfeefax.com/office-depot-fax-alternative
// [FedEx Office Fax Alternative]: https://flatfeefax.com/fedex-fax-alternative
// [Free Watermark-Free Fax Cover Sheet Generator]: https://flatfeefax.com/free-fax-cover-sheet-generator
package preflight

import (
	"fmt"
	"math"
	"strings"
	"unicode"
)

const (
	// MaxFileSizeBytes is the default single-fax upload limit (20 MB).
	MaxFileSizeBytes int64 = 20 * 1024 * 1024
	// MaxPages is the single-transmission ceiling before splitting batches.
	MaxPages = 100
)

// IRSRoute describes one official IRS campus fax destination.
type IRSRoute struct {
	ID           string
	Form         string
	Label        string
	Office       string
	FaxHyphen    string
	FaxDisplay   string
	FaxE164      string
	AltOutsideUS string
	States       []string
	Notes        string
}

// NormalizedFax holds a validated US/Canada NANP fax destination.
type NormalizedFax struct {
	Valid      bool
	Error      string
	Digits     string
	E164       string
	Display    string
	Hyphen     string
	IsTollFree bool
}

// PreflightInput configures an ITU-T Group 3 fine-mode preflight audit.
type PreflightInput struct {
	Pages            int
	FileSizeBytes    int64
	FileExt          string
	ColorScan        bool
	FaintInkOrPencil bool
	ShadedBackground bool
	HasCoverSheet    bool
}

// PreflightReport summarizes blocking errors, legibility warnings, and PSTN timing.
type PreflightReport struct {
	OK                       bool
	Spec                     string
	EstimatedPSTNMinutesMin  int
	EstimatedPSTNMinutesMax  int
	Errors                   []string
	Warnings                 []string
}

var irsRoutes = []IRSRoute{
	{
		ID:         "2553-kc",
		Form:       "2553",
		Label:      "IRS Form 2553 — Eastern & Midwest States (Kansas City)",
		Office:     "Department of the Treasury, Internal Revenue Service, Kansas City, MO 64999",
		FaxHyphen:  "855-887-7734",
		FaxDisplay: "(855) 887-7734",
		FaxE164:    "+18558877734",
		States: []string{
			"CT", "DE", "DC", "GA", "IL", "IN", "KY", "ME", "MD", "MA",
			"MI", "NH", "NJ", "NY", "NC", "OH", "PA", "RI", "SC", "TN",
			"VT", "VA", "WV", "WI",
		},
		Notes: "For S-Corp elections where principal business office is in an Eastern or Midwest state.",
	},
	{
		ID:         "2553-ogden",
		Form:       "2553",
		Label:      "IRS Form 2553 — Western & Southern States (Ogden)",
		Office:     "Department of the Treasury, Internal Revenue Service, Ogden, UT 84201",
		FaxHyphen:  "855-214-7520",
		FaxDisplay: "(855) 214-7520",
		FaxE164:    "+18552147520",
		States: []string{
			"AL", "AK", "AZ", "AR", "CA", "CO", "FL", "HI", "ID", "IA",
			"KS", "LA", "MN", "MS", "MO", "MT", "NE", "NV", "NM", "ND",
			"OK", "OR", "SD", "TX", "UT", "WA", "WY",
		},
		Notes: "For S-Corp elections where principal business office is in a Western or Southern state.",
	},
	{
		ID:         "ss4-domestic",
		Form:       "ss4",
		Label:      "IRS Form SS-4 — Domestic US Entities (EIN Fax)",
		Office:     "Internal Revenue Service, Attn: EIN Operation, Cincinnati, OH 45999",
		FaxHyphen:  "855-641-6935",
		FaxDisplay: "(855) 641-6935",
		FaxE164:    "+18556416935",
		States:     []string{"ALL_US"},
		Notes:      "For entities with a principal business office inside the 50 US states or DC.",
	},
	{
		ID:           "ss4-intl",
		Form:         "ss4",
		Label:        "IRS Form SS-4 — International Applicants (Toll-Free US Fax)",
		Office:       "Internal Revenue Service, Attn: EIN International Operation, Cincinnati, OH 45999",
		FaxHyphen:    "855-215-1627",
		FaxDisplay:   "(855) 215-1627",
		FaxE164:      "+18552151627",
		AltOutsideUS: "304-707-9471",
		States:       []string{"INTL"},
		Notes:        "For non-US entities with no legal residence or principal business office in the US.",
	},
	{
		ID:         "2848-memphis",
		Form:       "2848",
		Label:      "IRS Form 2848 / 8821 — Eastern States (Memphis CAF Unit)",
		Office:     "Internal Revenue Service, Memphis CAF Unit, Memphis, TN 37501",
		FaxHyphen:  "855-214-7519",
		FaxDisplay: "(855) 214-7519",
		FaxE164:    "+18552147519",
		States: []string{
			"AL", "AR", "CT", "DE", "DC", "FL", "GA", "IL", "IN", "KY",
			"LA", "ME", "MD", "MA", "MI", "MS", "NH", "NJ", "NY", "NC",
			"OH", "PA", "RI", "SC", "TN", "VT", "VA", "WV",
		},
		Notes: "Power of Attorney (Form 2848) & Tax Information Authorization (Form 8821) for Eastern states.",
	},
	{
		ID:         "2848-ogden",
		Form:       "2848",
		Label:      "IRS Form 2848 / 8821 — Western States (Ogden CAF Unit)",
		Office:     "Internal Revenue Service, Ogden CAF Unit, Ogden, UT 84201",
		FaxHyphen:  "855-214-7522",
		FaxDisplay: "(855) 214-7522",
		FaxE164:    "+18552147522",
		States: []string{
			"AK", "AZ", "CA", "CO", "HI", "ID", "IA", "KS", "MN", "MO",
			"MT", "NE", "NV", "NM", "ND", "OK", "OR", "SD", "TX", "UT",
			"WA", "WI", "WY",
		},
		Notes: "Power of Attorney (Form 2848) & Tax Information Authorization (Form 8821) for Western states.",
	},
}

// Routes returns a copy of the built-in IRS fax routing table.
func Routes() []IRSRoute {
	out := make([]IRSRoute, len(irsRoutes))
	copy(out, irsRoutes)
	return out
}

// LookupIRSFaxRoute resolves the official IRS fax campus for Forms 2553, SS-4, or 2848/8821.
func LookupIRSFaxRoute(form, stateOrRegion string) (IRSRoute, bool) {
	f := strings.ToLower(strings.TrimSpace(form))
	f = strings.TrimPrefix(f, "form")
	f = strings.TrimLeft(f, "-_ ")
	f = strings.ReplaceAll(f, "-", "")
	if f == "8821" {
		f = "2848"
	}
	code := strings.ToUpper(strings.TrimSpace(stateOrRegion))

	if f == "ss4" {
		want := "ss4-domestic"
		if code == "INTL" || code == "INTERNATIONAL" || code == "FOREIGN" {
			want = "ss4-intl"
		}
		for _, r := range irsRoutes {
			if r.ID == want {
				return r, true
			}
		}
		return IRSRoute{}, false
	}

	for _, r := range irsRoutes {
		if r.Form != f {
			continue
		}
		for _, s := range r.States {
			if s == code {
				return r, true
			}
		}
	}
	return IRSRoute{}, false
}

// NormalizeUSCanadaFaxNumber normalizes a US/Canada NANP fax number into E.164 and display formats.
func NormalizeUSCanadaFaxNumber(raw string) NormalizedFax {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return NormalizedFax{Valid: false, Error: "fax number is required"}
	}
	var b strings.Builder
	for _, r := range trimmed {
		if unicode.IsDigit(r) {
			b.WriteRune(r)
		}
	}
	digits := b.String()
	if len(digits) == 11 && digits[0] == '1' {
		digits = digits[1:]
	}
	if len(digits) != 10 {
		return NormalizedFax{
			Valid: false,
			Error: fmt.Sprintf("expected a 10-digit US/Canada fax number, got %d digits", len(digits)),
		}
	}
	area := digits[:3]
	exchange := digits[3:6]
	line := digits[6:10]
	if area[0] == '0' || area[0] == '1' {
		return NormalizedFax{Valid: false, Error: fmt.Sprintf("invalid NANP area code (%s)", area)}
	}
	if strings.HasSuffix(area, "11") {
		return NormalizedFax{Valid: false, Error: fmt.Sprintf("service/emergency code (%s) is not dialable", area)}
	}
	if exchange[0] == '0' || exchange[0] == '1' {
		return NormalizedFax{Valid: false, Error: fmt.Sprintf("invalid NANP exchange (%s)", exchange)}
	}
	if area == "900" || area == "976" {
		return NormalizedFax{Valid: false, Error: fmt.Sprintf("premium-rate prefix (%s) is unsupported", area)}
	}
	tollFree := false
	for _, p := range []string{"800", "833", "844", "855", "866", "877", "888"} {
		if area == p {
			tollFree = true
			break
		}
	}
	return NormalizedFax{
		Valid:      true,
		Digits:     digits,
		E164:       "+1" + digits,
		Display:    fmt.Sprintf("(%s) %s-%s", area, exchange, line),
		Hyphen:     fmt.Sprintf("%s-%s-%s", area, exchange, line),
		IsTollFree: tollFree,
	}
}

// EvaluateFaxPreflight checks file eligibility and ITU-T Group 3 monochrome legibility risks.
func EvaluateFaxPreflight(in PreflightInput) PreflightReport {
	var errs []string
	var warns []string

	ext := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(in.FileExt)), ".")
	if ext == "" {
		ext = "pdf"
	}
	switch ext {
	case "pdf", "png", "jpg", "jpeg":
	default:
		errs = append(errs, fmt.Sprintf("unsupported file type .%s; export as PDF, PNG, or JPG", ext))
	}

	if in.Pages < 1 {
		errs = append(errs, "page count must be a positive integer")
	} else if in.Pages > MaxPages {
		errs = append(errs, fmt.Sprintf("document has %d pages, exceeding the %d-page single-fax ceiling", in.Pages, MaxPages))
	}

	if in.FileSizeBytes < 0 {
		errs = append(errs, "file size cannot be negative")
	} else if in.FileSizeBytes > MaxFileSizeBytes {
		errs = append(errs, fmt.Sprintf("file size %.1f MB exceeds the 20 MB limit", float64(in.FileSizeBytes)/(1024*1024)))
	}

	if in.ColorScan {
		warns = append(warns, "color scan will be binarized to 1-bit monochrome (204x196 DPI); verify blue ink and light stamps")
	}
	if in.FaintInkOrPencil {
		warns = append(warns, "faint handwritten signatures risk IRS intake rejection; sign in dark black ink")
	}
	if in.ShadedBackground {
		warns = append(warns, "shaded table cells increase PSTN transmission time and can blur small EIN/SSN digits")
	}
	if !in.HasCoverSheet {
		warns = append(warns, "no cover sheet included; adding a clean cover page helps mailrooms verify page counts")
	}

	minMin, maxMin := 0, 0
	if in.Pages > 0 {
		minMin = int(math.Max(1, math.Ceil(float64(in.Pages*35)/60.0)))
		maxMin = int(math.Max(1, math.Ceil(float64(in.Pages*65)/60.0)))
	}

	return PreflightReport{
		OK:                      len(errs) == 0,
		Spec:                    "ITU-T T.4 Group 3 Fine Mode (204x196 DPI, 1-bit monochrome, US Letter 1728px width)",
		EstimatedPSTNMinutesMin: minMin,
		EstimatedPSTNMinutesMax: maxMin,
		Errors:                  errs,
		Warnings:                warns,
	}
}
