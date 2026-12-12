# IQ LAB — 멘사 스타일 추리 테스트 (연습용)

5개 인지 영역을 **응시할 때마다 새로 생성되는 문제**로 풀고, 영역별 정답률·풀이 시간을 분석해 **약한 영역을 진단**하는 웹앱입니다. 결과 리포트는 입력한 이메일로 발송할 수 있습니다.

> ⚠️ 이 앱은 연습용 추리 퀴즈입니다. 공식 멘사(Mensa) 검사나 지능검사가 아니며, 추정 지수는 정답률과 풀이 시간으로 계산한 참고 수치입니다.

- 라이브: https://mensa-iq-test.vercel.app
- 저장소: https://github.com/cmj6517/mensa-iq-test

## 구성

```
index.html            화면 (인트로 · 시험 · 결과)
assets/engine.js      문제 생성 엔진 (5개 영역, 정답 유일성 검증)
assets/app.js         진행·채점·약점 분석·리포트·메일 발송
assets/styles.css     스타일 (데스크톱/모바일)
api/send-result.js    Vercel Serverless Function — 결과 메일 발송
```

## 5대 영역 (총 15문항 · 영역당 3문항, 빠른 테스트는 10문항 · 영역당 2문항)

| 영역 | 방식 |
| --- | --- |
| 도형 행렬 추론 | 3×3 SVG 행렬. 행·열에 서로 다른 속성 규칙(도형·색·개수·채움·크기·회전)을 조합 |
| 공간 지각 · 도형 변환 | 폴리오미노 회전(90/180/270°), 좌우 반전, 두 격자의 XOR |
| 수열 · 숫자 추론 | 등차·등비·계차·교대·피보나치형·곱셈-덧셈·제곱수 변형 + 2×2 숫자 격자 |
| 기호 · 연역 논리 | 조건문(전건 긍정·후건 부정), 순서 추론, 새 연산 정의, 삼단논법 |
| 구조 · 관계 유추 | `A : B = C : ?` 속성 변환(회전·채움·개수·크기·색·도형) |

문제는 고정 세트가 아니라 매번 파라미터·보기 순서가 달라집니다. 생성 단계에서 **보기 중복 제거와 정답 1개 검증**(`engine.js`의 `validate`)을 거치고, 필요하면 재생성합니다.

## 결과 리포트

- 종합 점수 / 정답률 / 총 소요 시간 / 참고용 추정 지수
- 5대 영역 레이더 차트 + 영역별 정답률·평균 풀이 시간 바 차트
- 약점 집중 진단(정답률 최저·시간 최다 영역)과 코칭 문구
- 문항별 오답 노트·해설 아코디언
- 같은 이메일의 이전 응시 대비 변화
- 이메일 리포트 미리보기 / 텍스트 복사 / 인쇄(PDF)

응시 이력은 이메일 기준으로 브라우저 `localStorage`에만 저장됩니다(서버 DB 없음).

## 메일 발송 설정

`api/send-result.js`는 아래 중 하나가 설정되면 실제로 메일을 보냅니다. **아무것도 없으면** 에러 대신 `{ ok:false, reason:"mail_not_configured", previewHtml }`를 돌려주고, 화면은 미리보기 안내로 전환됩니다.

| 방법 | 환경변수 |
| --- | --- |
| Resend (권장) | `RESEND_API_KEY`, `RESULT_FROM_EMAIL`(인증된 도메인 주소. 기본 `onboarding@resend.dev`) |
| Gmail SMTP | `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASS`(앱 비밀번호) |
| 테스트용 고정 수신 | `RESULT_TO_OVERRIDE` |

Vercel 대시보드 → Settings → Environment Variables 에서 추가하고 **Redeploy** 해야 반영됩니다.

Gmail SMTP를 쓰려면 Google 계정 2단계 인증 → 앱 비밀번호 발급이 필요합니다(일반 비밀번호는 사용할 수 없습니다).

## 로컬 실행

```bash
npm install          # nodemailer (SMTP 사용 시)
npx vercel dev       # 정적 페이지 + /api/send-result 로컬 실행
```

## 배포

`main` 브랜치에 푸시하면 연결된 Vercel 프로젝트로 자동 배포됩니다.
