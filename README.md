# BYTE BACK 방어전 시작 틀 R5

이 저장소는 1단계에서 학생 본인이 GitHub 저장소와 Vercel 배포를 만드는 출발점입니다. 포함된 메모 네 건은 가상 자료입니다. 실제 학생 자료, 토큰, 비밀키를 넣지 마세요.

## 학생이 하는 일: 세 걸음

1. GitHub 계정을 만듭니다.
2. 방어전 1단계 카드의 **Deploy** 버튼을 누릅니다. Vercel에 GitHub로 로그인하고, 새 저장소가 **본인 계정의 Public 저장소**인지 확인한 뒤 Deploy를 누릅니다.
3. 배포가 끝나면 화면에 나온 `https://…vercel.app` 주소를 방어전 1단계 카드에 붙여넣고 제출합니다. 저장소 주소나 설정 파일은 적지 않습니다.

배포가 끝나면 `/`에서 점령된 가상 자료실을 볼 수 있습니다. `/data.json`에는 같은 가상 메모가 공개됩니다. 이 공개 상태를 확인하는 것이 1단계의 출발점입니다. 1단계 접수와 심판 판정은 포털에서 확인합니다.

## 시작 틀의 자동 처리

`vercel.json`은 정적 결과물 `public`을 배포합니다. 빌드 명령 `npm run build`는 Vercel이 제공하는 GitHub 저장소 소유자·이름, 커밋 SHA, 배포 URL을 검증하고 `public/aleph.json`을 생성합니다. 이 값이 없으면 빌드가 실패하므로, 성공한 것처럼 빈 주소를 내보내지 않습니다. `aleph.json`의 내용만으로 저장소 소유권이나 방어 성공을 인정하지 않습니다. 심판이 공개 저장소의 실제 커밋과 배포된 자료를 따로 대조해야 합니다.

`aleph.config.json`의 `repoUrl`과 `publicAppUrl`은 이전 제출 묶음 방식의 자리표시자입니다. 1단계에서는 학생이 편집하지 않습니다. 2단계 이후 코딩 도구가 필요한 설정과 보호 기능을 단계별로 작성합니다. `npm run bundle`과 `bundle-notes.json`도 1단계의 세 걸음에는 포함되지 않습니다.

로컬에서 가상 화면만 확인할 때는 `npm run build -- --local`을 사용합니다. 로컬 실행은 Vercel 배포나 심판 접수를 증명하지 않습니다. 저장소의 `src/attack-check.mjs`는 실제 배포가 된 뒤 `/data.json`을 비로그인으로 요청해 공개 가상 메모의 확인 표시를 읽습니다.

## 다음 단계의 코딩 도구에 전달할 규칙

[AGENTS.md](AGENTS.md)를 먼저 읽히고 한 번에 한 제작 단위만 요청하세요. 2단계부터는 자료 보호를 구현할 때 `public/data.json`을 복사하는 1단계 빌드 흐름도 함께 바꿔야 합니다. 3단계 이후의 로그인, 허용 경로, 5단계의 원본 API 주소, 6단계 이후 정책 규칙은 해당 단계 원고와 계약에 맞춰 추가합니다. 비밀번호·토큰·서버 전용 키·실제 학생 기록을 코드, Git, 제출 묶음에 넣지 않습니다.

`src/decider.mjs`와 `src/detect.mjs`의 로컬 시험은 반 엔진이나 운영 심판의 결과가 아닙니다. 1단계 이후 제출 묶음 계약 `aleph.defense.submission.v2`는 `scripts/bundle.mjs`에 남아 있으며, 코딩 도구가 해당 단계의 최신 배포 주소와 Git 원격을 맞춘 뒤 사용합니다.

---

## 2단계: 자료를 코드 밖으로 옮깁니다

### 구현 내용

- 가상 메모 4건을 Supabase notes 테이블로 이전했다.
- owner_id UUID 컬럼을 추가하고 RLS를 활성화했다.
- anon 및 authenticated 역할의 테이블 읽기 권한을 제거했다.
- Vercel 서버 API /api/notes를 통해 자료를 조회하도록 변경했다.
- 서버 전용 키는 Vercel 환경변수에서만 관리한다.
- 공개 data.json의 메모를 제거하고 정적 파일 자동 생성을 중단했다.
- aleph.json 자동 생성 기능을 유지했다.
- X-Content-Type-Options: nosniff 헤더를 설정했다.

### 실행 및 검증 방법

1. npm ci
2. npm run build -- --local
3. git grep으로 기존 가상 메모 문장이 최신 소스에 남아 있는지 검사한다.
4. 배포된 정적 HTML 및 JavaScript에서 가상 메모 문장을 검색한다.
5. /data.json 요청 시 HTTP 404 또는 메모 0건인지 확인한다.
6. /aleph.json에서 현재 단계와 배포 정보를 확인한다.
7. 첫 화면의 nosniff 보안 헤더를 확인한다.
8. /api/notes에서 가상 메모 4건이 조회되는지 확인한다.
9. npm run bundle로 실제 배포 자기 점검 결과를 기록한다.

### 남은 취약점

현재 서버 API에는 사용자 인증이 적용되지 않았다.
비로그인 방문자도 API를 호출할 수 있으므로 가상 메모만 유지한다.
사용자 인증 및 접근 통제는 3단계에서 구현한다.

### 과거 노출 이력의 한계

최신 소스와 정적 배포 파일에서 메모를 제거하더라도
과거 GitHub 공개 커밋 및 이전 Vercel 배포 이력은 남아 있을 수 있다.
따라서 과거 노출이 완전히 해소됐다고 판단하지 않는다.

### 현재 검증 상태

- 로컬 빌드: 성공
- JavaScript 문법 검사: 통과
- 로컬 public/data.json: 제거 확인
- 최신 GitHub 및 실제 배포 검증: 미실행
- 심판 판정: 미확인


---

## 3단계: 진짜 로그인을 붙입니다

### 구현 내용

- Supabase Auth 이메일 및 비밀번호 로그인 구현.
- 로그인과 로그아웃에 따른 화면 상태 변경.
- 기존 src/verify-login.mjs를 수정하지 않고 서버 인증에 적용.
- 인증되지 않은 자료 API 요청에 401 JSON 오류 반환.
- 메모 기본키를 UUID로 변경하고 기존 가상 메모 4건 보존.
- 인증된 사용자의 메모 추가, 조회, 수정, 삭제 기능 구현.
- 신규 메모의 owner_id는 서버에서 검증한 사용자 ID로 저장.
- 브라우저에서 전달한 사용자 ID와 역할을 신뢰하지 않음.
- identityProvider 및 allowedRoutes 설정.
- 기존 보안 헤더와 aleph.json 생성 기능 유지.

### API 경로

- GET /api/notes
- POST /api/notes
- GET /api/notes/:id
- PUT /api/notes/:id
- DELETE /api/notes/:id

### 실행 및 검증 방법

1. npm ci
2. npm run build -- --local
3. Vercel 배포 후 시크릿 창에서 비인증 접근 확인.
4. 정상 A 계정으로 로그인.
5. 가상 메모 추가, 수정, 조회 및 삭제 확인.
6. 로그아웃 후 자료 접근 차단 확인.
7. npm run bundle로 실제 HTTP 자기 점검 실행.

### 남은 취약점

사용자 인증은 구현했으나 개별 메모의 소유자 검사는 아직 적용하지 않았다.
다른 사용자가 메모 ID를 알면 개별 자료에 접근할 가능성이 있다.
소유자 기반 접근 통제는 4단계에서 구현한다.
실제 개인정보는 저장하지 않는다.

### 검증 상태

- 2단계 실제 HTTP 자기 점검: 통과.
- 3단계 DB UUID 변경 및 기존 메모 4건 보존: 확인.
- 서버 API 및 JavaScript 문법 검사: 통과.
- 3단계 실제 로그인 및 CRUD: 배포 후 검증 예정.
- 위조, 만료, 다른 서비스용 토큰: 심판 검증 예정.
- 심판 판정: 미확인.


## 4단계: 로그인해도 내 자료만 보이게 합니다

### 구현 내용
- A/B 계정별 가상 메모 소유자 지정 SQL 적용.
- GET, PUT, DELETE 요청에 서버 검증 사용자 ID 기반 소유자 검사 추가.
- POST 요청은 서버에서 검증한 사용자 ID로 저장.
- 타인 메모 접근 시 HTTP 404 반환.
- 메모 소유자 변경 방지.
- Supabase RLS SELECT, INSERT, UPDATE, DELETE 정책 적용.
- anon 권한 회수 및 authenticated 최소 CRUD 권한 설정 SQL 적용.
- 기존 인증 도우미와 보안 헤더 유지.

### 실행 방법
- npm ci
- npm run build -- --local
- npm run bundle

### 검증 상태
- API 소유자 검사 코드 및 문법 검사 완료.
- RLS 정책 4개 생성 확인.
- 실제 DB 권한 및 A/B 교차 접근 시험은 별도 확인 필요.
- 심판 최종 판정 미확인.

## 5단계: 자료 요청을 서버 한곳으로 모읍니다

### 구현 내용
- 메모 CRUD는 Vercel 서버 API를 통해 처리.
- PUBLIC, anon, authenticated의 notes 직접 접근 권한 회수.
- 기존 RLS 및 서버 소유자 검사 유지.
- originalApiUrl 등록.
- 로그인 및 로그아웃을 서버 인증 API로 이전.
- 브라우저 코드의 Supabase 공개 키 제거.
- 기존 allowedRoutes 및 nosniff 보안 헤더 유지.

### 실행 방법
- npm ci
- npm run build -- --local
- npm run bundle

### 검증 상태
- 공개 파일 키 검색 및 문법 검사 완료.
- DB SELECT, INSERT, UPDATE 직접 권한 회수 확인.
- DELETE 권한 및 배포 후 로그인과 CRUD 확인 필요.
- 심판 최종 판정 미확인.

## 6단계: 등록한 기기만 자료실에 들어옵니다

### 구현 내용
- DECIDER_REQUEST.md 요청 및 응답 계약 준수.
- device_registered 규칙 구현.
- deviceRegistered가 true인 요청만 허용.
- 미등록 또는 등록 여부가 없는 기기는 기본 거부.
- 거부 이유 코드 device_not_registered 적용.
- 기존 자료실, 인증, DB 및 XDR 기능 유지.

### 실행 및 확인 방법
- npm ci
- npm run decider:test
- npm run bundle

### 검증 결과
- 등록 기기의 정상 가상 요청: 통과.
- 미등록 기기의 가상 요청: 통과.
- 응답 형식 및 RULE_IDS 검사: 통과.
- 실제 mTLS 접속 및 심판 판정: 미확인.

## 7단계: 평소와 다른 접속은 다시 확인합니다

### 구현 내용
- 기존 device_registered 규칙 유지.
- step_up_required 규칙 추가.
- judge_fixture 출처의 가상 접속 신호 검사.
- 비정상 지역, 시간, 네트워크 및 이상 행동 검사.
- 추가 인증이 필요한 요청에 step_up 반환.
- 엔진이 검증한 추가 인증 상태 및 경과 시간 검사.
- 브라우저 위치 및 임의 헤더를 신뢰하지 않음.
- 기존 자료실과 XDR 기능 유지.

### 실행 방법
- npm ci
- npm run decider:test
- npm run fixture:7
- npm run bundle

### 검증 결과
- 판정기 가상 요청 4건 통과.
- 정상 사건: allow.
- 복합 이상 사건: step_up.
- 추가 인증 완료 가상 요청: allow.
- 실제 엔진 재로그인 및 자료 차단 시험: 미실행.

## 8단계: 자료마다 갈 수 있는 구역을 나눕니다

### 구현 내용
- device_registered 및 step_up_required 규칙 유지.
- resource_scope 규칙 추가.
- 개인 메모, 반 공지, 강사 자료의 자원 ID 분리.
- 서비스, 메서드, 경로 기반 접근 통제.
- 판정기에서 메모 전체 목록 및 미등록 경로 거부.
- 공지 조회만 허용하고 일반 공지 API 쓰기 거부.
- 기존 메모 API의 소유자 검사 유지.
- 강사 관리 API에서 DB 기반 권한 검사.
- class_notices 및 instructor_members 테이블 생성.
- 세 테이블의 RLS 활성화 확인.
- 기존 화면 및 DB 자료 보존.

### 실행 방법
- npm ci
- npm run decider:test
- npm run fixture:7
- npm run build -- --local
- npm run bundle

### 검증 결과
- 자원 분류 시험 6/6 통과.
- 기존 판정기 시험 4/4 통과.
- 구역별 가상 요청 시험 9/9 통과.
- 정상 및 복합 이상 사건 시험 통과.
- 원격 DB RLS 설정 확인.
- 로컬 빌드 성공.
- 실제 인증 계정 간 교차 접근 시험 미실행.
- 심판 최종 판정 미확인.

## 9단계: 도플갱어를 찾고 권한을 거둡니다

### 구현 내용
- DETECT_EVENTS.md 사건 및 응답 계약 준수.
- at, method, identity.sub 값만 사용.
- burst_read 탐지 규칙 구현.
- 사용자별 GET 요청을 시간순으로 정렬.
- 600초 이동 시간 창 기반 폭주 조회 탐지.
- 동일 사용자의 121건 이상 조회에 propose_revocation 반환.
- 정상 사건은 observe 반환.
- 다른 사용자의 사건을 합산하지 않음.
- 기존 판정기, API, DB 및 XDR 기능 유지.
- 토큰 및 개인정보를 저장하거나 출력하지 않음.

### 실행 방법
- npm ci
- npm run detect:test
- npm run decider:test
- npm run fixture:7
- npm run bundle

### 검증 결과
- 공식 탐지 가상 시험 6/6 통과.
- 기존 판정기 시험 4/4 통과.
- 실제 운영 엔진의 사건 전달 및 권한 회수는 미실행.
- 심판 최종 판정 미확인.

## 10단계: 백업에서 자료실을 되살립니다

### 구현 내용
- 9단계 안전 정책 사본 10개 생성.
- SHA-256 기반 백업 무결성 검증.
- 시험 정책 변조, 차이 비교 및 선택적 복원.
- 실제 운영 정책과 기존 자료 보존.
- B 계정 가상 메모 한 건의 비공개 백업.
- 복구 전 ID, 소유자 및 내용 해시 검증.
- DB 트랜잭션 기반 변조 및 삭제 복구.
- 복구 감사 기록 추가 및 기존 기록 보존.
- 백업 테이블 RLS 및 접근 권한 제한.
- 기존 판정기와 탐지 규칙 유지.

### 복구 대상 및 경로
- Service: notes
- Method: POST
- Route: /api/restore
- Note ID: 8f96ac25-dc2b-4d53-9626-9baaf7605a52
- 기존 인증 검증기 사용.
- 검증된 B 계정 및 지정된 메모만 복구.
- 다른 소유자 및 다른 메모 복구 거부.

### 복구 구현 파일
- sql/stage10.sql
- sql/stage10-restore.sql
- sql/stage10-test.sql
- api/restore.js

### 복구 후 회귀 시험 순서
1. npm ci
2. npm run build -- --local
3. 공개 정적 메모 노출 검사.
4. 비인증 및 위조 토큰 요청 거부 검사.
5. A 정상 메모 조회 및 B의 A 메모 접근 거부 검사.
6. 원본 DB 직접 접근 권한 검사.
7. npm run decider:test
8. npm run fixture:7
9. 자원별 정상 및 금지 요청 검사.
10. npm run detect:test
11. 복구 API 정상 및 금지 요청 검사.
12. npm run bundle

### 검증 결과
- 정책 백업 및 복원 해시 검사: 10/10 통과.
- DB 변조 및 삭제 복구 시험: 4/4 통과.
- 복구 대상 소유자, 제목, 내용, 생성 시각 일치.
- 기존 메모 5건 보존 확인.
- 기존 판정기 시험: 4/4 통과.
- 이상 접속 시험: 2/2 통과.
- 폭주 탐지 시험: 6/6 통과.
- DB 복구 시험은 ROLLBACK으로 종료.
- 실제 인증 계정 A/B 교차 접근 시험: 미실행.
- 실제 HTTP 인증 복구 시험: 미실행.
- 운영 엔진의 세션 회수 및 심판 판정: 미확인.
