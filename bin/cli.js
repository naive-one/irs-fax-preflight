#!/usr/bin/env node
import {
  LAST_VERIFIED,
  normalizeUsCanadaFaxNumber,
  lookupIrsFaxRoute,
  evaluateFaxPreflight,
} from '../src/index.js';

const [, , command, ...args] = process.argv;

function printHelp() {
  console.log(`irs-fax-preflight — IRS Fax Routing & ITU-T Group 3 Preflight CLI (Verified ${LAST_VERIFIED})

Usage:
  irs-fax-preflight route <2553|ss4|2848|8821> <STATE|INTL>
  irs-fax-preflight normalize "<fax-number>"
  irs-fax-preflight check --pages <n> [--size-mb <mb>] [--ext <pdf|png|jpg>] [--color-scan] [--faint-ink] [--shaded] [--no-cover]

Examples:
  irs-fax-preflight route 2553 CA
  irs-fax-preflight route 2553 NY
  irs-fax-preflight route ss4 INTL
  irs-fax-preflight normalize "855.887.7734"
  irs-fax-preflight check --pages 4 --size-mb 1.8 --color-scan --faint-ink
`);
}

if (!command || command === '-h' || command === '--help') {
  printHelp();
  process.exit(0);
}

if (command === 'route') {
  const [form, state] = args;
  if (!form || !state) {
    console.error('Error: route requires <form> and <state|INTL>.');
    process.exit(1);
  }
  const route = lookupIrsFaxRoute(form, state);
  if (!route) {
    console.error(`No IRS fax route matched form="${form}", state="${state}".`);
    process.exit(1);
  }
  console.log(JSON.stringify(route, null, 2));
  process.exit(0);
}

if (command === 'normalize') {
  const raw = args.join(' ');
  const res = normalizeUsCanadaFaxNumber(raw);
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.valid ? 0 : 1);
}

if (command === 'check') {
  const getArg = (flag, fallback) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
  };
  const pages = Number.parseInt(getArg('--pages', '0'), 10);
  const sizeMb = Number.parseFloat(getArg('--size-mb', '1'));
  const fileExt = getArg('--ext', 'pdf');
  const result = evaluateFaxPreflight({
    pages,
    fileSizeBytes: Math.round(sizeMb * 1024 * 1024),
    fileExt,
    colorScan: args.includes('--color-scan'),
    faintInkOrPencil: args.includes('--faint-ink'),
    shadedBackground: args.includes('--shaded'),
    hasCoverSheet: !args.includes('--no-cover'),
  });
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
}

console.error(`Unknown command: ${command}`);
printHelp();
process.exit(1);
