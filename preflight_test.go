package preflight

import "testing"

func TestLookupIRSFaxRoute(t *testing.T) {
	r, ok := LookupIRSFaxRoute("2553", "CA")
	if !ok || r.FaxHyphen != "855-214-7520" {
		t.Fatalf("expected Ogden 855-214-7520 for CA Form 2553, got %+v (ok=%v)", r, ok)
	}
	r, ok = LookupIRSFaxRoute("Form 2553", "NY")
	if !ok || r.FaxHyphen != "855-887-7734" {
		t.Fatalf("expected Kansas City 855-887-7734 for NY Form 2553, got %+v (ok=%v)", r, ok)
	}
	r, ok = LookupIRSFaxRoute("ss-4", "INTL")
	if !ok || r.FaxHyphen != "855-215-1627" {
		t.Fatalf("expected international SS-4 fax, got %+v (ok=%v)", r, ok)
	}
}

func TestNormalizeUSCanadaFaxNumber(t *testing.T) {
	n := NormalizeUSCanadaFaxNumber("1 (855) 887-7734")
	if !n.Valid || n.E164 != "+18558877734" || !n.IsTollFree {
		t.Fatalf("unexpected normalized result: %+v", n)
	}
	if bad := NormalizeUSCanadaFaxNumber("911-555-0100"); bad.Valid {
		t.Fatalf("expected service code 911 to be rejected")
	}
}

func TestEvaluateFaxPreflight(t *testing.T) {
	rep := EvaluateFaxPreflight(PreflightInput{
		Pages:            4,
		FileSizeBytes:    1_800_000,
		FileExt:          "pdf",
		ColorScan:        true,
		FaintInkOrPencil: true,
		HasCoverSheet:    true,
	})
	if !rep.OK || len(rep.Warnings) != 2 {
		t.Fatalf("unexpected report: %+v", rep)
	}
}
