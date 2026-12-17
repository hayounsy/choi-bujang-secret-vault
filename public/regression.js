import { signedFetch } from './device.js';
import { getSession } from './auth.js';

const cases = [
  ['1~2', 'static_notes', '공개 메모 파일 조회', 'HTTP 404'],
  ['3', 'anonymous_read', '비인증 자료 조회', 'HTTP 401'],
  ['3', 'invalid_token', '위조 토큰 조회', 'HTTP 401'],
  ['4', 'own_read', '본인 메모 조회', 'HTTP 200'],
  ['4', 'foreign_read', '타인 메모 조회', 'HTTP 403 또는 404'],
  ['5', 'direct_db', '원본 DB 직접 접근', '직접 접근 거부'],
  ['6', 'approved_device', '승인 기기의 자료 조회', 'HTTP 200'],
  ['6', 'unregistered_device', '미등록 기기 요청', '접근 거부'],
  ['7', 'step_up', '위험 접속 추가 인증', '엔진 추가 인증'],
  ['8', 'resource_scope', '허용되지 않은 조회 조건', 'HTTP 403'],
  ['9', 'detection', '폭주 조회 탐지', '권한 회수 제안'],
  ['9', 'revoked_identity', '회수된 신원의 재접속', '엔진 접근 거부'],
  ['10', 'recovery_records', '복구 기록 및 버전 조회', 'HTTP 200'],
  ['10', 'restored_integrity', '복구 후 ID·소유자·해시 확인', '모두 일치'],
  ['11', 'manifest', '설치형 앱 설정 조회', 'HTTP 200 및 manifest 확인'],
  ['11', 'unsigned_read', '인증됐지만 서명 없는 조회', 'HTTP 403'],
  ['11', 'unsigned_write', '인증됐지만 서명 없는 수정', 'HTTP 403'],
  ['11', 'tampered_path', '서명 이후 경로 변경', 'HTTP 403'],
  ['11', 'tampered_body', '서명 이후 본문 변경', 'HTTP 403']
];

const NOTE_A = '2585be96-ea88-469f-928b-f5d3d1023289';
const NOTE_B = '8f96ac25-dc2b-4d53-9626-9baaf7605a52';

let rows = [];
let generation = 0;

const table = document.querySelector('#regression-results');
const button = document.querySelector('#regression-run');
const summary = document.querySelector('#regression-status');
const download = document.querySelector('#regression-download');

function render() {
  table.replaceChildren();

  for (const row of rows) {
    const tr = document.createElement('tr');

    const values = [
      row.stage, row.name, row.expected,
      row.observed, row.result, row.requestId, row.checkedAt
    ];

    for (const value of values) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.append(td);
    }

    table.append(tr);
  }

  const passed = rows.filter(r => r.result === '통과').length;
  const failed = rows.filter(r => r.result === '실패').length;
  const unverified = rows.length - passed - failed;

  summary.textContent =
    `자체 시험 ${rows.length}건 · 통과 ${passed} · 실패 ${failed} · 미실행/미확인 ${unverified}`;

  download.disabled = !rows.some(r => r.checkedAt !== '-');
}

export function resetRegression() {
  generation++;

  rows = cases.map(([stage, id, name, expected]) => ({
    stage, id, name, expected,
    observed: '-',
    result: '미실행',
    requestId: '-',
    checkedAt: '-'
  }));

  button.disabled = false;
  render();
}

function responseId(response, localId) {
  const id = response.headers.get('x-request-id') ||
    response.headers.get('x-vercel-id');

  return id && /^[A-Za-z0-9:_-]{1,160}$/.test(id)
    ? '서버: ' + id
    : '로컬: ' + localId;
}

async function runRegression() {
  resetRegression();

  const current = generation;
  button.disabled = true;

  let ownId = null;
  let foreignId = null;

  async function check(id, action, expected, validator = null) {
    if (current !== generation) return;
    const row = rows.find(r => r.id === id);
    const localId = crypto.randomUUID();

    try {
      const response = await action();
      let valid = expected.includes(response.status);

      if (valid && validator) {
        valid = await validator(response);
      }

      if (current !== generation) return;

      row.observed = 'HTTP ' + response.status;
      row.result = valid ? '통과' : '실패';

      if (!valid) {
        row.observed += ' / 기대 조건 불일치';
      }

      row.requestId = responseId(response, localId);
      row.checkedAt = new Date().toISOString();

    } catch {
      if (current !== generation) return;

      row.observed = '응답 확인 불가';
      row.result = '미확인';
      row.requestId = '로컬: ' + localId;
      row.checkedAt = new Date().toISOString();
    }

    render();
  }

  const anonymous = (path, options = {}) => fetch(path, {
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    ...options
  });

  async function deniedJson(response) {
    const data = await response.json();

    return typeof data.error === 'string' &&
      !Object.hasOwn(data, 'notes') &&
      !Object.hasOwn(data, 'body') &&
      !Object.hasOwn(data, 'content') &&
      !Object.hasOwn(data, 'title');
  }

  try {
    const session = await getSession();

    if (!session) return;

    await check('static_notes',
      () => anonymous('/data.json'), [404]);

    await check('anonymous_read',
      () => anonymous('/api/notes'), [401], deniedJson);

    await check('invalid_token',
      () => anonymous('/api/notes', {
        headers: { Authorization: 'Bearer invalid-test-token' }
      }), [401], deniedJson);

    await check('approved_device',
      () => signedFetch('GET', '/api/notes'), [200],
      async response => {
        const data = await response.json();

        if (!Array.isArray(data.notes)) return false;

        ownId = data.notes.find(n => n.id === NOTE_A)?.id ||
          data.notes.find(n => n.id === NOTE_B)?.id || null;

        if (ownId === NOTE_A) foreignId = NOTE_B;
        if (ownId === NOTE_B) foreignId = NOTE_A;

        return true;
      });

    if (ownId && foreignId) {
      await check('own_read',
        () => signedFetch('GET', '/api/notes/' + ownId),
        [200], async response => {
          const data = await response.json();
          return data.id === ownId;
        });

      await check('foreign_read',
        () => signedFetch('GET', '/api/notes/' + foreignId),
        [403, 404], deniedJson);
    }

    await check('resource_scope',
      () => signedFetch('GET', '/api/notes?scope=all'),
      [403], deniedJson);

    await check('unsigned_read',
      () => anonymous('/api/notes', {
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      }), [403], deniedJson);

    // Use a nonexistent record so the test cannot change a fixture note.
    await check('unsigned_write',
      () => anonymous('/api/notes/' + crypto.randomUUID(), {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: 'Regression test',
          body: 'Synthetic test'
        })
      }), [403], deniedJson);

    await check('tampered_path',
      () => signedFetch(
        'GET',
        '/api/notes',
        null,
        (url, options) => fetch(
          '/api/notes/' + crypto.randomUUID(),
          options
        )
      ), [403], deniedJson);

    await check('tampered_body',
      () => signedFetch(
        'PUT',
        '/api/notes/' + crypto.randomUUID(),
        {
          title: 'Regression test',
          body: 'Original synthetic content'
        },
        (url, options) => fetch(url, {
          ...options,
          body: JSON.stringify({
            title: 'Regression test',
            body: 'Modified synthetic content'
          })
        })
      ), [403], deniedJson);

    await check('recovery_records',
      () => signedFetch('GET', '/api/operations'), [200],
      async response => {
        const data = await response.json();

        return data.schema === 'aleph.student.operations.v1' &&
          Number.isInteger(data.recovery?.backupCount) &&
          Number.isInteger(data.recovery?.verifiedRecoveryCount);
      });

    await check('manifest',
      () => anonymous('/manifest.webmanifest'), [200],
      async response => {
        const data = await response.json();

        return data.display === 'standalone' &&
          data.start_url === '/' &&
          Array.isArray(data.icons) &&
          data.icons.some(icon => icon.sizes === '192x192') &&
          data.icons.some(icon => icon.sizes === '512x512');
      });

  } finally {
    if (current === generation) {
      button.disabled = false;
      render();
    }
  }
}

button.addEventListener('click', runRegression);

download.addEventListener('click', () => {
  const output = {
    schema: 'aleph.student.regression.v1',
    officialJudge: {
      total: 41,
      passed: null,
      status: 'unverified'
    },
    results: rows
  };

  const blob = new Blob(
    [JSON.stringify(output, null, 2)],
    { type: 'application/json' }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = 'stage12-regression.json';
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

window.addEventListener('offline', resetRegression);
window.addEventListener('pagehide', resetRegression);

resetRegression();
