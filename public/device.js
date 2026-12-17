import { getSession } from './auth.js';

let deviceKey = null;
let deviceId = null;

const encoder = new TextEncoder();

async function sha256(value) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(value)
  );

  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function canonicalJson(value) {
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

function base64url(buffer) {
  return btoa(
    String.fromCharCode(...new Uint8Array(buffer))
  )
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function clearDevice() {
  deviceKey = null;
  deviceId = null;
}

export async function registerDevice() {
  const session = await getSession();

  if (!session) {
    throw new Error('Authentication required');
  }

  if (!deviceKey) {
    deviceKey = await crypto.subtle.generateKey(
      {
        name: 'ECDSA',
        namedCurve: 'P-256'
      },
      false,
      ['sign', 'verify']
    );
  }

  const publicKey = await crypto.subtle.exportKey(
    'jwk',
    deviceKey.publicKey
  );

  const response = await fetch('/api/device', {
    method: 'POST',
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ publicKey })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Registration failed');
  }

  if (!/^[0-9a-f]{16}$/.test(data.deviceId ?? '')) {
    throw new Error('Invalid server device ID');
  }

  deviceId = data.deviceId;

  return data;
}

export async function getDeviceStatus() {
  const session = await getSession();

  if (!session || !deviceId || !deviceKey) {
    return { status: 'unregistered' };
  }

  const response = await fetch(
    '/api/device?id=' + encodeURIComponent(deviceId),
    {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${session.access_token}`
      }
    }
  );

  if (!response.ok) {
    return { status: 'unverified' };
  }

  const data = await response.json();

  if (data.deviceId !== deviceId) {
    return { status: 'unverified' };
  }

  return data;
}

export async function signedFetch(
  method,
  path,
  body = null, transport = fetch
) {
  const session = await getSession();

  if (!navigator.onLine || !session ||
      !deviceKey || !deviceId) {
    throw new Error('Device verification required');
  }

  const approval = await getDeviceStatus();

  if (approval.status !== 'approved') {
    throw new Error('Device approval required');
  }

  if (body !== null &&
      ['GET', 'DELETE'].includes(method)) {
    throw new Error('Unexpected request body');
  }

  const bodyText =
    body === null ? '' : canonicalJson(body);

  const timestamp = String(Date.now());
  const nonce = crypto.randomUUID();

  const payload = [
    'ALEPH-DEVICE-V1',
    deviceId,
    await sha256(session.access_token),
    method,
    path,
    await sha256(bodyText),
    timestamp,
    nonce
  ].join('\n');

  const signature = await crypto.subtle.sign(
    {
      name: 'ECDSA',
      hash: 'SHA-256'
    },
    deviceKey.privateKey,
    encoder.encode(payload)
  );

  return transport(path, {
    method,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      'X-Device-Id': deviceId,
      'X-Device-Timestamp': timestamp,
      'X-Device-Nonce': nonce,
      'X-Device-Signature': base64url(signature)
    },
    ...(body !== null ? { body: bodyText } : {})
  });
}

window.addEventListener('pagehide', clearDevice);
window.addEventListener('offline', clearDevice);
