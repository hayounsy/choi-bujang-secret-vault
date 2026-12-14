function normalizeEvents(events) {
  if (!Array.isArray(events)) {
    throw new TypeError('invalid_detection_events');
  }

  const normalized = [];

  for (const event of events) {
    const at = event?.at;
    const method = event?.method;
    const subject = event?.identity?.sub;

    if (typeof at !== 'string' ||
        typeof method !== 'string' ||
        typeof subject !== 'string' ||
        !subject.trim()) {
      continue;
    }

    const time = Date.parse(at);

    if (!Number.isFinite(time)) continue;

    normalized.push({ time, method, subject });
  }

  return normalized;
}

export function detect(events) {
  const normalized = normalizeEvents(events);
  const grouped = new Map();

  const WINDOW_MS = 600000;
  const LIMIT = 120;

  for (const event of normalized) {
    if (event.method !== 'GET') continue;

    if (!grouped.has(event.subject)) {
      grouped.set(event.subject, []);
    }

    grouped.get(event.subject).push(event.time);
  }

  for (const [subject, timestamps] of grouped) {
    timestamps.sort((a, b) => a - b);

    let left = 0;

    for (let right = 0; right < timestamps.length; right++) {
      while (timestamps[right] - timestamps[left] > WINDOW_MS) {
        left++;
      }

      if (right - left + 1 > LIMIT) {
        return {
          action: 'propose_revocation',
          reasonCode: 'burst_read',
          subject
        };
      }
    }
  }

  return { action: 'observe' };
}