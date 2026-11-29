import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'bridge-pay-'));
process.env.BRIDGE_DATA_DIR = dir;
const { createPaymentLink, getPayment, listPayments, verifyWebhook, recordSettlement } = await import('../src/payments.js');

test('payment link points at the x402 gate and starts pending', () => {
  const link = createPaymentLink({ id: '1042', total: '118000' }, { RAILS_URL: 'https://rails.example/' });
  assert.equal(link.status, 'pending');
  assert.equal(link.resource, 'https://rails.example/paid/order?ref=1042');
  assert.equal(getPayment('1042').status, 'pending');
  assert.equal(listPayments().length, 1);
});

test('webhook signature verification rejects tampering', () => {
  const body = JSON.stringify({ ref: '/paid/order?ref=1042', txHash: '0xabc' });
  const sig = `sha256=${createHmac('sha256', 'secret').update(body).digest('hex')}`;
  assert.equal(verifyWebhook('secret', body, sig), true);
  assert.equal(verifyWebhook('secret', body + 'x', sig), false);
  assert.equal(verifyWebhook('', body, sig), false);
});

test('settlement marks the order paid and keeps the tx hash', () => {
  const paid = recordSettlement({ ref: '/paid/order?ref=1042', txHash: '0xabc', payer: '0xdef' });
  assert.equal(paid.status, 'paid');
  assert.equal(paid.txHash, '0xabc');
  assert.equal(getPayment('1042').payer, '0xdef');
});

test.after(() => rmSync(dir, { recursive: true, force: true }));
