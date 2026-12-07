import { readFileSync } from 'node:fs';

const source = JSON.parse(
  readFileSync(
    new URL('../fixtures/web-injection.json', import.meta.url),
    'utf8'
  )
);

const alerts = Array.isArray(source) ? source : source.alerts;

if (!Array.isArray(alerts)) {
  throw new Error('Invalid alert structure');
}

function safe(value) {
  return String(value ?? '')
    .replace(/(?:sb_secret_|sb_publishable_)[\w-]+/gi, '[REDACTED]')
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[REDACTED]')
    .replace(/(password|passwd|token|secret|api[_-]?key)\s*[:=]\s*\S+/gi, '$1=[REDACTED]');
}

export function readAlerts() {
  return alerts.map(alert => ({
    timestamp: safe(alert.timestamp),
    srcip: safe(alert.data?.srcip),
    account: safe(alert.data?.srcuser),
    level: Number(alert.rule?.level ?? 0),
    description: safe(alert.rule?.description)
  }));
}

for (const alert of readAlerts()) {
  console.log(JSON.stringify(alert));
}

