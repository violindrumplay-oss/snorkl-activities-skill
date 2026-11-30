// 이미 만든 활동 여러 개를 한꺼번에 읽기·확인하기·글 바꾸기 (2026-11 실측: 300개 가까이 씀)
// 내 자료실 탭(앞에 둔다)에서 javascript 도구로 이 파일 전체를 실행한다. editor-helpers.js는 없어도 된다.
// 활동마다 편집 화면(/library/prompt-activities/<id>/edit)을 같은 출처 iframe으로 새로 연다(= 새로 불러오기).
// 그래서 지금 탭을 떠나지 않고, 주입한 함수와 진행 변수가 남는다. 하나에 약 8~10초.
//
// 결과는 페이지 변수에만 두지 말고 로컬 서버(local-server.mjs)의 POST /save로 파일에 남긴다.
// 크롬 연결이 바뀌면 그 탭에 다시 손이 닿지 않아, 페이지에만 있던 결과를 잃는다(실제로 있었다).
//
// 쓰는 법
//   window.__BASE = 'http://127.0.0.1:8765/'        // local-server.mjs 주소(저장할 때 쓴다)
//   __readAll([{title, id}…], 'backup/before')       // 읽기만. 진행 window.__bcur, 결과 window.__bres
//   __verifyAll([{title, id, description, expectedResponse, combos?}…], 'verify/after')   // 같은지 보기 + 미리보기 그림
//   __updateAll([{title, id, oldExpected, newExpected, description?}…], 'update/run1')    // 조건이 맞을 때만 바꾸기(정답/평가 기준)
//   __updateAll([{title, id, field: 'instructions', oldValue, newValue, description?}…], 'update/instr')   // 학습 안내 칸(또는 다른 칸)
//   __verifySets([{setId, name, titles}…], 'verify/sets')  // 세트 화면을 다시 불러와 이름·개수·순서 보기
//   __contactSheets(__vres, 'verify/after_sheets')          // __verifyAll 미리보기를 12개씩 모음 그림으로(눈으로 보기용)
//   await __readFolder(folderId, [세트 이름…], 'verify/folder')  // 폴더 화면을 끝까지 내려 세트 이름·'활동 N개' 읽기(missing·extra)
// javascript 도구는 45초에 끊긴다. 위 함수는 await하지 말고 띄워 둔 뒤 진행 변수를 40초 이하 간격으로 읽는다.

window.__sleep = window.__sleep || (ms => new Promise(r => setTimeout(r, ms)));
window.__waitFor = window.__waitFor || (async (fn, ms = 15000) => { const t0 = Date.now(); let v; while (!(v = fn()) && Date.now() - t0 < ms) await __sleep(500); return v; });

// 한글을 \uXXXX로 바꿔 ASCII로 보낸다. 받는 서버가 조각마다 글자로 바꾸는 구현이어도 64KB 경계에서 한글이 깨지지 않는다.
window.__ascii = o => JSON.stringify(o).replace(/[\u0080-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
window.__save = async (name, data) => { if (!window.__BASE) return 'no __BASE';
  const r = await fetch(__BASE + 'save/' + name + '.json', { method: 'POST', body: __ascii(data) }); return r.ok ? 'saved' : 'save failed ' + r.status; };

window.__frame = async id => {
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;left:0;top:0;width:1400px;height:900px;z-index:99999;background:#fff';
  fr.src = '/library/prompt-activities/' + id + '/edit'; document.body.appendChild(fr);
  const ta = await __waitFor(() => fr.contentDocument && fr.contentDocument.querySelector('textarea[name=expectedResponse]'), 30000);
  if (ta) await __sleep(2000);
  return { fr, ok: !!ta };
};
window.__fields = D => ({ title: D.querySelector('input[name=title]')?.value,
  description: D.querySelector('textarea[name=description]')?.value, expectedResponse: D.querySelector('textarea[name=expectedResponse]')?.value,
  instructions: D.querySelector('textarea[name=instructions]')?.value || '' });   // 학습 안내 칸은 비어 있으면 닫혀 있어 ''
window.__combos = async D => { const vis = el => !!el && el.getBoundingClientRect().width > 0;
  const cbs = () => [...D.querySelectorAll('button[role=combobox]')];
  if (cbs().length < 7) { const m = [...D.querySelectorAll('button')].filter(vis).find(b => b.textContent.trim() === '추가 설정'); if (m) { m.click(); await __sleep(1200); } }
  return cbs().map(c => c.textContent.trim()); };

// 읽기만 한다(백업용). 결과: [{title, id, t, description, expectedResponse, instructions, combos}]
window.__readAll = async (list, name) => { window.__bres = [];
  for (const { title, id } of list) { window.__bcur = title; const { fr, ok } = await __frame(id);
    try { if (!ok) { __bres.push({ title, id, err: 'no textarea' }); continue; } const D = fr.contentDocument; const f = __fields(D);
      __bres.push({ title, id, t: f.title, description: f.description, expectedResponse: f.expectedResponse, instructions: f.instructions, combos: await __combos(D) }); }
    catch (e) { __bres.push({ title, id, err: String(e) }); } finally { fr.remove(); } }
  window.__bsaved = name ? await __save(name, __bres) : 'not saved'; window.__bcur = 'finished'; };

// 넣은 값과 글자 단위로 같은지 보고, 질문 미리보기 그림을 작게 줄여 담는다(이미지는 canvas라 DOM으로 확인할 수 없다).
// combos를 주면 combobox 글자 배열과도 비교한다(예: ['화이트보드만', '수학', '중학교', '사용 (자동 제공)', 'Korean', '켜기', '켜기'] — 첫째는 앞부분만 본다).
window.__verifyAll = async (list, name, thumbWidth = 600) => { window.__vres = [];
  for (const it of list) { window.__vcur = it.title; const { fr, ok } = await __frame(it.id);
    try { if (!ok) { __vres.push({ title: it.title, id: it.id, err: 'no textarea' }); continue; }
      const D = fr.contentDocument, f = __fields(D), cb = await __combos(D);
      const r = { title: it.title, id: it.id, tOK: f.title === it.title };
      if (it.description != null) r.d = f.description === it.description;
      if (it.expectedResponse != null) r.e = f.expectedResponse === it.expectedResponse;
      if (it.instructions != null) r.i = f.instructions === it.instructions;   // 학습 안내가 없는 활동은 '' 로 넘긴다
      if (it.combos) { r.cbOK = it.combos.length === cb.length && it.combos.every((w, i) => i === 0 ? cb[0].startsWith(w) : cb[i] === w); if (!r.cbOK) r.cb = cb.join(' | '); }
      // 다시 불러온 편집 화면의 미리보기는 media.snorkl.app 그림 하나다. 다른 출처라 <img>를 canvas에 바로 그리면 더럽혀지니 fetch → createImageBitmap으로 그린다.
      // media.snorkl.app이 잠깐 'Failed to fetch'를 낸 적이 있다. 그때는 그 활동만 다시 확인한다.
      const vis = el => !!el && el.getBoundingClientRect().width > 0;
      const img = await __waitFor(() => [...D.querySelectorAll('img')].filter(i => vis(i) && /^(blob:|https:\/\/media\.snorkl\.app\/)/.test(i.src) && i.naturalWidth > 200)[0], 15000);
      if (img && thumbWidth) { const bm = await createImageBitmap(await (await fetch(img.src)).blob());
        const w = thumbWidth, h = Math.round(bm.height * w / bm.width), c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(bm, 0, 0, w, h); r.thumb = c.toDataURL('image/jpeg', 0.85); r.nat = bm.width + 'x' + bm.height; } else if (!img) r.thumb = null;
      __vres.push(r); }
    catch (e) { __vres.push({ title: it.title, id: it.id, err: String(e) }); } finally { fr.remove(); } }
  window.__vsaved = name ? await __save(name, __vres) : 'not saved'; window.__vcur = 'finished'; };

// 칸 하나만 바꾼다. 기본은 정답/평가 기준(expectedResponse: oldExpected → newExpected).
// 다른 칸은 field를 준다: { field: 'instructions', oldValue, newValue } (학습 안내), 'description'도 된다.
// (주의) field 모드(특히 빈 학습 안내 칸을 여는 부분)는 손으로 한 덮어쓰기를 함수로 옮긴 것이고 이 함수 그대로는 아직 브라우저에서 돌려 보지 않았다. 처음 쓸 때 다시 불러와 확인한다.
// 아래가 모두 맞을 때만 바꾸고, 아니면 그 자리에서 멈춘다.
//   - 제목이 같다  - description을 주었으면 지금 description이 그것과 같다(엉뚱한 활동 방지. field가 description이면 보지 않는다)
//   - 지금 그 칸이 옛 글과 같다(그사이 누가 손으로 고친 글을 덮지 않게). 이미 새 글이면 'already new'로 건너뛴다.
// 다른 칸·이미지·설정은 건드리지 않는다. 바꾸기 전에 __readAll로 백업하고, 바꾼 뒤 __readAll로 다시 읽어 새 글과 글자 단위로 대조한다.
// 학습 안내 칸은 비어 있으면 닫혀 있다. 옛 글이 ''이면 '+ 추가 안내 입력'을 눌러 연 뒤 넣는다.
// 배정된 사본(데모 학급의 체험 사본 포함)에는 반영되지 않는다. 고친 뒤 시험은 새 시험용 세트로 한다(SKILL.md 3절).
window.__updateAll = async (list, name) => { window.__ures = [];
  for (const it of list) { window.__ucur = it.title; let r; const { fr, ok } = await __frame(it.id);
    const field = it.field || 'expectedResponse';
    const oldV = it.oldValue ?? it.oldExpected, newV = it.newValue ?? it.newExpected;
    try { if (!ok) r = { r: 'no textarea' }; else {
      const W = fr.contentWindow, D = fr.contentDocument, f = __fields(D);
      if (f.title !== it.title) r = { r: 'TITLE MISMATCH ' + f.title };
      else if (field !== 'description' && it.description != null && f.description !== it.description) r = { r: 'DESC DIFFERS' };
      else if (f[field] === newV) r = { r: 'already new' };
      else if ((f[field] ?? '') !== (oldV ?? '')) r = { r: 'OLD ' + field + ' DIFFERS' };
      else {
        let el = D.querySelector(`textarea[name=${field}]`);
        if (!el && field === 'instructions') {
          const b = [...D.querySelectorAll('button')].find(b => b.getBoundingClientRect().width > 0 && b.textContent.includes('추가 안내 입력'));
          if (b) { b.click(); el = await __waitFor(() => D.querySelector('textarea[name=instructions]'), 8000); } }
        if (!el) r = { r: 'no textarea ' + field };
        else { const set = Object.getOwnPropertyDescriptor(W.HTMLTextAreaElement.prototype, 'value').set;   // iframe 쪽 prototype을 쓴다
          el.focus(); set.call(el, newV);
          for (const e of ['input', 'change', 'blur']) el.dispatchEvent(new W.Event(e, { bubbles: true })); el.blur();
          await __sleep(4000);                                   // 자동 저장을 기다린 뒤 iframe을 닫는다
          r = { r: 'OK', field, now: el.value === newV }; } } } }
    catch (e) { r = { r: 'ERR ' + e }; } finally { fr.remove(); }
    __ures.push({ title: it.title, id: it.id, ...r }); if (!['OK', 'already new'].includes(r.r)) break; }
  window.__usaved = name ? await __save(name, __ures) : 'not saved'; window.__ucur = 'finished'; };

// 세트 화면(/library/activity-sets/<setId>)을 iframe으로 다시 불러와 이름·개수·순서를 본다.
// 활동 행 버튼의 aria-label '<제목> 수정'으로 순서를 읽는다. list: [{setId, name, titles(바라는 순서)}]
window.__verifySets = async (list, name) => { window.__sres = [];
  for (const s of list) { window.__scur = s.name;
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:0;top:0;width:1400px;height:900px;z-index:99999;background:#fff';
    fr.src = '/library/activity-sets/' + s.setId; document.body.appendChild(fr);
    try { const D = () => fr.contentDocument;
      await __waitFor(() => D() && D().querySelectorAll('button[aria-label$=" 수정"]').length > 0, 20000); await __sleep(1500);
      const want = new Set(s.titles);
      // ' 수정'으로 끝나는 다른 버튼이 섞일 수 있어 바라는 제목만 골라 순서를 보고, 나머지는 extra로 돌려준다(세트에 엉뚱한 활동이 들어갔는지 사람이 본다)
      const all = [...D().querySelectorAll('button[aria-label$=" 수정"]')].map(b => b.getAttribute('aria-label').replace(/ 수정$/, ''));
      const got = all.filter(t => want.has(t)), extra = all.filter(t => !want.has(t));
      const vals = [...D().querySelectorAll('input,textarea')].map(e => e.value);
      const orderOK = JSON.stringify(got) === JSON.stringify(s.titles);
      __sres.push({ name: s.name, setId: s.setId, nameOK: vals.includes(s.name), n: got.length, orderOK, got: orderOK ? undefined : got, extra }); }
    catch (e) { __sres.push({ name: s.name, setId: s.setId, err: String(e) }); } finally { fr.remove(); } }
  window.__ssaved = name ? await __save(name, __sres) : 'not saved'; window.__scur = 'finished'; };

// 폴더 화면(/library/folders/<folderId>)을 iframe으로 다시 불러와 들어 있는 세트(또는 활동)와 '활동 N개'를 읽는다(2026-11 실측 꼴을 일반화).
// 폴더 화면은 처음에 20줄만 그린다 → 스크롤되는 칸을 모두 끝까지 내리기를 줄 수가 더 늘지 않을 때까지 되풀이한다.
// 한국어 화면의 세트 행은 '<이름>' 다음 줄에 '활동 N개'(영어 화면은 'N Activities'). 체크박스 이름표('<이름> 선택') 줄은 뺀다.
// names(바라는 이름 목록)를 주면 missing·extra를 돌려준다. 이 함수 꼴로는 브라우저에서 돌려 보지 않았으니 처음에는 lines를 눈으로 대조한다.
window.__readFolder = async (folderId, names = null, name = null, rounds = 10) => {
  const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:0;top:0;width:1400px;height:900px;z-index:99999;background:#fff';
  fr.src = '/library/folders/' + folderId; document.body.appendChild(fr);
  const isCount = l => /^활동\s*\d+\s*개$|^\d+\s+Activit(y|ies)$/.test(l);
  try { const D = () => fr.contentDocument;
    await __waitFor(() => D() && D().body && D().body.innerText.split('\n').some(l => isCount(l.trim())), 25000); await __sleep(2500);
    const lines = () => D().body.innerText.split('\n').map(l => l.trim()).filter(l => l && !/ 선택$/.test(l));
    let last = -1;
    for (let k = 0; k < rounds; k++) {
      for (const s of D().querySelectorAll('*')) if (s.scrollHeight > s.clientHeight + 20) s.scrollTop = s.scrollHeight;
      fr.contentWindow.scrollTo(0, 1e6); await __sleep(2000);
      const n = lines().filter(isCount).length; if (n === last) break; last = n; }
    const L = lines(), rows = [];
    for (let i = 0; i < L.length; i++) if (isCount(L[i])) {
      let j = i - 1; while (j >= 0 && j >= i - 6 && (isCount(L[j]) || (names && !names.includes(L[j])))) j--;
      rows.push({ name: j >= 0 && j >= i - 6 && !isCount(L[j]) ? L[j] : '?', count: +(L[i].match(/\d+/) || [])[0] }); }
    const got = rows.map(r => r.name);
    const res = { n: rows.length, rows, missing: names ? names.filter(x => !got.includes(x)) : undefined,
      extra: names ? got.filter(x => !names.includes(x)) : undefined, lines: L.filter(l => isCount(l) || got.includes(l)) };
    if (name && window.__BASE) await __save(name, res); window.__fres = res; return res; }
  catch (e) { return { err: String(e) }; } finally { fr.remove(); } };

// __verifyAll 결과의 미리보기(thumb)를 perSheet개씩 한 장에 모아 dataURL 배열로 만든다. 저장 파일을 node로 풀어 눈으로 본다.
// 그림 크기만으로는 빈 화이트보드를 가려내지 못한다(탭이 굳은 사이 그림 붙이기가 저장되지 않은 일이 있었다). 모음 그림을 꼭 눈으로 본다.
window.__contactSheets = async (vres, name, perSheet = 12) => { const sheets = [];
  for (let s = 0; s < vres.length; s += perSheet) { const part = vres.slice(s, s + perSheet); const COLS = 4, cw = 400, ch = 520;
    const c = document.createElement('canvas'); c.width = COLS * cw; c.height = Math.ceil(part.length / COLS) * ch;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < part.length; i++) { const r = part[i]; const x = (i % COLS) * cw, y = Math.floor(i / COLS) * ch;
      g.fillStyle = '#c00'; g.font = 'bold 20px sans-serif'; g.fillText((s + i + 1) + '. ' + (r.title || ''), x + 6, y + 22, cw - 12);
      if (r.thumb) { const im = new Image(); im.src = r.thumb; await im.decode(); const sc = Math.min((cw - 10) / im.width, (ch - 30) / im.height);
        g.drawImage(im, x + 5, y + 28, im.width * sc, im.height * sc); } else { g.fillText('그림 없음', x + 6, y + 60); }
      g.strokeStyle = '#999'; g.strokeRect(x, y, cw, ch); }
    sheets.push(c.toDataURL('image/jpeg', 0.9)); }
  if (name && window.__BASE) await __save(name, sheets); return sheets.length; };
'bulk-edit helpers loaded';
