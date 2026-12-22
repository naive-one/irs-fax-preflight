import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(readFileSync(join(__dirname, '../data/irs-routes.json'), 'utf8'));

export const IRS_ROUTES = Object.freeze(dataset.routes);
export const RETAIL_BENCHMARKS = Object.freeze(dataset.retailBenchmarks);
export const LAST_VERIFIED = dataset.lastVerified;

export const ALLOWED_EXTENSIONS = Object.freeze(['pdf', 'png', 'jpg', 'jpeg']);
export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
export const MAX_PAGES = 100;

/**
 * Normalize a US or Canadian NANP fax number into E.164 (+1NXXNXXXXXX) and human formats.
 * Rejects emergency/service numbers (911/411) and invalid NANP area/exchange codes.
 */
export function normalizeUsCanadaFaxNumber(raw) {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { valid: false, error: 'Fax number is required.' };
  }

  let digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    digits = digits.slice(1);
  }

  if (digits.length !== 10) {
    return {
      valid: false,
      error: `Expected a 10-digit US/Canada fax number (or 11 digits starting with 1), got ${digits.length} digits.`,
    };
  }

  const area = digits.slice(0, 3);
  const exchange = digits.slice(3, 6);
  const line = digits.slice(6, 10);

  if (area[0] === '0' || area[0] === '1') {
    return { valid: false, error: `Invalid NANP area code (${area}): cannot start with 0 or 1.` };
  }
  if (area.endsWith('11')) {
    return { valid: false, error: `Service/emergency code (${area}) cannot be dialed as a fax destination.` };
  }
  if (exchange[0] === '0' || exchange[0] === '1') {
    return { valid: false, error: `Invalid NANP exchange (${exchange}): cannot start with 0 or 1.` };
  }
  if (area === '900' || area === '976') {
    return { valid: false, error: `Premium-rate prefix (${area}) is not supported for fax transmission.` };
  }

  return {
    valid: true,
    digits,
    e164: `+1${digits}`,
    display: `(${area}) ${exchange}-${line}`,
    hyphen: `${area}-${exchange}-${line}`,
    isTollFree: ['800', '833', '844', '855', '866', '877', '888'].includes(area),
  };
}

/**
 * Look up the official IRS fax campus for Forms 2553, SS-4, or 2848/8821.
 * For Form SS-4, pass any 2-letter US state code (or 'US') for domestic, or 'INTL' for non-US applicants.
 */
export function lookupIrsFaxRoute(form, stateOrRegion = '') {
  const normalizedForm = String(form).trim().toLowerCase().replace(/^form[-_\s]*/i, '').replace('-', '');
  const formKey = normalizedForm === '8821' ? '2848' : normalizedForm;
  const code = String(stateOrRegion).trim().toUpperCase();

  const candidates = IRS_ROUTES.filter((r) => r.form === formKey);
  if (candidates.length === 0) {
    return null;
  }

  if (formKey === 'ss4') {
    if (code === 'INTL' || code === 'INTERNATIONAL' || code === 'FOREIGN') {
      return candidates.find((r) => r.id === 'ss4-intl') ?? null;
    }
    return candidates.find((r) => r.id === 'ss4-domestic') ?? null;
  }

  return candidates.find((r) => r.states.includes(code)) ?? null;
}

/**
 * Estimate typical US retail counter fax costs vs flat-tier online brackets.
 */
export function estimateRetailCosts(pages) {
  const safePages = Math.max(1, Math.floor(Number(pages) || 0));
  return RETAIL_BENCHMARKS.map((store) => ({
    id: store.id,
    name: store.name,
    estimatedUsd: Number((store.firstPageUsd + Math.max(0, safePages - 1) * store.additionalPageUsd).toFixed(2)),
  }));
}

/**
 * Run ITU-T Group 3 (204x196 DPI fine-mode monochrome) fax preflight diagnostics.
 */
export function evaluateFaxPreflight({
  pages,
  fileSizeBytes = 0,
  fileExt = 'pdf',
  colorScan = false,
  faintInkOrPencil = false,
  shadedBackground = false,
  hasCoverSheet = true,
} = {}) {
  const errors = [];
  const warnings = [];
  const ext = String(fileExt).toLowerCase().replace(/^\./, '');

  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    errors.push(`Unsupported file type ".${ext}". Export as PDF, PNG, or JPG before faxing.`);
  }
  if (!Number.isInteger(pages) || pages < 1) {
    errors.push('Page count must be a positive integer.');
  } else if (pages > MAX_PAGES) {
    errors.push(`Document has ${pages} pages, exceeding the ${MAX_PAGES}-page single-fax ceiling. Split into parts.`);
  }
  if (fileSizeBytes < 0) {
    errors.push('fileSizeBytes cannot be negative.');
  } else if (fileSizeBytes > MAX_FILE_SIZE_BYTES) {
    const mb = (fileSizeBytes / (1024 * 1024)).toFixed(1);
    errors.push(`File size (${mb} MB) exceeds the 20 MB limit. Compress scans to 200-300 DPI grayscale/B&W.`);
  }

  if (colorScan) {
    warnings.push(
      'Color scan detected: Group 3 fax machines binarize every pixel to 1-bit B&W (204x196 DPI). Preview monochrome thresholding to verify blue ink and light gray stamps remain legible.'
    );
  }
  if (faintInkOrPencil) {
    warnings.push(
      'Faint ink/signature risk: IRS intake rejects illegible handwritten signatures on Form 2553 and SS-4. Sign with dark black ink and inspect a 1-bit preview before sending.'
    );
  }
  if (shadedBackground) {
    warnings.push(
      'Shaded background/table cells: Halftone dithering over gray fills increases PSTN transmission time and can blur small digits (EIN/SSN).'
    );
  }
  if (!hasCoverSheet) {
    warnings.push(
      'No cover sheet included: Adding a clean watermark-free cover sheet helps IRS/office mailrooms verify page counts and reach you if a page drops.'
    );
  }

  const safePages = Number.isInteger(pages) && pages > 0 ? pages : 0;
  const estimatedMinutesMin = Math.max(1, Math.ceil((safePages * 35) / 60));
  const estimatedMinutesMax = Math.max(1, Math.ceil((safePages * 65) / 60));

  return {
    ok: errors.length === 0,
    spec: 'ITU-T T.4 Group 3 Fine Mode (204x196 DPI, 1-bit monochrome, US Letter 1728px width)',
    estimatedPstnWindowMinutes: safePages > 0 ? [estimatedMinutesMin, estimatedMinutesMax] : [0, 0],
    errors,
    warnings,
    retailComparisonUsd: safePages > 0 ? estimateRetailCosts(safePages) : [],
  };
}
