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

function accountKey(alert) {
  return JSON.stringify([
    alert.data?.srcuser,
    alert.data?.srcip
  ]);
}

export function buildDenyRules(alerts, now = Date.now()) {
  const rules = new Map();

  const evaluated = alerts.map(alert => ({
    alert,
    result: decide(alert)
  }));

  const protectedPairs = new Set(
    evaluated
      .filter(item => item.result.action !== 'block')
      .map(item => accountKey(item.alert))
  );

  for (const { alert, result } of evaluated) {
    const account = alert.data?.srcuser;
    const source = alert.data?.srcip;
    const key = accountKey(alert);

    if (
      result.action !== 'block' ||
      result.confidence < 0.85 ||
      typeof account !== 'string' ||
      !/^(?:(?:user|admin)\d{2}|svc-lab)$/.test(account) ||
      typeof source !== 'string' ||
      isIP(source) === 0 ||
      protectedPairs.has(key)
    ) continue;

    if (!rules.has(key)) {
      rules.set(key, {
        ruleId: 'xdr.privilege.deny.' + account + '.' + source,
        action: 'deny',
        account,
        sourceIp: source,
        expiresAt: new Date(now + TTL_MS).toISOString(),
        evidence: []
      });
    }

    rules.get(key).evidence.push(alert.id);
  }

  return [...rules.values()];
}

export async function decideWithPrivilege(
  request,
  verifiedContext,
  rules,
  now = Date.now()
) {
  const activeRule = rules.find(rule =>
    rule.action === 'deny' &&
    rule.account === verifiedContext?.account &&
    rule.sourceIp === verifiedContext?.sourceIp &&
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
      new URL('../fixtures/privilege.json', import.meta.url),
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
        moduleKey: 'privilege',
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
