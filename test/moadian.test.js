import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { buildJws, cleanCertificate } from '../src/moadian.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const cert = '-----BEGIN CERTIFICATE-----\nQUJDREVG\n-----END CERTIFICATE-----';

test('JWS has three parts and a valid RS256 signature', () => {
  const token = buildJws('nonce-123', 'client-9', pem, cert, new Date('2026-11-29T10:00:00Z'));
  const parts = token.split('.');
  assert.equal(parts.length, 3);
  const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
  assert.equal(header.alg, 'RS256');
  assert.equal(header.sigT, '2026-11-29T10:00:00Z');
  assert.deepEqual(header.crit, ['sigT']);
  assert.equal(header.x5c[0], 'QUJDREVG');
  assert.equal(payload.nonce, 'nonce-123');
  assert.equal(payload.clientId, 'client-9');
  const verifier = createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  assert.equal(verifier.verify(publicKey, Buffer.from(parts[2], 'base64url')), true);
});

test('cleans certificate PEM markers', () => {
  assert.equal(cleanCertificate(cert), 'QUJDREVG');
});
