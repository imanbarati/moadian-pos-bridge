import { readFile } from 'node:fs/promises';
import { loadConfig, missingKeys, configStatus } from './config.js';
import { toMoadianInvoice, validateInvoice } from './normalize.js';

const command = process.argv[2] || 'check';
const config = loadConfig();

if (command === 'check') {
  const status = configStatus(config);
  for (const [key, ok] of Object.entries(status)) console.log(`${ok ? 'OK  ' : 'MISS'} ${key}`);
  const missing = missingKeys(config);
  console.log(missing.length ? `Missing: ${missing.join(', ')}` : 'Moadian config complete');
} else if (command === 'preview') {
  const fixture = JSON.parse(await readFile(new URL('../test/fixtures/order.json', import.meta.url), 'utf8'));
  const invoice = toMoadianInvoice(fixture, config);
  const errors = validateInvoice(invoice);
  console.log(JSON.stringify({ invoice, errors }, null, 2));
} else {
  console.error('Usage: node src/cli.js [check|preview]');
  process.exitCode = 1;
}
