// LaTeX($…$) → 평문 기호(x², √, ≤, ₃H₇) 바꾸개
// 까닭: 문항 설명·채점 규칙이 LaTeX면 스노클 AI가 피드백에 LaTeX를 그대로 따라 쓴다. 규칙은 references/plain-math.md.
// 쓰기: import { toPlain } from "./latex2plain.mjs" → toPlain(text) = { out, warn: [...] }
// node scripts/latex2plain.mjs "<텍스트>" (시험용)
// 원칙: $…$ 안만 바꾼다. 위·아래 첨자는 모두 유니코드 글자로 바꿀 수 있을 때만 글자로, 아니면 ^(…)/_(…).
// 분수는 a/b, 분자·분모가 한 덩어리가 아니면 괄호. 분수 옆에 글자·수가 붙으면 분수 전체를 괄호로.
// 모르는 명령은 그대로 두고 warn에 적는다(사람이 본다).

const SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  "+": "⁺", "-": "⁻", "−": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", n: "ⁿ", i: "ⁱ", a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ",
  f: "ᶠ", g: "ᵍ", h: "ʰ", j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ", o: "ᵒ", p: "ᵖ", r: "ʳ", s: "ˢ", t: "ᵗ", u: "ᵘ", v: "ᵛ",
  w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ", "′": "′", "″": "″", C: "ᶜ", T: "ᵀ", "α": "ᵅ", "β": "ᵝ", "γ": "ᵞ", "θ": "ᶿ", "φ": "ᵠ" }; // C: 여집합 Aᶜ, T: 전치
const SUB = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
  "+": "₊", "-": "₋", "−": "₋", "=": "₌", "(": "₍", ")": "₎", a: "ₐ", e: "ₑ", h: "ₕ", i: "ᵢ", j: "ⱼ", k: "ₖ", l: "ₗ",
  m: "ₘ", n: "ₙ", o: "ₒ", p: "ₚ", r: "ᵣ", s: "ₛ", t: "ₜ", u: "ᵤ", v: "ᵥ", x: "ₓ" };
const GREEK = { alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", zeta: "ζ", eta: "η",
  theta: "θ", vartheta: "θ", iota: "ι", kappa: "κ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ",
  sigma: "σ", tau: "τ", upsilon: "υ", phi: "φ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π", Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω" };
const SYM = { times: "×", div: "÷", cdot: "·", cdotp: "·", pm: "±", mp: "∓", le: "≤", leq: "≤", leqq: "≤", leqslant: "≤",
  ge: "≥", geq: "≥", geqq: "≥", geqslant: "≥", ne: "≠", neq: "≠", approx: "≈", sim: "~", simeq: "≃", equiv: "≡",
  infty: "∞", to: "→", rightarrow: "→", longrightarrow: "→", Rightarrow: "⇒", Longrightarrow: "⇒", implies: "⇒",
  leftarrow: "←", Leftarrow: "⇐", leftrightarrow: "↔", Leftrightarrow: "⇔", iff: "⇔", mapsto: "↦",
  cdots: "⋯", ldots: "…", dots: "…", vdots: "⋮", ddots: "⋱", angle: "∠", triangle: "△", perp: "⊥", parallel: "∥",
  in: "∈", notin: "∉", ni: "∋", subset: "⊂", subseteq: "⊆", supset: "⊃", supseteq: "⊇", nsubseteq: "⊈", not_subset: "⊄",
  cap: "∩", cup: "∪", varnothing: "∅", emptyset: "∅", forall: "∀", exists: "∃", wedge: "∧", land: "∧", vee: "∨", lor: "∨",
  neg: "¬", lnot: "¬", mid: "|", vert: "|", Vert: "‖", square: "□", Box: "□", blacksquare: "■", therefore: "∴", because: "∵",
  prime: "′", degree: "°", star: "⋆", ast: "*", bullet: "•", partial: "∂", nabla: "∇", propto: "∝",
  lfloor: "⌊", rfloor: "⌋", lceil: "⌈", rceil: "⌉", langle: "⟨", rangle: "⟩", circ: "∘", odot: "⊙", oplus: "⊕",
  lt: "<", gt: ">", bigcirc: "○", searrow: "↘", nearrow: "↗", swarrow: "↙", nwarrow: "↖", uparrow: "↑", downarrow: "↓", checkmark: "✓", ell: "ℓ", hbar: "ħ", sum: "Σ", prod: "Π", int: "∫", iint: "∬", oint: "∮", "%": "%", "#": "#",
  "&": "&", "_": "_", "$": "$", "{": "{", "}": "}", "|": "‖", ",": " ", ";": " ", ":": " ", "!": "", " ": " ",
  quad: " ", qquad: " ", enspace: " ", thinspace: " ", medspace: " ", nobreakspace: " " };
const FUNC = new Set(["sin", "cos", "tan", "sec", "csc", "cot", "log", "ln", "exp", "max", "min", "lim", "det", "gcd",
  "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh", "deg", "arg", "sup", "inf"]);
const DROP = new Set(["left", "right", "big", "Big", "bigg", "Bigg", "bigl", "bigr", "Bigl", "Bigr", "biggl", "biggr",
  "displaystyle", "textstyle", "scriptstyle", "limits", "nolimits", "middle"]);
const TEXTLIKE = new Set(["text", "mathrm", "textrm", "mathbf", "textbf", "mathit", "textit", "operatorname", "mathsf",
  "mathtt", "mbox", "rm", "bf", "it", "boldsymbol", "bm", "mathbb", "mathcal", "mathscr"]);
const ACCENT = { bar: "̄", hat: "̂", widehat: "̂", tilde: "̃", widetilde: "̃", dot: "̇",
  ddot: "̈", vec: "⃗", overline: "̅", overrightarrow: "⃗", underline: "̲" };

const mapAll = (s, M) => { const t = s.replace(/\s+/g, ""); if (!t) return ""; let o = "";
  for (const c of t) { if (!(c in M)) return null; o += M[c]; } return o; };
// 한 덩어리(괄호 없이 써도 되는 것): 글자·수·첨자 글자·악센트·√·′·! 만
const ATOM = /^[-−]?[\p{L}\p{N}.⁰-₟²³¹ᴬ-ᶿ̀-ͯ⃗′″°!∞π]+$/u;
const isAtom = s => ATOM.test(s) && !/^[-−]/.test(s) || /^√[\p{L}\p{N}⁰-₟²³¹]+$/u.test(s) || isWrapped(s);
function isWrapped(s) { // (…) 한 쌍으로 통째로 싸인 것
  if (!/^[(\[{|]/.test(s)) return false; const open = s[0], close = { "(": ")", "[": "]", "{": "}", "|": "|" }[open];
  if (s[s.length - 1] !== close) return false; if (open === "|") return !s.slice(1, -1).includes("|");
  let d = 0; for (let i = 0; i < s.length; i++) { if (s[i] === open) d++; else if (s[i] === close) { d--; if (d === 0 && i < s.length - 1) return false; } }
  return d === 0; }
const wrap = s => (isAtom(s) ? s : `(${s})`);
// 분자: 맨 바깥에 + - = , 빈칸 등이 없으면(곱·함수 꼴 n(n+1), 2a, f(x)) 괄호 없이
function topSimple(s) { let d = 0; for (const ch of s) { if ("([{".includes(ch)) d++; else if (")]}".includes(ch)) d--;
  else if (d === 0 && /[\s+\-−±∓=<>≤≥≠,·×÷\/|:;]/.test(ch)) return false; } return d === 0; } // ± 빠뜨려 근의 공식 분자가 안 묶이던 것 고침
const wrapNum = s => (isAtom(s) || topSimple(s) ? s : `(${s})`);
// 분모: 수 하나·글자 하나(+첨자)·√덩어리·n!·통째 괄호만 괄호 없이(2a → (2a))
const DEN = /^([\p{N}.]+|[₀-ₜ]*\p{L}[⁰-₟²³¹ᴬ-ᶿ̀-ͯ⃗′]*|√[\p{L}\p{N}]+|[\p{N}]+!|π)$/u;
const wrapDen = s => (DEN.test(s) || isWrapped(s) || /^\p{L}!$/u.test(s) || (s.endsWith("!") && isWrapped(s.slice(0, -1))) ? s : `(${s})`);

export function convMath(src, warn) {
  let i = 0;
  const peek = () => src[i];
  const skipSp = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  const readName = () => { // i는 '\' 다음
    if (/[a-zA-Z]/.test(src[i])) { let n = ""; while (i < src.length && /[a-zA-Z]/.test(src[i])) n += src[i++]; return n; }
    return src[i++] ?? ""; };
  const readRawGroup = () => { // { … } 의 원문
    skipSp(); if (src[i] !== "{") return null; let d = 0, s = i;
    for (; i < src.length; i++) { if (src[i] === "\\") { i++; continue; } if (src[i] === "{") d++; else if (src[i] === "}") { d--; if (d === 0) { i++; return src.slice(s + 1, i - 1); } } }
    return src.slice(s + 1); };
  const readOpt = () => { skipSp(); if (src[i] !== "[") return null; let d = 0, s = i;
    for (; i < src.length; i++) { if (src[i] === "[") d++; else if (src[i] === "]") { d--; if (d === 0) { i++; return src.slice(s + 1, i - 1); } } } return null; };
  const sub = s => convMath(s, warn);
  // 인수 하나(그룹, 명령 하나, 글자 하나)를 바꿔서 돌려준다
  function readArg() { skipSp(); if (i >= src.length) return "";
    if (src[i] === "{") return sub(readRawGroup());
    if (src[i] === "\\") { const r = parseOne(); return typeof r === "string" ? r : (r.frac ?? r.root ?? r.fn); }
    return src[i++]; }
  // 글자가 둘 이상 이어진 지수(eˡⁿ², a^(mq))는 위 첨자 글자로 바꾸면 못 읽으니 ^(…)로
  const supOf = a => { if (a === "∘" || a === "°") return "°"; const m = /\p{L}{2,}/u.test(a.replace(/\s+/g, "")) ? null : mapAll(a, SUP); if (m !== null && m.length <= 10) return m;
    return a.length === 1 ? "^" + a : "^(" + a + ")"; };
  const subOf = a => { const m = mapAll(a, SUB); if (m !== null && m.length <= 10) return m; return a.length === 1 ? "_" + a : "_(" + a + ")"; };
  function scripts() { // 뒤따르는 _ ^ 를 읽어 {lo, hi}
    let lo = null, hi = null;
    for (;;) { skipSp(); if (src[i] === "_" && lo === null) { i++; lo = readArg(); } else if (src[i] === "^" && hi === null) { i++; hi = readArg(); } else break; }
    return { lo, hi }; }
  const bigOp = (sym) => { const { lo, hi } = scripts();
    if (lo === null && hi === null) return sym + " ";
    const L = lo === null ? "" : lo, H = hi === null ? "" : hi;
    const ml = mapAll(L, SUB), mh = mapAll(H, SUP);
    if ((lo === null || ml !== null) && (hi === null || mh !== null)) return sym + (ml ?? "") + (mh ?? "") + " ";
    return sym + "(" + L + (hi === null ? "" : "→" + H) + ") "; }; // 끝값을 첨자로 못 쓰면 lim(x→a)처럼 괄호
  function env(name) {
    let body = ""; const endTag = `\\end{${name}}`; const k = src.indexOf(endTag, i);
    if (k < 0) { warn.push("no \\end{" + name + "}"); body = src.slice(i); i = src.length; } else { body = src.slice(i, k); i = k + endTag.length; }
    if (name === "array") body = body.replace(/^\s*\{[^{}]*\}/, "");
    const rows = body.split(/\\\\/).map(r => r.trim()).filter(r => r.length);
    const cell = r => r.split("&").map(c => sub(c).trim()).filter(c => c.length);
    if (name === "cases") return "{ " + rows.map(r => cell(r).join(" ")).join(", ") + " }";
    // 행렬: 성분은 ", ", 행은 "; "
    if (/matrix/.test(name)) { const inner = rows.map(r => cell(r).join(", ")).join("; ");
      return name === "bmatrix" ? `[${inner}]` : name === "vmatrix" ? `|${inner}|` : name === "matrix" ? inner : `(${inner})`; }
    return rows.map(r => cell(r).join(" ")).join("; "); }
  // 명령 하나 또는 글자 하나를 바꾼다(첨자는 parseSeq가 붙인다)
  function parseOne() {
    const c0 = i; const c = src[i];
    if (c !== "\\") { i++; return c; }
    i++; const name = readName();
    if (name === "frac" || name === "dfrac" || name === "tfrac" || name === "cfrac") { const a = readArg(), b = readArg(); return { frac: `${wrapNum(a)}/${wrapDen(b)}` }; }
    if (name === "binom" || name === "dbinom") { const a = readArg(), b = readArg(); return `C(${a}, ${b})`; }
    if (name === "sqrt") { const n = readOpt(); const a = readArg();
      // 근호 안이 수 하나·글자 하나(+첨자)일 때만 괄호 없이(√17, √x, √aₙ). √ab·√2x처럼 여러 덩어리면 √(ab)
      // 위 첨자가 붙은 것(√x², ⁿ√aᵐ)은 괄호로 근호 범위를 밝힌다
      const bare = /^[\p{N}.]+$/u.test(a) || /^\p{L}[₀-ₜᵢ-ᵪ′]*$/u.test(a) || a === "π";
      let r = "√" + (bare ? a : `(${a})`);
      let indexed = false;
      if (n !== null) { const nn = sub(n); indexed = true; const m = mapAll(nn, SUP);
        // 위 첨자 글자가 없는 지수(q, nq, n−q)는 말로: q제곱근(aᵖ), (n−q)제곱근(…)
        r = m !== null ? m + r : `${/^[\p{L}\p{N}]+$/u.test(nn) ? nn : `(${nn})`}제곱근(${a})`; }
      // √ 뒤에 (빈칸·\, 를 건너) 글자가 오면(√3i, √9\,i, √2x) 근호 밖임을 ·로 밝힌다
      let k = i; while (k < src.length && (/\s/.test(src[k]) || /^\\[,;: !]/.test(src.slice(k, k + 2)))) k += src[k] === "\\" ? 2 : 1;
      // √2(x+1) → √2·(x+1)
      // 괄호는 바로 붙었을 때만 곱(√29\ (≈5.39)처럼 띄운 괄호는 덧붙임)
      if (/[\p{L}]/u.test(src[k] ?? "") || src[i] === "(" || /^\\(left)?[(]|^\\(left\\)?\{/.test(src.slice(i)) || (src[k] === "\\" && (() => { const mm = /^\\([a-zA-Z]+)/.exec(src.slice(k)); return !!mm && (mm[1] in GREEK || FUNC.has(mm[1]) || ["sqrt", "mathrm", "rm", "operatorname"].includes(mm[1])); })())) { i = k; r += "·"; } // 글자를 내는 명령(π, sin, √…) 앞에서만
      return indexed ? { root: r } : r; }
    if (name in ACCENT) { const a = readArg(); const mark = ACCENT[name];
      // 벡터는 모두 말로(벡터 a, 벡터 AB). 합성 화살표 a⃗(U+20D7)는 스노클 화면에서 네모로 깨지고, 두 글자 위 화살표는 범위가 모호하다
      if (name === "overrightarrow" || name === "vec") return `(벡터 ${a})`;
      // 대문자 두 글자 이상 윗줄은 선분의 길이 → 윗줄 없이 AB
      if (name === "overline" && /^(?:[A-Z][′'₀-ₜ]*){2,}$/u.test(a)) { // A'D, P′Q′, AₙBₙ 같은 선분도
        let k = i; while (/\s/.test(src[k] ?? "")) k++; return src[k] === "^" ? `(${a})` : a; } // 선분의 제곱은 (AₙBₙ)²
      // 윗줄(\overline, \bar): 글자 하나(z, ω)는 합성 문자. 소수점 바로 뒤 수(0.\overline{3})는 순환소수라 합성 문자.
      // 그 밖의 수·식(\overline{1}, \overline{2+5i})은 켤레복소수를 말로
      if ((name === "overline" || name === "bar") && /^[\p{N}]+$/u.test(a) && /\.\d*\s*$/.test(src.slice(0, c0))) return [...a].map(ch => ch + mark).join("");
      if ((name === "overline" || name === "bar") && !/^[\p{L}]+$/u.test(a)) return /^[\p{N}]+$/u.test(a) ? `${a}의 켤레복소수` : `(${a})의 켤레복소수`;
      return [...a].map(ch => (/[\p{L}\p{N}]/u.test(ch) ? ch + mark : ch)).join(""); }
    if (name === "phantom" || name === "hphantom" || name === "vphantom") { readArg(); return ""; }
    if (name === "boxed" || name === "fbox") { const a = readArg(); return a.trim() ? `[${a}]` : "□"; }
    if (TEXTLIKE.has(name)) { if (src[i] === "{" || /\s/.test(src[i] ?? "")) { skipSp(); if (src[i] === "{") { const raw = readRawGroup();
        return name === "text" || name === "mbox" || name === "textrm" || name === "textbf" || name === "textit" ? raw.replace(/\\([%$#&_{}])/g, "$1") : sub(raw); } }
      return ""; }
    if (DROP.has(name)) { if (name === "left" || name === "right" || name === "middle" || /^big|^Big/.test(name)) { skipSp();
        if (src[i] === ".") { i++; return ""; } if (src[i] === "\\") { i++; const d = readName(); return d === "{" ? "{" : d === "}" ? "}" : d === "|" ? "‖" : (SYM[d] ?? d); } return src[i++] ?? ""; }
      return ""; }
    if (name === "begin") { const e = readRawGroup(); return env(e); }
    if (name === "end") { readRawGroup(); return ""; }
    if (name === "not") { skipSp(); if (src[i] === "=") { i++; return "≠"; } if (src[i] === "\\") { i++; const n2 = readName();
        if (n2 === "in") return "∉"; if (n2 === "subset") return "⊄"; if (n2 === "subseteq") return "⊈"; return (SYM[n2] ?? n2) + "̸"; } return "¬"; }
    if (name === "\\") return "; ";
    if (name === "lim") { const { lo } = scripts(); return lo === null ? "lim " : `lim(${lo}) `; }
    if (name === "sum") return bigOp("Σ");
    if (name === "prod") return bigOp("Π");
    if (name === "int" || name === "iint" || name === "oint") return bigOp(SYM[name]);
    if (FUNC.has(name)) return { fn: name };
    if (name in GREEK) return GREEK[name];
    if (name in SYM) return SYM[name];
    warn.push("\\" + name); return "\\" + name; }
  function parseSeq() {
    const parts = []; // {s, frac?, fn?}
    while (i < src.length) {
      const c = src[i];
      if (c === "}") { i++; continue; }
      if (c === "&") { i++; parts.push({ s: " " }); continue; }
      if (c === "~") { i++; parts.push({ s: " " }); continue; }
      if (c === "{") { // {}_nC_r 꼴(왼쪽 아래 첨자)
        if (src[i + 1] === "}") { const save = i; i += 2; skipSp();
          if (src[i] === "_") { i++; const n = readArg(); skipSp(); const F = parseOne(); const Fs = typeof F === "string" ? F : (F.frac ?? F.root ?? F.fn ?? "");
            skipSp(); let r = null; if (src[i] === "_") { i++; r = readArg(); }
            const mn = mapAll(n, SUB), mr = r === null ? "" : mapAll(r, SUB);
            parts.push({ s: mn !== null && mr !== null ? mn + Fs + (mr ?? "") : `${Fs}(${n}, ${r ?? ""})` }); continue; }
          i = save + 2; continue; }
        const g = sub(readRawGroup()); parts.push({ s: g, group: true }); continue; }
      if (c === "^" || c === "_") { i++; const a = readArg(); const prev = parts[parts.length - 1];
        // 정적분 계산 [F(x)]ₐᵇ: 두 끝을 함께 보고, 둘 다 첨자 글자로 안 되면 ∫처럼 [F(x)](a→b)
        if (prev && /\]\s*$/.test(prev.s)) { const save = i; skipSp(); const other = c === "^" ? "_" : "^"; let b = null;
          if (src[i] === other) { i++; b = readArg(); } else i = save;
          const lo = c === "_" ? a : b, hi = c === "^" ? a : b;
          const ml = lo === null ? "" : mapAll(lo, SUB), mh = hi === null ? "" : mapAll(hi, SUP);
          parts.push({ s: ml !== null && mh !== null ? ml + mh : `(${lo ?? ""}→${hi ?? ""})`, script: true }); continue; }
        const add = c === "^" ? supOf(a) : subOf(a);
        if (prev && prev.frac && !add.startsWith("°")) { prev.s = `(${prev.s})`; prev.frac = false; }
        if (prev && prev.fn) { prev.s = prev.s.replace(/ $/, "") + add + " "; continue; }
        parts.push({ s: add, script: true }); continue; }
      const r = parseOne();
      if (typeof r === "string") parts.push({ s: r });
      else if (r.frac) parts.push({ s: r.frac, frac: true });
      else if (r.root) parts.push({ s: r.root, root: true });
      else if (r.fn) parts.push({ s: r.fn + " ", fn: true });
    }
    // 분수 옆에 글자·수·괄호가 바로 붙으면 분수를 괄호로 싼다
    for (let k = 0; k < parts.length; k++) { const p = parts[k]; if (!p.frac) continue;
      const nx = parts.slice(k + 1).find(q => q.s !== ""), pv = [...parts.slice(0, k)].reverse().find(q => q.s !== "");
      const nxT = parts.slice(k + 1).find(q => q.s.trim() !== ""), pvT = [...parts.slice(0, k)].reverse().find(q => q.s.trim() !== "");
      // 분수 뒤에 {…}가 붙거나 앞뒤에 ÷가 오면 괄호로
      // |는 넣지 않는다(조립제법 1/2|2, 1, … 꼴과 섞임)
      const afterBar = nx && nx.s === "|" ? parts.slice(parts.indexOf(nx) + 1).find(q => q.s.trim() !== "") : null; // 절댓값 |a₁b₂…|은 묶고 조립제법 1/2|2, …은 두다
      // 띄운 글자(1/x eˣ)는 묶지 않는다: '25/4 m²' 같은 단위까지 분수에 묶이지 않게
      const spacedLetter = false;
      const glueNext = spacedLetter || nx && /^[\p{L}\p{N}(√\[{∫Σ△∠]/u.test(nx.s) || (afterBar && /^\p{L}/u.test(afterBar.s)) || nx && nx.fn || nxT && /^÷/.test(nxT.s.trim()); // 1/(x−1)∫… → (1/(x−1))∫…
      const gluePrev = pv && /[\p{L}\p{N})\]′]$/u.test(pv.s) && !pv.fn || pvT && /÷$/.test(pvT.s.trim()) || pvT && /^[Σ∫Π∬∮]/.test(pvT.s.trim()); // Σ 바로 뒤 분수는 Σ (aₖ/bₖ)
      // 수 바로 뒤의 수 분수는 대분수(12\frac38 = 12와 3/8) → (12+3/8)
      if (/^\d+\/\d+$/.test(p.s) && pv && /^\d$/.test(pv.s)) { let b = k - 1; while (b > 0 && /^\d$/.test(parts[b - 1].s)) b--;
        if (b > 0 && /[\p{L}.]/u.test(parts[b - 1].s.slice(-1))) { p.s = `(${p.s})`; continue; } // 2a\frac12 같은 것은 곱으로 둔다
        parts[b].s = "(" + parts[b].s; p.s = `+${p.s})`; continue; }
      if (glueNext || gluePrev) p.s = `(${p.s})`; }
    // 거듭제곱근(³√a, q제곱근(…)) 앞에 글자·수가 붙으면 ·(2³√a가 2³·√a로 읽히지 않게)
    for (let k = 1; k < parts.length; k++) if (parts[k].root && /[\p{L}\p{N})]$/u.test(parts[k - 1].s)) parts[k].s = "·" + parts[k].s;
    // 함수(sin, cos, log…) 뒤 인수가 분수이거나 여러 덩어리면 괄호로 묶는다: sin(π/6), cos((11/3)π), log₂ (4/3) → log₂(4/3)
    for (let k = 0; k < parts.length; k++) { const p = parts[k]; if (!p.fn) continue;
      if (k > 0 && /\p{L}$/u.test(parts[k - 1].s) && !parts[k - 1].fn) p.s = "·" + p.s; // bcos → b·cos
      let j = k + 1; while (j < parts.length && parts[j].s.trim() === "") j++;
      if (j >= parts.length) continue;
      const run = []; let depth = 0, m = j;
      // 인수의 끝: 빈칸, 연산·관계·나눗셈·비(:)·절댓값(|) 기호, 다음 함수. 인수가 이미 괄호 묶음이면 그 묶음까지만.
      // 앞이 분수가 아닌데 뒤에 괄호 묶음이 오면 곱이다(sin x(2sin x+1) = sin x·(…)). 분수 뒤 괄호는 인수에 넣는다(sin (π/6)(t−m)).
      const STOP = /^[\s+\-−=<>≤≥≠,;:±∓×÷·\/|≈⇔⇒→∩∪∈⊂]/;
      for (; m < parts.length; m++) { const q = parts[m]; const t = q.s;
        if (depth === 0) {
          if (q.fn || t.trim() === "" || (run.length && STOP.test(t)) || (!run.length && /^[+=<>≤≥≠,;:±∓×÷·\/|≈⇔⇒→]/.test(t.trim()))) break;
          const sofar = run.map(x => parts[x].s).join("");
          // 뒤에 괄호 묶음이 올 때: 앞이 계수(수·π·분수·x·y·θ가 아닌 문자, 또는 괄호 묶음)면 인수에 넣는다
          // sin b(t−m) → sin(b(t−m)), log₂ 4(x−1) → log₂(4(x−1)), log₃(1+a)(1+b) → log₃((1+a)(1+b))
          // 앞이 변수(x, y, θ)면 곱이다: sin x(2sin x+1) → sin x·(…), cos θ(…) → cos θ·(…)
          if (run.length && t === "(") {
            // 괄호 안에 관계 기호가 있으면 조건 괄호(sin θ (−π/2 ≤ θ ≤ π/2))라 띄우고 끝낸다
            let d2 = 0, inner = ""; for (let z = m; z < parts.length; z++) { for (const ch of parts[z].s) { if (ch === "(") d2++; else if (ch === ")") d2--; } inner += parts[z].s; if (d2 === 0) break; }
            if (/[≤≥<>=≠]/.test(inner)) { q.s = " ("; break; }
            const coef = run.some(x => parts[x].frac) || isWrapped(sofar) || (/^[\p{L}\p{N}.π]+$/u.test(sofar) && !/[xyθt]/.test(sofar));
            if (!coef) { q.s = "·("; break; } }
          // 변수 뒤에 분수가 오면 곱이다: cos y(dy/dx) → cos y·(dy/dx)
          else if (run.length && q.frac) { q.s = "·" + q.s; break; }
          // 괄호 묶음 인수 뒤에는 위 첨자(지수)와 또 다른 괄호 묶음만 이어 붙인다
          else if (run.length && isWrapped(sofar) && "({[".includes(parts[run[0]].s) && !q.script && t !== "(") break; }
        for (const ch of t) { if ("([{".includes(ch)) depth++; else if (")]}".includes(ch)) depth--; }
        run.push(m); if (depth < 0) { run.pop(); break; } }
      // 묶음이 덜 닫혔으면(| … 안에서 끝남 등) 손대지 않는다
      { let d = 0; for (const x of run) for (const ch of parts[x].s) { if ("([{".includes(ch)) d++; else if (")]}".includes(ch)) d--; } if (d !== 0) continue; }
      if (!run.length) continue;
      const arg = run.map(x => parts[x].s).join("");
      const needs = run.some(x => parts[x].frac) || /\//.test(arg) || (run.length > 1 && !isWrapped(arg) && !/^[\p{N}.]+$/u.test(arg) && !/^[\p{N}]*\p{L}[⁰-₟²³¹ᴬ-ᶿ]*$/u.test(arg));
      if (!needs && !isWrapped(arg)) continue;
      p.s = p.s.replace(/ $/, "") + (isWrapped(arg) ? arg : `(${arg})`);
      for (let x = k + 1; x <= run[run.length - 1]; x++) parts[x].s = ""; }
    return parts.map(p => p.s).join(""); }
  const out = parseSeq();
  return out; }

const tidy = s => s.replace(/(^|[\s=|,(+\-−±→])\(벡터 ([A-Za-z][A-Za-z0-9_₀-ₜᵢ-ᵪ′']*)\)/g, "$1벡터 $2") // 앞에 수·글자가 없으면 괄호 없이 '벡터 AB'
  .replace(/\s*([≤≥≠≈≡⇒⇔])\s*/g, " $1 ") // 관계 기호는 앞뒤를 띄운다
  .replace(/(\S)([∩∪∈∉⊂⊆⊄×÷]) (?=\S)/g, "$1 $2 ").replace(/(\S) ([∩∪∈∉⊂⊆⊄×÷])(?=\S)/g, "$1 $2 ") // 한쪽만 띄운 것은 양쪽으로
  .replace(/([⁰-₟²³¹ᴬ-ᶿ])(?=\d)/g, "$1·") // 첨자 바로 뒤의 수는 곱(₁₅Cₖ2¹⁵⁻ᵏ → ₁₅Cₖ·2¹⁵⁻ᵏ)
  .replace(/[ \t]{2,}/g, " ")
  .replace(/<(?=[^\s=])/g, "< ").replace(/(?<=[^\s])</g, " <") // 스노클 화면이 <x 를 태그로 읽음 — 앞뒤 띄움
  .replace(/>(?=[^\s=])/g, "> ").replace(/(?<=[^\s-])>/g, " >")
  .replace(/\( /g, "(").replace(/ \)/g, ")").trim();

export function toPlain(text) {
  const warn = [];
  if (typeof text !== "string") return { out: text, warn };
  // '$식$($조건$)'처럼 수식 바로 뒤 괄호에 조건을 단 꼴은 곱으로 읽히지 않게 한 칸 띄운다
  // '$a$·$b$'(나열 가운뎃점)은 곱으로 읽히지 않게 쉼표로
  let out = text.replace(/\$\(\$/g, "$ ($").replace(/\$·\$/g, "$, $").replace(/\$\$([\s\S]*?)\$\$|\$([^$]*)\$/g, (m, a, b) => tidy(convMath(a ?? b, warn)))
    .replace(/(?<![가-힣])벡터 벡터 /g, "벡터 "); // '두 벡터 $\vec a$' → '두 벡터 벡터 a' 겹침을 하나로('위치벡터
  if (/\\[a-zA-Z]/.test(out)) warn.push("backslash outside $");
  if (out.includes("$")) warn.push("stray $");
  return { out, warn };
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, "/")}` || process.argv[1]?.endsWith("latex2plain.mjs")) {
  if (process.argv[2]) { const r = toPlain(process.argv.slice(2).join(" ")); console.log(r.out); if (r.warn.length) console.error("WARN", r.warn); }
}
