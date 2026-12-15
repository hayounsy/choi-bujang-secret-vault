import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateKeyPairSync,
  randomUUID,
  sign
} from 'node:crypto';

import {
  sha256,
  canonicalJson,
  signaturePayload,
  verifyDeviceRequest
} from '../src/verify-device.mjs';

const { privateKey, publicKey } =
  generateKeyPairSync('ec', {
    namedCurve: 'prime256v1'
  });

const deviceId = 'a'.repeat(16);
const userId = randomUUID();
const token = 'synthetic-test-token';
const now = Date.now();

function fixture(status = 'approved') {
  const seen = new Set();

  const device = {
    device_id: deviceId,
    owner_id: userId,
    public_key: publicKey.export({ format: 'jwk' }),
    status
  };

  const db = {
    from(table) {
      if (table === 'device_registrations') {
        const filters = {};

        return {
          select() { return this; },
          eq(k, v) {
            filters[k] = v;
            return this;
          },
          async maybeSingle() {
            const match = Object.entries(filters)
              .every(([k, v]) => device[k] === v);

            return {
              data: match ? device : null,
              error: null
            };
          }
        };
      }

      if (table === 'device_request_nonces') {
        return {
          async insert(row) {
            const key = row.device_id + ':' + row.nonce;

            if (seen.has(key)) {
              return { error: { code: '23505' } };
            }

            seen.add(key);
            return { error: null };
          }
        };
      }

      throw new Error('Unexpected table');
    }
  };

  return db;
}

function signedRequest(
  method = 'GET',
  path = '/api/notes',
  body = undefined,
  timestamp = String(now)
) {
  const nonce = randomUUID();

  const payload = signaturePayload({
    deviceId,
    tokenHash: sha256(token),
    method,
    path,
    bodyHash: sha256(
      body === undefined ? '' : canonicalJson(body)
    ),
    timestamp,
    nonce
  });

  const signature = sign(
    'sha256',
    Buffer.from(payload),
    {
      key: privateKey,
      dsaEncoding: 'ieee-p1363'
    }
  ).toString('base64url');

  return {
    method,
    body,
    headers: {
      authorization: 'Bearer ' + token,
      'x-device-id': deviceId,
      'x-device-timestamp': timestamp,
      'x-device-nonce': nonce,
      'x-device-signature': signature
    }
  };
}

async function check(
  req,
  path = '/api/notes',
  db = fixture(),
  owner = userId
) {
  return verifyDeviceRequest({
    req,
    path,
    db,
    identity: { userId: owner },
    now
  });
}

test('Approved device valid signature', async () => {
  assert.equal(
    (await check(signedRequest())).ok,
    true
  );
});

test('Missing signature denied', async () => {
  const req = signedRequest();
  delete req.headers['x-device-signature'];

  assert.equal((await check(req)).ok, false);
});

test('Pending device denied', async () => {
  assert.equal(
    (await check(
      signedRequest(),
      '/api/notes',
      fixture('pending')
    )).ok,
    false
  );
});

test('Revoked device denied', async () => {
  assert.equal(
    (await check(
      signedRequest(),
      '/api/notes',
      fixture('revoked')
    )).ok,
    false
  );
});

test('Modified path denied', async () => {
  assert.equal(
    (await check(
      signedRequest(),
      '/api/notices'
    )).ok,
    false
  );
});

test('Modified body denied', async () => {
  const req = signedRequest(
    'PUT',
    '/api/notes/test',
    { title: 'sample', body: 'original' }
  );

  req.body.body = 'modified';

  assert.equal(
    (await check(req, '/api/notes/test')).ok,
    false
  );
});

test('Valid signed body accepted', async () => {
  const req = signedRequest(
    'PUT',
    '/api/notes/test',
    { title: 'sample', body: 'original' }
  );

  assert.equal(
    (await check(req, '/api/notes/test')).ok,
    true
  );
});

test('Replayed nonce denied', async () => {
  const db = fixture();
  const req = signedRequest();

  assert.equal(
    (await check(req, '/api/notes', db)).ok,
    true
  );

  assert.equal(
    (await check(req, '/api/notes', db)).ok,
    false
  );
});

test('Expired signature denied', async () => {
  const req = signedRequest(
    'GET',
    '/api/notes',
    undefined,
    String(now - 61000)
  );

  assert.equal((await check(req)).ok, false);
});

test('Different owner denied', async () => {
  assert.equal(
    (await check(
      signedRequest(),
      '/api/notes',
      fixture(),
      randomUUID()
    )).ok,
    false
  );
});

test('Modified HTTP method denied', async () => {
  const req = signedRequest();
  req.method = 'DELETE';

  assert.equal((await check(req)).ok, false);
});

test('Different session token denied', async () => {
  const req = signedRequest();
  req.headers.authorization = 'Bearer other-test-token';

  assert.equal((await check(req)).ok, false);
});
