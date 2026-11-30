// 스노클 학습지 이미지 그리기 라이브러리 (브라우저 캔버스)
// 문항 하나를 가로 1600px PNG 한 장으로 그려 질문 화이트보드에 붙인다. 과목에 상관없이 쓸 수 있고,
// 수학 표기(분수·연립방정식·기울임꼴 문자·닮음 기호)와 도형 도우미가 들어 있다.
//
// 쓰는 법: drawSheet({tag, hint, figure, lines}) → canvas
//   tag    : 위쪽 작은 파란 글자(예: '연습 · 1')
//   hint   : 회색 안내 한 줄. 생략하면 HINT, null이면 안 씀
//   figure : FIGS에 등록한 그림 이름(선택)
//   lines  : 줄 배열. 문자열 = 한 줄, '' = 빈 줄(의미 단위 사이 띄우기)
//            {frac:[분자,분모]} 분수, {sys:[식1,식2]} 연립방정식(중괄호), {math:'...'} 로마자 소문자 기울임꼴
//            한 줄에 여러 토큰은 배열로: [{frac:['6','36']}, '을']
// 새 그림은 FIGS에 {h, draw(g, W, y0, h)}로 등록한다(h = 그림 높이 px).
// 글꼴: 한글은 Malgun Gothic / Apple SD Gothic Neo / Noto Sans KR 중 있는 것. 다른 언어면 SHEET_FONT를 바꾼다.

const SHEET_FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const SHEET_MATH = '"Times New Roman","Noto Serif KR",serif';
const HINT = '모르면 빈칸보다 생각한 것을 적어 주세요.';

function drawSheet(sheet, opts = {}) {
  const W = 1600, PAD = 60, S = 64;           // 지문 글자 크기
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const body = `bold ${S}px ${SHEET_FONT}`;

  // 줄을 토큰 배열로 정규화
  const rows = sheet.lines.map(l => (l === '' ? { gap: true } : (l && l.sys) ? { sys: l.sys } : { toks: Array.isArray(l) ? l : [l] }));
  const rowH = r => r.gap ? S * 0.55 : r.sys ? S * 3.2 : r.toks.some(t => t.frac) ? S * 2.6 : S * 1.5;

  const figH = (sheet.figure && FIGS[sheet.figure]) ? FIGS[sheet.figure].h : 0;
  let H = 160 + (sheet.hint === null ? -55 : 0) + rows.reduce((a, r) => a + rowH(r), 0) + figH + 70;
  c.width = W; c.height = Math.round(H);

  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#1f3b8f'; g.font = `bold 34px ${SHEET_FONT}`; g.fillText(sheet.tag, PAD, 70);
  let y = 70;
  if (sheet.hint !== null) { g.fillStyle = '#6b7280'; g.font = `30px ${SHEET_FONT}`; g.fillText(sheet.hint || HINT, PAD, 125); y = 125; }
  y += 40;

  g.fillStyle = '#111';
  for (const r of rows) {
    const h = rowH(r);
    if (r.gap) { y += h; continue; }
    if (r.sys) { drawSystem(g, r.sys, PAD, y, S); y += h; continue; }
    const base = y + h * 0.72;
    let x = PAD;
    for (const t of r.toks) x = drawTok(g, t, x, base, S);
    y += h;
  }
  if (sheet.figure && FIGS[sheet.figure]) FIGS[sheet.figure].draw(g, W, y + 10, figH);

  // 테두리는 두르지 않는다 — 화이트보드 전체가 학생 공간인데 테두리가 쓰는 자리를 막는 느낌을 준다(11/17 사용자)
  return c;
}

function drawTok(g, t, x, base, S) {
  if (typeof t === 'string' && t.includes('∽')) {
    // 글꼴의 ∽ 글자는 물결표처럼 낮고 작게 나와서 닮음 기호를 직접 그린다
    t.split('∽').forEach((part, i) => {
      if (i > 0) x = drawSimilarSign(g, x, base, S);
      if (part) x = drawTok(g, part, x, base, S);
    });
    return x;
  }
  if (typeof t === 'string') { g.font = `bold ${S}px ${SHEET_FONT}`; g.fillText(t, x, base); return x + g.measureText(t).width; }
  if (t.math) return drawMath(g, t.math, x, base, S);
  if (t.frac) {
    const fs = S * 0.95, [n, d] = t.frac;
    g.font = `bold ${fs}px ${SHEET_FONT}`;
    const w = Math.max(g.measureText(n).width, g.measureText(d).width) + S * 0.3;
    const bar = base - S * 0.36;
    g.fillText(n, x + (w - g.measureText(n).width) / 2, bar - S * 0.18);
    g.fillText(d, x + (w - g.measureText(d).width) / 2, bar + S * 0.18 + fs * 0.74);
    g.fillRect(x, bar - 2.5, w, 5);
    return x + w + S * 0.12;
  }
  return x;
}

// x, y만 기울임꼴(세리프), 나머지는 굵은 고딕
// 닮음 기호 ∽: 글꼴(특히 Malgun Gothic)의 ∽는 물결표처럼 낮고 작게 나와 직접 그린다
function drawSimilarSign(g, x, base, S) {
  // S를 옆으로 뉘인 모양: 왼쪽 고리(반시계)와 오른쪽 고리(시계)가 가운데에서 이어짐
  const r = S * 0.17, cy = base - S * 0.35, cx = x + S * 0.12 + 2 * r, d = Math.PI / 180;
  g.save(); g.strokeStyle = '#111'; g.lineWidth = S * 0.075; g.lineCap = 'round';
  g.beginPath();
  // 고리 끝을 위·아래로 열어 갈고리처럼(닫으면 ∞처럼 보임)
  g.arc(cx - r, cy, r, -100 * d, 0, true);
  g.arc(cx + r, cy, r, 180 * d, 80 * d, false);
  g.stroke(); g.restore();
  return cx + 2 * r + S * 0.12;
}

function drawMath(g, s, x, base, S) {
  for (const part of s.split(/([a-z])/)) {
    if (!part) continue;
    if (/^[a-z]$/.test(part)) { g.font = `italic ${S * 1.08}px ${SHEET_MATH}`; g.fillText(part, x, base); x += g.measureText(part).width + 4; }
    else { g.font = `bold ${S}px ${SHEET_FONT}`; g.fillText(part, x, base); x += g.measureText(part).width; }
  }
  return x;
}

function drawSystem(g, eqs, x, y, S) {
  const top = y + S * 0.25, bot = y + S * 2.95, mid = (top + bot) / 2, bx = x + 26;
  g.save(); g.strokeStyle = '#111'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(bx + 18, top); g.quadraticCurveTo(bx, top, bx, top + 22);
  g.lineTo(bx, mid - 22); g.quadraticCurveTo(bx, mid, bx - 16, mid);
  g.quadraticCurveTo(bx, mid, bx, mid + 22);
  g.lineTo(bx, bot - 22); g.quadraticCurveTo(bx, bot, bx + 18, bot);
  g.stroke(); g.restore();
  drawMath(g, eqs[0], x + 70, y + S * 1.2, S);
  drawMath(g, eqs[1], x + 70, y + S * 2.6, S);
}

// ---- 도형 도우미 ----
const INK = '#1f3b8f', RED = '#b42318', GRID = '#d9dee8';

// ---- 기하 도우미 ----
const v = (x, y) => [x, y];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const mul = (p, k) => [p[0] * k, p[1] * k];
const len = p => Math.hypot(p[0], p[1]);
const unit = p => mul(p, 1 / len(p));
const cen = pts => mul(pts.reduce(add, [0, 0]), 1 / pts.length);
// 기준 도형(원점 기준)을 돌리고 키워 (cx, cy)로 옮김
const place = (pts, cx, cy, ang, sc) => pts.map(([x, y]) => {
  const a = ang * Math.PI / 180;
  return [cx + (x * Math.cos(a) - y * Math.sin(a)) * sc, cy + (x * Math.sin(a) + y * Math.cos(a)) * sc];
});
// 도형을 상자 가운데에 놓도록 옮김
const centerAt = (pts, cx, cy) => { const c = cen(pts); return pts.map(p => add(sub(p, c), [cx, cy])); };

function label(g, text, p, opt = {}) {
  g.save(); g.fillStyle = opt.color || '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = opt.italic ? `italic ${opt.size || 54}px ${SHEET_MATH}` : `bold ${opt.size || 50}px ${SHEET_FONT}`;
  g.fillText(text, p[0], p[1]); g.restore();
}

// 다각형. names: 꼭짓점 이름, sides: {i: 글자} (꼭짓점 i → i+1 변), marks: {i: 'arc1'|'arc2'|'right'}, angles: {i: '50°'}
function poly(g, pts, o = {}) {
  const c = cen(pts), n = pts.length;
  g.save(); g.lineWidth = o.lw || 5; g.strokeStyle = o.color || INK; g.lineJoin = 'round';
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.stroke(); g.restore();
  (o.names || []).forEach((nm, i) => nm && label(g, nm, add(pts[i], mul(unit(sub(pts[i], c)), 44))));
  for (const [i, t] of Object.entries(o.sides || {})) {
    const p = pts[+i], q = pts[(+i + 1) % n], m = mul(add(p, q), 0.5);
    let nv = unit([-(q[1] - p[1]), q[0] - p[0]]); if (len(sub(add(m, nv), c)) < len(sub(m, c))) nv = mul(nv, -1);
    const style = typeof t === 'object' ? t : { text: t };
    label(g, style.text, add(m, mul(nv, style.off || 42)), { color: style.color || RED, italic: style.italic, size: style.size || 46 });
  }
  for (const [i, m] of Object.entries(o.marks || {})) angleMark(g, pts[(+i + n - 1) % n], pts[+i], pts[(+i + 1) % n], m);
  for (const [i, t] of Object.entries(o.angles || {})) {
    const V = pts[+i], a = unit(sub(pts[(+i + n - 1) % n], V)), b = unit(sub(pts[(+i + 1) % n], V));
    label(g, t, add(V, mul(unit(add(a, b)), 78)), { color: RED, size: 40 });
  }
}

function angleMark(g, U, V, W, kind) {
  const a = unit(sub(U, V)), b = unit(sub(W, V));
  g.save(); g.strokeStyle = '#111'; g.lineWidth = 3.5;
  if (kind === 'right') {
    const s = 26; g.beginPath(); g.moveTo(...add(V, mul(a, s))); g.lineTo(...add(add(V, mul(a, s)), mul(b, s))); g.lineTo(...add(V, mul(b, s))); g.stroke();
  } else {
    let s = Math.atan2(a[1], a[0]), e = Math.atan2(b[1], b[0]);
    let d = e - s; while (d < 0) d += 2 * Math.PI; if (d > Math.PI) { [s, e] = [e, s]; d = 2 * Math.PI - d; }
    const radii = kind === 'arc2' ? [30, 40] : [34];
    for (const r of radii) { g.beginPath(); g.arc(V[0], V[1], r, s, s + d); g.stroke(); }
  }
  g.restore();
}

// 바깥쪽으로 정사각형(변 p→q 위). text는 가운데 글자
function squareOn(g, p, q, inside, text) {
  let nv = [-(q[1] - p[1]), q[0] - p[0]];
  if (len(sub(add(mul(add(p, q), 0.5), mul(unit(nv), 10)), inside)) < len(sub(mul(add(p, q), 0.5), inside))) nv = mul(nv, -1);
  const pts = [p, q, add(q, nv), add(p, nv)];
  g.save(); g.fillStyle = '#eef2fb'; g.beginPath(); pts.forEach((t, i) => i ? g.lineTo(...t) : g.moveTo(...t)); g.closePath(); g.fill(); g.restore();
  poly(g, pts, { lw: 4 });
  label(g, text, cen(pts), { size: 52 });
}

// 세 변의 길이가 모두 다르고 세 각도 모두 다른 기준 삼각형
const TRI = [[-100, -150], [-160, 110], [200, 110]];

// 직각삼각형: 직각 꼭짓점 R, 두 변 방향 각도 th(도), 길이 p, q
function rightTri(R, th, p, q) {
  const a = th * Math.PI / 180, b = a + Math.PI / 2;
  return [add(R, [p * Math.cos(a), p * Math.sin(a)]), R, add(R, [q * Math.cos(b), q * Math.sin(b)])];
}

// 모눈(한 칸 cell px). 상자 (x0, y0)–(x1, y1)
function grid(g, x0, y0, x1, y1, cell) {
  g.save(); g.strokeStyle = GRID; g.lineWidth = 2;
  for (let x = x0; x <= x1 + 0.1; x += cell) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
  for (let y = y0; y <= y1 + 0.1; y += cell) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
  g.restore();
}

// 그림 등록 예시
const FIGS = {
  // 직각삼각형 하나: 꼭짓점 이름, 직각 표시, 두 변의 길이
  rightTriangle: { h: 520, draw(g, W, y0, h) {
    const t = centerAt(rightTri([0, 0], -90, 300, 400), W / 2, y0 + h / 2);   // A, B(직각), C
    // 세로 변 옆에 가로로 긴 글자를 쓰면 off를 늘려 선과 안 겹치게 한다
    poly(g, t, { names: ['A', 'B', 'C'], sides: { 0: { text: '6cm', off: 80 }, 1: '8cm' }, marks: { 1: 'right' } });
  } },
  // 모눈 위 직사각형(가로 4칸, 세로 2칸)
  gridRect: { h: 420, draw(g, W, y0, h) {
    const c = 60, x0 = W / 2 - 4 * c, y1 = y0 + 40;
    grid(g, x0 - c, y1, x0 + 5 * c, y1 + 4 * c, c);   // 모눈선이 사각형 변과 겹치게 같은 기준점
    poly(g, [[x0, y1 + c], [x0 + 4 * c, y1 + c], [x0 + 4 * c, y1 + 3 * c], [x0, y1 + 3 * c]], {});
  } },
};

// 학습지 정의 예시. 지문은 의미 단위로 끊고(대상 / 조건 / 묻는 말) 사이에 빈 줄을 둔다.
const EXAMPLE_SHEETS = [
  { id: 'warmup', tag: '연습', hint: null, lines: [
    '펜으로 써 보는 연습이에요.', '', '요즘 좋아하는 것 하나를 써 보세요.', '', '다 쓰면 [제출]을 눌러요.'] },
  { id: 'ex1', tag: '연습 · 1', figure: 'rightTriangle', lines: [
    '그림의 직각삼각형 ABC에서', '', '빗변 AC의 길이를 구하고,', '어떻게 구했는지 쓰세요.'] },
  // 한 장에 한 문제: 분수와 연립방정식은 따로
  { id: 'ex2', tag: '연습 · 2', hint: null, lines: [
    [{ frac: ['6', '36'] }, '을'], '가장 간단한 분수로 나타내세요.'] },
  { id: 'ex4', tag: '연습 · 4', hint: null, figure: 'gridRect', lines: [
    '모눈 한 칸의 한 변의 길이가 1cm일 때,', '', '그림의 직사각형의 넓이를 구하세요.'] },
  { id: 'ex3', tag: '연습 · 3', hint: null, lines: [
    '연립방정식', { sys: ['x + y = 5', 'x − y = 1'] }, '을 푸세요.'] },
];
