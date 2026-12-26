# irs-fax-preflight

Zero-dependency Node.js CLI and dataset for **US IRS state-to-campus fax routing** (Forms 2553, SS-4, and 2848/8821), **US/Canada NANP fax number normalization**, and **ITU-T Group 3 (204×196 DPI monochrome) fax preflight checks**.

Built to back the interactive state lookup and local browser preview inside [FlatFeeFax](https://flatfeefax.com/) — a pay-per-fax tool for one-time US/Canada faxes without recurring subscriptions.

## Why fax preflight matters for IRS filings

When you fax signed tax paperwork (such as an S-Corp election on Form 2553 or an EIN application on Form SS-4), two avoidable mistakes cause the majority of delays or rejections:

1. **Wrong IRS campus by state**: Sending a California Form 2553 to the Kansas City fax queue instead of Ogden (or vice versa) adds weeks of internal rerouting.
2. **Illegible 1-bit monochrome binarization**: PSTN Group 3 fax machines do not transmit color or grayscale—they convert every page to **204×196 DPI 1-bit black-and-white** (1,728 pixels wide for US Letter). Faint blue-ink signatures, phone-camera shadows, or light gray table shading frequently vanish or turn into solid black bands after binarization.

If you want to inspect how your actual PDF/JPG/PNG pages will look in 204×196 DPI monochrome right in your browser (without uploading files to a server first), try the free local preflight & [IRS Fax Number Directory](https://flatfeefax.com/fax-to-irs), the dedicated [IRS Form 2553 online fax guide](https://flatfeefax.com/fax-irs-form-2553), or generate a clean cover page with the [Free Watermark-Free Fax Cover Sheet Generator](https://flatfeefax.com/free-fax-cover-sheet-generator).

## Included IRS Fax Routing Table

| Form | Territory | IRS Campus | Toll-Free Fax |
| :--- | :--- | :--- | :--- |
| **Form 2553** (S-Corp Election) | Eastern & Midwest (24 states + DC) | Kansas City, MO 64999 | `855-887-7734` |
| **Form 2553** (S-Corp Election) | Western & Southern (27 states) | Ogden, UT 84201 | `855-214-7520` |
| **Form SS-4** (EIN Application) | Domestic US Entities (50 states + DC) | Cincinnati, OH 45999 | `855-641-6935` |
| **Form SS-4** (EIN Application) | International Applicants (no US office) | Cincinnati, OH 45999 | `855-215-1627` *(outside-US alt: `304-707-9471`)* |
| **Form 2848 / 8821** (POA / TIA) | Eastern States (27 states + DC) | Memphis CAF Unit, TN 37501 | `855-214-7519` |
| **Form 2848 / 8821** (POA / TIA) | Western States (23 states) | Ogden CAF Unit, UT 84201 | `855-214-7522` |

> Always confirm against the latest IRS.gov "Where to File" page before submitting time-sensitive elections.

## Usage

Requires Node.js >= 18 (zero third-party runtime dependencies).

### CLI

```bash
# Look up IRS Form 2553 fax campus by state
node bin/cli.js route 2553 CA
node bin/cli.js route 2553 NY

# Look up Form SS-4 (domestic or international) or Form 2848 / 8821
node bin/cli.js route ss4 INTL
node bin/cli.js route 2848 TX

# Normalize and validate a US/Canada NANP fax number
node bin/cli.js normalize "1 (855) 887-7734"

# Run ITU-T Group 3 preflight diagnostics & retail store cost benchmark
node bin/cli.js check --pages 4 --size-mb 1.8 --color-scan --faint-ink
```

### JavaScript / ESM API

```js
import {
  lookupIrsFaxRoute,
  normalizeUsCanadaFaxNumber,
  evaluateFaxPreflight,
} from './src/index.js';

const route = lookupIrsFaxRoute('2553', 'CA');
console.log(route.office, route.faxHyphen);
// Department of the Treasury, Internal Revenue Service, Ogden, UT 84201 855-214-7520

const fax = normalizeUsCanadaFaxNumber('855.214.7520');
console.log(fax.e164, fax.isTollFree);
// +18552147520 true

const report = evaluateFaxPreflight({
  pages: 4,
  fileSizeBytes: 1_800_000,
  fileExt: 'pdf',
  colorScan: true,
  faintInkOrPencil: true,
});
console.log(report.ok, report.warnings, report.retailComparisonUsd);
```

## Running Tests

```bash
npm test
```

The test suite verifies that Form 2553 and Form 2848/8821 state lists cleanly partition all 50 US states plus DC with zero overlaps or omissions, validates NANP prefix rules, and tests preflight checks.

- **MCPServers.org Listing**: https://mcpservers.org/servers/naive-one/irs-fax-preflight
- **Website Launches Directory**: https://websitelaunches.com/site/flatfeefax.com

## License

MIT

## Documentation

Full IRS routing tables and ITU-T Group 3 preflight docs: [irs-fax-preflight.readthedocs.io](https://irs-fax-preflight.readthedocs.io/en/latest/)
- [IRS Form 2553, SS-4 & 2848 Fax Routing Quick Checklist (Telegraph)](https://telegra.ph/IRS-Form-2553-SS-4--2848-Fax-Routing-and-Group-3-Preflight-Checklist-12-22)
- [How to Fax IRS Form 2553 & SS-4 Without a Subscription (Blog)](https://flatfeefax.blogspot.com/2026/12/how-to-fax-irs-form-2553-and-ss-4.html)
- **GitBook IRS Fax Routing Reference (DR 92)**: https://flatfeefax.gitbook.io/flatfeefax-docs/

## Model Context Protocol (MCP) Server

Run this repository directly as a zero-dependency stdio MCP server exposing `lookup_irs_fax_route`, `normalize_us_canada_fax_number`, and `evaluate_fax_preflight`:

```json
{
  "mcpServers": {
    "irs-fax-preflight": {
      "command": "node",
      "args": ["mcp-server.mjs"]
    }
  }
}
```

- **One-Time Online Fax & Free 204x196 DPI Preview**: https://flatfeefax.com/
- **IRS Fax Directory by State**: https://flatfeefax.com/fax-to-irs
- **IRS Form 4506-T RAIVS Fax Numbers (Rev. 4-2025 Dual Charts)**: https://flatfeefax.com/fax-irs-form-4506-t
- **Office Depot & OfficeMax Fax Cost Alternative**: https://flatfeefax.com/office-depot-fax-alternative
- **Hashnode Engineering Note**: https://flatfeefax.hashnode.dev/engineering-itu-t-group-3-204x196-dpi-1-bit-fax-preflight-and-irs-state-campus-routing-in-node-js
- [Static Routing & Group 3 Reference (GitHub Pages)](https://naive-one.github.io/irs-fax-preflight/)
- [FlatFeeFax Technical Docs (GitBook)](https://flatfeefax.gitbook.io/flatfeefax-docs/)
- [Simulating ITU-T Group 3 204x196 DPI Binarization in HTML5 Canvas (DEV.to)](https://dev.to/jian_hu/simulating-itu-t-group-3-204x196-dpi-1-bit-fax-binarization-in-html5-canvas-24d6)
- [FlatFeeFax Product Profile (Indie Hackers)](https://www.indiehackers.com/product/flatfeefax)
- [FlatFeeFax Launch Listing (DevHunt)](https://devhunt.org/tool/flatfeefax)
- [Go Module Package Docs (pkg.go.dev)](https://pkg.go.dev/github.com/naive-one/irs-fax-preflight)
- [Go Supply Chain Security Page (Socket.dev)](https://socket.dev/go/package/github.com/naive-one/irs-fax-preflight)
- [IRS Form 2553, SS-4 & 4506-T Fax Routing Engineering Guide (Mataroa)](https://flatfeefaxguide.mataroa.blog/blog/irs-form-2553-ss-4-4506-t-fax-routing-and-204x196-dpi-group-3-preflight-guide/)
