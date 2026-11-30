// 학급 화면(teacher.snorkl.app/classes/<classId>) 도우미 (2026-11 실측)
// - 배정 목록은 '최근 답변' 순이고 처음에 20줄만 그린다. 안쪽 스크롤 칸(.snorkl-main-inner-scroll)을 끝까지 내리면 20줄씩 더 불러온다.
//   배정을 취소하면 그 줄은 사라지지만 다음 줄을 새로 불러오지 않는다. 남은 것이 안 보이면 다시 불러오거나 스크롤을 내린다.
// - 줄의 ⋯ 버튼은 <div role="button" aria-haspopup="menu" aria-label="<제목>의 추가 옵션">이다(<button>이 아니다).
//   메뉴: 수정 / 설정 수정 / 점수 내보내기 (CSV) / 배정 취소
// - get_my_context의 activeAssignmentCount는 세트 하나와 그 안의 활동을 각각 센다(세트 1 + 활동 n).
//
// ⚠ 배정 취소는 되돌릴 수 없다. 확인 창 글: "배정을 취소하면 이 활동이 수업에서 삭제됩니다. 학생들은 접근 권한을 잃고,
//   학생 답변도 Snorkl에서 더 이상 볼 수 없습니다. 다시 배정할 수 없습니다." 그래서 __unassign은
//   (1) 사용자가 그 목록을 보고 승인한 뒤에만 부르고, (2) 확인 창 제목이 '<제목>의 배정을 취소하시겠습니까?'와 똑같을 때만 누른다.
//   같은 제목의 배정이 둘 있으면 어느 것이 눌릴지 모르니, 먼저 get_class_assignments로 제목이 겹치지 않는지 본다.

window.__sleep = window.__sleep || (ms => new Promise(r => setTimeout(r, ms)));
// Radix 메뉴는 click 하나로는 안 열린다. pointer·mouse 이벤트를 차례로 보낸다.
window.__press = el => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
  el.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' })); };
window.__rowMenu = title => [...document.querySelectorAll('[role=button][aria-haspopup=menu]')].find(b => b.getAttribute('aria-label') === title + '의 추가 옵션');
window.__rowTitles = () => [...document.querySelectorAll('[role=button][aria-haspopup=menu]')].map(b => b.getAttribute('aria-label') || '')
  .filter(x => x.endsWith('의 추가 옵션')).map(x => x.slice(0, -'의 추가 옵션'.length));

// 안쪽 스크롤을 내리며 그 제목의 줄이 그려질 때까지 더 불러온다(최대 rounds번).
window.__loadRow = async (title, rounds = 25) => {
  const sc = document.querySelector('.snorkl-main-inner-scroll') || document.scrollingElement; let prev = -1;
  for (let i = 0; i < rounds && !__rowMenu(title); i++) { const n = __rowTitles().length; if (n === prev) break; prev = n; sc.scrollTop = sc.scrollHeight; await __sleep(2500); }
  return !!__rowMenu(title);
};

// 배정 하나 취소. 결과: 'OK' | 'NO ROW' | 'NO MENUITEM' | 'DIALOG MISMATCH: …'(취소를 눌러 닫음) | 'STILL THERE'
window.__unassign = async title => {
  if (!__rowMenu(title) && !await __loadRow(title)) return 'NO ROW';
  const btn = __rowMenu(title); btn.scrollIntoView({ block: 'center' }); await __sleep(400); __press(btn); await __sleep(800);
  const mi = [...document.querySelectorAll('[role=menuitem]')].find(m => m.innerText.trim() === '배정 취소');
  if (!mi) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'NO MENUITEM'; }
  __press(mi); await __sleep(900);
  const dlg = document.querySelector('[role=dialog]'); const h = dlg && dlg.querySelector('h1,h2,h3,[role=heading]');
  if (!h || h.innerText.trim() !== title + '의 배정을 취소하시겠습니까?') {
    const c = dlg && [...dlg.querySelectorAll('button')].find(b => b.innerText.trim() === '취소'); if (c) c.click();
    return 'DIALOG MISMATCH: ' + (h && h.innerText); }
  [...dlg.querySelectorAll('button')].find(b => b.innerText.trim() === '배정 취소').click(); await __sleep(2500);
  return __rowMenu(title) ? 'STILL THERE' : 'OK';
};
// 여러 개: 띄워 두고 window.__ccur / window.__cres를 읽는다. 첫 실패에서 멈춘다.
// 'NO ROW'가 나오면 페이지를 다시 불러오고(이 파일도 다시 실행) 남은 제목으로 다시 돌린다.
window.__unassignAll = async titles => { window.__cres = [];
  for (const t of titles) { window.__ccur = t; let r; try { r = await __unassign(t); } catch (e) { r = 'ERR ' + e; } __cres.push([t, r]); if (r !== 'OK') break; }
  window.__ccur = 'finished'; };
'class helpers loaded';
