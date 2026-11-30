// 스노클 교사 편집기(teacher.snorkl.app) 자동화 도우미. javascript 도구로 편집 페이지에서 한 번 실행한다.
// 앱 안 이동(SPA)에서는 남고, navigate로 새로 열면 다시 실행해야 한다.
// 학습지 이미지는 sheet-draw.js의 drawSheet로 만든 canvas를 쓰거나, 아무 canvas나 넘기면 된다.
// 만들기 두 길: '질문 기반 생성'을 쓰는 __finishActivity(__go) / 생성 없이 직접 쓰는 __newActivity·__setupManual(__runNew).
// 학습 안내(수업 안내) 칸: __fillInstr, 또는 opts.instructions. 탭이 굳어 반쯤 만든 활동 마치기: __resumeNew.
// 숨김 탭에서도 멈추지 않게 __sleep은 Worker 타이머를 쓴다(맨 위 '숨김 탭 대책').
// 세트·폴더: __makeSet, __pickForSet, __addToFolder. 여러 활동 읽기·확인·덮어쓰기는 bulk-edit.js, 학급 화면 일은 class-helpers.js.
// 버튼·옵션 이름은 한국어 교사 화면 기준이다. 다른 언어 화면이면 LABELS를 그 화면의 글자로 바꾼다.

window.LABELS = {
  done: '수정 완료', generate: '질문 기반 생성', create: '생성', ok: '확인', more: '추가 설정',
  teacherOnly: '선생님만', instrBtn: '추가 안내 입력',   // instrBtn: 학습 안내(수업 안내) 칸을 여는 '+ 추가 안내 입력' 버튼 글자
  // "추가 설정"의 드롭다운을 지금 보이는 값으로 알아본다. 다른 언어 화면이면 그 화면의 값으로 바꾼다.
  feedbackRe: /사용 \(|사용 안함/,                        // 학생을 위한 AI 피드백
  langRe: /학생 기본 언어|Korean|English|Spanish|French|German|Japanese|Chinese|Vietnamese|Portuguese|Arabic/,   // AI 피드백 언어
};

// ── 숨김 탭 대책(2026-11 실측) ──
// 브라우저 창이 가려지거나 최소화되어 탭이 숨김(visibilityState 'hidden')이 되면 setTimeout이 1초~1분씩 늦어지고
// requestAnimationFrame이 멈춰 화이트보드가 그리기를 멈추고 '수정 완료'가 먹지 않았다.
// 그래서 __sleep은 Web Worker 타이머로 재고, 숨김일 때만 requestAnimationFrame을 Worker 타이머로 대신 돌린다. __visLog에 숨김 기록이 남는다.
window.__wk = window.__wk || (() => { try {
  const w = new Worker(URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data[0]),e.data[1])'], { type: 'text/javascript' })));
  const cbs = new Map(); let n = 0; w.onmessage = e => { const f = cbs.get(e.data); cbs.delete(e.data); if (f) f(); };
  return { w, cbs, add: (f, ms) => { const id = ++n; cbs.set(id, f); w.postMessage([id, ms]); return id; } };
} catch (e) { return null; } })();
window.__sleep = ms => new Promise(r => window.__wk ? __wk.add(r, ms) : setTimeout(r, ms));
if (!window.__rafPatched && window.__wk) { window.__rafPatched = true;
  const raf0 = window.requestAnimationFrame.bind(window), caf0 = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => document.visibilityState === 'hidden' ? -__wk.add(() => cb(performance.now()), 16) : raf0(cb);
  window.cancelAnimationFrame = id => id < 0 ? __wk.cbs.delete(-id) : caf0(id); }
window.__visLog = window.__visLog || []; if (!window.__visHooked) { window.__visHooked = true;
  document.addEventListener('visibilitychange', () => { __visLog.push([new Date().toTimeString().slice(0, 8), document.visibilityState]); if (__visLog.length > 200) __visLog.shift(); }); }
window.__vis = el => !!el && el.getBoundingClientRect().width > 0;   // position:fixed 창은 offsetParent가 null이라 크기로 판단한다
window.__btn = t => [...document.querySelectorAll('button')].filter(__vis).find(b => b.textContent.trim() === t);

// Radix 드롭다운 열기/고르기
window.__openCombo = async el => {
  el.scrollIntoView({ block: 'center' }); await __sleep(300);
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
    el.dispatchEvent(new PointerEvent(t, { bubbles: true, button: 0, pointerType: 'mouse' }));
  await __sleep(700);
};
window.__pickOpt = async t => {
  const o = [...document.querySelectorAll('[role=option]')].find(o => o.textContent.trim() === t);
  if (!o) return 'no ' + t; o.scrollIntoView({ block: 'center' }); o.click(); await __sleep(2000); return 'picked ' + t;
};

// 질문 화이트보드 편집 화면(.../prompt/edit)에서: 캔버스를 이미지로 붙여넣기. 화이트보드가 뜨고 6초쯤 기다린 뒤 부른다.
window.__pasteCanvas = async (canvas, name = 'sheet.png') => {
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  const dt = new DataTransfer(); dt.items.add(new File([blob], name, { type: 'image/png' }));
  document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  return canvas.width + 'x' + canvas.height;
};

// 붙여넣은 뒤 나머지 전부: 수정 완료 → 질문 기반 생성(과목·학년 칩) → 확인 → 채점 규칙 덧붙이기 → 추가 설정
// opts: { subject: '과목 칩 글자'(필수, 예: '수학'), grade: '학년 칩 글자'(필수, 예: '중학교'), lang: 'Korean',
//         feedback: null | '사용 (교사 검토 후 제공)' | '사용 (자동 제공)', teacherOnly: false }
// 과목·학년 칩을 못 누르면 AI가 과목을 멋대로 정하므로 둘 다 꼭 넘긴다.
window.__finishActivity = async function (rule, opts = {}) {
  const o = Object.assign({ subject: null, grade: null, lang: 'Korean', feedback: null, teacherOnly: false }, opts);
  if (!o.subject || !o.grade) return 'opts.subject, opts.grade를 정하세요';
  const Lb = window.LABELS;
  const done = __btn(Lb.done); if (!done) return 'no ' + Lb.done; done.click(); await __sleep(4000);
  let g = null; for (let k = 0; k < 10 && !g; k++) { g = [...document.querySelectorAll('button')].find(b => b.textContent.includes(Lb.generate)); if (!g) await __sleep(1000); }
  if (!g) return 'no ' + Lb.generate;
  g.click(); await __sleep(1500);
  // 다시 생성할 때 페이지에 같은 이름의 드롭다운이 있어서, 생성 창 안에서만 칩을 찾는다
  // 생성 창이 뜰 때까지 기다리고, 과목 칩이 든 창이 아니면 멈춘다(배경 드롭다운을 누르지 않게)
  let dlg = null;
  for (let k = 0; k < 10 && !dlg; k++) {
    dlg = [...document.querySelectorAll('[role=dialog]')].find(d => __vis(d) && [...d.querySelectorAll('button')].some(b => b.textContent.trim() === o.subject));
    if (!dlg) await __sleep(1000);
  }
  if (!dlg) return 'no generate dialog with chip ' + o.subject;
  const chip = t => [...dlg.querySelectorAll('button')].find(b => b.textContent.trim() === t);
  if (!chip(o.grade)) return 'no chip ' + o.grade;
  chip(o.subject).click(); await __sleep(300); chip(o.grade).click(); await __sleep(300);
  const cr = chip(Lb.create); if (!cr) return 'no ' + Lb.create; cr.click(); await __sleep(3000);
  for (let k = 0; k < 180 && !__btn(Lb.ok); k++) await __sleep(1000);   // 생성은 30~150초
  const ok = __btn(Lb.ok); if (!ok) return 'no ' + Lb.ok; ok.click(); await __sleep(2500);
  const ta = document.querySelector('textarea[name="expectedResponse"]');
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
  set.call(ta, ta.value.trimEnd() + '\n\n' + rule);
  ta.dispatchEvent(new Event('input', { bubbles: true })); ta.dispatchEvent(new Event('blur', { bubbles: true })); await __sleep(1500);
  const cbs = () => [...document.querySelectorAll('button[role=combobox]')];
  if (cbs().length < 7) { __btn(Lb.more).click(); await __sleep(1200); }
  if (o.feedback) { const fb = cbs().find(c => Lb.feedbackRe.test(c.textContent)); if (!fb) return 'no feedback combobox (LABELS.feedbackRe)'; if (fb.textContent.trim() !== o.feedback) { await __openCombo(fb); await __pickOpt(o.feedback); } }
  const lang = cbs().find(c => Lb.langRe.test(c.textContent));
  if (!lang) return 'no language combobox (LABELS.langRe)';
  if (!lang.textContent.includes(o.lang)) { await __openCombo(lang); await __pickOpt(o.lang); }
  if (o.teacherOnly) for (const k of [2, 1]) { const c = cbs()[cbs().length - k]; if (c.textContent.trim() !== Lb.teacherOnly) { await __openCombo(c); await __pickOpt(Lb.teacherOnly); } }
  await __sleep(2500);
  return 'OK ' + cbs().map(c => c.textContent.trim().slice(0, 12)).join(',');
};

// javascript 도구는 45초에 끊기므로 띄워 두고 나중에 window.__res를 읽는다
// 로컬 서버(127.0.0.1)의 PNG를 받아 붙여넣기. 서버는 CORS와 Access-Control-Allow-Private-Network 헤더를 단다.
window.__pasteUrl = async (url, name = 'q.png') => {
  const b = await (await fetch(url)).blob(); const dt = new DataTransfer(); dt.items.add(new File([b], name, { type: 'image/png' }));
  document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return b.size;
};

window.__go = (rule, opts) => { window.__res = 'running'; __finishActivity(rule, opts).then(x => window.__res = x).catch(e => window.__res = 'ERR ' + e); return 'started'; };

// ── 공통 작은 도구 ──
window.__waitFor = async (fn, ms = 15000) => { const t0 = Date.now(); let v; while (!(v = fn()) && Date.now() - t0 < ms) await __sleep(500); return v; };
window.__leaf = (re, root = document) => [...root.querySelectorAll('*')].filter(e => e.children.length === 0 && __vis(e) && re.test(e.textContent.trim()));
window.__click = el => { const t = el.closest('button,a,[role=button],[role=menuitem],[role=option],label,li') || el; t.click(); return t; };
window.__dlg = () => [...document.querySelectorAll('[role=dialog]')].find(__vis);
window.__setInput = (el, v) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(el, v);
  for (const t of ['input', 'change', 'blur']) el.dispatchEvent(new Event(t, { bubbles: true })); };
window.__cbs = () => [...document.querySelectorAll('button[role=combobox]')];
// combobox 하나를 원하는 값으로 맞춘다. find: 그 combobox를 고르는 함수. 이미 그 값이면 건드리지 않는다.
window.__setCombo = async (find, want) => {
  const c = __cbs().find(find); if (!c) return 'no combobox for ' + want;
  if (c.textContent.trim() === want) return 'already ' + want;
  await __openCombo(c); const r = await __pickOpt(want);
  if (r.startsWith('no')) { const opts = [...document.querySelectorAll('[role=option]')].filter(__vis).map(o => o.textContent.trim());
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await __sleep(500); return r + ' (options: ' + opts.join('/') + ')'; }
  return r;
};

// ── '질문 기반 생성' 없이 만들기(Set Up Manually, 2026-11 실측: 활동 하나에 약 40초) ──
// 내 자료실에서: 새 활동 → 제목 → '화이트보드만' → '질문 추가하기' → 이미지 붙이기 → __setupManual
// 돌려주는 값: { id, result }. result가 'OK '로 시작하지 않으면 멈추고 화면을 본다.
window.__newActivity = async (title, imageUrl, opts) => {
  if (!/\/library$/.test(location.pathname)) { const b = __leaf(/^내 자료실$/)[0]; if (!b) return 'no 내 자료실 link'; __click(b); await __sleep(2500); }
  const menuItem = () => [...document.querySelectorAll('[role=menuitem]')].find(e => __vis(e) && e.textContent.trim() === '활동');
  if (!menuItem()) { const nb = await __waitFor(() => document.getElementById('snorkl-create-new-library-item-button-id')); if (!nb) return 'no create button'; nb.click(); await __sleep(800); }
  const mi = await __waitFor(menuItem); if (!mi) return 'no menu 활동'; mi.click();
  const ti = await __waitFor(() => /prompt-activities\/.+\/edit/.test(location.pathname) && document.querySelector('input[name=title]')); if (!ti) return 'no title input';
  const id = location.pathname.split('/')[3];
  await __sleep(1000); __setInput(ti, title); await __sleep(800);
  // 카드는 글자로 찾는다. 좌표로 누르면 '화이트보드 녹화'가 눌린 일이 있다.
  const wb = await __waitFor(() => __leaf(/^화이트보드만$/)[0]); if (!wb) return { id, result: 'no 화이트보드만 card' }; __click(wb); await __sleep(1500);
  const qa = await __waitFor(() => [...document.querySelectorAll('button')].find(b => __vis(b) && b.textContent.trim().startsWith('질문 추가하기'))); if (!qa) return { id, result: 'no 질문 추가하기' };
  qa.click(); await __sleep(7000);                       // 화이트보드가 다 뜨기 전에 붙이면 빈 화이트보드로 저장된다
  const size = await __pasteUrl(imageUrl); await __sleep(2500);
  return { id, size, result: await __setupManual(opts) };
};
// 질문을 붙인 뒤: 수정 완료 → 'Set Up Manually' → 과목·학년 → 두 칸 → (학습 안내) → 추가 설정(피드백, 언어)
// opts: { subject:'수학', grade:'고등학교', description, expectedResponse, instructions?, feedback:'사용 (자동 제공)', lang:'Korean' }
// 학년 선택지: 초등 저학년 / 초등 고학년 / 중학교 / 고등학교 / 대학교. 기본값은 과목 '수학', 학년 '초등 고학년', 언어 '학생 기본 언어'.
// 'OK'가 나와도 언어가 저장되지 않은 일이 있었다(44개 중 1개). 다 만든 뒤 bulk-edit.js의 __verifyAll로 다시 불러와 combobox 7개를 꼭 본다.
window.__setupManual = async (opts = {}) => {
  const o = Object.assign({ feedback: '사용 (자동 제공)', lang: 'Korean' }, opts);
  if (!o.subject || !o.grade) return 'opts.subject, opts.grade를 정하세요';
  // 화이트보드를 벗어날 때까지 '수정 완료'를 4초마다 다시 누른다(최대 15번). 숨김 탭에서는 한 번에 먹지 않은 일이 있다.
  for (let i = 0; i < 15; i++) { const done = __btn(LABELS.done); if (!done) break; done.click(); await __sleep(4000); }
  if (__btn(LABELS.done)) return 'still in whiteboard after 15 clicks';
  // 새 활동의 'AI 피드백 설정' 아래에는 '질문 기반 생성' 버튼과 'Set Up Manually' 글자 링크만 있다(한국어 화면에서도 영어).
  if (!document.querySelector('textarea[name=expectedResponse]')) {
    const man = await __waitFor(() => __leaf(/^Set Up Manually$/)[0]); if (!man) return 'no Set Up Manually';
    man.scrollIntoView({ block: 'center' }); await __sleep(300); __click(man); await __sleep(1500);
  }
  if (!await __waitFor(() => document.querySelector('textarea[name=expectedResponse]'))) return 'no expectedResponse textarea';
  await __sleep(1000);
  const steps = [];
  steps.push(await __setCombo(c => c === __cbs()[1], o.subject));   // 둘째 combobox = 과목
  steps.push(await __setCombo(c => c === __cbs()[2], o.grade));     // 셋째 combobox = 학년
  steps.push(await __setFields({ description: o.description, expectedResponse: o.expectedResponse }));
  if (o.instructions) steps.push(await __fillInstr(o.instructions));
  if (__cbs().length < 7) { const m = __btn(LABELS.more); if (m) { m.click(); await __sleep(1200); } }
  steps.push(await __setCombo(c => LABELS.feedbackRe.test(c.textContent), o.feedback));
  steps.push(await __setCombo(c => LABELS.langRe.test(c.textContent), o.lang));
  await __sleep(2500);
  const cb = __cbs().map(c => c.textContent.trim());
  const ok = cb[1] === o.subject && cb[2] === o.grade && cb.includes(o.feedback) && cb.includes(o.lang) && (!o.instructions || steps.includes('instr filled'));
  return (ok ? 'OK ' : 'CHECK ') + cb.join(' | ') + ' :: ' + steps.join('; ');
};
// 학습 안내(수업 안내) 칸 채우기. 편집 화면의 '+ 추가 안내 입력'을 누르면 textarea[name=instructions](라벨 '수업 안내 (선택)')가 열린다.
// 일반 글 칸이라 링크 서식이 없다. URL은 글로 넣으면 학생 화면에서 저절로 링크(새 탭)가 된다.
window.__fillInstr = async v => {
  let ta = document.querySelector('textarea[name=instructions]');
  if (!ta) { const b = [...document.querySelectorAll('button')].filter(__vis).find(b => b.textContent.includes(LABELS.instrBtn)); if (!b) return 'no ' + LABELS.instrBtn + ' button';
    b.scrollIntoView({ block: 'center' }); await __sleep(300); b.click(); ta = await __waitFor(() => document.querySelector('textarea[name=instructions]'), 8000); }
  if (!ta) return 'no instructions textarea';
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
  ta.focus(); set.call(ta, v); for (const e of ['input', 'change', 'blur']) ta.dispatchEvent(new Event(e, { bubbles: true })); ta.blur();
  await __sleep(2500); return document.querySelector('textarea[name=instructions]').value === v ? 'instr filled' : 'instr mismatch';
};
// 여러 개: items = [{title, imageUrl, ...opts}] → 띄워 두고 window.__cur / window.__done을 읽는다(첫 실패에서 멈춘다)
// saveName을 주고 window.__BASE(local-server.mjs 주소)가 있으면 하나 끝날 때마다 결과를 POST /save/<saveName>.json에 저장한다.
// 탭이 굳어 손이 닿지 않아도 어디까지 만들었는지 파일에 남는다(굳은 탭 대처는 references/automation-pitfalls.md).
window.__runNew = async (items, saveName = null) => { window.__done = []; for (const it of items) { window.__cur = it.title; const t0 = Date.now();
  let stop = false;
  try { const r = await __newActivity(it.title, it.imageUrl, it); __done.push({ t: it.title, r, sec: Math.round((Date.now() - t0) / 1000) });
    stop = typeof r === 'string' || !String(r.result).startsWith('OK'); } catch (e) { __done.push({ t: it.title, r: 'ERR ' + e }); stop = true; }
  if (saveName && window.__BASE) await fetch(__BASE + 'save/' + saveName + '.json', { method: 'POST', body: JSON.stringify(__done).replace(/[\u0080-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) }).catch(() => {});
  if (stop) break; }
  window.__cur = 'finished'; };
// 탭이 굳은 뒤 이어 만들기: 반쯤 만든 활동(제목만 있거나 이름 없는 빈 새 활동)의 편집 화면을 열고 부른다. 새 활동을 또 만들지 않아 겹치지 않는다.
// 질문이 이미 붙어 있으면(질문 미리보기가 보이면) 그림은 다시 붙이지 않고 __setupManual만 부른다.
// (주의) __resumeNew는 손으로 한 순서를 함수로 묶은 것이고 이 함수 그대로는 아직 브라우저에서 돌려 보지 않았다. 처음 쓸 때 결과를 눈으로 확인한다.
window.__resumeNew = async (title, imageUrl, opts) => {
  const ti = document.querySelector('input[name=title]'); if (!ti) return 'no title input (활동 편집 화면에서 부른다)';
  const id = location.pathname.split('/')[3];
  if (ti.value !== title) { __setInput(ti, title); await __sleep(800); }
  // 답변 유형을 아직 안 골랐으면 카드를 누른다(이미 골랐으면 같은 글자가 combobox 안에 있으니 그것은 누르지 않는다)
  const wb = __leaf(/^화이트보드만$/).find(e => !e.closest('[role=combobox]')); if (wb) { __click(wb); await __sleep(1500); }
  const qa = [...document.querySelectorAll('button')].find(b => __vis(b) && b.textContent.trim().startsWith('질문 추가하기'));
  let size = 'kept';
  if (qa) { qa.click(); await __sleep(7000); size = await __pasteUrl(imageUrl); await __sleep(2500); }
  return { id, size, result: await __setupManual(opts) };
};

// ── 세트와 폴더 ──
// 세트의 "활동 추가" 창에서 제목을 순서대로 고르기(고른 순서 = 세트 순서).
// 창의 목록은 일부만 불러오므로 제목마다 창 위 검색칸에 넣고 고른다(검색해도 선택은 유지된다).
// 검색 결과가 늦게 오는 일이 있어(1.8초 고정 대기에서 7개 중 2개를 놓침) 그 제목이 보일 때까지 10초까지 기다린다.
// strip: 검색어에서 뺄 앞부분(예: /^\[[^\]]+\]\s*/ — 대괄호 코드가 검색을 방해할 때)
window.__pickForSet = async (titles, strip = null) => {
  const dlg = __dlg(); const inp = dlg && dlg.querySelector('input'); const miss = [];
  if (!inp) return { miss: titles, err: 'no search input in dialog' };
  for (const w of titles) {
    __setInput(inp, strip ? w.replace(strip, '') : w); await __sleep(1200);
    const e = await __waitFor(() => [...dlg.querySelectorAll('*')].find(e => e.children.length === 0 && __vis(e) && e.textContent.trim() === w), 10000);
    if (!e) { miss.push(w); continue; }
    e.scrollIntoView({ block: 'center' }); await __sleep(200); (e.closest('button,[role=button],li,label') || e.parentElement).click(); await __sleep(400);
  }
  __setInput(inp, ''); await __sleep(800);
  return { miss, sel: (dlg.innerText.match(/\d+\s*개?\s*선택됨|\d+ selected/) || ['?'])[0] };
};
// 세트 만들기: 새 항목 만들기 → 활동 세트 → 이름 → 만들기 → 내 자료실에서 추가 → 고르기 → 추가
// 돌려주는 값: { setId, added, miss, sel, short }. added가 고른 수와 같고 miss가 비었는지, 세트 화면의 순서를 꼭 본다.
// short: 추가된 수가 제목 수보다 적음. 검색 결과에 보였는데 눌림이 먹지 않아 첫 제목 하나가 빠진 일이 두 번 있었다(miss는 빈 채).
//   그때는 세트 화면의 "내 자료실에서 추가"로 빠진 제목만 다시 넣고(맨 뒤에 붙는다) 순서 변경 손잡이를 마우스로 끌어 제자리에 둔다.
window.__makeSet = async (name, titles, strip = null) => {
  if (!/\/library$/.test(location.pathname)) { __click(__leaf(/^내 자료실$/)[0]); await __sleep(3000); }
  document.getElementById('snorkl-create-new-library-item-button-id').click(); await __sleep(800);
  const mi = await __waitFor(() => [...document.querySelectorAll('[role=menuitem]')].find(e => __vis(e) && e.textContent.trim() === '활동 세트')); if (!mi) return 'no menu 활동 세트'; mi.click();
  if (!await __waitFor(() => __dlg() && __dlg().querySelector('input'))) return 'no set dialog';
  __setInput(__dlg().querySelector('input'), name); await __sleep(500);
  [...__dlg().querySelectorAll('button')].find(b => b.textContent.trim() === '만들기').click();
  if (!await __waitFor(() => /activity-sets\//.test(location.pathname))) return 'no set page';
  const setId = location.pathname.split('/').pop(); await __sleep(1500);
  const add = await __waitFor(() => [...document.querySelectorAll('button')].find(b => __vis(b) && b.textContent.trim() === '내 자료실에서 추가')); if (!add) return { setId, err: 'no add button' };
  add.click(); await __waitFor(() => __dlg() && __dlg().innerText.includes('활동 추가')); await __sleep(1500);
  const pick = await __pickForSet(titles, strip);
  [...__dlg().querySelectorAll('button')].find(b => b.textContent.trim() === '추가').click(); await __sleep(3000);
  const added = +(document.querySelector('main').innerText.match(/(\d+)개 추가됨/) || [])[1];
  return { setId, added, miss: pick.miss, sel: pick.sel, short: !(added >= titles.length) };
};
// 폴더에 넣기: 내 자료실 목록 체크박스(label '<이름> 선택') → 위 '추가' ▾ → 폴더에 추가 → 폴더 고르기 → 저장
// 폴더 고르기 창에는 다른 폴더도 다 나온다. 이름이 비슷한 폴더가 있으면 save:false로 저장 직전에 멈추고 스크린샷으로 본 뒤 '저장'을 누른다.
// 저장한 뒤에는 폴더 화면을 다시 불러와 세트 이름과 '활동 N개'를 읽어 확인한다(bulk-edit.js의 __readFolder. 폴더 화면은 처음에 20줄만 그린다).
window.__addToFolder = async (names, folder, { save = true } = {}) => {
  if (!/\/library$/.test(location.pathname)) { __click(__leaf(/^내 자료실$/)[0]); await __sleep(3000); }
  const miss = [];
  for (const n of names) { const cb = [...document.querySelectorAll('[role=checkbox],input[type=checkbox]')].find(c => (c.getAttribute('aria-label') || '') === n + ' 선택' || (c.closest('label')?.textContent || '').trim() === n + ' 선택');
    if (!cb) { miss.push(n); continue; } cb.click(); await __sleep(400); }
  if (miss.length) return { miss, err: 'checkbox not found; nothing saved' };
  const add = [...document.querySelectorAll('button')].find(b => __vis(b) && b.textContent.trim() === '추가'); if (!add) return 'no 추가 button';
  await __openCombo(add);
  const mi = await __waitFor(() => [...document.querySelectorAll('[role=menuitem]')].find(e => __vis(e) && e.textContent.trim() === '폴더에 추가')); if (!mi) return 'no menu 폴더에 추가';
  mi.click(); await __waitFor(() => __dlg() && __dlg().innerText.includes('폴더')); await __sleep(800);
  const d = __dlg(); const fe = [...d.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.trim() === folder); if (!fe) return 'no folder ' + folder;
  fe.scrollIntoView({ block: 'center' }); await __sleep(300); (fe.closest('button,[role=button],li,label') || fe.parentElement).click(); await __sleep(600);
  if (!save) return { miss, folder: 'picked; press 저장 after checking' };
  [...d.querySelectorAll('button')].find(b => b.textContent.trim() === '저장').click(); await __sleep(2500);
  return { miss, folder: 'saved' };
};

// 이미 만든 활동 고치기(활동 편집 화면 /library/prompt-activities/<id>/edit에서)
// 칸 읽기(백업용): { title, description, expectedResponse, instructions } — 학습 안내 칸이 닫혀 있으면 instructions는 ''
window.__readFields = () => ({
  title: document.querySelector('input[name=title]')?.value,
  description: document.querySelector('textarea[name=description]')?.value,
  expectedResponse: document.querySelector('textarea[name=expectedResponse]')?.value,
  instructions: document.querySelector('textarea[name=instructions]')?.value || '',
});
// 질문 화이트보드 열기. 열린 뒤 옛 이미지를 클릭하고 1초 기다렸다가 Backspace(바로 누르면 안 지워진다), 그다음 __pasteUrl
window.__openPrompt = async (label = '질문 수정하기') => {
  const b = [...document.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === label);
  if (!b) return 'no ' + label; b.click(); await __sleep(3500); return 'opened';
};
// 칸 채우기("수정 완료" 뒤 편집 화면에서). 넘긴 칸만 바꾼다(description, expectedResponse, instructions). 자동 저장되니 끝나고 새로고침해 __readFields로 확인한다.
window.__setFields = async (f = {}) => {
  if (f.instructions != null) { const r = await __fillInstr(f.instructions); if (r !== 'instr filled') return r; }
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
  for (const name of ['description', 'expectedResponse']) {
    if (f[name] == null) continue;
    const ta = document.querySelector(`textarea[name="${name}"]`); if (!ta) return 'no textarea ' + name;
    ta.focus(); set.call(ta, f[name]);
    for (const e of ['input', 'change', 'blur']) ta.dispatchEvent(new Event(e, { bubbles: true }));
    ta.blur(); await __sleep(2500);
  }
  return 'filled';
};
