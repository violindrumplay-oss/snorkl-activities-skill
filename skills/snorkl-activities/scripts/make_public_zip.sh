#!/bin/sh
# 공개 공유용 zip 만들기: local/(개인 맥락)을 빼고, local/private_patterns.txt의 말이 남아 있지 않은지 검사한다.
# 쓰는 법: sh scripts/make_public_zip.sh <출력.zip>   (출력은 스킬 폴더 밖이어야 함)
# 공개판에서 뺄 것: local/public_exclude.txt(파일), md의 <!-- public:omit --> 줄·<!-- public:omit-start/end --> 구간
# 종료: 0 = 만듦, 1 = 개인 흔적이 남아 있어 멈춤, 2 = 검사·압축 오류
set -eu
OUT="${1:?출력 zip 경로}"
case "$OUT" in /*) ;; *) OUT="$(pwd)/$OUT";; esac
case "$OUT" in *.zip) ;; *) echo "출력은 .zip 이어야 함" >&2; exit 2;; esac
SKILL_DIR="$(cd "$(dirname "$0")/.." && pwd)"
case "$OUT" in "$SKILL_DIR"/*) echo "출력 zip은 스킬 폴더 밖에 두어야 함(다음 번에 zip이 zip 안에 들어감)" >&2; exit 2;; esac
NAME="$(basename "$SKILL_DIR")"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT INT TERM
mkdir -p "$TMP/$NAME"
( cd "$SKILL_DIR" && find . -type f ! -path './local/*' ! -path '*/__pycache__/*' ! -name '*.pyc' ! -name '*.zip' -print ) | while IFS= read -r f; do
  mkdir -p "$TMP/$NAME/$(dirname "$f")"; cp "$SKILL_DIR/$f" "$TMP/$NAME/$f"
done
# local/public_exclude.txt에 적은 파일은 공개판에서 뺀다(한 줄에 경로 하나, # 주석)
EXC="$SKILL_DIR/local/public_exclude.txt"
if [ -f "$EXC" ]; then
  sed -e 's/\r$//' -e 's/[[:space:]]*$//' "$EXC" | grep -vE '^[[:space:]]*(#|$)' | while IFS= read -r f; do
    case "$f" in /*|*..*) echo "public_exclude.txt에는 스킬 폴더 안 상대 경로만: $f" >&2; exit 2;; esac
    f="${f#\?}"; rm -f "$TMP/$NAME/$f"; echo "뺌: $f"
  done
fi
# md 안의 공개판 제외 표시를 지운다: 줄 끝 <!-- public:omit --> 는 그 줄, <!-- public:omit-start --> ~ <!-- public:omit-end --> 는 구간 전체
python3 - "$TMP/$NAME" <<'PY' || exit 2
import os, re, sys
root = sys.argv[1]; bad = 0
for d, _, fs in os.walk(root):
    for fn in fs:
        if not fn.endswith('.md'): continue
        p = os.path.join(d, fn); t = open(p, encoding='utf-8').read()
        if 'public:omit' not in t: continue
        if t.count('<!-- public:omit-start -->') != t.count('<!-- public:omit-end -->'):
            print('omit-start/end 짝이 안 맞음:', p, file=sys.stderr); bad = 1; continue
        t = re.sub(r'<!-- public:omit-start -->.*?<!-- public:omit-end -->\n?', '', t, flags=re.S)
        t = '\n'.join(l for l in t.split('\n') if not l.rstrip().endswith('<!-- public:omit -->'))
        open(p, 'w', encoding='utf-8').write(t)
sys.exit(bad)
PY
# local/public_sed.txt의 sed 식(한 줄에 하나, # 주석)을 공개판의 모든 md에 적용한다(설명 줄처럼 표시를 달 수 없는 곳용)
SED="$SKILL_DIR/local/public_sed.txt"
if [ -f "$SED" ]; then
  sed -e 's/\r$//' "$SED" | grep -vE '^[[:space:]]*(#|$)' > "$TMP/sed.txt" || true
  if [ -s "$TMP/sed.txt" ]; then find "$TMP/$NAME" -name '*.md' -exec sed -i -f "$TMP/sed.txt" {} +; fi
fi
# 뺀 파일 이름이 공개판 어딘가에 남아 있으면 멈춘다
if [ -f "$EXC" ]; then
  # 앞에 ?를 붙인 줄은 가리키는 말이 남아 있어도 된다(본문에 '없으면 원본을 연다'처럼 적어 둔 경우)
  for f in $(sed -e 's/\r$//' "$EXC" | grep -vE '^[[:space:]]*(#|$|\?)'); do
    b="$(basename "$f")"
    if grep -rnF "$b" "$TMP/$NAME" > "$TMP/exc_hits.txt"; then echo "뺀 파일 $b 를 가리키는 말이 남아 있어 zip을 만들지 않음:"; cat "$TMP/exc_hits.txt"; exit 1; fi
  done
fi
PAT="$SKILL_DIR/local/private_patterns.txt"
if [ -f "$PAT" ]; then
  # 주석(앞 공백 포함)·빈 줄·공백뿐인 줄은 빼고, 줄 끝 CR·공백을 지운다
  sed -e 's/\r$//' -e 's/[[:space:]]*$//' "$PAT" | grep -vE '^[[:space:]]*(#|$)' > "$TMP/pat.txt" || true
  if [ -s "$TMP/pat.txt" ]; then
    set +e
    grep -rnE -f "$TMP/pat.txt" "$TMP/$NAME" > "$TMP/hits.txt"
    rc=$?
    set -e
    if [ "$rc" -eq 0 ]; then echo "개인 흔적이 남아 있어 zip을 만들지 않음:"; cat "$TMP/hits.txt"; exit 1; fi
    if [ "$rc" -ne 1 ]; then echo "패턴 검사 오류(grep 종료 코드 $rc) — private_patterns.txt의 정규식을 확인" >&2; exit 2; fi
  fi
fi
# 임시 이름으로 만든 뒤 바꿔 끼운다(실패해도 기존 zip은 그대로)
python3 -c "import shutil,sys; shutil.make_archive(sys.argv[1],'zip',sys.argv[2],sys.argv[3])" "$TMP/out" "$TMP" "$NAME"
mv -f "$TMP/out.zip" "$OUT"
echo "만듦: $OUT"
