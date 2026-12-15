import {
  createHash,
  createPublicKey,
  verify
} from 'node:crypto';

const DEVICE_ID = /^[0-9a-f]{16}$/;
const NONCE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SIGNATURE = /^[A-Za-z0-9_-]{86}$/;
const TIMESTAMP = /^\d{13}$/;

export function sha256(value) {
  return createHash('sha256')
    .update(value, 'utf8')
    .digest('hex');
}

export function signaturePayload({
  deviceId,
  tokenHash,
  method,
  path,
  bodyHash,
  timestamp,
  nonce
}) {
  return [
    'ALEPH-DEVICE-V1',
    deviceId,
    tokenHash,
    method,
    path,
    bodyHash,
    timestamp,
    nonce
  ].join('\n');
}

export function canonicalJson(value) {
  if (Array.isArray(value)) {
    return '[' + value.map(canonicalJson).join(',') + ']';
  }

  if (value !== null && typeof value === 'object') {
    return '{' + Object.keys(value)
      .sort()
      .map(k =>
        JSON.stringify(k) + ':' + canonicalJson(value[k])
      )
      .join(',') + '}';
  }

  return JSON.stringify(value);
}

export async function verifyDeviceRequest({
  req,
  identity,
  db,
  path,
  now = Date.now()
}) {
  try {
    const headers = req.headers ?? {};

    const deviceId = headers['x-device-id'];
    const timestamp = headers['x-device-timestamp'];
    const nonce = headers['x-device-nonce'];
    const signature = headers['x-device-signature'];
    const authorization = headers.authorization;

    if (
      typeof deviceId !== 'string' ||
      !DEVICE_ID.test(deviceId) ||
      typeof timestamp !== 'string' ||
      !TIMESTAMP.test(timestamp) ||
      typeof nonce !== 'string' ||
      !NONCE.test(nonce) ||
      typeof signature !== 'string' ||
      !SIGNATURE.test(signature) ||
      typeof authorization !== 'string' ||
      !authorization.startsWith('Bearer ') ||
      !identity?.userId
    ) {
      return { ok: false };
    }

    if (Math.abs(now - Number(timestamp)) > 60000) {
      return { ok: false };
    }

    if (
      typeof path !== 'string' ||
      !path.startsWith('/api/')
    ) {
      return { ok: false };
    }

    const { data: device, error } = await db
      .from('device_registrations')
      .select('device_id,owner_id,public_key,status')
      .eq('device_id', deviceId)
      .eq('owner_id', identity.userId)
      .eq('status', 'approved')
      .maybeSingle();

    if (error || !device) {
      return { ok: false };
    }

    const method = req.method;
    let body = '';

    if (method === 'GET' || method === 'DELETE') {
      if (
        req.body !== undefined &&
        req.body !== null &&
        req.body !== '' &&
        !(typeof req.body === 'object' &&
          !Array.isArray(req.body) &&
          Object.keys(req.body).length === 0)
      ) {
        return { ok: false };
      }
    } else {
      const input = typeof req.body === 'string'
        ? JSON.parse(req.body)
        : req.body;

      if (input === undefined || input === null) {
        return { ok: false };
      }

      body = canonicalJson(input);
    }

    const payload = signaturePayload({
      deviceId,
      tokenHash: sha256(authorization.slice(7)),
      method,
      path,
      bodyHash: sha256(body),
      timestamp,
      nonce
    });

    const publicKey = createPublicKey({
      key: device.public_key,
      format: 'jwk'
    });

    const signatureBytes = Buffer.from(
      signature,
      'base64url'
    );

    if (signatureBytes.length !== 64) {
      return { ok: false };
    }

    const valid = verify(
      'sha256',
      Buffer.from(payload, 'utf8'),
      {
        key: publicKey,
        dsaEncoding: 'ieee-p1363'
      },
      signatureBytes
    );

    if (!valid) {
      return { ok: false };
    }

    const { error: nonceError } = await db
      .from('device_request_nonces')
      .insert({
        device_id: deviceId,
        nonce
      });

    if (nonceError) {
      return { ok: false };
    }

    return {
      ok: true,
      deviceId
    };

  } catch {
    return { ok: false };
  }
}
