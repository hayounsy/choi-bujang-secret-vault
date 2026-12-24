// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
export function createStudentView() {
  return {
    renderIdentity({ me, devices, sessions }) {
      const root = document.createElement('section');

      const deviceStates = {
        compliant: '보안 기준 충족',
        noncompliant: '보안 기준 미충족',
        unknown: '확인 불가'
      };

      const sessionStates = {
        active: '활성',
        expired: '만료',
        revoked: '철회됨',
        unknown: '확인 불가'
      };

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가'
      };

      function add(parent, tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        parent.appendChild(node);
        return node;
      }

      function value(input) {
        return typeof input === 'string' && input.trim()
          ? input
          : '확인 불가';
      }

      function stateName(labels, status) {
        return Object.hasOwn(labels, status)
          ? labels[status]
          : '확인 불가';
      }

      function renderResource(title, resource, renderData) {
        const section = document.createElement('section');
        root.appendChild(section);

        add(section, 'h3', title);

        if (Object.hasOwn(modeLabels, resource?.mode)) {
          add(section, 'p', modeLabels[resource.mode]);
        }

        if (resource?.status === 'loading') {
          add(section, 'p', '불러오는 중');
          return;
        }

        if (resource?.status === 'error') {
          add(
            section,
            'p',
            '연결 실패: ' + value(resource.error?.message)
          );
          return;
        }

        if (resource?.status !== 'ok') {
          add(section, 'p', '확인 불가');
          return;
        }

        renderData(section, resource.data);
      }

      renderResource('현재 로그인 정보', me, (section, data) => {
        const user = data?.user;
        const device = data?.device;
        const session = data?.session;

        add(section, 'p', '사용자 이름: ' + value(user?.label));
        add(section, 'p', '사용자 ID: ' + value(user?.id));

        add(section, 'p', '현재 기기: ' + value(device?.label));
        add(section, 'p', '기기 ID: ' + value(device?.id));
        add(section, 'p', '기기 상태: ' +
          stateName(deviceStates, device?.status));

        add(section, 'p', '세션 ID: ' + value(session?.id));
        add(section, 'p', '세션 상태: ' +
          stateName(sessionStates, session?.status));
      });

      renderResource('등록된 기기', devices, (section, data) => {
        if (!Array.isArray(data)) {
          add(section, 'p', '기기 정보 확인 불가');
          return;
        }

        if (data.length === 0) {
          add(section, 'p', '등록된 기기 없음');
          return;
        }

        const list = document.createElement('ul');
        section.appendChild(list);

        for (const device of data) {
          add(list, 'li',
            value(device?.label) +
            ' / ID: ' + value(device?.id) +
            ' / 상태: ' + stateName(deviceStates, device?.status)
          );
        }
      });

      renderResource('로그인 세션', sessions, (section, data) => {
        if (!Array.isArray(data)) {
          add(section, 'p', '세션 정보 확인 불가');
          return;
        }

        if (data.length === 0) {
          add(section, 'p', '세션 없음');
          return;
        }

        const list = document.createElement('ul');
        section.appendChild(list);

        for (const session of data) {
          add(list, 'li',
            '세션 ID: ' + value(session?.id) +
            ' / 상태: ' + stateName(sessionStates, session?.status)
          );
        }
      });

      return root;
    },
    renderDecision({ status, mode, data, error, appId }) {
      const root = document.createElement('section');

      function add(text) {
        const p = document.createElement('p');
        p.textContent = text;
        root.appendChild(p);
      }

      function value(input) {
        return typeof input === 'string' && input.trim()
          ? input
          : '확인 불가';
      }

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가'
      };

      if (Object.hasOwn(modeLabels, mode)) {
        add(modeLabels[mode]);
      }

      if (status === 'idle') {
        add('업무 앱을 골라 접속을 요청하세요.');
        return root;
      }

      if (status === 'loading') {
        add('업무 앱 ID: ' + value(appId));
        add('판정 확인 중');
        return root;
      }

      if (status === 'error') {
        add('업무 앱 ID: ' + value(appId));
        add('요청 실패: ' + value(error?.message));
        add('접근 거부 판정이 아닙니다. 판정 결과를 확인할 수 없습니다.');
        return root;
      }

      if (status !== 'ok') {
        add('판정 확인 불가(unknown)');
        return root;
      }

      const labels = {
        allow: '접근 허용(allow)',
        deny: '접근 거부(deny)',
        challenge: '추가 확인 필요(challenge)',
        unknown: '판정 확인 불가(unknown)'
      };

      const decision = Object.hasOwn(labels, data?.decision)
        ? data.decision
        : 'unknown';

      add('업무 앱 ID: ' + value(data?.appId ?? appId));
      add('접근 판정: ' + labels[decision]);
      add('판정 이유: ' + value(data?.reason));
      add('판정 시각: ' + value(data?.checkedAt));

      if (decision === 'allow') {
        add('정책상 접근 허용이며 실제 앱 접속 성공을 보장하지 않습니다.');
      }

      if (decision === 'challenge') {
        add('추가 인증 또는 확인이 필요합니다. 이 앱은 해당 절차를 대신 수행하지 않습니다.');
      }

      return root;
    },
    renderEvents({ status, mode, data, error }) {
      const root = document.createElement('section');

      function add(parent, tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        parent.appendChild(node);
        return node;
      }

      function value(input) {
        return typeof input === 'string' && input.trim()
          ? input
          : '확인 불가';
      }

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가'
      };

      const kindLabels = {
        access: '접속 기록(access)',
        xdr: 'XDR 경보(xdr)'
      };

      const accessLabels = {
        allowed: '접근 허용(allowed)',
        denied: '접근 거부(denied)',
        unknown: '확인 불가(unknown)'
      };

      const sessionLabels = {
        active: '활성(active)',
        expired: '만료(expired)',
        revoked: '철회됨(revoked)',
        unknown: '확인 불가(unknown)'
      };

      const deviceLabels = {
        compliant: '보안 기준 충족(compliant)',
        noncompliant: '보안 기준 미충족(noncompliant)',
        unknown: '확인 불가(unknown)'
      };

      function stateName(labels, input) {
        return Object.hasOwn(labels, input)
          ? labels[input]
          : '확인 불가(unknown)';
      }

      if (Object.hasOwn(modeLabels, mode)) {
        add(root, 'p', modeLabels[mode]);
      }

      if (status === 'loading') {
        add(root, 'p', '기록을 불러오는 중');
        return root;
      }

      if (status === 'error') {
        add(root, 'p',
          '기록을 불러오지 못했습니다: ' + value(error?.message)
        );

        if (error?.code === 'CONTRACT_MISMATCH') {
          add(root, 'p', '확인 불가: 서버 응답 형식 불일치');
        }

        return root;
      }

      if (status !== 'ok' || !Array.isArray(data)) {
        add(root, 'p', '기록 확인 불가');
        return root;
      }

      add(root, 'p',
        '본인의 최근 기록 최대 40건과 서버에 저장된 XDR 경보를 표시합니다.'
      );

      if (data.length === 0) {
        add(root, 'p', '표시할 기록이 없습니다');
        return root;
      }

      function time(event) {
        const parsed = Date.parse(event.at);
        return Number.isFinite(parsed) ? parsed : -Infinity;
      }

      const events = [...data].sort((a, b) => {
        const left = time(a);
        const right = time(b);
        return left === right ? 0 : right - left;
      });

      const filters = document.createElement('div');
      root.appendChild(filters);

      function makeFilter(title, getter, labels = {}) {
        const label = add(filters, 'label', title + ' ');
        const select = document.createElement('select');

        select.setAttribute('aria-label', title);
        label.appendChild(select);

        const all = add(select, 'option', '전체');
        all.value = 'all';

        const values = [...new Set(
          events.map(getter).filter(
            v => typeof v === 'string' && v.trim() && v !== 'all'
          )
        )];

        for (const raw of values) {
          const option = add(select, 'option',
            Object.hasOwn(labels, raw) ? labels[raw] : raw
          );
          option.value = raw;
        }

        select.value = 'all';
        return select;
      }

      const kindFilter = makeFilter(
        '기록 종류', event => event.kind, kindLabels
      );

      const appFilter = makeFilter(
        '업무 앱', event => event.appId
      );

      const accessFilter = makeFilter(
        '접속 상태', event => event.state?.access, accessLabels
      );

      const count = add(root, 'p', '');
      const list = document.createElement('ul');
      const detail = document.createElement('div');

      root.appendChild(list);
      root.appendChild(detail);

      function showDetail(event) {
        detail.replaceChildren();

        const section = document.createElement('section');
        section.setAttribute('data-student-event-detail', event.id);
        detail.appendChild(section);

        add(section, 'h3', '기록 상세');
        add(section, 'p', '사건 ID: ' + value(event.id));
        add(section, 'p', '업무 앱: ' + value(event.appId));
        add(section, 'p', '시각: ' + value(event.at));

        function showItems(title, items) {
          add(section, 'h4', title);

          if (!Array.isArray(items) || items.length === 0) {
            add(section, 'p', '표시할 정보가 없습니다');
            return;
          }

          const itemsList = document.createElement('ul');
          section.appendChild(itemsList);

          for (const item of items) {
            add(itemsList, 'li',
              'ID: ' + value(item?.id) +
              ' / 설명: ' + value(item?.text)
            );
          }
        }

        showItems('근거', event.evidence);
        showItems('규칙', event.rules);

        add(section, 'h4', '보안 상태');

        add(section, 'p', '접속 상태: ' +
          stateName(accessLabels, event.state?.access));

        add(section, 'p', '세션 상태: ' +
          stateName(sessionLabels, event.state?.session));

        add(section, 'p', '기기 상태: ' +
          stateName(deviceLabels, event.state?.device));

        const actions = Array.isArray(event.supportedActions)
          ? [...new Set(event.supportedActions.filter(
              action => typeof action === 'string' && action.trim()
            ))]
          : [];

        if (actions.length > 0) {
          add(section, 'h4', '미지원 조치');
          add(section, 'p', '조치 실행 연결은 준비 중입니다.');

          for (const action of actions) {
            const button = add(
              section,
              'button',
              action + ' 미지원'
            );

            button.type = 'button';
            button.disabled = true;
          }
        }
      }

      function drawList() {
        list.replaceChildren();
        detail.replaceChildren();

        const visible = events.filter(event =>
          (kindFilter.value === 'all' ||
            event.kind === kindFilter.value) &&
          (appFilter.value === 'all' ||
            event.appId === appFilter.value) &&
          (accessFilter.value === 'all' ||
            event.state?.access === accessFilter.value)
        );

        count.textContent =
          '표시 기록: ' + visible.length + '건 / 받은 기록: ' +
          events.length + '건';

        if (visible.length === 0) {
          add(list, 'li', '표시할 기록이 없습니다');
          return;
        }

        for (const event of visible) {
          const row = document.createElement('li');

          row.setAttribute('data-student-event-id', event.id);
          list.appendChild(row);

          add(row, 'p', '사건 ID: ' + value(event.id));
          add(row, 'p', '시각: ' + value(event.at));

          add(row, 'p', '기록 종류: ' +
            stateName(kindLabels, event.kind));

          add(row, 'p', '업무 앱: ' + value(event.appId));
          add(row, 'p', '요약: ' + value(event.summary));

          const button = add(row, 'button', event.id + ' 상세');
          button.type = 'button';

          button.addEventListener('click', () => {
            showDetail(event);
          });
        }
      }

      for (const filter of [kindFilter, appFilter, accessFilter]) {
        filter.addEventListener('change', drawList);
      }

      drawList();
      return root;
    },
    renderStatus({ devices, sessions, notifications, diagnostics, mode }) {
      const root = document.createElement('section');

      function add(parent, tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        parent.appendChild(node);
        return node;
      }

      function value(input) {
        if (typeof input === 'string' && input.trim()) return input;
        if (typeof input === 'number' && Number.isFinite(input)) {
          return String(input);
        }
        return '확인 불가';
      }

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가'
      };

      const deviceLabels = {
        compliant: '보안 기준 충족(compliant)',
        noncompliant: '보안 기준 미충족(noncompliant)',
        unknown: '확인 불가(unknown)'
      };

      const sessionLabels = {
        active: '활성(active)',
        expired: '만료(expired)',
        revoked: '철회됨(revoked)',
        unknown: '확인 불가(unknown)'
      };

      function stateName(labels, status) {
        return Object.hasOwn(labels, status)
          ? labels[status]
          : '확인 불가(unknown)';
      }

      function showMode(parent, currentMode) {
        if (Object.hasOwn(modeLabels, currentMode)) {
          add(parent, 'p', modeLabels[currentMode]);
        }
      }

      function showFailure(parent, title, error) {
        const timeout = /TIMEOUT|TIMED_OUT|DEADLINE_EXCEEDED/i
          .test(error?.code ?? '');

        add(parent, 'p',
          title + '을(를) 불러오지 못했습니다: ' +
          value(error?.message)
        );

        if (timeout) {
          add(parent, 'p', '요청 시간 초과');
        }

        add(parent, 'p',
          '다시 시도는 위쪽 다시 불러오기 버튼을 직접 누르세요.'
        );
      }

      showMode(root, mode);

      function renderList(title, resource, emptyText, renderItem) {
        const section = document.createElement('section');
        root.appendChild(section);

        add(section, 'h3', title);
        showMode(section, resource?.mode);

        if (resource?.status === 'loading') {
          add(section, 'p', '불러오는 중');
          return;
        }

        if (resource?.status === 'error') {
          showFailure(section, title, resource.error);
          return;
        }

        if (resource?.status !== 'ok' ||
            !Array.isArray(resource.data)) {
          add(section, 'p', '확인 불가');
          return;
        }

        if (resource.data.length === 0) {
          add(section, 'p', emptyText);
          return;
        }

        const list = document.createElement('ul');
        section.appendChild(list);

        for (const item of resource.data) {
          add(list, 'li', renderItem(item));
        }
      }

      renderList(
        '등록 기기',
        devices,
        '등록된 기기가 없습니다',
        device =>
          value(device?.label) + ' / 상태: ' +
          stateName(deviceLabels, device?.status)
      );

      renderList(
        '현재 세션',
        sessions,
        '현재 연결 없음',
        session =>
          '세션 ID: ' + value(session?.id) + ' / 상태: ' +
          stateName(sessionLabels, session?.status)
      );

      add(root, 'p',
        '세션은 현재 검증된 연결 한 개만 표시합니다.'
      );

      const alerts = document.createElement('section');
      root.appendChild(alerts);

      add(alerts, 'h3', '보안 알림');

      if (!Array.isArray(notifications)) {
        add(alerts, 'p', '알림 확인 불가');
      } else if (notifications.length === 0) {
        add(alerts, 'p', '주의할 알림이 없습니다');
      } else {
        const list = document.createElement('ul');
        alerts.appendChild(list);

        for (const item of notifications) {
          add(list, 'li',
            '자료: ' + value(item?.resource) +
            ' / 코드: ' + value(item?.code) +
            ' / 메시지: ' + value(item?.message)
          );
        }
      }

      const diagnosticSection = document.createElement('section');
      root.appendChild(diagnosticSection);

      add(diagnosticSection, 'h3', '연결 진단 정보');
      showMode(diagnosticSection, diagnostics?.mode);

      const safeLines = [];

      function safeDiagnostic(input) {
        const text = value(input);

        if (/Bearer\s+\S+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|sb_secret_|-----BEGIN.*PRIVATE KEY-----/i.test(text)) {
          return '[비밀값 제외]';
        }

        return text;
      }

      if (diagnostics?.status === 'loading') {
        add(diagnosticSection, 'p', '불러오는 중');
      } else if (diagnostics?.status === 'error') {
        showFailure(
          diagnosticSection,
          '진단 정보',
          diagnostics.error
        );
      } else if (diagnostics?.status === 'ok' &&
                 diagnostics.data &&
                 typeof diagnostics.data === 'object') {
        const data = diagnostics.data;

        const fields = [
          ['requestId', data.requestId],
          ['component', data.component],
          ['version', data.version],
          ['checkedAt', data.checkedAt],
          ['engine.mode', data.engine?.mode],
          ['engine.code', data.engine?.code]
        ];

        for (const [name, input] of fields) {
          const line = name + ': ' + safeDiagnostic(input);
          safeLines.push(line);
          add(diagnosticSection, 'p', line);
        }
      } else {
        add(diagnosticSection, 'p', '진단 정보 확인 불가');
      }

      add(diagnosticSection, 'p',
        '도움 요청에 필요한 비밀 없는 진단 정보를 복사합니다.'
      );

      const copy = add(
        diagnosticSection,
        'button',
        '도움정보 복사'
      );

      copy.type = 'button';
      copy.disabled = safeLines.length === 0;

      const feedback = add(diagnosticSection, 'p', '');
      feedback.setAttribute('role', 'status');

      copy.addEventListener('click', async () => {
        if (!safeLines.length) return;

        try {
          await navigator.clipboard.writeText(safeLines.join('\n'));
          feedback.textContent = '도움정보를 복사했습니다.';
        } catch {
          feedback.textContent = '복사 실패: 브라우저의 클립보드 권한을 확인하세요.';
        }
      });

      return root;
    },
    renderVulnerabilities({ status, mode, data, error }) {
      const root = document.createElement('section');

      function add(parent, tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        parent.appendChild(node);
        return node;
      }

      function value(input) {
        if (typeof input === 'string' && input.trim()) return input;
        if (Number.isSafeInteger(input)) return String(input);
        return '확인 불가';
      }

      if (mode === 'demo') add(root, 'p', '예제 자료');
      if (mode === 'disconnected') add(root, 'p', '연결 없음');
      if (mode === 'unknown') add(root, 'p', '확인 불가');

      if (status === 'idle') {
        add(root, 'p', '설치 패키지 조회 전');
        return root;
      }

      if (status === 'loading') {
        add(root, 'p', '설치 패키지 조회 중');
        return root;
      }

      if (status === 'error') {
        add(root, 'p', '조회 실패: ' + value(error?.message));
        add(root, 'p', '취약점 유무를 확인할 수 없습니다.');
        add(root, 'p', '다시 조회하려면 제공 화면의 조회 버튼을 직접 누르세요.');
        return root;
      }

      if (status !== 'ok' || !data) {
        add(root, 'p', '조회 결과 확인 불가');
        return root;
      }

      const scanLabels = {
        complete: '모두 조회(complete)',
        partial: '일부 조회 실패(partial)',
        not_checked: '아직 조회 안 함(not_checked)',
        not_configured: '조회 준비 미완료(not_configured)',
        unverifiable: 'lock 파일 확인 불가(unverifiable)'
      };

      const packageLabels = {
        known_vulnerabilities: '알려진 항목 있음(known_vulnerabilities)',
        none_found: '알려진 항목 없음(none_found) - 조회 범위 기준',
        unverifiable: '조회 확인 불가(unverifiable)'
      };

      add(root, 'h3', '설치 패키지 취약점 조회');

      add(root, 'p', Object.hasOwn(scanLabels, data.status)
        ? scanLabels[data.status]
        : '전체 조회 상태 확인 불가');

      if (data.status === 'not_configured') {
        add(root, 'p', '조회 대상 프로젝트 설정이 필요합니다.');
      }

      if (data.status === 'not_checked') {
        add(root, 'p', '승인된 공개 조회 대상이 없거나 아직 조회하지 않았습니다.');
      }

      for (const key of ['lockfileVersion', 'lockfileHash', 'checkedAt']) {
        if (data[key] != null) {
          add(root, 'p', key + ': ' + value(data[key]));
        }
      }

      if (!Array.isArray(data.packages)) {
        add(root, 'p', '패키지 목록 확인 불가');
        return root;
      }

      if (data.packages.length === 0) {
        add(root, 'p', '표시할 패키지 조회 결과가 없습니다.');
        add(root, 'p', '미조회 또는 조회 실패는 취약점이 없다는 뜻이 아닙니다.');
        return root;
      }

      const table = document.createElement('table');
      root.appendChild(table);

      const header = document.createElement('thead');
      table.appendChild(header);

      const headRow = document.createElement('tr');
      header.appendChild(headRow);

      for (const label of [
        '패키지', '설치 버전', '조회 상태',
        '취약점 ID 및 수정 시각', '출처', '확인 시각'
      ]) {
        add(headRow, 'th', label);
      }

      const tbody = document.createElement('tbody');
      table.appendChild(tbody);

      for (const pkg of data.packages) {
        const row = document.createElement('tr');
        tbody.appendChild(row);

        const exactVersion =
          typeof pkg.version === 'string' &&
          /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(pkg.version);

        row.setAttribute('data-student-package-name', value(pkg.name));

        if (exactVersion) {
          row.setAttribute('data-student-package-version', pkg.version);
        }

        const findings = Array.isArray(pkg.vulnerabilities)
          ? pkg.vulnerabilities : [];

        add(row, 'td', value(pkg.name));
        add(row, 'td', exactVersion ? pkg.version : '설치 버전 확인 불가');

        const stateText = pkg.status === 'unverifiable' && findings.length > 0
          ? '일부 확인·전체 조회 확인 불가(unverifiable)'
          : Object.hasOwn(packageLabels, pkg.status)
            ? packageLabels[pkg.status]
            : '조회 확인 불가';

        add(row, 'td', stateText);

        const cell = add(row, 'td', '');

        if (findings.length > 0) {
          for (const item of findings) {
            add(cell, 'p', 'ID: ' + value(item.id) +
              ' / modified: ' + value(item.modified));
          }
        } else {
          add(cell, 'p', pkg.status === 'none_found'
            ? '조회 범위에서 알려진 항목 없음'
            : '확인된 취약점 ID 없음');
        }

        add(row, 'td', value(pkg.source));
        add(row, 'td', value(pkg.checkedAt));
      }

      add(root, 'p', 'OSV 조회는 알려진 취약점 정보 기준이며, 조회 결과가 없어도 패키지나 앱 전체의 안전을 보장하지 않습니다.');

      return root;
    },
    renderAiConnection({ status, mode, data, error, checkedAt }) {
      const root = document.createElement('section');
      const add = text => {
        const p = document.createElement('p');
        p.textContent = text;
        root.appendChild(p);
      };

      const groups = [
        [['ON_AI_PROVISIONING_PENDING'], '권한 준비 중: 담당자에게 앱 권한을 확인하세요.'],
        [['ON_AI_LOGIN_REQUIRED', 'ON_AI_LOGIN_EXPIRED', 'ON_AI_LOGIN_REJECTED', 'WB_CLCO_AUTH_REQUIRED'], '인증 확인 필요: 계정 연결을 다시 확인하세요.'],
        [['WB_CLCO_ACCESS_BLOCKED', 'ON_AI_AUTHORIZATION_CHANGED'], '접근 제한 또는 권한 변경: 담당자에게 확인하세요.'],
        [['WB_CLCO_COHORT_BUDGET_EXHAUSTED', 'WB_CLCO_LIMIT_REACHED'], '사용량 또는 이용 한도 도달: 담당자에게 확인하세요.'],
        [['WB_CLCO_SESSION_CLOSED'], '현재 AI 이용 시간이 아닙니다.'],
        [['WB_CLCO_RATE_LIMITED'], '요청 제한: 잠시 뒤 다시 점검하세요.'],
        [['ON_AI_LOGIN_TIMEOUT', 'WB_CLCO_TIMEOUT', 'REQUEST_TIMEOUT', 'ENGINE_TIMEOUT', 'TIMEOUT'], '시간 초과: 잠시 뒤 다시 점검하세요.'],
        [['ON_AI_LOGIN_UNAVAILABLE'], '네트워크 연결을 확인하세요.'],
        [['WB_CLCO_CANCELLED', 'CANCELLED', 'REQUEST_CANCELLED'], '취소됨: 이전 결과는 현재 결과가 아닙니다.'],
        [['MODEL_NOT_CONFIGURED', 'ON_AI_MODEL_LIST_EMPTY'], '사용 가능한 모델 없음: 담당자에게 확인하세요.'],
        [['SUBJECT_SCOPE_UNVERIFIED', 'ON_AI_INVALID_INPUT', 'ON_AI_INVALID_OUTPUT', 'AI_REQUEST_UNVERIFIED'], 'AI 응답 확인 불가: 담당자에게 확인하세요.']
      ];

      if (mode === 'demo') add('예제 자료');
      if (mode === 'disconnected') add('연결 없음');
      if (mode === 'unknown') add('확인 불가');

      if (status === 'idle') {
        add('AI 연결 점검 전');
      } else if (status === 'loading') {
        add('AI 연결 점검 중');
      } else if (status === 'error') {
        const group = groups.find(([codes]) => codes.includes(error?.code));
        const secret = /Bearer\s+\S+|eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_secret_|sk-[\w-]{10,}|(?:api[_ -]?key|token|password|secret)\s*[:=]/i;
        const message = group && typeof error.message === 'string' && !secret.test(error.message)
          ? error.message : 'AI 연결 확인 불가';

        add('AI 연결 점검 실패');
        add('오류 코드: ' + (group ? error.code : 'AI_REQUEST_UNVERIFIED'));
        add('오류 메시지: ' + message);
        add(group?.[1] ?? '담당자에게 확인하세요.');
        add('다시 점검은 사용자가 AI 연결 점검 버튼을 직접 누르세요.');
      } else if (status === 'ok' && data?.transportChecked === true) {
        if (data.audienceAuthorization === 'test') {
          add('시험 연결 점검(test)');
        } else if (data.audienceAuthorization === 'verified') {
          add('앱 권한 확인 후 점검(verified)');
        } else {
          add('앱 이용 권한 확인 불가');
          return root;
        }

        add('모델 수: ' + (Number.isInteger(data.modelCount) ? data.modelCount : '확인 불가'));
        add('확인 시각: ' + (checkedAt ?? '확인 불가'));
        add('AI 연결과 모델 목록만 점검했습니다.');
        add('사건 설명은 아직 실행하지 않았습니다.');
      } else {
        add('AI 연결 확인 불가');
      }

      return root;
    },

       renderExplanation({ event, explanation, checkedAt }) {
      const root = document.createElement('section');

      function add(tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        root.appendChild(node);
      }

      const secret = /Bearer\s+\S+|eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_secret_|sk-[\w-]{10,}|-----BEGIN.*PRIVATE KEY-----|(?:api[_ -]?key|token|password|secret)\s*[:=]/i;

      const safe = value =>
        typeof value === 'string' &&
        value.trim().length > 0 &&
        !secret.test(value);

      function fail(message, code) {
        add('p', 'AI 설명 실패: ' + message);
        if (code) add('p', '오류 코드: ' + code);
        add('p', '기존 보안 기록은 그대로입니다.');
        return root;
      }

      if (explanation?.status === 'error') {
        const error = explanation.error;

        const safeCode = /^(ON_AI_(LOGIN_REQUIRED|LOGIN_EXPIRED|LOGIN_REJECTED|LOGIN_TIMEOUT|LOGIN_UNAVAILABLE|PROVISIONING_PENDING|AUTHORIZATION_CHANGED|MODEL_LIST_EMPTY|INVALID_INPUT|INVALID_OUTPUT)|WB_CLCO_(AUTH_REQUIRED|ACCESS_BLOCKED|COHORT_BUDGET_EXHAUSTED|RATE_LIMITED|LIMIT_REACHED|SESSION_CLOSED|TIMEOUT|CANCELLED)|REQUEST_TIMEOUT|ENGINE_TIMEOUT|TIMEOUT|CANCELLED|REQUEST_CANCELLED|MODEL_NOT_CONFIGURED|SUBJECT_SCOPE_UNVERIFIED|AI_REQUEST_UNVERIFIED)$/;

        const valid = safeCode.test(error?.code ?? '');
        const code = valid ? error.code : 'AI_REQUEST_UNVERIFIED';

        const message = valid && safe(error?.message)
          ? error.message : 'AI 응답 확인 불가';

        if (code === 'ON_AI_INVALID_INPUT') {
          return fail('근거 또는 규칙 부족: ' + message, code);
        }

        if (code === 'ON_AI_INVALID_OUTPUT') {
          return fail('근거 또는 조치 응답 확인 불가: ' + message +
            ' 이미 실행했다고 답한 설명은 사용할 수 없습니다.', code);
        }

        return fail(message, code);
      }

      if (!event) {
        add('p', '보안 기록에서 기록을 먼저 고르세요.');
        return root;
      }

      if (explanation?.status === 'loading') {
        add('p', '설명 요청 중');
        return root;
      }

      if (explanation?.status !== 'ok') {
        add('p', '사건 설명은 아직 실행하지 않았습니다.');
        return root;
      }

      const data = explanation.data;

      if (!data || !safe(event.id) || !safe(data.summary)) {
        return fail('사건 또는 설명 자료 확인 불가');
      }

      if (data.executed !== false ||
          data.requiresHumanConfirmation !== true) {
        return fail('이미 실행했거나 사람 확인이 없는 설명은 사용할 수 없습니다.');
      }

      function validRows(rows) {
        return Array.isArray(rows) &&
          rows.length > 0 &&
          rows.every(row => safe(row?.id) && safe(row?.text)) &&
          new Set(rows.map(row => row.id)).size === rows.length;
      }

      if (!validRows(event.evidence) || !validRows(event.rules)) {
        return fail('근거 또는 규칙이 부족합니다.');
      }

      const evidenceMap = new Map(
        event.evidence.map(row => [row.id, row.text])
      );

      function validRefs(refs) {
        return Array.isArray(refs) &&
          refs.length > 0 &&
          new Set(refs).size === refs.length &&
          refs.every(id => evidenceMap.has(id));
      }

      if (!validRefs(data.evidenceIds) ||
          data.evidenceIds.length !== evidenceMap.size) {
        return fail('근거 불일치: 선택한 사건의 근거 ID와 맞지 않습니다.');
      }

      if (!Array.isArray(event.supportedActions) ||
          !Array.isArray(data.proposals) ||
          data.proposals.length > 3 ||
          !data.proposals.every(p =>
            safe(p?.action) &&
            event.supportedActions.includes(p.action) &&
            safe(p.reason) &&
            validRefs(p.evidenceIds))) {
        return fail('지원하지 않는 조치 또는 제안의 근거 불일치');
      }

      root.setAttribute('data-student-explanation-event', event.id);

      if (explanation.mode === 'demo') {
        add('p', '예제 자료');
      }

      add('p', '사건 ID: ' + event.id);
      add('h3', 'AI 설명(참고용)');
      add('p', data.summary);
      add('p', '확인 시각: ' + (safe(checkedAt) ? checkedAt : '확인 불가'));

      add('h3', '인용한 근거');
      for (const id of data.evidenceIds) {
        add('p', id + ' — ' + evidenceMap.get(id));
      }

      add('h3', '연결된 규칙');
      for (const rule of event.rules) {
        add('p', rule.id + ' — ' + rule.text);
      }

      add('h3', '확인 불가 상태');

      const states = [
        ['접속', event.state?.access],
        ['세션', event.state?.session],
        ['기기', event.state?.device]
      ];

      const unknown = states.filter(
        ([, status]) => status === 'unknown' || status == null
      );

      if (unknown.length === 0) {
        add('p', '없음');
      } else {
        for (const [label] of unknown) {
          add('p', label + ': 확인 불가(unknown)');
        }
      }

      add('h3', 'AI 조치 제안');

      if (data.proposals.length === 0) {
        add('p', event.supportedActions.length === 0
          ? '연동 시스템이 지원하는 조치가 없어 제안이 없습니다(정상).'
          : 'AI가 제안한 조치가 없습니다.');
      } else {
        for (const p of data.proposals) {
          add('p', '조치: ' + p.action);
          add('p', '이유: ' + p.reason);
          add('p', '근거 ID: ' + p.evidenceIds.join(', '));
          add('p', '사람 확인이 필요하며 실행되지 않았습니다(미실행).');
        }
      }

      add('p', 'AI 설명은 참고용이며 사실 판단은 원본 근거와 현재 상태를 기준으로 합니다.');

      return root;
    },
    renderAction({
      status, event, actionId, target, receipt,
      observation, message, confirmationExpiresAt, error
    }) {
      const root = document.createElement('section');

      function add(text) {
        const p = document.createElement('p');
        p.textContent = text;
        root.appendChild(p);
      }

      function safe(value) {
        return typeof value === 'string' &&
          value.trim().length > 0 &&
          !/Bearer\s+\S+|eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_secret_|sk-[\w-]{10,}|-----BEGIN.*PRIVATE KEY-----|(?:api[_ -]?key|token|password|secret)\s*[:=]/i.test(value);
      }

      function field(name, value) {
        if (safe(value) || Number.isSafeInteger(value)) {
          add(name + ': ' + value);
        }
      }

      if (status === 'idle') {
        add('아직 미실행(idle)');
        if (safe(message) && message.includes('취소')) {
          add(message);
        }
        return root;
      }

      if ((receipt?.eventId != null && receipt.eventId !== event?.id) ||
          (receipt?.actionId != null && receipt.actionId !== actionId)) {
        add('결과 불명(unknown): 현재 사건 또는 조치와 요청 기록이 일치하지 않습니다.');
        add('연동 시스템 결과만 재조회하세요.');
        return root;
      }

      if (safe(event?.id)) {
        root.setAttribute('data-student-action-event', event.id);
      }

      if (safe(receipt?.requestId)) {
        root.setAttribute(
          'data-student-action-request',
          receipt.requestId
        );
      }

      const states = {
        loading: '조치 준비 또는 결과 조회 중(loading) · 미확인',
        prepared: '준비됨·미실행(prepared)',
        executing: '서버에 전달 중(executing) · 결과 미확인',
        pending: '서버 접수·처리 중(pending) · ACK는 실제 효과가 아닙니다.',
        denied: '거절(denied)',
        failed: '실패(failed)',
        unknown: '결과 불명(unknown) · 효과 없음으로 판단 금지',
        expired: '확인 기한 지남(expired)',
        error: '요청이 처리되지 않았습니다(error)'
      };

      const confirmed =
        status === 'succeeded' &&
        observation?.effectApplied === true &&
        safe(event?.id);

      const effectiveStatus = confirmed
        ? 'succeeded'
        : Object.hasOwn(states, status) ? status : 'unknown';

      add(confirmed
        ? '효과 확인(succeeded)'
        : states[effectiveStatus]);

      field('사건 ID', event?.id);

      if (Array.isArray(event?.evidence)) {
        for (const item of event.evidence) {
          field('근거 ID', item?.id);
        }
      }

      field('조치 ID(actionId)', actionId);
      field('실제 대상 ID', target?.id);
      field('대상 generation', target?.generation);
      field('requestId', receipt?.requestId);
      field('receiptId', receipt?.receiptId);
      field('version', receipt?.version);

      if (effectiveStatus === 'prepared') {
        add('확인 기한: ' +
          (safe(confirmationExpiresAt)
            ? confirmationExpiresAt : '확인 불가'));
        add('사람이 대상과 조치를 직접 확인해야 합니다.');
        add('집행 여부는 제공 화면의 확인 버튼에서 결정하세요.');
      }

      if (confirmed) {
        add('effectApplied: true');
        add('관측 시각(observedAt): ' +
          (safe(observation.observedAt)
            ? observation.observedAt : '확인 불가'));

        if (!safe(receipt?.receiptId)) {
          add('receiptId: 확인 불가');
        }
      }

      if (effectiveStatus === 'unknown') {
        add('실제 효과는 확인되지 않았습니다.');
        add('연동 시스템 결과만 재조회하세요.');
      }

      if (effectiveStatus === 'expired') {
        add('확인 기한이 만료되었습니다. 다시 준비하세요.');
      }

      if (effectiveStatus === 'denied' ||
          effectiveStatus === 'failed') {
        add(safe(message) ? message : '서버 결과 원인 확인 불가');
      }

      if (effectiveStatus === 'error') {
        if (/^[A-Z][A-Z0-9_]{1,79}$/.test(error?.code ?? '')) {
          field('오류 코드', error.code);
        }

        add(safe(error?.message)
          ? error.message
          : '요청 처리 원인 확인 불가');
      }

      return root;
    },
  };
}
