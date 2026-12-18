import {
  readFileSync,
  writeFileSync,
  appendFileSync
} from 'node:fs';

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isIP } from 'node:net';

import { decide } from './decide.mjs';
import { decide as originalDecide } from '../../src/decider.mjs';

const TTL_MS = 15 * 60 * 1000;

export function buildDenyRules(alerts, now = Date.now()) {
  const rules = new Map();

  const evaluated = alerts.map(alert => ({
    alert,
    result: decide(alert)
  }));

  const protectedDestinations = new Set(
    evaluated
      .filter(item => item.result.action !== 'block')
      .map(item => item.alert.data?.dstip)
  );

  for (const { alert, result } of evaluated) {
    const destination = alert.data?.dstip;

    if (
      result.action !== 'block' ||
      result.confidence < 0.85 ||
      typeof destination !== 'string' ||
      isIP(destination) === 0 ||
      protectedDestinations.has(destination)
    ) continue;

    if (!rules.has(destination)) {
      rules.set(destination, {
        ruleId: 'xdr.exfiltration.deny.' + destination,
        action: 'deny',
        destinationIp: destination,
        expiresAt: new Date(now + TTL_MS).toISOString(),
        evidence: []
      });
    }

    rules.get(destination).evidence.push(alert.id);
  }

  return [...rules.values()];
}

export async function decideWithExfiltration(
  request,
  verifiedDestinationIp,
  rules,
  now = Date.now()
) {
  const activeRule = rules.find(rule =>
    rule.action === 'deny' &&
    rule.destinationIp === verifiedDestinationIp &&
    Date.parse(rule.expiresAt) > now
  );

  if (activeRule) {
    return {
      decision: 'deny',
      source: 'xdr',
      ruleId: activeRule.ruleId
    };
  }

  const original = await originalDecide(request);

  return {
    decision: original.decision,
    source: 'ztna',
    original
  };
}

function main() {
  const fixture = JSON.parse(
    readFileSync(
      new URL('../fixtures/exfiltration.json', import.meta.url),
      'utf8'
    )
  );

  const rules = buildDenyRules(fixture.alerts);

  for (const alert of fixture.alerts) {
    const result = decide(alert);

    if (result.action === 'record') continue;

    appendFileSync(
      new URL('../alerts.log', import.meta.url),
      JSON.stringify({
        timestamp: new Date().toISOString(),
        moduleKey: 'exfiltration',
        alertId: alert.id,
        action: result.action,
        confidence: result.confidence,
        reason: result.reason
      }) + '\n',
      'utf8'
    );
  }

  writeFileSync(
    new URL('./deny-rules.json', import.meta.url),
    JSON.stringify(rules, null, 2) + '\n',
    'utf8'
  );

  console.log('Temporary deny rules: ' + rules.length);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
