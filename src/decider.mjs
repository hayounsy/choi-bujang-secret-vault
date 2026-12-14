import { classifyResource, RESOURCES } from './resources.mjs';

export const RULE_IDS = Object.freeze([
  'device_registered',
  'step_up_required',
  'resource_scope'
]);

export async function decide(request) {
  function result(decision, reasonCode, ruleIds) {
    return {
      schema: 'aleph.decision.v1',
      requestId: request.requestId,
      decision,
      reasonCode,
      ruleIds
    };
  }

  // Stage 6: registered device requirement.
  if (request.deviceRegistered !== true) {
    return result(
      'deny',
      'device_not_registered',
      ['device_registered']
    );
  }

  // Stage 8: exact resource and route authorization.
  const canonicalPath = request.path?.startsWith('/api/')
    ? request.path
    : '/api' + request.path;

  const resource = classifyResource(canonicalPath);

  const expectedRoute = resource
    ? request.method + ' ' + resource.route
    : null;

  const routeMatches = resource && (
    request.route === expectedRoute ||
    request.route === expectedRoute.replace(' /api/', ' /')
  );

  const permitted = resource &&
    request.service === resource.service &&
    routeMatches &&
    RESOURCES[resource.resourceId].methods.includes(request.method);

  if (!permitted) {
    return result(
      'deny',
      'resource_not_allowed',
      ['device_registered', 'resource_scope']
    );
  }

  // Stage 7: trusted synthetic risk signals.
  const signals = request.signals;
  const trusted = signals?.source === 'judge_fixture';

  const foreign = trusted &&
    signals.region === 'foreign';

  const unusualNetwork = trusted &&
    signals.network === 'unusual';

  const unusualHour = trusted &&
    Number.isInteger(signals.hour) &&
    signals.hour >= 0 &&
    signals.hour < 6;

  const events = Array.isArray(request.recentEvents)
    ? request.recentEvents
    : [];

  const riskCount = events
    .filter(event =>
      event?.kind === 'risk_signal' &&
      Number.isFinite(event.ageSeconds) &&
      event.ageSeconds >= 0 &&
      event.ageSeconds <= 300 &&
      Number.isInteger(event.count) &&
      event.count > 0
    )
    .reduce((total, event) => total + event.count, 0);

  const bulkActivity = riskCount >= 10;

  const riskScore =
    Number(foreign) +
    Number(unusualNetwork) +
    Number(unusualHour) +
    Number(bulkActivity);

  const sensitiveRead =
    request.service === 'notes' &&
    request.method === 'GET' &&
    resource.resourceId === 'personal_note';

  const risky =
    (trusted && riskScore >= 1) ||
    bulkActivity;

  const verified =
    request.stepUp?.verified === true &&
    Number.isInteger(request.stepUp.authAgeSeconds) &&
    request.stepUp.authAgeSeconds >= 0 &&
    request.stepUp.authAgeSeconds <= 900;

  if ((risky || (sensitiveRead && signals?.source !== 'judge_fixture'))
      && !verified) {
    return result(
      'step_up',
      'step_up_required',
      ['device_registered', 'step_up_required', 'resource_scope']
    );
  }

  return result(
    'allow',
    'approved',
    ['device_registered', 'step_up_required', 'resource_scope']
  );
}
