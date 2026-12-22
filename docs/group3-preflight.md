# ITU-T Group 3 (204×196 DPI) Monochrome Fax Preflight

PSTN fax machines conform to **ITU-T Recommendation T.4 (Group 3)**: US Letter pages are transmitted as **1,728-pixel-wide 1-bit monochrome scanlines** at `204 × 196 DPI` (Fine Mode).

## Common Failure Causes on Scanned Tax & Legal Forms

1. **Light-blue ballpoint signatures**: Under standard Rec.709 luminance (`0.2126 R + 0.7152 G + 0.0722 B`), faint blue ink sits close to white and frequently drops out after 1-bit thresholding.
2. **Uneven smartphone camera lighting**: Shadow gradients across paper convert into dense black halftone patches that obscure printed EIN/SSN boxes.
3. **Shaded tables and decorative backgrounds**: Run-length encoding (Modified Huffman / MMR) compresses solid white tightly, whereas dithered gray fills bloat scanline bitstreams and lengthen call duration on congested toll-free lines.
4. **Ad-watermarked cover pages**: Promotional banners on free cover sheets can interfere with mailroom OCR routing. Build clean, ad-free US Letter cover sheets locally using the [Free Watermark-Free Fax Cover Sheet Generator](https://flatfeefax.com/free-fax-cover-sheet-generator).

## Retail Counter vs. One-Time Flat-Fee Online Faxing

Sending a typical 4-page IRS Form 2553 + 1-page cover sheet (5 pages total) at retail counters costs roughly **`$10.95` at FedEx Office** (`~$2.19/page`), **`$8.00` at The UPS Store**, or **`$9.45` at Staples**. One-time flat-bracket web counters such as [FlatFeeFax](https://flatfeefax.com/) charge `$1.99` flat for 1–5 pages (and `$2.99` for 6–45 pages) with no recurring subscription, browser-local B&W preview before payment, and 24-hour automatic document deletion.
