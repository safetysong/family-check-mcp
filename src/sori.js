// 소리 맞추기(12/08 시험: 실제 에이전트는 외국 제품을 「잔두 리비탈」처럼 한글로만 넘겨 영어 이름 기록 ZANDU LIVITAL을 놓침)
// 한글 이름과 영어 이름을 둘 다 「자음 뼈대」로 바꿔 비교한다. 홀소리는 버리고, 한글로 옮길 때 서로 바뀌는 소리는 한 갈래로 묶는다
// ㄱㅋㄲ/c·k·g·q → K, ㄷㅌㄸ/d·t → T, ㅂㅍㅃ/b·p·f·v → B, ㅅㅆㅈㅊㅉ/s·z·j·ch·sh → S, ㄹ/l·r → R, ㅁ/m → M, ㄴ·받침ㅇ/n·ng → N, ㅎ/h(낱말 첫머리) → H
// 소리로만 맞춘 것은 언제나 「고르기」 후보로만 쓴다(바로 판정하지 않음)

const CHO = ['K', 'K', 'N', 'T', 'T', 'R', 'M', 'B', 'B', 'S', 'S', '', 'S', 'S', 'S', 'K', 'T', 'B', 'H'];
// 받침(없음 ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ): ㅅ·ㅆ·ㅈ·ㅊ 받침은 T(로봇의 ㅅ), ㅇ 받침은 N, 겹받침 ㄺ 등은 앞 소리
const JONG = ['', 'K', 'K', 'K', 'N', 'N', 'N', 'T', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'M', 'B', 'B', 'T', 'T', 'N', 'T', 'T', 'K', 'T', 'B', 'H'];

const squeeze = (s) => s.replace(/(.)\1+/g, '$1');

// 외래어에서 덧붙는 소리 맞추기(12/08 스스로 바꿔 쓰기: 「쿠르쿠민」 ↔ curcumin·「커큐민」, 「포르자젠」 ↔ FORZAGEN, 「룰라바이츠」 ↔ LullaBites)
// 받침 없는 「르」는 영어의 홀소리 앞이 아닌 r을 옮긴 것이라 영어 뼈대처럼 소리 없음으로 보고(오르가닉 ↔ organic, 카르니틴 ↔ carnitine)
// 받침 없는 「츠」「쯔」는 ts·tz를 옮긴 것이라 T+S로 봄(넛츠 ↔ nuts, 스포츠 ↔ sports)
const RU = 5 * 588 + 18 * 28, CHEU = 14 * 588 + 18 * 28, JJEU = 13 * 588 + 18 * 28;
export function hangulBone(s) {
  let o = '';
  for (const ch of String(s || '')) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c > 11171) continue;
    if (c === RU) continue;
    if (c === CHEU || c === JJEU) { o += 'TS'; continue; }
    o += CHO[Math.floor(c / 588)] + JONG[c % 28];
  }
  return squeeze(o);
}

const V = 'aeiouy';
function wordBone(w) {
  if (w === 'dr') w = 'doctor'; // 「닥터」로 읽음
  w = w.replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/qu/g, 'k').replace(/x/g, 'ks').replace(/(?<=.)ng/g, 'n');
  let o = '';
  for (let i = 0; i < w.length; i++) {
    const c = w[i], nx = w[i + 1] || '';
    if (V.includes(c) || c === 'w') continue;
    if ((c === 's' || c === 'c' || c === 't') && nx === 'h') { o += 'S'; i++; continue; }
    if (c === 'h') { if (i === 0) o += 'H'; continue; }
    if (c === 'r') { if (nx && V.includes(nx) && nx !== 'y') o += 'R'; continue; } // 홀소리 앞이 아닌 r은 한글에서 안 들림(support → 서포트, 낱말 끝 silver → 실버)
    if (c === 'c') { o += 'eiy'.includes(nx) && nx ? 'S' : 'K'; continue; }
    if (c === 'g') { o += 'ei'.includes(nx) && nx ? 'S' : 'K'; continue; }
    o += { k: 'K', q: 'K', d: 'T', t: 'T', b: 'B', p: 'B', f: 'B', v: 'B', s: 'S', z: 'S', j: 'S', l: 'R', m: 'M', n: 'N' }[c] || '';
  }
  return o;
}
export function latinBone(s) {
  return squeeze(String(s || '').toLowerCase().split(/[^a-z]+/).filter(Boolean).map(wordBone).join(''));
}

// 짧은 쪽(q)이 긴 쪽(v)의 어느 토막과 가장 가까운지(앞뒤 남는 글자는 빼고 고치는 횟수)
// 12/08 실제 서버가 계산 시간 한도(무료 10밀리초)를 넘겨 절반이 실패 → 거리 셈은 두 줄 배열을 번갈아 씀(값은 그대로)
let RA = new Int32Array(256), RB = new Int32Array(256);
const rows = (n) => { if (RA.length < n) { RA = new Int32Array(n * 2); RB = new Int32Array(n * 2); } };
function edit(a, b, startZero) {
  const n = b.length; rows(n + 1);
  let prev = RA, cur = RB;
  for (let j = 0; j <= n; j++) prev[j] = startZero ? 0 : j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i; const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const x = prev[j] + 1, y = cur[j - 1] + 1, z = prev[j - 1] + (ai === b.charCodeAt(j - 1) ? 0 : 1);
      cur[j] = x < y ? (x < z ? x : z) : (y < z ? y : z);
    }
    const t = prev; prev = cur; cur = t;
  }
  return prev;
}
const minOf = (r, n) => { let m = r[0]; for (let j = 1; j <= n; j++) if (r[j] < m) m = r[j]; return m; };
function fitDist(q, v) { return minOf(edit(q, v, true), v.length); }

// q 전체가 v의 첫머리에서 시작하는 토막과 얼마나 가까운지(끝은 남아도 됨)
function prefDist(q, v) { return minOf(edit(q, v, false), v.length); }

// 영어 이름의 낱말마다 거기서 시작하는 뒷부분 뼈대(「Happy Health BLOOD FLOW …」 → 「BLOOD FLOW …」부터의 뼈대 등)
// 낱말 경계에서만 맞추려고 씀(12/08: 경계를 무시하면 「센트룸 멀티비타민」이 Women's One Daily Multivitamin 중간 「s One Daily Multi…」와 맞음)
// 모양·용량 낱말(softgels·capsules·mg 등)에서 시작하는 꼬리는 안 만듦(12/08 재 봄: 「스포츠리서치 오메가3」가 다른 회사 기록 끝 「Softgels 600 mg」 소리와 우연히 똑같음, 한글 쪽도 용량은 뺌)
const FORM_W = /^(softgels?|capsules?|caps|tablets?|tabs|veg|veggie|vegetarian|mg|mcg|iu|ml|g|kg|oz|fl|count|ct|servings?|pack)$/;
export function latinTails(s) {
  const w = String(s || '').toLowerCase().split(/[\s+&/,()\[\]-]+/).map((x) => x.replace(/[^a-z]/g, '')).filter(Boolean);
  const b = w.map(wordBone);
  const o = [];
  for (let i = 0; i < b.length && i < 8; i++) { if (i && FORM_W.test(w[i])) continue; const t = squeeze(b.slice(i).join('')); if (t) o.push(t); }
  return o;
}

function dist(a, b) { return edit(a, b, false)[b.length]; }

// 우리말 이름끼리 소리 뼈대로 견줌(12/08 스스로 바꿔 쓰기: 밀크시슬 ↔ 밀크씨슬, 바이오틴 ↔ 비오틴, 젤라토 ↔ 젤라또, 메론 ↔ 멜론, 고메너츠 ↔ 고메넛츠, 매커럴 ↔ 마케럴)
// 외래어 표기가 흔들리면 글자 맞추기(두 글자 묶음)가 못 잡음, 표기 쌍을 낱말 목록으로 늘리는 대신 소리 갈래로 견줌
// 뼈대 8자 이상은 7자마다 한 자까지 다름, 5~7자는 똑같을 때만(짧으면 다른 이름과 우연히 같음), 첫소리가 같을 때만
// 우리말 이름끼리 같은 글자(음절)가 짧은 쪽의 절반 이상 있는지(12/08 재 봄: 짧은 이름은 자음 뼈대만으로는 「정관장」 ↔ 「생강청」이 똑같음)
export function sylShare(a, b) {
  const A = String(a || '').match(/[가-힣]/g) || [], B = String(b || '').match(/[가-힣]/g) || [];
  if (!A.length || !B.length) return 0;
  const m = new Map(); for (const c of B) m.set(c, (m.get(c) || 0) + 1);
  let k = 0; for (const c of A) if (m.get(c)) { k++; m.set(c, m.get(c) - 1); }
  return k / Math.min(A.length, B.length);
}
export function koNear(q, kb) {
  const n = q.length;
  if (n < 5 || kb.length < 5 || q.charCodeAt(0) !== kb.charCodeAt(0)) return false;
  const lim = n >= 8 ? Math.floor(n / 7) : 0;
  const d = n - kb.length;
  if (d > lim || -d > lim) return false;
  return lim ? dist(q, kb) <= lim : q === kb;
}

// 한글 이름(질문)을 뼈대로: 전체 뼈대와 첫 낱말(보통 상표) 뼈대
export function hangulName(s) {
  const words = String(s || '').split(/\s+/).map(hangulBone).filter(Boolean);
  return { all: squeeze(words.join('')), first: words[0] || '' };
}

// 기록 쪽 상표 뼈대: 제품 이름의 첫 낱말, 만든 곳의 첫 낱말·첫 두 낱말(「Happy Health」처럼 두 낱말 회사 이름)
// 제품 이름은 첫 두 낱말을 잇지 않음(12/08: 「Nitric Oxide」를 이으면 「뉴트리코스트」와 소리가 같음)
export function latinBrands(name, maker) {
  const o = new Set();
  const w1 = String(name || '').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const w2 = String(maker || '').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  if (w1[0]) o.add(squeeze(wordBone(w1[0])));
  if (w2[0]) o.add(squeeze(wordBone(w2[0])));
  if (w2[1]) o.add(squeeze(wordBone(w2[0]) + wordBone(w2[1])));
  return [...o].filter((b) => b.length >= 5);
}

// 상표만 소리로 맞음(12/08 처음 보는 시험: 「파마리탈리아 갱년기 구미」의 갱년기·구미는 번역 낱말이라 전체 뼈대가 기록 Pharmlitalia Menopause … 과 안 맞음)
// 한글 상표 뼈대가 5자 이상이고 기록의 상표 뼈대와 똑같을 때만 맞다고 본다(한 자 다름까지 받으면 「종합비타민」이 echinacea & vitamin C와 맞음)
// 맞은 상표 뼈대를 돌려줌(없으면 '')
export function brandHit(qBrands, recBrands) {
  for (const q of qBrands) if (q.length >= 5 && (recBrands || []).includes(q)) return q;
  return '';
}

// 상표 뼈대가 4자뿐일 때(12/08 다섯 번째 시험: 「졸로투스」 SRTS ↔ 기록 만든 곳 Zolotus, 5자 기준에 못 미쳐 놓침)
// 4자 뼈대는 겹치는 상표가 많아(청정원 ↔ swanson, 커클랜드 ↔ grand) 홀소리까지 넣은 열쇠가 글자 그대로 같을 때만 맞다고 본다
// 홀소리 갈래: ㅏ·ㅘ·ㅑ → a, ㅐ·ㅔ·ㅒ·ㅖ·ㅙ·ㅚ·ㅞ → e, ㅓ·ㅕ·ㅗ·ㅛ·ㅝ → o, ㅜ·ㅠ → u, ㅣ·ㅟ·ㅢ → i, ㅡ는 버림(영어 끝소리를 한글로 옮길 때 붙는 소리)
// 한 자 다름까지 받으면 「콜라겐」 ↔ collagen 상표, 「칼슘」 ↔ calcium처럼 성분 이름과 맞아 버려서 받지 않음
const JUNG = ['a', 'e', 'a', 'e', 'o', 'e', 'o', 'e', 'o', 'a', 'e', 'e', 'o', 'u', 'o', 'e', 'i', 'u', '', 'i', 'i'];
export function hangulKey(w) {
  let o = '';
  for (const ch of String(w || '')) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c > 11171) continue;
    if (c === RU) continue;
    if (c === CHEU || c === JJEU) { o += 'TS'; continue; }
    o += CHO[Math.floor(c / 588)] + JUNG[Math.floor((c % 588) / 28)] + JONG[c % 28];
  }
  return squeeze(o);
}
export function latinKey(w) {
  w = String(w || '').toLowerCase().replace(/[^a-z]/g, '')
    .replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/qu/g, 'k').replace(/x/g, 'ks').replace(/(?<=.)ng/g, 'n')
    .replace(/er(?![aeiouy])/g, 'o')
    // 홀소리+닿소리+끝 e(s)는 e가 소리 안 나고 앞 홀소리가 길어짐(12/08 스스로 바꿔 쓰기: LullaBites → 룰라바이츠, gate → 게이트), 바뀐 홀소리는 대문자로 표시해 아래에서 줄이지 않음
    .replace(/(?<=[^aeiou])([ai])([bdfgklmnptv])e(s?)$/, (_, v, c, t) => (v === 'i' ? 'AI' : 'EI') + c + t)
    .replace(/(?<=..)e$/, ''); // monster → 몬스터, 낱말 끝 e는 소리 안 남
  let o = '';
  for (let i = 0; i < w.length; i++) {
    const c = w[i], nx = w[i + 1] || '', pv = o.slice(-1);
    if (c === 'A' || c === 'E' || c === 'I') { o += c.toLowerCase(); continue; }
    if (c === 'y') { if (i) o += 'i'; continue; }
    if ('aeiou'.includes(c)) { if (!pv || !'aeiou'.includes(pv)) o += c; continue; }
    if (c === 'w') continue;
    if ((c === 's' || c === 'c' || c === 't') && nx === 'h') { o += 'S'; i++; continue; }
    if (c === 'h') { if (i === 0) o += 'H'; continue; }
    if (c === 'r') { if (nx && 'aeiou'.includes(nx)) o += 'R'; continue; }
    if (c === 'c') { o += 'eiy'.includes(nx) && nx ? 'S' : 'K'; continue; }
    if (c === 'g') { o += 'ei'.includes(nx) && nx ? 'S' : 'K'; continue; }
    o += { k: 'K', q: 'K', d: 'T', t: 'T', b: 'B', p: 'B', f: 'B', v: 'B', s: 'S', z: 'S', j: 'S', l: 'R', m: 'M', n: 'N' }[c] || '';
  }
  return squeeze(o);
}
// 기록 쪽: 제품 이름 첫 낱말·만든 곳 첫 낱말 가운데 뼈대가 4자인 것의 홀소리 열쇠
export function latinBrandKeys(name, maker) {
  const o = new Set();
  for (const s of [name, maker]) {
    const w = String(s || '').toLowerCase().split(/[^a-z]+/).filter(Boolean)[0];
    if (w && squeeze(wordBone(w)).length === 4) o.add(latinKey(w));
  }
  return [...o];
}
// 홀소리 열쇠가 같거나 ㅗ·ㅓ(o) ↔ ㅜ(u) 한 자만 다름(영어 u·o를 한글로 옮길 때 자주 흔들림: Zolotus → 졸로투스·졸로토스·졸로터스)
// 다른 홀소리 다름까지 받으면 국산 상표가 엉뚱하게 걸림(12/08 재 봄: 칼슘 ↔ Calcium, 광동 ↔ 다른 한약, 셀렉스 ↔ Cyleox)
export function keyNear(a, b) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { if (!((a[i] === 'o' && b[i] === 'u') || (a[i] === 'u' && b[i] === 'o'))) return false; d++; }
  return d === 1;
}
// 질문 쪽: 첫 낱말 뼈대가 4자일 때만 홀소리 열쇠(아니면 '')
export function hangulBrandKey(s) {
  const w = String(s || '').split(/\s+/)[0] || '';
  return hangulBone(w).length === 4 ? hangulKey(w) : '';
}

// 한글 이름의 둘째 낱말부터 하나라도(뼈대 3자 이상) 영어 이름 뼈대 안에 그대로 있는지(「마이프로틴 임팩트웨이」의 임팩트 ↔ Impact)
export function restBones(s) { return String(s || '').split(/\s+/).slice(1).map(hangulBone).filter((b) => b.length >= 3); }
export function restHit(s, vb) { return restBones(s).some((b) => vb.includes(b)); }

// 한글 이름 q와 영어 이름 기록의 뼈대 vb를 비교해 0~1 점수(0은 안 맞음)
// 자음 갈래가 8개뿐이라 짧은 뼈대는 긴 이름 어디에나 끼워 맞춰지므로 세 가지를 다 볼 때만 맞다고 본다
// ① 뼈대가 6자 이상 ② 짧은 쪽이 긴 쪽의 60% 넘게 덮음 ③ 첫 낱말(상표)이 기록 이름 첫머리와 맞음(3자 이하는 똑같이, 4자는 첫소리가 같을 때 한 자까지, 5자 이상은 한 자까지 다름)
// 4자에서 첫소리까지 다르게 받으면 「커클랜드(KRNT)」가 lean tabs(RNT…)와 맞음(12/08 확인), 첫소리가 같으면 「수지코헨(SKHN)」 ↔ SuzyCohen(SKN)은 남김
// ④ 기록 이름이 질문보다 짧으면 75% 넘게 덮음
// 맞다고 볼 점수: 뼈대 12자 이상은 0.85(긴 이름은 한글로 옮길 때 빠지는 낱말이 있음, 예: WeNatal PRENATAL PROTEIN + FOR HER VANILLA의 FOR HER), 그보다 짧으면 0.9
export const soriPass = (q) => (q.all.length >= 12 ? 0.85 : 0.9);
export function soriScore(q, vb, tails) {
  const qb = q.all;
  // 한글 이름 전체가 영어 이름의 어느 낱말부터 거의 그대로 이어짐(12/08: 「블러드플로우 정글 자이언트」 ↔ Happy Health Markelplace BLOOD FLOW JUNGLE GIANT, 앞에 붙은 상표 때문에 ①~③에서 빠짐)
  // 뼈대 8자 이상일 때만, 10자마다 한 자까지 다름(짧으면 아무 데나 끼워 맞춰짐), 낱말 첫머리에서 첫소리까지 같게 시작할 때만
  if (qb.length >= 8 && tails) {
    const lim = Math.floor(qb.length / 10);
    for (const t of tails) { if (t.length < qb.length - lim) break; if (t[0] !== qb[0]) continue; const d = prefDist(qb, t); if (d <= lim) return 1 - d / qb.length; }
  }
  if (qb.length < 6 || vb.length < 5 || q.first.length < 2) return 0;
  const [s, l] = qb.length <= vb.length ? [qb, vb] : [vb, qb];
  // 기록 이름이 질문보다 짧으면 더 많이 덮어야 함(12/08: 짧은 기록 「Galantamine」이 「커클랜드 미녹시딜」 안에 통째로 들어감)
  if (s.length / l.length < (s === vb && vb.length < qb.length ? 0.75 : 0.6)) return 0;
  const f = q.first;
  if (f.length <= 3 || (f.length === 4 && vb[0] !== f[0])) { if (!vb.startsWith(f)) return 0; }
  else {
    // 한 자까지 다름: 첫머리가 맞거나, 첫 자리에서 한 번 바뀐 경우만 남기고(빠른 거름) 그다음 제대로 잰다
    if (vb[0] !== f[0] && vb[1] !== f[1] && vb[0] !== f[1] && vb[1] !== f[0]) return 0;
    if (!(dist(f, vb.slice(0, f.length - 1)) <= 1 || dist(f, vb.slice(0, f.length)) <= 1 || dist(f, vb.slice(0, f.length + 1)) <= 1)) return 0;
  }
  return 1 - fitDist(s, l) / s.length;
}

// 한글과 영어가 섞인 이름(12/08 여섯 번째 처음 보는 시험: 「딜 서플리먼트 Tongkat Ali 플러스」 ↔ 기록 DEAL SUPPLEMENT tongkat ali plus)
// 한글 토막은 한글 뼈대로, 영어 토막은 영어 뼈대로 바꿔 이어 붙여 한 이름처럼 견줌
export function mixedName(s) {
  const bones = (String(s || '').match(/[가-힣]+|[a-z]+/gi) || []).map((t) => (/[가-힣]/.test(t) ? hangulBone(t) : squeeze(wordBone(t.toLowerCase())))).filter(Boolean);
  return { all: squeeze(bones.join('')), first: bones[0] || '' };
}

// 한글 이름 앞 낱말 몇 개(상표+제품 줄 이름)가 영어 기록 이름의 어느 낱말부터 거의 그대로 이어지는지
// 12/08 여섯 번째 처음 보는 시험: 「살루드 스킨앤뷰티 드링크믹스 딸기키위 콜라겐」의 딸기키위·콜라겐은 번역·덧붙인 말이라 전체 뼈대가 기록 SALUD. SKIN + BEAUTY DRINK MIX FRESA KIWI STRAWBERRY KIWI와 안 맞고, 같은 회사 다른 맛(GRANADA) 하나만 후보로 나옴
// 앞에서 두 낱말 이상, 뼈대 10자 이상일 때만(짧으면 아무 데나 끼워 맞춰짐), 10자마다 한 자까지 다름, 첫소리 같게 시작
// 맞으면 덮은 비율(0~1)을 돌려줌(0은 안 맞음)
// 상표가 짧아도(뼈대 3자 이상) 앞 세 낱말 이상이 기록 이름 첫머리부터 똑같으면 맞음(12/08 스스로 바꿔 쓰기: 「포르자젠 아미노 파이어 복숭아 망고」 ↔ FORZAGEN AMINO FIRE PEACH MANGO, 복숭아만 번역)
// 뼈대 6~9자는 짧아서 기록 이름 첫머리(상표 자리)에서만, 한 자도 다르지 않을 때만 봄
export function prefixPrep(s) {
  const words = String(s || '').split(/\s+/).map(hangulBone).filter(Boolean);
  if (words.length < 3) return null;
  const all = squeeze(words.join('')), ps = [];
  for (let i = words.length - 1; i >= 2; i--) {
    const p = squeeze(words.slice(0, i).join(''));
    if (p.length >= 10) ps.push({ p, lim: Math.floor(p.length / 10) });
    else if (i >= 3 && p.length >= 6 && words[0].length >= 3) ps.push({ p, lim: 0, head: true });
  }
  return ps.length ? { all, total: all.length, ps } : null;
}
export function prefixHit(s, tails) { return prefixHitP(prefixPrep(s), tails); }
export function prefixHitP(pre, tails) {
  if (!pre || !tails || !tails.length) return 0;
  const { all, total } = pre;
  for (const { p, lim, head } of pre.ps) {
    if (head) { if (tails[0].startsWith(p)) return 0.9 * (p.length / total) + 0.1 * (1 - Math.min(1, prefDist(all, tails[0]) / total)); continue; }
    for (const t of tails) {
      if (t.length < p.length - lim) break; if (t[0] !== p[0]) continue;
      // 같은 상표 제품이 여럿 걸리면 나머지 이름 소리까지 더 가까운 기록을 앞에 세움(「…그레이 헤어 레스큐」 ↔ Gray Hair Rescind가 Weight Loss보다 앞)
      if (prefDist(p, t) <= lim) return 0.9 * (p.length / total) + 0.1 * (1 - Math.min(1, prefDist(all, t) / total));
    }
  }
  return 0;
}
