import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { decide } from './decide.mjs';

const fixture = JSON.parse(
  readFileSync(
    new URL('../fixtures/web-injection.json', import.meta.url),
    'utf8'
  )
);

const rules = new Map();
const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

for (const alert of fixture.alerts) {
  const result = decide(alert);
  const source = alert.data?.srcip;

  if (result.action === 'record') continue;

  appendFileSync(
    new URL('../alerts.log', import.meta.url),
    JSON.stringify({
      alertId: alert.id,
      action: result.action,
      confidence: result.confidence,
      reason: result.reason
    }) + '\n',
    'utf8'
  );

  if (result.action !== 'block' ||
      result.confidence < 0.85 ||
      !isIP(source ?? '')) continue;

  if (!rules.has(source)) {
    rules.set(source, {
      ruleId: 'xdr.web-injection.deny.' + source,
      action: 'deny',
      sourceIp: source,
      expiresAt,
      evidence: []
    });
  }

  rules.get(source).evidence.push(alert.id);
}

const denyRules = [...rules.values()];

writeFileSync(
  new URL('./deny-rules.json', import.meta.url),
  JSON.stringify(denyRules, null, 2),
  'utf8'
);

console.log('Temporary deny rules: ' + denyRules.length);

