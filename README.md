# Vascepa Learning Highlights

직원 대상 4회차 퀴즈 사이트입니다. 회차당 3문제, 총 12문제이며 제공받은 선택지·정답·해설을 반영했습니다.

## 실행

Python 3.10 이상으로 별도 패키지 설치 없이 실행합니다.

```sh
python3 server.py
```

브라우저에서 http://localhost:3000 에 접속합니다. `PORT` 환경변수로 포트를 변경할 수 있습니다. `npm run dev`도 동일하게 동작합니다.

## 기능

- GH1~GH9, SC1, SAM 지점 선택 및 이름 입력
- 4회차별 3문항 객관식 퀴즈와 서버 채점
- 제출 후 정답 수, 정답 및 해설 확인
- 회차별 결과 게시판, 지점 필터, 한국 시간 기준 참여일
- 같은 회차·지점·이름 중복 제출 방지
- SQLite에 결과 저장: `data/results.sqlite3` (`QUIZ_DB`로 경로 지정 가능)

## 운영

`quizzes.json`에서 문항과 회차별 `open` 값을 편집합니다. 현재 1~2회차 참여 가능하며, 순차 공개하려면 이후 회차의 `open`을 `false`로 바꿉니다. 공개 일정은 아직 지정하지 않았습니다. 정답 인덱스는 A=0, B=1, C=2, D=3입니다. 정답·해설 파일은 서버에만 두며 제출 전 API 응답에 포함하지 않습니다. 참여 시작 후에는 해당 회차 문항을 변경하지 않는 것을 권장합니다.

직원들이 같은 결과를 보려면 이 Python 서버를 공용 서버에서 실행해야 합니다. 정적 GitHub Pages만으로는 서버 저장 기능이 동작하지 않습니다. 운영 서버의 데이터 디렉터리는 영구 저장소에 두고 백업하세요.

현재 지점·이름 기반 참여 방식으로 로그인이나 직원 본인 인증은 없습니다. 결과 게시판에는 입력한 이름과 지점이 표시되며, 직원 전용 운영 시 사내망이나 접근 제한을 설정하세요.

## 검증

```sh
python3 -m unittest discover -s tests -v
node --check public/app.js
```

## Sites 배포

배포용 Worker(`worker/index.mjs`)는 같은 문항과 화면을 사용하며 D1에 결과를 저장합니다. Python의 로컬 SQLite와 배포 D1은 별개입니다.

```sh
npm ci
npm run build
node --test tests/worker.test.mjs
```

`.openai/hosting.json`은 Site ID와 DB 바인딩을 선언합니다. `drizzle/`에는 운영 결과 테이블을 생성하는 마이그레이션이 포함됩니다. 배포는 Sites 버전 저장 및 배포 도구를 사용합니다. 새 Site의 기본 접근 권한은 소유자 전용입니다.
