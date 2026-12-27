# 흐물 배달

딱 봐도 어려워 보이는 물건을 흐물흐물 나르는 1~2인 협동 게임. 부사+형용사+명사로 뽑힌 물건을 들고
창고를 나서 위험한 길을 지나, 고객 집 앞 노란 발판에 3초 놓으면 성공이다.

## 배달할 동네 네 곳

| 동네 | 길에서 만나는 것 |
|---|---|
| 언덕 마을 | 내리막 계단, 꺾인 골목, 흔들다리 |
| 눈꽃 산장 | 얼음 비탈, 굴러오는 눈덩이, 칼바람 능선, 곤돌라 |
| 네온 야시장 | 오토바이 길, 벨트 시장, 흔들 간판, 화물 승강기, 옥상 널빤지 |
| 붉은 협곡 | 모래 폭포, 무너지는 다리, 쿵돌이 신전, 회오리 언덕 |

## 매운맛 네 단계

순한맛은 난간과 차단봉이 있고 떨어진 물건을 풍선이 한 번 건져 준다. 보통맛이 기본이고, 매운맛과 불맛으로 갈수록
장애물이 빨라지고 물건이 더 잘 깨진다. 어디서 몇 단계까지 배달했는지는 첫 화면 우표에 도장으로 남는다(그 브라우저에만 저장).

## 켜는 법

```bash
npm start
```

그다음 http://localhost:5173 를 연다. 따로 설치할 것은 없다(Node 18 이상).

파일 하나로 묶어 더블클릭으로 열고 싶으면 `npm i --no-save esbuild` 를 한 번 하고 `npm run build`.
`dist/heumul-delivery.html` 이 나온다.

## 조작

| | 걷기 | 점프 | 잡기(꾹) | 공동 포기(모두 2초) |
|---|---|---|---|---|
| 첫째 | W A S D | 스페이스 | F | R |
| 둘째 | 방향키 | . | / | P |
| 게임패드 | 왼쪽 막대 | A | X 또는 오른쪽 트리거 | Y |

잡기 키를 떼면 놓는다. 멈춰 서서 떼면 바닥까지 살살 내려놓고, 걷거나 뛰면서 떼면 툭 떨어진다. 둘이 들었으면 같이 떼야 살살 내려간다.
둘이 할 때 게임패드가 하나면 둘째가 쓴다. 휴대폰은 화면 버튼(혼자만). Esc 멈춤, M 음악.

## 음악 바꾸기

효과음과 목소리는 없다. 동네마다 배경 음악 하나만 흐른다. `assets/sound/music*.mp3` 를 같은 이름으로 덮어쓰면 그대로 바뀐다.
지금 들어 있는 네 곡은 `node tools/make-sounds.mjs` 로 만든 임시 음악이다.

## 숫자와 글 바꾸기

| 바꿀 것 | 파일 |
|---|---|
| 부사·형용사·명사와 성질 | `src/sim/words.js` |
| 문을 나설 때 내려가는 창고 앞벽 | `src/view/shop.js` (언제 내릴지는 `src/view/camera.js`의 `_shop`) |
| 피해량·판정·한 판의 흐름 | `src/sim/game.js` |
| 흩어졌을 때 누구를 따라가고 언제 비눗방울이 오는지 | `src/sim/together.js` |
| 둘 중 한 명만 들 때 몇 초 버티고 어떻게 놓치는지 | `src/sim/strain.js` 의 `STRAIN` |
| 멈춰서 놓으면 얼마나 빨리, 얼마나 살살 내려가는지 | `src/sim/setdown.js` 의 `DOWN` |
| 큰 물건을 들 때 카메라가 얼마나 비켜 서고 올라가는지 | `src/view/camera.js` 의 `SIDE` |
| 모퉁이와 탈것 앞에서 카메라가 어디를 미리 보여 줄지(카메라의 의도) | `src/maps/*.js` 의 `intent` (얼마나, 언제 켜지는지는 `src/view/intent.js` 의 `INTENT`) |
| 부딪히면 얼마나 깎이는지, 돌다가 휘둘려 박은 것은 얼마나 덜 세는지 | `src/sim/bump.js` 의 `BUMP` |
| 영수증에 적히는 벽·장애물 이름 | `src/ui/reasons.js` |
| 뜨거운 물건을 몇 초 들고, 얼마나 쉬면 식는지 | `src/sim/heat.js` 의 `HEAT` (동네별 식는 정도는 `src/maps/*.js` 의 `chill`) |
| 도는 물건이 얼마나 빨리 돌고 사람을 얼마나 끄는지 | `src/sim/spin.js` 의 `SPIN` |
| 달아나는 물건이 언제 얼마나 빨리 달아나고 사람을 얼마나 끄는지 | `src/sim/flee.js` 의 `FLEE` |
| 조는 물건이 언제 잠들고 얼마나 무거워지고 어떻게 깨는지 | `src/sim/doze.js` 의 `DOZE` |
| 간판과 바닥에 그리는 그림 | `src/view/icons.js` |
| 길바닥에 이어진 길 자국(벽돌, 썰매 자국, 바닥 등, 흰 돌) | `src/view/trail.js` |
| 맞은 자리의 잔금 | `src/view/scars.js` |
| 두고 온 물건을 가리키는 화면 끝 화살표 | `src/ui/beckon.js` |
| 물건 모양의 충돌체와 무게 | `src/sim/cargo.js` |
| 범인과 의리상 고르는 규칙 | `src/sim/culprit.js` |
| 무엇에 떠밀렸고 누구 발이 먼저 빠졌는지, 몇 초까지 그 탓으로 치는지 | `src/sim/cause.js` 의 `SPAN` |
| 영수증의 범인 까닭 글 | `src/ui/reasons.js` |
| 영수증 한줄평과 의리상 글 | `src/ui/lines.js` |
| 난이도 네 단계의 피해량과 도움 | `src/sim/level.js` 의 `DIFFS` |
| 동네의 길과 장애물 박자(난이도별 숫자 네 개씩) | `src/maps/*.js` |
| 동네의 겉모습 | `src/view/maps/*.js` |
| 첫 화면 동네 사진 | `assets/maps/*.jpg` |

`src/sim` 은 화면 없이 도는 규칙이고, `src/view` 는 그것을 그리기만 한다. 같은 입력이면 늘 같은 결과가 나온다.

## 시험

```bash
npm test
```

규칙 380가지쯤을 확인하고, 언덕 마을 보통맛에서 576가지 조합을 혼자와 둘이서 봇으로 끝까지 배달해 본다(5분쯤).
다른 동네와 난이도는 이렇게 고른다. 전부 돌리면 한두 시간 걸린다.

```bash
node tools/test-delivery.mjs 1,2 6 map=hill,snow,neon,canyon diff=0,1,2,3
```

카메라를 고쳤으면 물건이 몸과 앞길을 얼마나 가리는지 잰다(1분쯤).

```bash
node tools/probe-camera.mjs 1,2
```

카메라의 의도를 고쳤으면 화면이 사람보다 몇 초 먼저 모퉁이를 보는지, 앞길이 얼마나 더 보이는지, 너무 돌지는 않는지 잰다.

```bash
node tools/probe-intent.mjs 1,2
```

범인 규칙을 고쳤으면 서툰 사람을 흉내 내 일부러 망하게 하고, 실제로 떠민 것과 영수증 글을 견준다(1분쯤). `V=2`면 판마다 보여 준다.

```bash
node tools/probe-culprit.mjs 1,2 diff=1,2
```

깎이는 양을 고쳤으면 길 곳곳에서 아무 쪽으로나 걸어 보고, 스침·박음·찧음마다 얼마나 깎이는지 잰다(1분쯤).

```bash
node tools/probe-bump.mjs 1 diff=2
```

지형이나 절벽 그림을 고쳤으면 "안 보이는 벽"이 생겼는지 잰다(동네마다 10초쯤).

```bash
node tools/probe-ghost.mjs map=canyon
```

## 라이선스

three.js(MIT)와 Rapier(Apache-2.0)는 `vendor/LICENSES.txt`, 글꼴 Black Han Sans·Do Hyeon·Galmuri11(OFL 1.1)은
`assets/fonts/OFL.txt` 에 원문이 있다. 모양·무늬·음악은 전부 코드로 만들었다.
