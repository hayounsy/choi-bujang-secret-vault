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

  const protectedSources = new Set(
    evaluated
      .filter(item => item.result.action !== 'block')
      .map(item => item.alert.data?.srcip)
  );

  for (const { alert, result } of evaluated) {
    const source = alert.data?.srcip;

    if (
      result.action !== 'block' ||
      result.confidence < 0.85 ||
      typeof source !== 'string' ||
      isIP(source) === 0 ||
      protectedSources.has(source)
    ) continue;

    if (!rules.has(source)) {
      rules.set(source, {
        ruleId: 'xdr.persistence.deny.' + source,
        action: 'deny',
        sourceIp: source,
        expiresAt: new Date(now + TTL_MS).toISOString(),
        evidence: []
      });
    }

    rules.get(source).evidence.push(alert.id);
  }

  return [...rules.values()];
}

export async function decideWithPersistence(
  request,
  verifiedSourceIp,
  rules,
  now = Date.now()
) {
  const activeRule = rules.find(rule =>
    rule.action === 'deny' &&
    rule.sourceIp === verifiedSourceIp &&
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
      new URL('../fixtures/persistence.json', import.meta.url),
      'utf8'
    )
  );

  const rules = buildDenyRules(fixture.alerts);

  for (const alert of fixture.alerts) {
    const result = decide(alert);

    if (result.action === 'record') continue;

    const entry = {
      timestamp: new Date().toISOString(),
      moduleKey: 'persistence',
      alertId: alert.id,
      action: result.action,
      confidence: result.confidence,
      reason: result.reason
    };

    appendFileSync(
      new URL('../alerts.log', import.meta.url),
      JSON.stringify(entry) + '\n',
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
