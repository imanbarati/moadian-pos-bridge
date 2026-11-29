import { createSign, createPrivateKey } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

export function cleanCertificate(pem) {
  return String(pem)
    .replace(/-----BEGIN CERTIFICATE-----/g, '')
    .replace(/-----END CERTIFICATE-----/g, '')
    .replace(/[\r\n\s]/g, '');
}

export function buildJws(nonce, clientId, privateKeyPem, certificatePem, sigT = new Date()) {
  const header = {
    alg: 'RS256',
    x5c: [cleanCertificate(certificatePem)],
    sigT: sigT.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    crit: ['sigT'],
  };
  const payload = { nonce, clientId };
  const encodedHeader = base64url(JSON.stringify(header));
  const encodedPayload = base64url(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const key = createPrivateKey(privateKeyPem);
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(key).toString('base64url');
  return `${signingInput}.${signature}`;
}

export async function getNonce(config, timeToLive = 200) {
  const url = `${config.MOADIAN_BASE_URL}nonce?timeToLive=${timeToLive}`;
  const response = await fetch(url, { headers: { Accept: '*/*' } });
  if (!response.ok) throw new Error(`nonce request failed: ${response.status}`);
  const data = await response.json();
  if (!data.nonce) throw new Error('nonce missing from response');
  return data;
}

async function authHeaders(config) {
  const [privateKeyPem, certificatePem] = await Promise.all([
    readFile(config.MOADIAN_PRIVATE_KEY_PATH, 'utf8'),
    readFile(config.MOADIAN_CERTIFICATE_PATH, 'utf8'),
  ]);
  const { nonce } = await getNonce(config);
  const token = buildJws(nonce, config.MOADIAN_CLIENT_ID, privateKeyPem, certificatePem);
  return { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' };
}

export async function serverInformation(config) {
  const response = await fetch(`${config.MOADIAN_BASE_URL}server-information`, {
    headers: await authHeaders(config),
  });
  if (!response.ok) throw new Error(`server-information failed: ${response.status}`);
  return response.json();
}

export async function sendInvoice(config, packet) {
  const body = JSON.stringify({ packet: Array.isArray(packet) ? packet : [packet] });
  const response = await fetch(`${config.MOADIAN_BASE_URL}${config.MOADIAN_INVOICE_PATH}`, {
    method: 'POST',
    headers: await authHeaders(config),
    body,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`invoice submission failed: ${response.status} ${text.slice(0, 300)}`);
  try { return JSON.parse(text); } catch { return { raw: text }; }
}
