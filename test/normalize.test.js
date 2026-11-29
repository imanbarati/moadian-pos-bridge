import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { toMoadianInvoice, validateInvoice } from '../src/normalize.js';

const order = JSON.parse(await readFile(new URL('./fixtures/order.json', import.meta.url), 'utf8'));

test('maps a WooCommerce-style order to a Moadian invoice', () => {
  const invoice = toMoadianInvoice(order, { MOADIAN_TAX_ID: '10101704295' });
  assert.equal(invoice.header.tins, '10101704295');
  assert.equal(invoice.header.tprdis, 108000);
  assert.equal(invoice.header.tvam, 9720);
  assert.equal(invoice.body.length, 2);
  assert.equal(invoice.body[0].sstid, 'POS-7210');
  assert.deepEqual(validateInvoice(invoice), []);
});

test('reports missing tax id', () => {
  const invoice = toMoadianInvoice(order, {});
  assert.ok(validateInvoice(invoice).includes('MOADIAN_TAX_ID is missing (header.tins)'));
});
