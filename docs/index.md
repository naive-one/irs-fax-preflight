# irs-fax-preflight Documentation

**irs-fax-preflight** is a zero-dependency Node.js CLI, JSON routing dataset, and JavaScript library for validating US/Canada NANP fax numbers, mapping US states to the correct IRS fax campus (Forms 2553, SS-4, and 2848/8821), and running ITU-T Group 3 (204×196 DPI monochrome) legibility preflight diagnostics.

This open-source library powers the interactive lookup directory and browser-local preview inside [FlatFeeFax One-Time Online Fax](https://flatfeefax.com/).

## Core Capabilities

- **IRS State-to-Campus Routing**: Partition-tested dataset covering all 50 US states + DC for Form 2553 (Kansas City vs. Ogden), Form 2848/8821 (Memphis vs. Ogden), and Form SS-4 (Domestic vs. International EIN Operation).
- **Strict NANP Fax Number Normalization**: Strips punctuation, converts 10/11-digit numbers to E.164 (`+1NXXNXXXXXX`), detects toll-free prefixes (`800/833/844/855/866/877/888`), and blocks emergency (`911`) or premium (`900/976`) numbers.
- **Group 3 Preflight Diagnostics**: Flags oversized files (`> 20 MB`), page ceilings (`> 100 pages`), color scan binarization hazards, faint blue-ink signatures, and estimates PSTN transmission time alongside typical FedEx/UPS/Staples counter costs.

## Quick Links

- Interactive web workbench: [FlatFeeFax](https://flatfeefax.com/)
- State-by-state lookup: [IRS Fax Number Directory](https://flatfeefax.com/fax-to-irs)
- Watermark-free PDF builder: [Free Fax Cover Sheet Generator](https://flatfeefax.com/free-fax-cover-sheet-generator)
- Source code: [naive-one/irs-fax-preflight on GitHub](https://github.com/naive-one/irs-fax-preflight)
