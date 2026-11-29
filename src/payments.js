import { createHmac, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function storePath() {
  return join(process.env.BRIDGE_DATA_DIR || join(process.cwd(), 'data'), 'payments.json');
}

function load() {
  const path = storePath();
  if (!existsSync(path)) return {};
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return {}; }
}

function save(records) {
  const path = storePath();
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, JSON.stringify(records, null, 2));
  return records;
}

export function createPaymentLink(order, config = {}) {
  const id = String(order.id ?? order.order_id);
  if (!id || id === 'undefined') throw new Error('order id is required');
  const rails = (config.RAILS_URL || 'http://localhost:8787').replace(/\/$/, '');
  const ref = `/paid/order?ref=${id}`;
  const record = {
    id,
    order,
    paymentRef: ref,
    resource: `${rails}${ref}`,
    amountUsd: Number(order.total ?? 0),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  const records = load();
  records[id] = record;
  save(records);
  return record;
}

export function getPayment(id) {
  return load()[String(id)] || null;
}

export function verifyWebhook(secret, body, signature) {
  if (!secret || !signature) return false;
  const expected = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function recordSettlement(event) {
  const ref = String(event.ref || '');
  const id = ref.startsWith('/paid/order?ref=') ? ref.split('ref=')[1] : ref;
  const records = load();
  const record = records[id];
  if (!record) throw new Error(`no payment record for ${id}`);
  record.status = 'paid';
  record.txHash = event.txHash || null;
  record.payer = event.payer || null;
  record.paidAt = new Date().toISOString();
  if (event.replayed) record.replayed = true;
  records[id] = record;
  save(records);
  return record;
}

export function listPayments() {
  return Object.values(load());
}
