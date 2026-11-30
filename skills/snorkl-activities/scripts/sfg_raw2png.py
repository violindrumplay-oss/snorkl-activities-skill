#!/usr/bin/env python3
"""수능 도형 생성기에서 받은 글(<root>/_raw/<ID>.txt) → <root>/svg/<ID>.svg, <root>/png/<ID>.png

사용: python3 sfg_raw2png.py --root figspec [--fit 1480x900] [--chrome 경로] [ID ...]
  ID를 빼면 _raw의 전부. 사용법 전체는 references/figure-generator.md 3절.
- headless 크롬 + KaTeX 글꼴(cdnjs)로 2배 해상도로 그리고, 흰 여백을 잘라 낸다(사방 24px 남김).
- 그림이 --fit 칸보다 커서 줄어들 그림이면 점 이름·길이 글자만 최대 1.5배 키운다.
  배율은 <root>/label_scale.json에 고정한다(다시 돌려도 같은 결과). 배율을 다시 정하려면 그 항목을 지운다.
- 이 스크립트는 받은 SVG(그림 데이터)만 그린다. 사이트 코드는 실행하지 않는다.
"""
import sys, re, os, subprocess, glob, json, argparse

ap = argparse.ArgumentParser()
ap.add_argument('--root', default='figspec')
ap.add_argument('--fit', default='1480x900', help='그림이 들어갈 칸(가로x세로 px). 이보다 큰 그림은 글자를 키움')
ap.add_argument('--chrome', default=None, help='headless 크롬 실행 파일')
ap.add_argument('ids', nargs='*')
A = ap.parse_args()
ROOT = os.path.abspath(A.root)
RAW, SVG, PNG = (os.path.join(ROOT, x) for x in ('_raw', 'svg', 'png'))
for p in (SVG, PNG): os.makedirs(p, exist_ok=True)
FW, FH = (int(x) for x in A.fit.split('x'))

def find_chrome():
    if A.chrome: return A.chrome
    c = glob.glob(os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell'))
    for name in ('chrome-headless-shell', 'chromium', 'chromium-browser', 'google-chrome'):
        for d in os.environ.get('PATH', '').split(os.pathsep):
            if os.path.exists(os.path.join(d, name)): c.append(os.path.join(d, name))
    if not c: raise SystemExit('headless 크롬을 찾지 못함 — --chrome으로 지정')
    return c[0]
CHROME = find_chrome()
KATEX = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css'

def svg_of(fid):
    t = open(os.path.join(RAW, fid + '.txt'), encoding='utf-8').read()
    m = re.search(r'FIGSTART (\S+)\|(.*?)FIGEND', t, re.S)
    if not m: raise SystemExit(f'{fid}: FIGSTART…FIGEND 없음')
    s = re.sub(r'\s*\n\s*', ' ', m.group(2).replace('‹', '<'))
    return s.replace('font-family="N"', 'font-family="KaTeX_Main, Times New Roman, serif"').replace('font-family="M"', 'font-family="KaTeX_Math, Times New Roman, serif"')

def render(fid, s, f=1.0):
    open(os.path.join(SVG, fid + '.svg'), 'w', encoding='utf-8').write(s)
    w = int(re.search(r'width="(\d+)', s).group(1)); h = int(re.search(r'height="(\d+)', s).group(1))
    page = f'''<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="{KATEX}">
<style>html,body{{margin:0;background:#fff}}</style>
<span class="katex" style="position:absolute;opacity:0"><span class="mathnormal">x</span>1</span>
<div style="zoom:2">{s}</div>
<script>
const F = {f};
if (F !== 1) document.querySelectorAll('svg g').forEach(g => {{
  if (!g.querySelector(':scope > text')) return;
  const b = g.getBBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  g.setAttribute('transform', `${{g.getAttribute('transform') || ''}} translate(${{cx}} ${{cy}}) scale(${{F}}) translate(${{-cx}} ${{-cy}})`);
}});
</script>'''
    tmp = os.path.join(PNG, '_' + fid + '.html'); open(tmp, 'w', encoding='utf-8').write(page)
    out = os.path.join(PNG, fid + '.png')
    subprocess.run([CHROME, '--headless', '--disable-gpu', '--hide-scrollbars', f'--window-size={w*2},{h*2}',
                    '--virtual-time-budget=8000', f'--screenshot={out}', 'file://' + tmp], capture_output=True, timeout=90)
    os.remove(tmp)
    try:
        from PIL import Image, ImageChops
        im = Image.open(out).convert('RGB')
        bb = ImageChops.difference(im, Image.new('RGB', im.size, (255, 255, 255))).getbbox()
        if bb:
            m = 24; im.crop((max(0, bb[0]-m), max(0, bb[1]-m), min(im.width, bb[2]+m), min(im.height, bb[3]+m))).save(out)
    except ImportError:
        print('(PIL 없음 — 여백을 자르지 않음, 글자 배율 자동 계산도 안 됨)')
    return out

def scale_for(fid):
    try:
        from PIL import Image
        p = os.path.join(PNG, fid + '.png')
        if not os.path.exists(p): render(fid, svg_of(fid), 1.0)
        w, h = Image.open(p).size
        k = min(1, FW / w, FH / h)
        return round(min(1.5, max(1.0, 1 / k)), 2)
    except ImportError:
        return 1.0

ids = A.ids or [os.path.splitext(os.path.basename(p))[0] for p in sorted(glob.glob(os.path.join(RAW, '*.txt')))]
SC = os.path.join(ROOT, 'label_scale.json')
sc = json.load(open(SC)) if os.path.exists(SC) else {}
for fid in ids:
    if fid not in sc: sc[fid] = scale_for(fid)
    print(fid, sc[fid], render(fid, svg_of(fid), sc[fid]))
json.dump(sc, open(SC, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
