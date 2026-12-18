import { readFileSync } from 'node:fs';

const fixture = JSON.parse(
  readFileSync(
    new URL('../fixtures/exfiltration.json', import.meta.url),
    'utf8'
  )
);

if (
  fixture.schema !== 'aleph.xdr.fixture.v1' ||
  fixture.moduleKey !== 'exfiltration' ||
  !Array.isArray(fixture.alerts)
) {
  throw new Error('Invalid fixture format');
}

function safeDescription(value) {
  return String(value ?? '')
    .replace(/https?:\/\/\S+/gi, '[REDACTED]')
    .replace(/(?:password|passwd|secret|token|authorization|api[_-]?key)\s*[:=]\s*\S+/gi, '[REDACTED]')
    .replace(/\bBearer\s+\S+/gi, '[REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_.-]+/g, '[REDACTED]')
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, '[REDACTED]')
    .replace(/[\r\n\t]/g, ' ')
    .slice(0, 300);
}

for (const alert of fixture.alerts) {
  const source = String(alert.data?.srcip ?? '');
  const account = String(alert.data?.srcuser ?? '');

  const row = {
    timestamp: Number.isFinite(Date.parse(alert.timestamp))
      ? alert.timestamp
      : '-',

    sourceIp: /^(?:192\.0\.2|198\.51\.100|203\.0\.113)\.\d{1,3}$/.test(source)
      ? source
      : '[REDACTED]',

    account: /^(?:(?:user|admin)\d{2}|svc-lab)$/.test(account)
      ? account
      : '-',

    level: Number.isInteger(alert.rule?.level)
      ? alert.rule.level
      : null,

    description: safeDescription(alert.rule?.description)
  };

  console.log(JSON.stringify(row));
}
