// 수능 도형 생성기(https://suneung-figure-generator.pages.dev/) 탭에서 javascript_tool로 실행하는 조각.
// 사용법: references/figure-generator.md 3절. 이 내용을 한 번 실행하면 window.__fig가 정의된다.
//   JSON.stringify(await __fig('<ID>', <명세 객체>))  → {status, warn, len, vb}
//   그다음 get_page_text → "FIGSTART <ID>|<압축 SVG(‹ = <)>FIGEND" 줄을 _raw/<ID>.txt에 그대로 저장
//   → python3 sfg_raw2png.py --root <figspec 폴더> <ID>
// 사이트 코드는 사용자의 브라우저 안에서만 돈다. 이 컴퓨터에서 사이트 코드를 받아 실행하지 않는다.
window.__fig = async function (id, spec) {
  const tabBtn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '수동 입력');
  tabBtn && tabBtn.click();
  const ta = document.getElementById('manualSpec');
  ta.value = JSON.stringify(spec); ta.dispatchEvent(new Event('input', { bubbles: true }));
  document.getElementById('manualDrawBtn').click();
  await new Promise(r => setTimeout(r, 1500));
  const st = (document.querySelector('.ai-status') || {}).textContent || '';
  const warn = (document.querySelector('.warnings') || {}).textContent || '';
  const s = [...document.querySelectorAll('svg')].filter(s => s.querySelector('g.labels')).sort((a, b) => b.outerHTML.length - a.outerHTML.length)[0];
  if (!s) return { status: st, warn, err: 'svg 없음' };
  const c = s.cloneNode(true);
  c.querySelectorAll('g.ui,g.facesel,defs').forEach(e => e.remove());
  c.querySelectorAll('g:empty').forEach(e => e.remove());
  c.querySelectorAll('*').forEach(e => {
    ['data-box', 'data-el', 'xml:space', 'stroke-linecap', 'stroke-linejoin', 'class', 'style'].forEach(a => e.removeAttribute(a));
    if (e.getAttribute('font-weight') === 'normal') e.removeAttribute('font-weight');
    if (e.getAttribute('font-style') === 'normal') e.removeAttribute('font-style');
    const f = e.getAttribute('font-family'); if (f) e.setAttribute('font-family', f.includes('Math') ? 'M' : (f.includes('KaTeX_Main') ? 'N' : f));
  });
  c.removeAttribute('font-family'); c.removeAttribute('style'); // '화면 맞춤' 상태면 최상위 svg에 transform:scale이 붙어 PNG가 깨짐
  // 점선 호(길이 표시)는 점이 촘촘하니 세 점에 하나만 남김(모양은 그대로)
  c.querySelectorAll('path').forEach(p => {
    const d = p.getAttribute('d') || ''; const pts = d.match(/[ML][^ML]+/g) || [];
    if (pts.length > 12 && !/Z/i.test(d)) p.setAttribute('d', pts.filter((x, i) => i === 0 || i === pts.length - 1 || i % 3 === 0).join('').replace(/\s+(?=[ML])/g, ''));
  });
  const t = c.outerHTML.replace(/(\d+\.\d)\d+/g, '$1');
  let a = document.getElementById('__out');
  if (!a) { a = document.createElement('article'); a.id = '__out'; a.style.display = 'none'; document.body.prepend(a); }
  a.textContent = 'FIGSTART ' + id + '|' + t.replace(/</g, '‹') + 'FIGEND';
  return { status: st.trim(), warn: warn.trim().slice(0, 300), len: t.length, vb: c.getAttribute('viewBox') };
};
