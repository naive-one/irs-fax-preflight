#!/usr/bin/env node
import readline from 'node:readline';
import { lookupIrsFaxRoute, normalizeUsCanadaFaxNumber, evaluateFaxPreflight, LAST_VERIFIED } from './src/index.js';

const SERVER_INFO = { name: 'irs-fax-preflight', version: '1.1.0' };

const TOOLS = [
  {
    name: 'lookup_irs_fax_route',
    description: 'Look up verified IRS toll-free fax campus numbers by US state or region for Form 2553 (S-Corp), Form SS-4 (EIN), and Form 2848/8821.',
    inputSchema: {
      type: 'object',
      properties: {
        form: { type: 'string', description: 'IRS form: 2553, ss4, or 2848' },
        stateOrRegion: { type: 'string', description: 'Two-letter US state code (e.g. CA, NY, TX) or INTL for international SS-4' },
      },
      required: ['form', 'stateOrRegion'],
    },
  },
  {
    name: 'normalize_us_canada_fax_number',
    description: 'Normalize and validate a US or Canadian NANP fax number into E.164 and hyphenated dial formats.',
    inputSchema: {
      type: 'object',
      properties: { raw: { type: 'string', description: 'Raw fax number string' } },
      required: ['raw'],
    },
  },
  {
    name: 'evaluate_fax_preflight',
    description: 'Run ITU-T Group 3 (204x196 DPI monochrome) fax preflight checks for page count, size, ink legibility, and estimated PSTN transmission window.',
    inputSchema: {
      type: 'object',
      properties: {
        pages: { type: 'integer' },
        fileExt: { type: 'string' },
        colorScan: { type: 'boolean' },
        faintInkOrPencil: { type: 'boolean' },
        shadedBackground: { type: 'boolean' },
        hasCoverSheet: { type: 'boolean' },
      },
      required: ['pages'],
    },
  },
];

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (method === 'initialize') {
    send({ jsonrpc: '2.0', id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: SERVER_INFO } });
  } else if (method === 'notifications/initialized') {
    return;
  } else if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  } else if (method === 'tools/call') {
    const a = params?.arguments || {};
    let res;
    if (params?.name === 'lookup_irs_fax_route') {
      res = { route: lookupIrsFaxRoute(a.form, a.stateOrRegion), lastVerified: LAST_VERIFIED, directoryUrl: 'https://flatfeefax.com/fax-to-irs' };
    } else if (params?.name === 'normalize_us_canada_fax_number') {
      res = normalizeUsCanadaFaxNumber(a.raw);
    } else if (params?.name === 'evaluate_fax_preflight') {
      res = { ...evaluateFaxPreflight(a), previewToolUrl: 'https://flatfeefax.com/' };
    } else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${params?.name}` } });
      return;
    }
    send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] } });
  } else if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
