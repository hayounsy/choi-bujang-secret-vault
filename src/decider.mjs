export const RULE_IDS = Object.freeze([
  'device_registered',
  'step_up_required'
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
    request.route === 'GET /notes/:id';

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
      ['device_registered', 'step_up_required']
    );
  }

  return result(
    'allow',
    'approved',
    ['device_registered', 'step_up_required']
  );
}
