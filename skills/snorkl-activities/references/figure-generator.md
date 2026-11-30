# 도형 그림: 수능 도형 생성기 (https://suneung-figure-generator.pages.dev/)

교사가 만든 무료 웹사이트다. 도형 명세(JSON)를 넣으면 교과서·시험지 꼴의 도형 그림(SVG·PNG)을 그려 준다. 점 이름·길이 글자는 KaTeX 글꼴로 나온다. 스킬에 싣는 것은 제작자의 허락을 받았다.
캔버스 손그림보다 깔끔하고 정확하다. 숫자나 조건을 바꾼 문항도 같은 모양으로 다시 그릴 수 있다.

**언제 쓰나:** 삼각형·사각형·원·입체, 길이 표시, 직각·평행·같은 길이 표시가 있는 기하 그림. 수직선, 원판, 길 그림, 도형 위 점의 이동도 된다.
**쓰지 않는 것:** 달력·표·메뉴판·평면도처럼 도형이 아닌 그림. 이런 것은 캔버스 손그림(`scripts/sheet-draw.js` 등)이 낫다.

## 1. 지킬 것
- **사이트는 사용자의 브라우저(Claude in Chrome)에서만 쓴다.** 사이트 코드(JS)를 내려받아 이 컴퓨터에서 돌리지 않는다. 남의 코드를 실행하는 것이라 권한 검사가 막는다.
- **수동 입력만 쓴다.** 'AI 입력'과 'API 키 설정'은 건드리지 않는다. 명세는 Claude가 직접 쓴다.
- **명세 JSON을 문항마다 파일로 남긴다**(예: `figspec/<문항ID>.json`). 제작자 권고다. 선이나 길이 표시가 틀렸을 때 JSON만 고쳐 다시 그리면 된다. 그림 파일만 있으면 처음부터 다시 그려야 한다.

## 2. 명세 문법 요점
전체 설명서는 사이트의 `https://suneung-figure-generator.pages.dev/prompts/system.md`(약 12만 자)다. 통째로 읽지 말고, 받아 두고 필요한 요소만 찾아 읽는다.

```json
{"canvas":{"width":760},"elements":[
 {"type":"point","id":"A","at":[1.4,6.2]},{"type":"point","id":"B","at":[0,0]},{"type":"point","id":"C","at":[9,0]},
 {"type":"point","id":"D","construct":{"divide":["A","B",2,1]},"labelPos":"left"},
 {"type":"polygon","points":["A","B","C"]},{"type":"segment","from":"D","to":"E"},
 {"type":"dimension","from":"A","to":"B","label":"12\\,\\text{cm}","side":"right"},
 {"type":"dimension","from":"A","to":"D","label":"x\\,\\text{cm}","side":"left","labelOffset":[14,-2]}
]}
```
- **점:** `at`(좌표)로 찍거나 `construct`로 만든다. construct에는 `divide`(내분)·`extend`·`foot`(수선의 발)·`midpoint`·`intersect` 등이 있다. 이름 위치는 `labelPos`로 정한다.
- **도형:** `polygon`, `segment`(`arrow:"end"`), `circle`, `arc`가 있다. 입체는 `polyhedron`과 `cone`이고, 숨은 모서리는 자동으로 점선이 된다.
- **길이 표시 `dimension`:** `side`의 left·right는 from→to 방향 기준이다. 글자가 선이나 다른 글자와 겹치면 `labelOffset:[dx,dy]`로 비킨다. 글자는 KaTeX로 쓴다: `"12\\,\\text{cm}"`, `"x\\,\\text{cm}"`, `"48\\,\\text{cm}^2"`.
- **표시:** `rightAngle`, `angle`, `ticks`(같은 길이, 3개까지 — 더 필요하면 다른 기호와 섞는다), `label`(자유 글자, 예: "(1)"·"(가)").
- **평행 표시:** 짧은 segment에 화살촉을 붙여 흉내 낸다. from `{"divide":["D","E",47,53]}` → to `{"divide":["D","E",55,45]}`, `arrow:"end"`.
- **한 그림에 도형 둘((1)(2)):** 점 id는 `A2`처럼 달리 하고, 화면에는 `"label":"A"`로 같은 문자를 보이게 한다.
- **좌표는 주어진 길이로 계산해서 잡는다.** 문제의 조건(직각·평행·중점·닮음비)이 그림에서도 실제로 성립해야 한다. 정답이 드러나는 값이나 표시는 넣지 않는다. 그림을 정확히 그리면 답이 보이는 판별 문항은 그림을 뺀다.

## 3. 그리기 → 그림 파일 받기
사이트의 저장 메뉴(SVG·PNG·JSON, 2~4배 해상도)로 받으면 파일은 **사용자의 컴퓨터(브라우저 다운로드)**로 간다. 사용자가 직접 쓸 거라면 그것으로 충분하다.
Claude가 작업하는 컴퓨터에서 그림 파일이 필요하면(학습지에 합치기·검토 페이지 만들기 등) 아래 방법을 쓴다.

1. **탭 열기:** `tabs_create_mcp`로 내 탭을 열고 사이트로 간다. 여러 에이전트가 같은 크롬을 쓰면 각자 자기 탭만 쓴다.
2. **조각 정의:** `scripts/sfg_draw_snippet.js`를 javascript_tool로 한 번 실행해 `window.__fig`를 정의한다. 탭을 새로 열면 다시 정의한다.
3. **그리기:** `JSON.stringify(await __fig('<ID>', <명세 객체>))`를 실행한다. 결과는 `{status:"그렸어요 (요소 n개)", warn, len}`이다. warn이 있으면 읽고 명세를 고친다.
   - 이 조각은 수동 입력 칸에 명세를 넣고 [그리기]를 누른다. 그다음 SVG에서 화면 조작용 요소를 빼고 소수를 줄이고 점선 호의 점을 솎는다(약 7~9천 자). 결과는 숨긴 `<article>`에 넣는다.
4. **눈으로 확인:** screenshot·zoom으로 확대해 본다.
   - 글자끼리, 글자와 선이 겹치는지.
   - 길이 표시가 맞는 선분에 붙었는지(매칭).
   - 점선 호가 엉뚱한 데를 지나지 않는지.
   - 직각·평행 표시.
5. **받기:** `get_page_text`로 읽으면 `FIGSTART <ID>|…FIGEND` 한 줄이 나온다. javascript_tool 출력은 약 1.2천 자에서 잘리니 SVG는 꼭 get_page_text로 받는다. 그 줄을 고치지 말고 그대로 `figspec/_raw/<ID>.txt`에 저장한다.
6. **PNG 만들기:** `python3 scripts/sfg_raw2png.py --root figspec <ID>`를 실행한다. headless 크롬에 KaTeX 글꼴(cdnjs)을 붙여 2배로 그리고, 흰 여백을 자른다. 결과는 `figspec/png/<ID>.png`다.
   - `--fit 1480x900`(기본값)은 그림이 들어갈 칸의 크기다. 그림이 이보다 커서 줄어들면 점 이름·길이 글자만 최대 1.5배 키워 읽을 만하게 한다. 배율은 `figspec/label_scale.json`에 고정해, 다시 돌려도 같은 결과가 나온다.
   - headless 크롬이 없으면 `--chrome <경로>`로 지정한다(예: Playwright의 chrome-headless-shell).
7. **사이트 창:** 다 쓴 탭을 닫으려 하면 '저장하지 않은 변경' 확인 창이 뜰 수 있다. 그때는 사용자에게 닫아 달라고 한다.

## 4. 학습지·액티비티에 넣기
- **스노클 학습지:** 지문 아래에 PNG를 가운데 맞춰 놓는다. 지문 글자 64px 기준이면 그림 글자(2배 PNG에서 34px)는 절반쯤이다. 크롬북에서 작아 보이면 `--fit`을 줄이거나 명세의 `canvas.width`를 줄인다. 도형이 작아지는 만큼 글자가 상대적으로 커진다.
- **Amplify:** 보기만 하는 그림은 이미지로 넣는다(editor-automation.md의 이미지 업로드).
- **지문의 숫자:** 그림 글자가 KaTeX(Times 계열)이므로 지문의 숫자·식 기호도 Times New Roman으로 쓰면 그림과 어울린다.
