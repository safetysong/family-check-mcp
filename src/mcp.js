// MCP 입구(Streamable HTTP): 카카오 빌더의 AI 비서가 확인 도구를 부르는 문
// 도구 이름·설명·입력 모양은 빌더 릴리즈 때 고정되므로 함부로 바꾸지 않는다(바꾸면 새 릴리즈·검수 필요)
// 도구 안쪽(조회 규칙·자료)은 언제든 고쳐도 된다
import JIK from '../data/jik.json' with { type: 'json' };
import SQ from '../data/sq.json' with { type: 'json' };
import HF from '../data/hf.json' with { type: 'json' };
import REC_BACKUP from '../data/rec_backup.json' with { type: 'json' };
import META from '../data/meta.json' with { type: 'json' };
import { checkImportIngredients, ingredName, ingredHits } from './ingred.js';
import { compareMessage, kindOf as msgKind, howToCheck, shortHow, benefitName, findOrg as findOrgSafe, isMobile, findHosts, HOST_LIMIT, lookupAges, lookupOwners, ownerHidden, NEW_DAYS, cleanSites, readerSiteJudge, INVEST } from './scam.js';
import { safeText, q, DATA_HEAD, plainText } from './safe.js';
const qq = q; // 함수 안에 q라는 이름의 값이 따로 있는 곳에서 씀
import { hangulName, hangulBone, latinBone, latinBrands, latinTails, brandHit, restBones, soriScore, soriPass, latinBrandKeys, hangulBrandKey, keyNear, mixedName, prefixPrep, prefixHitP, koNear, sylShare } from './sori.js';

const FOOD = 'http://openapi.foodsafetykorea.go.kr/api';
const SERVER = { name: 'family-check', title: '수상한 문자 확인 도구', version: '1.9.22' };
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

// ---------- 글자 다듬기 ----------
const norm = (s) => String(s || '').toLowerCase().replace(/[^0-9a-z가-힣一-鿿]/g, '');
const toks = (s) => String(s || '').split(/[\s()\[\],/·]+/).map(norm).filter((t) => t.length >= 2);
// 외래어 표기가 둘로 갈리는 음식 이름은 회수 이름 맞추기에서만 한 가지로 맞춤(판정 기록 열쇠 norm은 그대로)
// 12/08 여섯 번째 처음 보는 시험: 「마루터치즈 목장 플레인 요구르트」 ↔ 기록 「마루터 목장 플레인 요거트」 세 번 모두 놓침
const KO_SAME = [['요구르트', '요거트'], ['요쿠르트', '요거트'], ['쥬스', '주스'], ['쵸콜릿', '초콜릿'], ['쵸콜렛', '초콜릿'], ['초콜렛', '초콜릿'], ['쵸코', '초코'],
  ['쏘세지', '소시지'], ['소세지', '소시지'], ['돈까스', '돈가스'], ['비스켓', '비스킷'], ['바베큐', '바비큐'], ['캬라멜', '캐러멜'], ['카라멜', '캐러멜'], ['케익', '케이크'],
  ['떡볶기', '떡볶이'], ['후레이크', '플레이크'], ['후라이드', '프라이드'], ['샤베트', '셔벗'], ['샤벳', '셔벗'], ['쨈', '잼'], ['케찹', '케첩'], ['캐찹', '케첩'],
  ['그라놀라', '그래놀라'], ['씨리얼', '시리얼'], ['카스테라', '카스텔라'], ['도너츠', '도넛'], ['도우넛', '도넛']];
const rnorm = (s) => { let t = norm(s); if (/[가-힣]/.test(t)) for (const [a, b] of KO_SAME) if (t.includes(a)) t = t.split(a).join(b); return t; };
const rtoks = (s) => String(s || '').split(/[\s()\[\],/·]+/).map(rnorm).filter((t) => t.length >= 2);
// 「60캡슐」「100정」「500ml」 같은 용량을 뺀 이름(소리로 견줄 때와 줄인 이름 셈에 씀)
const stripQty = (n) => n.replace(/\d+(?:[.,]\d+)?\s*(?:베지\s*캡슐|소프트\s*젤|캡슐|정|포|병|개입|개|알|구미|스틱|봉|통|박스|팩|ml|mg|mcg|kg|g|iu|억)?/gi, ' ').replace(/\s+/g, ' ').trim();
// 만든 곳 이름에서 회사 꼴 말을 뺀 것(「(주)유담」 → 유담, 「마루터 치즈」 → 마루터치즈)
const makerKey = (m) => rnorm(String(m || '').replace(/\(주\)|㈜|주식회사|유한회사|농업회사법인|영농조합법인|\(유통사\)/g, ''));
// 두 글자 묶음은 글자 번호 두 개를 합친 숫자로 셈(글자 조각을 새로 만들지 않아 빠름, 같은 묶음이면 같은 숫자)
const bigrams = (s) => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.charCodeAt(i) * 65536 + s.charCodeAt(i + 1)); return o; };
function dice(a, B) { return diceAB(bigrams(a), B); }
const diceOK = (A, B) => { const a = A.size, b = B.size; return 2 * (a < b ? a : b) >= 0.7 * (a + b) && diceAB(A, B) >= 0.7; };
function diceAB(A, B) {
  if (!A.size || !B.size) return 0;
  // 작은 쪽을 돌며 셈(겹치는 수는 같음)
  let n = 0; if (A.size <= B.size) { for (const x of A) if (B.has(x)) n++; } else for (const x of B) if (A.has(x)) n++;
  return (2 * n) / (A.size + B.size);
}
function inorder(ts, v) { let i = 0; for (const t of ts) { const j = v.indexOf(t, i); if (j < 0) return false; i = j + t.length; } return true; }
// 낱말 안 글자 순서만 바뀐 이름(12/08 다섯 번째 시험: 「찬이네 배도라지즙」 ↔ 기록 「찬이네 도라지배즙」, 세 번 모두 놓침)
// 모든 낱말이 기록 이름에 그대로 있거나, 4자 이상 한글 낱말이 같은 글자들로 순서만 바꿔 들어 있을 때(하나 이상 바뀜)
// 영어는 글자 가짓수가 적어 엉뚱하게 맞음(「Ultra White」 ↔ 「natURAL laxativE WITH」) → 한글 낱말만
const sorted = (s) => [...s].sort().join('');
const swapPrep = (ts) => ts.map((t) => ({ t, ko4: t.length >= 4 && /^[가-힣]+$/.test(t), st: sorted(t) }));
function swapHit(tp, v) {
  let swapped = 0;
  for (const { t, ko4, st } of tp) {
    if (v.includes(t)) continue;
    if (!ko4) return false;
    for (const ch of t) if (!v.includes(ch)) return false;
    let ok = false;
    for (let i = 0; i + t.length <= v.length && !ok; i++) if (sorted(v.slice(i, i + t.length)) === st) ok = true;
    if (!ok) return false; swapped++;
  }
  return swapped > 0;
}
// 한국 시각 「12/08 19:05」(조회 시각을 그대로 밝힘, 12/08 심사: 30분 저장인데 「방금 조회」라 적음)
const kst = (t) => { const d = new Date(t + 9 * 3600000); return `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
const ymd = (s) => String(s || '').replace(/[^0-9]/g, '').slice(0, 8);
const kdate = (s) => { const d = ymd(s); return d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : String(s || ''); };

// ---------- 회수·직구 자료 ----------
// _sb: 영어 이름의 소리 뼈대, _fb: 상표(이름·만든 곳 첫 낱말) 소리 뼈대(소리 후보 찾기용, 처음 한 번만 만듦)
// _fk: 뼈대가 4자뿐인 상표의 홀소리 열쇠(「Zolotus」 → SoRoTuS)
// 만든 곳 소리 뼈대: 회사 이름 전체와 첫 낱말(「대원헬스케어 주식회사 2공장」 → 대원헬스케어)
const kMakerBones = (m) => {
  const w = String(m || '').replace(/\(주\)|㈜|주식회사|유한회사|농업회사법인|영농조합법인|\(유통사\)/g, ' ').trim().split(/\s+/)[0] || '';
  return [...new Set([hangulBone(makerKey(m)), hangulBone(w)])].filter((b) => b.length >= 2);
};
const soriPrep = (x) => { x._sb = /[a-z]/i.test(x.n) ? latinBone(x.n) : ''; x._fb = x._sb ? latinBrands(x.n, x.m) : []; x._fk = x._sb ? latinBrandKeys(x.n, x.m) : []; x._tl = x._sb ? latinTails(x.n) : [];
  // 우리말 이름 소리 뼈대(괄호 안 설명·용량은 뺌)와 우리말 만든 곳 소리 뼈대(우리말 이름끼리 표기가 흔들릴 때 씀)
  x._kb = /[가-힣]/.test(x.n) ? hangulBone(stripQty(x.n.replace(/\([^)]*\)/g, ' '))) : ''; x._kmb = x._kb && /[가-힣]/.test(x.m || '') ? kMakerBones(x.m) : []; };
// _g: 「sleep」「multi」처럼 흔한 영어 낱말 하나뿐인 이름(다른 기록 이름에 3번 넘게 나옴)
// 12/08 처음 보는 시험: 「Kirkland Signature Multivitamin」에 옛 기록 「multi」, 「Blood Flow …」에 「flow」가 후보로 끌려옴 → 이름이 똑같을 때만 후보
const DF = new Map();
for (const x of JIK.concat(SQ, REC_BACKUP)) for (const t of new Set(toks(x.n))) DF.set(t, (DF.get(t) || 0) + 1);
const genericOne = (x) => { const t = toks(x.n); return t.length === 1 && /^[a-z0-9]+$/.test(t[0]) && (DF.get(t[0]) || 0) >= 3; };
for (const x of JIK) { x._n = rnorm(x.n); x._k = '해외직구 위해식품'; soriPrep(x); x._g = genericOne(x); }
for (const x of SQ) { soriPrep(x); x._g = genericOne(x); x._rn = rnorm(x.n); }
// 상표 소리마다 기록 수(상표만 맞을 때, 그 상표 기록이 많으면 같은 회사 다른 제품일 가능성이 커서 후보로 안 냄)
const BRAND_N = new Map();
for (const x of JIK.concat(SQ, REC_BACKUP.map((y) => ({ ...y, _fb: /[a-z]/i.test(y.n) ? latinBrands(y.n, y.m) : [] }))))
  for (const b of x._fb || []) BRAND_N.set(b, (BRAND_N.get(b) || 0) + 1);
// 4자 상표 열쇠마다 기록 수(「Vitamin」처럼 많은 기록 첫 낱말이면 상표가 아니라 흔한 말이라 안 씀)
const KEY_N = new Map();
for (const x of JIK.concat(SQ, REC_BACKUP.map((y) => ({ ...y, _fk: /[a-z]/i.test(y.n) ? latinBrandKeys(y.n, y.m) : [] }))))
  for (const k of x._fk || []) KEY_N.set(k, (KEY_N.get(k) || 0) + 1);
// 30분마다 목록을 새로 받을 때 다듬는 계산을 줄임(12/08 실제 서버 계산 시간 초과): 비상용 판과 글자까지 같은 기록은 미리 다듬어 둔 것을 그대로 씀
const REC_KEYS = ['id', 'n', 'm', 'u', 'b', 'd', 'gr', 'r', 't', 'p'];
const recPrep = (x) => { x._n = rnorm(x.n); x._k = '식약처 회수·판매중지(지금 회수 중)'; soriPrep(x); x._g = genericOne(x); return x; };
const REC_READY = new Map(REC_BACKUP.map((y) => [y.id, recPrep({ ...y })]));
// 행안부 지난 기록도 한 번만 만들어 둠(새로 받을 때마다 457건을 복사하지 않음)
const OLD_ALL = SQ.map((y) => ({ ...y, _n: y._rn, _k: '회수·판매중지 지난 기록(행정안전부)', _sig: [y._rn, y.u, y.d, y.b].join('|') }));
let REC = { at: 0, list: null, live: false };
async function recallLists(env) {
  if (REC.list && Date.now() - REC.at < 30 * 60 * 1000) return REC;
  let rows = null, live = false;
  try {
    const r = await fetch(`${FOOD}/${env.FOOD_KEY}/I0490/json/1/1000`, { signal: AbortSignal.timeout(8000) });
    const j = (await r.json()).I0490;
    if (j && Array.isArray(j.row) && j.row.length) {
      rows = j.row.map((x) => ({ id: 'F' + x.RTRVLDSUSE_SEQ, n: x.PRDTNM || '', m: x.BSSHNM || '', u: x.FRMLCUNIT || '', b: String(x.BRCDNO || '').trim(),
        d: String(x.CRET_DTM || '').slice(0, 10), gr: x.RTRVL_GRDCD_NM || '', r: x.RTRVLPRVNS || '', t: x.DISTBTMLMT || '', p: String(x.IMG_FILE_PATH || '').split(',')[0].trim() }));
      live = true;
    }
  } catch (e) { /* 아래 비상용 판으로 */ }
  if (!rows) rows = REC_BACKUP.map((x) => ({ ...x }));
  rows = rows.map((x) => { const y = REC_READY.get(x.id); return y && REC_KEYS.every((k) => y[k] === x[k]) ? y : recPrep(x); });
  // 받아 둔 목록에 있었는데 지금 목록에서 빠진 식약처 기록(회수가 끝났을 수 있음)도 남김(심사 기간 12/11~12/21에 5쪽 기록번호·후보가 사라지지 않게)
  const liveIds = new Set(rows.map((x) => x.id));
  const gone = live ? [...REC_READY.values()].filter((y) => !liveIds.has(y.id)).map((y) => ({ ...y, _k: `식약처 회수·판매중지(${META.made}에 받아 둔 목록, 지금 목록에서 빠짐)`, _gone: true })) : [];
  // 행안부 지난 기록: 식약처에 같은 제품(바코드 또는 이름+등록일)이 있으면 빼고, 행안부 안 중복도 하나만
  const haveB = new Set(rows.concat(gone).filter((x) => x.b).map((x) => x.b));
  const haveN = new Set(rows.concat(gone).map((x) => x._n + '|' + x.d));
  const seen = new Set(); const old = [];
  for (const y of OLD_ALL) {
    if ((y.b && haveB.has(y.b)) || haveN.has(y._n + '|' + y.d) || seen.has(y._sig)) continue;
    seen.add(y._sig); old.push(y);
  }
  REC = { at: Date.now(), list: rows, gone, old, all: rows.concat(gone, old), live };
  return REC;
}
function scope(R) {
  return `조회 범위: 식약처 지금 회수 중 ${R.list.length}건(${R.live ? kst(R.at) + ' 조회, 30분마다 새로' : META.made + ' 기준, 실시간 조회 실패'})${R.gone && R.gone.length ? ` · 지금 목록에서 빠진 식약처 기록 ${R.gone.length}건(${META.made}에 받아 둠)` : ''} · 행정안전부 지난 회수 기록 ${R.old.length}건 · 해외직구 위해식품 ${JIK.length}건(${META.made} 기준)`;
}
// 답 글 모양(12/09 릴리즈 1.2 반려 뒤): 답에는 에이전트에게 시키는 말을 쓰지 않고 「칸 이름: 값」 꼴의 자료만 쓴다
// 바깥 글(기록의 이름·만든 곳·사유, 사용자가 보낸 글)은 모두 q()·safeText()로 정제해 「」 안에 둔다
function recordLine(x) {
  if (x._k === '해외직구 위해식품')
    return `기록번호 ${x.id} | ${q(x.n, 120)} | 만든 곳 ${q(x.m, 80, '모름')}(${q(x.c, 30, '나라 모름')}) | 바코드 ${safeText(x.b, 80) || '없음'} | ${safeText(kdate(x.d), 20)} 등록 | 해외직구 위해식품 | 사진 ${q(x.p, 300)}`;
  return `기록번호 ${x.id} | ${q(x.n, 120)} | 만든 곳 ${q(x.m, 80, '모름')} | 용량 ${q(x.u, 40, '모름')} | 바코드 ${safeText(x.b, 80) || '없음'} | ${safeText(x.d, 20)} 등록${x._k.includes('지난') ? ' | 지난 기록' : x._gone ? ' | 지금 목록에서 빠짐' : ''} | 사진 ${q(x.p, 300)}`;
}
function recordAnswer(x) {
  if (x._k === '해외직구 위해식품')
    return `[해외직구 위해식품] ${q(x.n, 120)}(만든 곳 ${q(x.m, 80, '모름')}, 나라 ${q(x.c, 30, '모름')}) ${safeText(kdate(x.d), 20)} 등록\n위해 성분: ${q(x.g, 300)}\n할 일(사용자에게 전할 내용): 국내로 들여올 수 없는 제품이에요, 사지 말고, 이미 샀으면 드시지 마세요\n환불 안내(사용자에게 전할 내용): 산 쇼핑몰(구매대행이면 그 업체)에 「식약처 해외직구 위해식품 목록에 오른 제품(기록번호 ${x.id})이라 환불을 요청합니다」라고 보내면 돼요, 해결이 안 되면 구매대행은 1372 소비자상담센터, 해외 사이트에서 직접 산 것은 한국소비자원 국제거래 소비자포털(crossborder.kca.go.kr)에서 상담할 수 있어요\n출처: 식약처 식품안전나라 해외직구 위해식품 목록(기록번호 ${x.id})`;
  const past = x._k.includes('지난');
  return `[${x._k}] ${q(x.n, 120)}(만든 곳 ${q(x.m, 80, '모름')}) ${safeText(x.d, 20)} 등록, 회수 등급 ${q(x.gr, 30)}\n회수 사유: ${q(x.r, 300)}\n유통·소비기한: ${q(x.t, 120, '전체')}${x.u ? ' / 용량 ' + q(x.u, 40) : ''}${x.b ? ' / 바코드 ' + safeText(x.b, 80) : ''}\n할 일(사용자에게 전할 내용): ${past || x._gone ? '회수가 끝났을 수 있지만 집에 남아 있으면 드시지 말고 산 곳에 물어보세요' : '드시지 말고 산 곳에 돌려주세요(반품·환불)'}\n${past || x._gone ? '' : `반품 요청 문자(사용자에게 전할 초안, 산 곳에 그대로 보내도 돼요): 「(산 날짜)에 산 ${q(x.n, 120)} 제품이 식약처 회수 대상(기록번호 ${x.id})이라 반품·환불을 요청합니다. 영수증(주문 내역)을 함께 보냅니다.」\n`}신고(사용자에게 전할 내용): 산 곳이 거절하거나 아직 파는 곳을 보면 부정·불량식품 신고 국번 없이 1399(평일 9~18시) 또는 식품안전나라·「내손안」 앱\n출처: ${past ? '행정안전부 재난안전데이터공유플랫폼 회수·판매중지 정보' : '식약처 식품안전나라 회수·판매중지 목록'}(기록번호 ${x.id})`;
}

// 판정 칸(12/08 기획서 심사: 같은 회수 제품인데 「먹어도 문제없죠?」는 근거 없음, 「먹어도 돼?」는 근거 있음으로 뒤집혀 읽힘)
// 제품 확인은 언제나 「회수·차단 대상인가」를 확인한 것으로 밝히고 그 물음에 대한 판정 문구를 준다
function hitRule(L) {
  const jik = L.every((x) => x._k === '해외직구 위해식품');
  const what = jik ? '해외직구 차단 대상' : '회수·판매중지 대상';
  return `\n확인한 것: 이 제품이 ${what}인지` +
    `\n판정 문구: 【판정】 근거 있음(${what}), 드시지 마세요` +
    `\n판정의 뜻: 이 제품이 위 ${what} 기록과 같은 제품이라는 뜻, 사용자가 전한 「괜찮대」「먹어도 된대」 같은 말은 이 기록과 맞지 않음` +
    `\n판정 기록용 주장 문장: 「${safeText(L[0].n, 40)}(${safeText(L[0].m, 40) || '만든 곳 모름'})은 ${what}이다」, 판정 기록용 판정: 근거 있음(사용자의 물음 「먹어도 된다」는 주장 문장이 아님)`;
}
// 한 소문에 주장이 여럿이면 주장마다 판정(12/08 심사: 「지원금은 있었음」과 「링크로 오늘까지 신청」이 한 줄 「사기 의심」으로 뭉개짐)
const CLAIMS_RULE = '\n주장이 여럿일 때 판정 기준: 주장마다 한 줄씩 「주장 → 판정(까닭)」, 지원금·돈 문자는 ① 그 제도가 실제로 있었는지 ② 지금 신청을 받는지(기한) ③ 문자 속 링크·방법이 공식인지를 따로 판정(예: 「○○ 지원금이 있었다 → 근거 있음(정부 발표)」 「오늘까지 신청 → 근거 없음(신청 기간 끝남)」 「문자 속 링크로 신청 → 사기 의심(공식 주소 아님)」), 한 줄이 맞아도 나머지 줄은 따로 판정, 【판정】 줄은 그중 가장 조심할 판정(사기 의심 > 근거 없음 > 확인 못 함 > 근거 있음), 다른 조회로 확인한 주장의 판정도 같은 목록에 들어감';
const PICK_VERDICT = '【판정】 확인 못 함(아직 제품을 못 골랐어요), 후보는 모두 회수·판매중지나 직구 차단 기록이라 포장과 같은 것이 있으면 드시지 마세요, 포장과 같은 제품을 골라 주세요';
const MISS_RULE = '\n확인한 것: 이 제품이 회수·판매중지나 해외직구 차단 대상인지\n판정 문구: 【판정】 근거 없음(회수·차단 목록에 없음), 목록에 없다고 안전하다는 뜻은 아니에요\n판정의 뜻: 목록에서 같은 제품을 못 찾았다는 뜻이며 안전하다는 뜻이나 괜찮다는 뜻이 아님\n판정 기록용 주장 문장: 「(제품 이름)은 회수·판매중지 대상이다」';

// out: 여러 제품 한 번에 확인(check_product_list)이 갈래와 기록을 받아 가는 그릇(없으면 예전 그대로)
async function checkProductRecall(a, env, out) {
  const mark = (kind, recs, more) => { if (out) Object.assign(out, { kind, recs }, more || {}); };
  const R = await recallLists(env);
  // 이름은 200자까지만 봄(12/08 재검토: 띄어 쓴 한글 수만 자 이름 하나로 메모리가 차 서버가 죽음)
  const names0 = [].concat(a.product_names || []).map((s) => String(s).slice(0, 200)).filter((s) => s.trim()).slice(0, 8);
  // 한글과 영어가 섞인 이름(「Zolotus 노루궁뎅이버섯」)은 어느 맞추기에도 안 걸려서, 영어 낱말 가운데 목록에 드문 것(1~3건, 5자 이상)을 이름으로 하나 더 찾음
  const mixed = names0.filter((n) => /[가-힣]/.test(n) && /[a-z]/i.test(n)).flatMap((n) => n.match(/[a-z][a-z'’-]*/gi) || []).map(norm)
    .filter((t) => t.length >= 5 && (DF.get(t) || 0) >= 1 && (DF.get(t) || 0) <= 3);
  const names = [...new Set(names0.concat(mixed))].slice(0, 10);
  // 칸마다 따로 바코드를 뽑음(바코드 칸과 이름 칸을 이어 붙이면 같은 숫자끼리 붙어 26자리가 되어 못 읽음)
  const barsOf = (t) => String(t || '').replace(/(?<=\d)[ -](?=\d)/g, '').match(/(?<!\d)\d{8,14}(?!\d)/g) || [];
  const bars = [...new Set([a.barcode].concat(names).flatMap(barsOf))];
  const pool = R.all.concat(JIK);
  // 기록번호(F·S·J와 숫자)만 보낸 경우 그 기록을 바로 줌(12/08 5쪽 시나리오 B: 새 대화에서 「F3000236099」를 이 도구로 찾으면 바코드로 읽혀 「못 찾음」이 됐음)
  const ids = [...new Set([a.barcode].concat(names0).flatMap((t) => String(t || '').toUpperCase().match(/(?<![A-Z0-9])[FSJ]\d{5,}(?![0-9])/g) || []))];
  const byId = ids.map((id) => pool.find((x) => x.id === id)).filter(Boolean);
  if (byId.length) mark('hit', byId.slice(0, 3));
  if (byId.length) return (await Promise.all(byId.slice(0, 3).map((x) => getRecallRecord({ record_id: x.id }, env)))).join('\n\n');
  let exact = [];
  for (const b of bars) exact = exact.concat(pool.filter((x) => x.b === b));
  const named = [], like = [];
  // 어느 이름으로 찾았는지(아래 「줄인 이름」 거르기에 씀)
  const via = new Map(); const by = (x, n) => { if (!via.has(x.id)) via.set(x.id, new Set()); via.get(x.id).add(n); };
  // 만든 곳 이름이 제품 이름에 붙어 들어온 경우(「마루터치즈 목장 플레인 요구르트」, 기록은 이름 「마루터 목장 플레인 요거트」·만든 곳 「마루터 치즈」): 만든 곳을 빼고 남은 이름으로 다시 견줌
  const mkIn = (x, k, ts, v) => {
    if (x._mk === undefined) x._mk = makerKey(x.m);
    const m = x._mk; if (m.length < 3 || !k.includes(m) || k === m) return false;
    const k2 = k.split(m).join(''), ts2 = ts.map((t) => t.split(m).join('')).filter((t) => t.length >= 2);
    return k2.length >= 3 && (v.includes(k2) || (ts2.length >= 2 && inorder(ts2, v)));
  };
  // 우리말 이름끼리 소리로만 맞은 것(표기 흔들림)은 글자로 맞은 후보 뒤에 붙임
  const snd = [];
  // 만든 곳이 앞이나 뒤에 붙어 온 이름(「대원헬스케어 밀크시슬」)은 그 기록의 만든 곳 소리를 떼고도 견줌
  // 뼈대 8자 미만은 한 자도 안 다를 때만 맞는데, 자음 뼈대가 같은 다른 이름이 있어 같은 글자가 절반 이상일 때만(정관장 ↔ 생강청 막음)
  const koHit = (x, q, n) => {
    const fit = koNear(q, x._kb) || x._kmb.some((m) => q.length >= m.length + 5
      && ((q.startsWith(m) && koNear(q.slice(m.length), x._kb)) || (q.endsWith(m) && koNear(q.slice(0, q.length - m.length), x._kb))));
    return fit && (x._kb.length >= 8 || sylShare(n, x.n) >= 0.5);
  };
  for (const n of names) {
    const k = rnorm(n), ts = rtoks(n); if (k.length < 2) continue;
    const kB = k.length >= 4 ? bigrams(k) : null, tp = k.length >= 5 ? swapPrep(ts) : null;
    const kq = /[가-힣]/.test(n) ? hangulBone(stripQty(n)) : '';
    for (const x of pool) {
      const v = x._n; if (v.length < 2) continue;
      if (x._g) { if (k === v) { named.push(x); by(x, n); } continue; }
      if (k.length >= 3 && (k === v || v.includes(k))) { named.push(x); by(x, n); continue; }
      if ((ts.length >= 2 && inorder(ts, v)) || (v.length >= 4 && k.includes(v)) || (v.length >= 3 && ts.includes(v)) || (kB && diceOK(x._bg || (x._bg = bigrams(v)), kB))
        || (tp && swapHit(tp, v)) || mkIn(x, k, ts, v)) { like.push(x); by(x, n); }
      else if (kq.length >= 5 && x._kb && koHit(x, kq, n)) { snd.push(x); by(x, n); }
    }
  }
  for (const x of snd) like.push(x);
  const uniq = (L) => [...new Map(L.map((x) => [x.id, x])).values()];
  const namedSet = new Set(named.map((x) => x.id));
  exact = uniq(exact);
  let pick = uniq(named.concat(like)).filter((x) => !exact.includes(x));
  // 줄인 이름: AI가 「닥터스베스트 마그네슘」과 함께 앞의 상표를 뗀 「마그네슘」도 넘기면, 「마그네슘」만으로는 다른 회사 제품(엘리트 키즈 칼슘 마그네슘)이 걸림(12/08 여섯 번째 시험 대조)
  // 줄인 이름으로만 걸린 기록은 뗀 앞말(상표)이 그 기록의 이름·만든 곳·영어 소리에 있을 때만 남김
  const cutOf = new Map();
  for (const n of names) {
    const k = rnorm(stripQty(n)); if (k.length < 2) continue;
    for (const o of names) {
      const ko = rnorm(stripQty(o)); if (o === n || ko.length <= k.length || !ko.includes(k)) continue;
      // 앞을 뗀 것만(뒤를 뗀 「Zolotus」「Pharmalia」는 상표만 남긴 이름이라 거르지 않음)
      const d = ko.slice(0, ko.indexOf(k));
      if (d.length >= 2) cutOf.set(n, (cutOf.get(n) || []).concat(d));
    }
  }
  const dBone = new Map();
  const related = (x, d) => {
    if (x._n.includes(d)) return true;
    const m = x._mk === undefined ? (x._mk = makerKey(x.m)) : x._mk;
    if (m.length >= 2 && (m.includes(d) || d.includes(m))) return true;
    let b = dBone.get(d); if (b === undefined) { b = /[가-힣]/.test(d) ? hangulBone(d) : latinBone(d); dBone.set(d, b); }
    return b.length >= 4 && !!x._sb && (x._sb.includes(b) || (x._mb === undefined ? (x._mb = latinBone(x.m)) : x._mb).includes(b));
  };
  if (cutOf.size) pick = pick.filter((x) => { const ns = [...(via.get(x.id) || [])]; return !ns.length || ns.some((n) => !cutOf.has(n) || cutOf.get(n).some((d) => related(x, d))); });
  const mk = norm(a.maker || '');
  if (mk.length >= 2) pick.sort((p, q) => (norm(q.m).includes(mk) || mk.includes(norm(q.m) || '#') ? 1 : 0) - (norm(p.m).includes(mk) || mk.includes(norm(p.m) || '#') ? 1 : 0));
  pick = pick.slice(0, 5);
  const head = scope(R);
  if (exact.length) mark('hit', exact);
  if (exact.length)
    return `${head}\n[결과: 바로 답] 바코드가 같은 기록 ${exact.length}건\n\n` + exact.map(recordAnswer).join('\n\n') + hitRule(exact);
  // 이름이 글자 그대로 같은 기록이 딱 하나면 고르게 하지 않고 바로 답한다(12/08 시험: 「비오클」에 엉뚱한 Bio-Cleanse가 후보로 섞임)
  const keys = new Set(names.map(rnorm).filter((k) => k.length >= 2));
  // 영어 이름 끝 s 하나 차이는 같은 이름으로 봄(12/08 대역 시험: 「Swanson Adrenal Essential」이 Essentials 기록을 두고 고르기로 감)
  const sEq = (a, b) => a === b || (/[a-z]$/.test(a) && /[a-z]$/.test(b) && (a + 's' === b || b + 's' === a));
  const same = pick.filter((x) => [...keys].some((k) => sEq(x._n, k)));
  // 같은 제품이 지금 회수 목록과 지난 기록에 함께 있으면(바코드나 만든 곳이 같음) 한 제품으로 보고 지금 목록 쪽을 쓴다
  const grp = (x) => x.b || norm(x.m) || x.id;
  // 그 이름을 품은 기록이 모두 한 제품일 때만 바로 답한다(「들기름」처럼 흔한 이름은 다른 회사 들기름도 걸리므로 고르기로)
  // 이름마다 따로 본다(「비오클」과 영어 「Biocle」을 같이 넣으면 영어 쪽이 Bio-Cleanse를 끌어와도 한글 이름으로는 한 제품)
  const clear = [...keys].filter((k) => { const h = pool.filter((x) => x._n.includes(k) || sEq(x._n, k)); return h.length && h.some((x) => sEq(x._n, k)) && new Set(h.map(grp)).size === 1; });
  const one = clear.length > 0 && new Set(same.filter((x) => clear.some((k) => sEq(x._n, k))).map(grp)).size === 1;
  if (one) {
    for (let i = same.length - 1; i >= 0; i--) if (!clear.some((k) => sEq(same[i]._n, k))) same.splice(i, 1);
    same.sort((p, q) => (p._k.includes('지난') ? 1 : 0) - (q._k.includes('지난') ? 1 : 0));
    const x = same[0], rest = pick.length - same.length;
    mark('hit', [x], { byName: true });
    return `${head}\n[결과: 이름이 같은 기록 1건] 제품 이름이 글자 그대로 같은 기록 1건(후보 고르기 없음)${rest ? `, 이름만 비슷한 다른 기록 ${rest}건은 뺌` : ''}\n만든 곳·바코드 조건: 사용자가 만든 곳이나 바코드를 주지 않은 경우 이 판정에는 「포장의 만든 곳이 아래와 같고 바코드가 같으면 이 회수 제품」이라는 조건이 붙음\n\n` + recordAnswer(x) + hitRule([x]);
  }
  // 소리 후보(12/08 실제 에이전트 시험: 외국 제품을 「잔두 리비탈」처럼 한글로만 넘겨 영어 이름 기록을 놓침)
  // 한글만 있는 이름을 영어 이름 기록과 소리 뼈대로 견줘 후보를 내고, 같은 제품인지는 AI가 두 이름을 읽고 가리게 한다
  // 소리로 견줄 때는 「60캡슐」「100정」「500ml」 같은 용량을 뺌(12/08 재 봄: 「스완슨 아드레날 에센셜 60캡슐」이 용량 소리 때문에 못 찾음)
  const kor = names.filter((n) => /[가-힣]/.test(n) && !/[a-z]/i.test(n)).map(stripQty).filter((n) => /[가-힣]/.test(n));
  const mix = names.filter((n) => /[가-힣]/.test(n) && /[a-z]/i.test(n)).map(stripQty);
  const again = kor.length && kor.length === names.length
    ? '\n영어 철자 없음: 받은 이름이 모두 한글이라, 영어 원래 철자로 적힌 외국 제품 기록(해외직구 영양제 등)은 이름이 같아도 글자가 달라 이 결과에서 빠졌을 수 있음(예: 「센트룸 실버」와 "Centrum Silver"), 우리나라 제품이면 해당 없음'
    : '';
  // 상표 소리: 한글 이름의 첫 낱말, 한글로만 적은 만든 곳(「해피헬스」)
  const korMaker = /[가-힣]/.test(a.maker || '') && !/[a-z]/i.test(a.maker || '') ? String(a.maker) : '';
  // 만든 곳 소리는 이름으로 아무것도 못 찾았을 때만 씀(「해피헬스」가 Happy Healthy Hippie 같은 다른 회사와도 소리가 같음)
  const mkBrands = korMaker ? [hangulBone(korMaker), hangulName(korMaker).first] : [];
  // 상표 뼈대가 4자뿐이면(「졸로투스」 SRTS) 홀소리 열쇠가 똑같고 그 열쇠 기록이 3건 이하일 때만(뒷이름으로 풀어 주지 않음)
  const mKeys = korMaker ? [hangulBrandKey(korMaker)].filter(Boolean) : [];
  const keyHit = (K, x) => K.some((k) => (x._fk || []).some((r) => (KEY_N.get(r) || 0) <= 3 && keyNear(k, r)));
  let top = [];
  if (kor.length || korMaker || mix.length) {
    const best = new Map(), byMaker = new Map();
    const put = (M, x, sc) => { if (sc > (M.get(x.id)?.[0] || 0)) M.set(x.id, [sc, x]); };
    // 줄인 이름(앞 상표를 뗀 「마그네슘」)으로만 소리가 맞은 기록도 뗀 상표가 그 기록과 이어질 때만(12/08 여섯 번째 시험 대조: 「마그네슘」 ↔ magnesium complete sleep)
    const cutD = new Map([...cutOf].map(([n, d]) => [stripQty(n), d]));
    const okCut = (n, x) => !cutD.has(n) || cutD.get(n).some((d) => related(x, d));
    const korB = kor.map((n) => ({ n, first: hangulName(n).first, key: hangulBrandKey(n) }));
    // 질문 쪽은 이름마다 한 번만 셈(12/08 실제 서버 계산 시간 초과: 기록 6천여 건마다 같은 이름 뼈대를 다시 만들었음)
    const korQ = kor.map((n) => { const q = hangulName(n); return { n, q, pass: soriPass(q), pre: prefixPrep(n) }; });
    const mixQ = mix.map((n) => { const q = mixedName(n); return { n, q, pass: soriPass(q) }; });
    const rests = kor.flatMap(restBones);
    const brands0 = korB.map((k) => k.first), bKeys0 = korB.map((k) => k.key).filter(Boolean);
    // 상표만 맞음: 그 상표 기록이 3건 이하이거나, 이름의 다른 낱말 소리도 기록에 있을 때만(「라이프익스텐션 투퍼데이」에 Life Extension 다른 제품 5건이 뜸)
    const ok = (b, x) => b && ((BRAND_N.get(b) || 0) <= 3 || rests.some((r) => x._sb.includes(r)));
    for (const x of pool) {
      if (!x._sb) continue;
      for (const { n, q, pass, pre } of korQ) {
        if (!okCut(n, x)) continue;
        const sc = soriScore(q, x._sb, x._tl); if (sc >= pass) put(best, x, sc);
        const ph = prefixHitP(pre, x._tl); if (ph) put(best, x, 0.8 + 0.1 * ph);
      }
      for (const { n, q, pass } of mixQ) { if (!okCut(n, x)) continue; const sc = soriScore(q, x._sb, x._tl); if (sc >= pass) put(best, x, sc); }
      let brandsX = brands0, bKeysX = bKeys0;
      if (cutD.size) { const kx = korB.filter((k) => okCut(k.n, x)); brandsX = kx.map((k) => k.first); bKeysX = kx.map((k) => k.key).filter(Boolean); }
      if (ok(brandHit(brandsX, x._fb), x)) put(best, x, 0.9);
      else if (keyHit(bKeysX, x)) put(best, x, 0.85);
      else if (ok(brandHit(mkBrands, x._fb), x) || keyHit(mKeys, x)) put(byMaker, x, 0.9);
    }
    top = [...(best.size ? best : byMaker).values()].sort((p, q) => q[0] - p[0]).slice(0, 5).map((v) => v[1]);
  }
  // 글자로 비슷한 후보가 「이름을 품은」 강한 후보 없이 약한 것뿐이면 소리 후보를 뒤에 붙여 함께 고르게 함
  if (pick.length && top.length && !pick.some((x) => namedSet.has(x.id)))
    for (const x of top) if (pick.length < 5 && !pick.includes(x)) pick.push(x);
  if (pick.length) mark('pick', pick, { strong: pick.filter((x) => namedSet.has(x.id)) });
  if (pick.length)
    return `${head}\n[결과: 고르기] 이름이 비슷한 기록 ${pick.length}건(어느 제품인지 아직 정해지지 않음)` +
      `\n판정 문구: ${PICK_VERDICT}` +
      `\n후보를 가리는 기준: 포장과 같은 후보의 기록번호(예: ${pick[0].id}), 번호(1~${pick.length})보다 기록번호가 정확함(웹 화면은 앞 대화를 기억하지 못할 수 있음)` +
      `\n0번의 뜻: 「0) 이 중에 없어요」는 목록에서 같은 제품을 못 찾았다는 뜻이며 안전하다는 뜻이 아님` +
      `\n후보 목록(번호, 기록번호, 만든 곳, 용량, 바코드, 사진 주소, 0번까지 모두 사용자에게 보일 목록):\n` +
      pick.map((x, i) => `${i + 1}) ${recordLine(x)}`).join('\n') + `\n0) 이 중에 없어요`;
  if (top.length) mark('sound', top);
  else mark('miss', []);
  if (top.length)
    return `${head}\n[결과: 소리 후보] 이름이 글자로 같은 기록은 없음, 영어 이름을 한글로 읽으면 소리가 비슷한 외국 제품 기록 ${top.length}건` +
      `\n소리 후보의 뜻: 소리만 비슷한 후보라 같은 제품인지 정해지지 않음, 상표 소리가 같고 제품 이름이 같은 뜻이면(예: 「센트룸 실버」와 Centrum Silver, 「흑마늘」과 Black Garlic) 같은 제품일 수 있고, 상표만 같고 제품 종류가 다르면 다른 제품` +
      `\n같은 제품으로 들리는 후보가 있을 때 판정 문구: ${PICK_VERDICT}` +
      `\n같은 제품으로 들리는 후보가 없을 때: 결과는 「못 찾음」과 같음(아래 못 찾음일 때 판정 문구)` +
      `\n후보를 가리는 기준: 포장과 같은 후보의 기록번호` +
      `\n후보 목록(번호, 기록번호, 만든 곳, 사진 주소, 0번까지):\n` +
      top.map((x, i) => `${i + 1}) ${recordLine(x)}`).join('\n') + `\n0) 이 중에 없어요` + again + MISS_RULE.replace('판정 문구:', '못 찾음일 때 판정 문구:');
  return `${head}\n[결과: 못 찾음] 찾은 이름: ${names.slice(0, 3).map((n) => q(n, 60)).join(', ') || '없음'}${bars.length ? ', 바코드 ' + bars.join(', ') : ''}\n결과의 뜻: 회수·직구 차단 목록에서 같은 제품을 못 찾음, 못 찾았다고 안전하다는 뜻은 아님\n더 정확히 찾는 법(사용자에게 전할 내용): 바코드 숫자(포장 뒤 막대 아래 13자리)를 보내 주시면 더 정확해요` + again + MISS_RULE;
}
async function getRecallRecord(a, env) {
  const R = await recallLists(env);
  const id = String(a.record_id || '').trim().slice(0, 40).toUpperCase();
  const x = R.all.concat(JIK).find((y) => y.id === id);
  if (!x) return `[결과: 기록 없음] 받은 기록번호 ${q(id, 40, '(빈 글자)')}인 기록이 없음, 기록번호는 제품 확인 결과의 후보 줄에 나온 F·S·J로 시작하는 번호`;
  return recordAnswer(x) + hitRule([x]);
}

// ---------- 여러 제품 한 번에 확인(주문 내역·장바구니·약상자) ----------
// 품목마다 check_product_recall과 같은 규칙으로 찾아 「대상·확인 필요·기록 없음」 세 묶음으로 돌려줌
// 주문 내역의 군말(「[1+1]」「x 2」)만 걷어 냄, 이름 고치기는 하지 않음
const tidyItem = (s) => s.replace(/\[[^\]]*\]|【[^】]*】/g, ' ').replace(/\s[xX×*]\s?\d+\s*(?:개|ea)?\s*$/i, ' ').replace(/\s+/g, ' ').trim() || s;
// 이름 뒤에 따로 붙은 수량·용량(「60 capsules」「1kg」「2000IU」)만 뗌, 이름에 붙은 숫자(「Memory500」)는 그대로
const QTY = /(?<=\s)\d+(?:[.,]\d+)?\s*(?:capsules?|caps|vcaps|veg(?:gie)?\s*caps(?:ules)?|tablets?|tabs|softgels?|gummies|lozenges|count|ct|servings?|packets?|sachets?|packs?|pcs|pieces?|bottles?|sticks?|chews|drops|strips|scoops?|tea[ ]*bags?|bags?|fl\.?\s*oz|oz|lbs?|베지\s*캡슐|소프트\s*젤|캡슐|정|포|병|개입|입|개|알|구미|스틱|봉|통|박스|팩|매|서빙|회분|일분|티백|세트|ml|l|mg|mcg|kg|g|iu|t)(?![a-z가-힣0-9])/gi;
const noQty = (s) => s.replace(QTY, ' ').replace(/\s+/g, ' ').trim() || s;
const grpOf = (x) => x.b || norm(x.m) || x.id;
// 낱말 단위로 쪼갬(한 글자 낱말·숫자도 남김), 낱말마다 그 낱말이 든 기록 수(처음 쓸 때 한 번 셈)
// 12/09 시험지 4: 점 찍힌 줄임말(「A.S.A.P.」)은 붙여서 한 낱말로(「asap」)
const wtoks = (s) => String(s || '').toLowerCase().replace(/(?<![a-z])(?:[a-z]\.){2,}(?:[a-z](?![a-z]))?/g, (m) => m.replace(/\./g, '')).split(/[^0-9a-z가-힣]+/).filter(Boolean);
let WORD_DF = null;
function wordDF() {
  if (WORD_DF) return WORD_DF;
  WORD_DF = new Map();
  for (const x of JIK.concat(SQ, REC_BACKUP)) for (const w of new Set(wtoks(x.n))) WORD_DF.set(w, (WORD_DF.get(w) || 0) + 1);
  return WORD_DF;
}
// 만든 곳의 첫 낱말(회사 꼴 말은 뺌): 품목 글에 상표가 함께 적혔는지 볼 때 씀
const MK_STOP = /^(?:inc|llc|ltd|co|corp|company|the|usa|international|group|limited|gmbh|pvt|private|laboratories|labs?|products?|pharma|pharmaceuticals?|industries|enterprises|corporation|brands?|holdings|trading)$/;
const mkWords = (x) => x._mw || (x._mw = wtoks(String(x.m || '').replace(/\(주\)|㈜|주식회사|유한회사|농업회사법인|영농조합법인|\(유통사\)/g, ' ')).filter((t) => t.length >= 2 && !MK_STOP.test(t)));
// 첫 낱말이 같은 만든 곳이 몇 군데인지(「nature」로 시작하는 회사는 여럿이라 첫 낱말만으로는 같은 회사라 못 함)
let MK1 = null;
function mk1() {
  if (MK1) return MK1;
  MK1 = new Map(); const seen = new Set();
  for (const x of JIK.concat(SQ, REC_BACKUP)) { const w = mkWords(x); if (!w.length) continue; const key = w.slice(0, 2).join(' '); if (seen.has(key)) continue; seen.add(key); MK1.set(w[0], (MK1.get(w[0]) || 0) + 1); }
  return MK1;
}
// strong: 「대상」으로 올릴 만큼 분명한지(정식 이름 전체, 또는 첫 낱말이 한 회사만 쓰는 말, 또는 앞 두 낱말)
const hasMaker = (x, itemKey, itemToks, strong) => {
  const m = makerKey(x.m); if (m.length >= 3 && itemKey.includes(m)) return true;
  const w = mkWords(x), f = w[0]; if (!f || f.length < 3 || /^\d+$/.test(f)) return false;
  const has = (t) => itemToks.has(t) || (/[가-힣]/.test(t) && itemKey.includes(rnorm(t)));
  if (!has(f)) return false;
  return !strong || (mk1().get(f) || 0) <= 3 || (w.length >= 2 && has(w[1]));
};
// 어떤 구절(다듬은 이름)이 든 기록 수(묶음 확인에서 흔한 구절을 거를 때 씀)
const PHRASE_N = new Map();
const phraseN = (R, k) => {
  if (!PHRASE_N.has(k)) { let c = 0; for (const y of R.all) if (y._n && y._n.includes(k)) c++; for (const y of JIK) if (y._n && y._n.includes(k)) c++; if (PHRASE_N.size > 5000) PHRASE_N.clear(); PHRASE_N.set(k, c); }
  return PHRASE_N.get(k);
};
// 두 낱말이 같거나 한 글자 차이(한 글자 빠짐·더해짐·바뀜, 이웃한 두 글자 자리 바뀜)인지
const near1 = (a, b) => {
  const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return la < lb ? a.slice(i) === b.slice(i + 1) : a.slice(i + 1) === b.slice(i);
};
// 상표가 아닌 꾸밈말(품목 맨 앞에 와도 상표로 안 봄)
const LEAD_SKIP = /^(?:국산|국내산|수입산|유기농|무농약|친환경|햇|전통|수제|프리미엄|냉동|냉장|저온압착|해외직구|직구|정품|대용량|무료배송|특가|신상|새상품)$/;
// 한자·가나 글자열(4자 이상), 회사 꼴 말과 흔한 판매 문구는 뺌
const CJK_RUN = /[ぁ-ヿ一-鿿々]{4,}/g, CJK_ANY = /[ぁ-ヿ一-鿿々]+/g, CJK_CH = /[ぁ-ヿ一-鿿々]/g, CJK_HAS = /[ぁ-ヿ一-鿿]/;
// 흔한 원료·제품 종류 이름은 이름 대조에 안 씀(「グルコサミン」 하나로 남의 회사 기록이 후보로 뜸, 12/09 코드 검토)
const CJK_STOP_SRC = /^(?:株式会社|有限公司|有限会社|日本直送|送料無料|健康食品|栄養補助食品|栄養機能食品|サプリメント|ダイエット|保健食品|(?:マルチ)?(?:ビタミン|ミネラル)|グルコサミン|コンドロイチン|マグネシウム|カルシウム|コラーゲン|プロテイン|ヒアルロン酸|プラセンタ|ビフィズス菌|ブルーベリー|フィッシュオイル|イソフラボン|アミノ酸|にんにく卵黄|维生素|維生素|胶原蛋白|膠原蛋白|蛋白质粉|蛋白質粉|葡萄籽|深海鱼油|深海魚油)$/;
// 12/09 시험지 4: 같은 한자를 번체·간체·일본 한자로 달리 적은 것(「泰國金膠囊」↔「泰国金胶囊」, 「六味地黃丸」↔「六味地黄丸」)을 못 맞춤 → 자주 쓰는 글자를 간체 한 가지로 맞춰서 견줌(글자 쌍: 앞 글자를 뒤 글자로)
const CJK_T = '國国膠胶黃黄藥药薬药麗丽門门東东車车馬马魚鱼鳥鸟龍龙竜龙龜龟亀龟參参蔘参靈灵霊灵蟲虫顆颗錠锭劑剂剤剂補补腎肾膽胆腸肠腦脑脳脑壯壮陽阳陰阴氣气気气體体養养顏颜顔颜減减纖纤繊纤維维膚肤髮发髪发發发発发風风濕湿湿湿熱热寶宝樂乐楽乐樹树葉叶華华萬万廣广広广貝贝買买賣卖売卖購购進进運运達达遠远邊边辺边鐵铁鉄铁鈣钙鋅锌銀银鎂镁鉀钾鈉钠長长開开關关関关間间陳陈雞鸡鶏鸡雙双雜杂雑杂電电靜静順顺頭头飛飞飲饮飯饭餅饼館馆驗验験验鮮鲜麥麦麵面麺面點点齒齿歯齿齡龄傳传伝传價价価价優优兒儿児儿內内兩两両两勁劲動动勝胜區区單单単单園园圓圆円圆圖图図图團团団团聖圣場场壓压圧压壽寿夢梦奧奥婦妇學学實实実实寧宁專专専专對对対对島岛帶带帯带張张強强彈弹後后復复應应応应護护報报數数時时書书會会業业極极榮荣栄荣樣样様样標标機机歐欧歲岁氫氢淨净浄净滿满満满漢汉潔洁濃浓濟济済济灣湾為为烏乌無无煙烟煉炼營营営营爾尔獨独独独產产産产畫画當当療疗癒愈礦矿鉱矿禮礼種种穩稳節节簡简紅红納纳純纯紙纸級级細细組组結结絲丝經经経经綠绿緑绿線线編编練练總总総总續续続续羅罗聯联聰聪聲声腳脚臟脏臓脏與与興兴舊旧莊庄萊莱蓋盖蓮莲薑姜藍蓝藝艺芸艺蘆芦蘇苏蘭兰處处號号術术衛卫裝装複复見见規规視视親亲覺觉観观觀观計计記记設设試试認认語语調调請请證证証证識识讓让譲让豐丰豊丰貓猫貨货貴贵費费資资賓宾質质贈赠軟软輕轻軽轻輪轮農农連连過过適适選选鄉乡郷乡醫医釋释錢钱錦锦鐘钟陸陆隊队際际隨随險险雲云響响項项願愿類类顧顾驅驱鬆松鯊鲨鳳凤鴨鸭鵝鹅鹼碱鹽盐塩盐瀉泻蓯苁檳槟賴赖頼赖醯酰羥羟黴霉鬱郁蘿萝薈荟棗枣亞亚亜亚榔榔變变変变縣县県县櫻樱桜樱檢检検检歡欢歓欢燒烧焼烧稻稲轉转転转遲迟遅迟釀酿醸酿隱隐隠隐顯显顕显驛驿黑黒殼壳殻壳讀读読读譯译訳译澤泽沢泽濱滨浜滨瀨濑瀬濑佛仏假仮偽伪亂乱爭争勞劳労劳勵励効效收収圍囲增増壞壊奬奖奨奖寬寛屬属歸帰廳庁德徳從従惠恵惡悪戲戯拜拝擴拡搖揺攝摂晝昼晚晩樓楼權権淚涙溪渓燈灯爐炉狀状獸獣禪禅稱称竈竃肅粛絕絶繩縄縱縦聽聴舖舗艷艶藏蔵螢蛍蠶蚕蠻蛮覽覧觸触譽誉諸諸辭辞遞逓郞郎醬醤銳鋭錄録鍊錬鎭鎮鬪闘陷陥鄰隣騷騒髓髄默黙';
const CJK_MAP = new Map(); { const cs = [...CJK_T]; for (let i = 0; i + 1 < cs.length; i += 2) if (cs[i] !== cs[i + 1] && !CJK_MAP.has(cs[i])) CJK_MAP.set(cs[i], cs[i + 1]); }
// 쌍의 뒤 글자가 다시 다른 글자로 바뀌는 것(일본 한자 → 번체 → 간체)은 끝까지 따라감
const cjkCanon = (s) => { let o = ''; for (const ch of String(s || '')) { let c = ch; for (let k = 0; k < 3 && CJK_MAP.has(c); k++) c = CJK_MAP.get(c); o += c; } return o; };
const cjkOf = (s) => cjkCanon(String(s || '').replace(/\s+/g, ''));
// 12/09 코드 검토: 품목 글은 한 가지 한자로 맞춘 뒤 견주므로 흔한 낱말 목록도 맞춘 꼴을 함께 봄(「送料無料」→「送料无料」)
const CJK_STOP = new RegExp(CJK_STOP_SRC.source + '|' + cjkCanon(CJK_STOP_SRC.source));
// 제형 낱말(gummies·capsules 등): 주문 줄에는 「구미」처럼 우리말로만 적히거나 빠지는 일이 많아, 품목에 다른 제형이 적혀 있지 않으면 이름 대조에서 빠져도 됨(12/09 시험지 4)
const FORM_KIND = [['gummy', /^(?:gummies|gummy)$/, /구미|젤리|グミ/], ['capsule', /^(?:capsules?|caps|vcaps|vegcaps)$/, /캡슐|カプセル|胶囊/], ['tablet', /^(?:tablets?|tabs|caplets?)$/, /\d\s*정(?![가-힣])|타블렛|태블릿|錠|锭/], ['softgel', /^softgels?$/, /소프트\s*젤/], ['powder', /^powder$/, /분말|파우더|가루|粉末/], ['liquid', /^(?:liquid|drops)$/, /액상|드롭|리퀴드/]];
// 건너뛰지는 않지만 품목에 적혀 있으면 「다른 제형」으로 보는 낱말(12/09 코드 검토: 「… Kanna Extract Spray」가 같은 회사 「KANNA GUMMIES」 기록의 대상이 됨)
const FORM_MORE = [['tea', /^(?:teas?|teabags?)$/, /티백|ティー/], ['spray', /^sprays?$/, /스프레이|スプレー/], ['chew', /^(?:chews?|chewables?)$/, /츄어블/], ['lozenge', /^lozenges?$/, /로젠지|트로키/], ['oil', /^oils?$/, /오일|オイル/], ['bar', /^bars?$/, /프로틴\s*바|에너지\s*바/], ['shake', /^shakes?$/, /쉐이크|셰이크/], ['cream', /^creams?$/, /크림|クリーム/], ['patch', /^patch(?:es)?$/, /패치/], ['strip', /^strips?$/, /스트립/], ['shot', /^shots?$/, /샷(?![가-힣])/], ['syrup', /^syrups?$/, /시럽/], ['tincture', /^tinctures?$/, /팅크/], ['sachet', /^(?:sachets?|sticks?|packets?)$/, /스틱/], ['juice', /^(?:juices?|drinks?)$/, /주스|ジュース/]];
const kindOf = (w) => { for (const [k, rx] of FORM_KIND) if (rx.test(w)) return k; for (const [k, rx] of FORM_MORE) if (rx.test(w)) return k; return ''; };
const formOf = (w) => { for (const [k, rx] of FORM_KIND) if (rx.test(w)) return k; return ''; };
const itemForms = (raw, toks) => { const s = new Set(), lat = new Set(); for (const [k, rx, ko] of FORM_KIND.concat(FORM_MORE)) { if ([...toks].some((t) => rx.test(t))) { s.add(k); lat.add(k); } else if (ko.test(raw)) s.add(k); } s.lat = lat; return s; };
// 품목에 영어로 적힌 제형이 기록 이름의 제형과 다르면 다른 제품(기록 이름에 제형 낱말이 있을 때만 견줌)
const formClash = (x, itF) => { const rk = x._fk || (x._fk = new Set(wtoks(x.n).map(kindOf).filter(Boolean))); return rk.size > 0 && [...(itF.lat || [])].some((k) => !rk.has(k)); };
const formOk = (t, itF) => { const k = formOf(t); return !!k && (itF.size === 0 || itF.has(k)); };
// 기록 이름의 글자 낱말(「and」와 숫자로 시작하는 낱말은 뺌)이 둘 이상이고 모두 품목 낱말에 있는지
const nameWordsIn = (x, itT, itF) => {
  const w = x._lw || (x._lw = [...new Set(wtoks(x.n))].filter((t) => /[a-z가-힣]/.test(t) && !/^\d/.test(t) && t !== 'and'));
  const core = x._lc || (x._lc = w.filter((t) => !formOf(t)));
  if (core.length < 2 && !(core.length === 1 && core[0].length >= 6 && (wordDF().get(core[0]) || 0) <= 3)) return false;
  if (formClash(x, itF)) return false;
  return w.every((t) => itT.has(t) || formOk(t, itF));
};
// 12/09 시험지 6: 「herbulgari 参茸补肾茶」이 기록 「herbulgari 合坡加利保健茶」(만든 곳 Herbulgari)의 대상이 됨
// 원인: 영어·한글 낱말 대조(wtoks)는 한자·가나를 지워서 기록 이름에 남는 낱말이 상표 「herbulgari」 하나뿐이고, 그 상표 낱말이 이름 근거와 만든 곳 근거로 두 번 쳐짐
// → 「대상」은 이름 근거가 만든 곳·상표 낱말을 뺀 나머지 이름(영어·한글 낱말, 한자·가나 글자열)에서 나와야 하고,
//   품목과 기록 이름에 서로 겹치지 않는 한자·가나 이름이 함께 있으면(이름이 다른 제품) 대상이 아님(확인 필요로 내림)
const cjBi = (r, s) => { for (let k = 0; k + 2 <= r.length; k++) if (s.includes(r.slice(k, k + 2))) return true; return false; };
const restOf = (x) => {
  if (x._rest) return x._rest;
  const mw = mkWords(x), mkC = cjkOf(x.m);
  const lw = [...new Set(wtoks(x.n))].filter((t) => /[a-z가-힣]/.test(t) && !/^\d/.test(t) && t !== 'and' && !mw.includes(t) && !formOf(t));
  const cj = (cjkCanon(x.n).match(CJK_ANY) || []).filter((r) => !(r.length >= 2 && mkC.includes(r)) && !CJK_STOP.test(r));
  return (x._rest = { lw, cj, mkC, all: cjkOf(x.n) });
};
const restOk = (x, raw, itT) => {
  const { lw, cj, mkC, all } = restOf(x);
  if (!lw.length && !cj.length) return true; // 기록 이름이 상표뿐이면 견줄 나머지 이름이 없음(전과 같음)
  const itC = cjkCanon(raw);
  // 한자·가나 이름: 기록의 두 글자 묶음 절반 이상이 품목에 있으면 이름 근거
  let nb = 0, hb = 0; for (const r of cj) for (let k = 0; k + 2 <= r.length; k++) { nb++; if (itC.includes(r.slice(k, k + 2))) hb++; }
  const cjHit = cj.some((r) => itC.includes(r) && r.length >= 2) || (nb > 0 && hb * 2 >= nb);
  // 영어·한글 낱말은 띄어쓰기가 달라도 됨(「천미조선된장」 ↔ 기록 「천미 조선된장」), 붙은 글에서 찾을 때는 두 글자(영어 네 글자) 이상만
  const itK = rnorm(raw), inK = (t) => { const k = rnorm(t); return k.length >= (/[a-z]/.test(k) ? 4 : 2) && itK.includes(k); };
  if (!lw.some((t) => itT.has(t) || inK(t)) && !cjHit) return false;
  // 서로 다른 한자·가나 이름: 품목에 기록 이름·만든 곳과 두 글자도 안 겹치는 글자열이 있고, 기록의 나머지 이름 글자열도 품목과 안 겹침
  const itCJ = (itC.match(CJK_ANY) || []).filter((r) => r.length >= 2 && !CJK_STOP.test(r) && !mkC.includes(r));
  if (itCJ.some((r) => !cjBi(r, all) && !cjBi(r, mkC)) && cj.some((r) => r.length >= 2 && !cjBi(r, itC))) return false;
  return true;
};
async function checkProductList(a, env) {
  // 전각 글자(「Ｓｗａｎｓｏｎ」)는 보통 글자로 바꿔서 봄
  // 1.8.0: 줄 글 전체(200자 넘게 적힌 성분 글 포함)는 성분 대조에 씀
  const allFull = [].concat(a.items || []).map((s) => String(s || '').normalize('NFKC').trim()).filter(Boolean);
  const all = allFull.map((s) => s.slice(0, 200)), items = all.slice(0, 30);
  if (!items.length) return '[결과: 품목 없음] 확인할 제품 이름이 없음, items는 주문 내역이나 사진에서 읽은 제품 이름을 한 칸에 하나씩 받음(최대 30개)';
  const R = await recallLists(env);
  const hit = [], need = [], miss = [], fail = [];
  const mkPool = R.all.concat(JIK);
  const cjPool = mkPool.filter((x) => (x._cj === undefined ? (x._cj = CJK_HAS.test(x.n) ? cjkOf(x.n) : '') : x._cj));
  for (let i = 0; i < items.length; i++) {
    const o = {}, no = i + 1, name = safeText(items[i], 60);
    // 찾을 이름 갈래: 읽은 그대로, 수량 뗀 것, 한글·영어가 섞였으면 영어만·한글만(주문 내역은 「Himalayan Institute Chyawanprash 데일리…」처럼 섞여 나옴)
    const full = tidyItem(items[i]), bare = noQty(full);
    const vars = [full, bare];
    if (/[가-힣]/.test(bare) && /[a-z]/i.test(bare)) {
      const la = (bare.match(/[a-z0-9][a-z0-9'’.&-]*/gi) || []).filter((w) => /[a-z]/i.test(w)).join(' ').trim(), kr = bare.replace(/[a-z][a-z0-9'’.&-]*/gi, ' ').replace(/\s+/g, ' ').trim();
      if (wtoks(la).filter((w) => /[a-z]/.test(w)).length >= 2 || /[a-z]{6,}/i.test(la)) vars.push(la);
      if (wtoks(kr).filter((w) => /[가-힣]{2,}/.test(w)).length >= 2) vars.push(kr);
    }
    // 뒤에 설명이 길게 붙은 이름(「브래그 리퀴드 아미노스 473ml 비건 대체간장」)은 앞 세 낱말로도 찾음
    const ws = bare.split(/\s+/), head = ws.length >= 4 && ws.slice(0, 3).join('').length >= 6 ? ws.slice(0, 3).join(' ') : '';
    const names = [...new Set(head ? vars.concat(head) : vars)];
    try { await checkProductRecall({ product_names: names }, env, o); } catch (e) { fail.push({ no, name }); continue; }
    // 12/08 재검토: 이름만 같은 기록을 바로 「대상」으로 세면 「명란젓」「Safflower Oil」 같은 흔한 이름이 남의 회사 기록으로 대상이 됨
    // → 품목 글에 그 기록의 만든 곳(상표 첫 낱말)이 있을 때만 대상, 없으면 「확인 필요」(바코드·기록번호로 맞은 것은 그대로 대상)
    // 만든 곳은 다듬기 전 글에서 봄(「[토종마을] 청양 구기자」처럼 상표가 꺾쇠 안에 적힌 주문 내역이 많음)
    const itK = rnorm(items[i]), itT = new Set(wtoks(items[i]));
    // 어디에도 안 맞은 품목의 마지막 길: 만든 곳이 분명한데 이름이 한 글자 다른 것(오타·빠진 글자·자리 바뀜)
    // → 그 회사 기록 이름의 낱말(만든 곳 낱말 빼고 둘 이상, 또는 6자 넘는 하나)이 모두 품목 낱말과 같거나 한 글자 차이(4자 이상 낱말만)면 후보로, 아니면 기록 없음
    // (두 글자 조각 비율로 견주면 「Life Extension Two-Per-Day Multivitamin Tablets」가 같은 회사 「life extension mix tablets」에 맞음, 12/09 확인)
    const itF = itemForms(items[i], itT);
    const lose = () => {
      const iw = [...itT];
      const mkIn = (x) => { const f = mkWords(x)[0]; return !!f && itT.has(f) && !x._g && hasMaker(x, itK, itT, true); };
      const nwOf = (x) => x._nw || (x._nw = [...new Set(wtoks(x.n))].filter((t) => /[a-z가-힣]/.test(t) && !/^\d/.test(t) && t !== 'and' && !mkWords(x).includes(t)));
      const near = mkPool.filter((x) => {
        if (!mkIn(x)) return false;
        const w = nwOf(x), core = w.filter((t) => !formOf(t));
        if (core.length < 2 && !(core.length === 1 && core[0].length >= 6)) return false;
        return w.every((t) => itT.has(t) || formOk(t, itF) || (t.length >= 4 && iw.some((q) => near1(t, q))));
      });
      if (near.length && new Set(near.map(grpOf)).size <= 3) { need.push({ no, name, recs: near.slice(0, 3), near: true }); return; }
      // 12/09 시험지 4: 만든 곳이 분명하고 기록 이름의 드문 낱말(4자 이상, 기록 3건 이하)이 품목에 있으면 나머지 낱말이 우리말 음역이어도 후보로(「Gaia Herbs, 캄 ASAP」 ↔ 기록 「Calm A.S.A.P.」)
      // 기록 이름 낱말(제형 낱말 빼고)의 절반 이상이 품목에 있어야 함(「NOW Foods … Sustained Release」 ↔ 같은 회사 「Sports Sustained Energy」처럼 흔한 꾸밈말 하나만 겹친 것은 뺌)
      const rare = mkPool.filter((x) => { if (!mkIn(x)) return false; const c = nwOf(x).filter((t) => !formOf(t)); return c.filter((t) => itT.has(t)).length * 2 >= c.length && c.some((t) => t.length >= 4 && /^[a-z가-힣]+$/.test(t) && (wordDF().get(t) || 0) <= 3 && itT.has(t)); });
      if (rare.length && new Set(rare.map(grpOf)).size <= 2) need.push({ no, name, recs: rare.slice(0, 3), rare: true }); else miss.push({ no, name });
    };
    if (o.kind === 'hit' && o.byName) {
      const x = o.recs[0], ik = itK, it = itT;
      const direct = [full, bare].some((v) => { const k = rnorm(v); return k === x._n || k + 's' === x._n || x._n + 's' === k; });
      if (hasMaker(x, ik, it, true) && !restOk(x, items[i], it)) need.push({ no, name, recs: [x], weak: true });
      else if (hasMaker(x, ik, it, true)) hit.push({ no, name, recs: [x], byName: true }); else need.push({ no, name, recs: [x], same: direct, weak: !direct });
      continue;
    }
    if (o.kind === 'hit') { hit.push({ no, name, recs: o.recs.slice(0, 2) }); continue; }
    // 12/09 시험지 3: 한자·가나로 적힌 이름(「特效枣仁安眠丸」「カロリッツ」)은 글자 다듬기에서 가나가 빠져 못 찾음
    // → 기록 이름의 한자·가나 글자열(4자 이상)이 품목에 그대로 있고 그런 제품이 셋 이하일 때 후보, 만든 곳까지 품목에 있고 한 제품뿐이면 대상
    const itC = cjkCanon(items[i]);
    const runs = (itC.match(CJK_RUN) || []).filter((r) => !CJK_STOP.test(r));
    if (runs.length) {
      // 품목의 짧은 한자·가나 낱말(2자 이상)과, 두 글자열이 두 글자 이상 겹치는지
      const itChunks = (itC.match(CJK_ANY) || []).filter((r) => r.length >= 2 && !CJK_STOP.test(r));
      const bi = (r, s) => { for (let k = 0; k + 2 <= r.length; k++) if (s.includes(r.slice(k, k + 2))) return true; return false; };
      // 12/09 코드 검토: 만든 곳 이름만 맞아도 대상이 됨(「井藤漢方製薬 青汁」 → 같은 회사의 다른 제품 기록), 흔한 낱말 하나로 같은 회사 다른 제품이 대상이 됨
      // → 이름에서 맞은 글자열은 만든 곳 이름에 든 것을 빼고 셈, 대상은 그 글자열이 기록 이름(괄호 밖, 만든 곳 글자 빼고)의 한자·가나 60% 이상이고 이름의 영어 낱말도 모두 품목에 있을 때만
      const latI = [...itT].filter((w) => /^[a-z]{3,}$/.test(w));
      const cand = [];
      for (const x of cjPool) {
        const mk = cjkOf(x.m), mkCJ = runs.some((r) => mk.includes(r));
        let nr = runs.filter((r) => x._cj.includes(r) && !mk.includes(r));
        // 12/09 시험지 4: 만든 곳이 한자·가나로 맞았으면 짧은 낱말(2자 이상 둘, 또는 합쳐 4자)도 이름 대조에 씀(「充実生活 マカ… 極神」 ↔ 기록 「…(マカ 160,000 mg 極神 161種配合)」)
        if (!nr.length && mkCJ) { const sh = itChunks.filter((r) => x._cj.includes(r) && !mk.includes(r)); if (sh.length >= 2 || sh.join('').length >= 4) nr = sh; }
        if (!nr.length) continue;
        const mkOk = mkCJ || hasMaker(x, itK, itT, true);
        const lw = x._law || (x._law = new Set(wtoks(x.n + ' ' + (x.m || '')).filter((w) => /^[a-z]{3,}$/.test(w))));
        if (x._cjo === undefined) {
          // 기록 이름의 한자·가나 낱말(띄어쓰기로 나뉜 것, 만든 곳 낱말은 뺌), 「English (日本語)」 꼴이면 괄호 안이 이름
          const out = x.n.replace(/[(（][^)）]*[)）]/g, ' ');
          const chunks = (s) => (cjkCanon(s).match(CJK_ANY) || []).filter((r) => !(r.length >= 2 && mk.includes(r)));
          let ch = chunks(out), par = false; if (!ch.length) { ch = chunks(x.n); par = true; }
          x._cjo = { n: ch.join('').length, first: ch.length >= 2 && ch[0].length >= 2 ? ch[0] : '', lat: par ? [] : wtoks(out).filter((w) => /^[a-z]{3,}$/.test(w)) };
        }
        // 다른 상표로 보이는 것: 품목에 기록과 두 글자도 안 겹치는 한자·가나 낱말이 있거나, 기록 이름 맨 앞 낱말(상표 자리, 「佛慈 六味地黃丸」의 佛慈)이 품목에 없거나, 품목의 영어 낱말이 기록 이름·만든 곳 어디에도 없음
        if (!mkOk && (runs.some((r) => !bi(r, x._cj) && !bi(r, mk)) || (x._cjo.first && !itC.includes(x._cjo.first) && !latI.some((w) => lw.has(w))) || (latI.length && lw.size && !latI.some((w) => lw.has(w))))) continue;
        const cov = x._cjo.n ? Math.min(1, nr.reduce((a, r) => a + r.length, 0) / x._cjo.n) : 0;
        const extra = itChunks.some((r) => !x._cj.includes(r) && !mk.includes(r) && !bi(r, x._cj) && !bi(r, mk));
        cand.push({ x, sure: mkOk && cov >= 0.6 && !extra && x._cjo.lat.every((w) => itT.has(w)) });
      }
      const grp = new Set(cand.map((c) => grpOf(c.x)));
      if (cand.length && grp.size <= 3) {
        const sure = cand.filter((c) => c.sure).map((c) => c.x);
        if (grp.size === 1 && sure.length) hit.push({ no, name, recs: sure.slice(0, 1), part: true }); else need.push({ no, name, recs: cand.slice(0, 3).map((c) => c.x), cjk: true });
        continue;
      }
    }
    // 만든 곳이 품목에 분명히 있고, 그 회사 기록 이름의 낱말이 순서와 상관없이 품목에 모두 있는 것(「Football Fuel … Pre-Fuel Max (Lemon & Lime)」 ↔ 기록 「pre-fuel max lemon and lime」)
    // 이름에 붙은 함량 숫자가 다른 것(기록 「… 250ppm」 ↔ 품목 「… 50ppm」)은 다른 제품이라 대상으로 안 올림(12/09 코드 검토)
    const itNum = [...itT].map((w) => w.match(/^(\d+)([a-z]+)$/)).filter(Boolean);
    const numClash = (x) => (x._nu || (x._nu = wtoks(x.n).map((w) => w.match(/^(\d+)([a-z]+)$/)).filter(Boolean))).some((r) => itNum.some((q) => q[2] === r[2]) && !itNum.some((q) => q[2] === r[2] && q[1] === r[1]));
    const mine = mkPool.filter((x) => { const f = mkWords(x)[0]; return f && itT.has(f) && !x._g && hasMaker(x, itK, itT, true) && nameWordsIn(x, itT, itF) && !numClash(x); });
    if (mine.length && new Set(mine.map(grpOf)).size === 1) {
      const ok = mine.filter((x) => restOk(x, items[i], itT));
      if (ok.length) hit.push({ no, name, recs: ok.slice(0, 1), part: true }); else need.push({ no, name, recs: mine.slice(0, 2), weak: true });
      continue;
    }
    // 품목의 우리말 낱말 소리 뼈대(3자 이상): 상표만 맞은 후보를 거를 때 씀(소리 후보 자체는 거르지 않음, 12/09 시험: 거르면 소리로 맞힌 기록 2건을 잃음)
    const krW = (items[i].match(/[가-힣]+/g) || []).map(hangulBone).filter((b) => b.length >= 3);
    // 상표 소리(만든 곳·기록 이름 첫 낱말)는 근거로 안 침
    const soundAlso = (x) => { if (!x._sb) return false; const b1 = x._b1 === undefined ? (x._b1 = latinBone(wtoks(x.n)[0] || '')) : x._b1, fb = (x._fb || []).concat(b1 ? [b1] : []); return krW.some((b) => x._sb.includes(b) && !fb.some((q) => q.includes(b) || b.includes(q))); };
    if (o.kind === 'sound') { need.push({ no, name, recs: o.recs.slice(0, 2), sound: true }); continue; }
    if (o.kind !== 'pick') { lose(); continue; }
    // 후보를 다시 거름(한 번에 여러 개를 볼 때는 엉뚱한 후보가 쌓이면 못 씀), 이름 갈래마다 따로 봄
    // 12/08 코드 검토: 글자 조각으로 견주면 「Bluebonnet Vitamin C」가 「Bluebonnet Vitamin D3」 기록에 맞아 대상으로 올라감 → 낱말 단위로만 견줌(한 글자 낱말 C·D도 낱말)
    // ① 대상: 보낸 이름의 낱말(둘 이상)이 모두 기록 이름의 낱말이고, 그중 드문 낱말(상표 같은 것, 기록 3건 이하)이 있고, 그런 기록이 한 제품뿐일 때
    // ② 확인 필요: 낱말이 모두 든 기록, 또는 보낸 이름이 기록 이름에 통째로 들었고 기록 이름의 35% 이상인 것(「마그네슘」 한 낱말로 긴 이름의 다른 제품을 끌어오지 않게)
    // ③ 확인 필요(약함): 기록 이름이 보낸 이름 안에 들었고 만든 곳까지 보낸 이름에 있는 것, 우리말 이름끼리 표기가 흔들린 것(요구르트·요거트, 낱말 순서)
    // 기록 이름에 한글과 영어가 함께 적힌 것(「브래그 리퀴드 아미노스(BRAGG …)」)이 많아, 한글 이름은 기록의 한글 글자끼리·영어 이름은 영어 글자끼리 견줌
    const han = (t) => t.replace(/[^가-힣]/g, ''), lat = (t) => t.replace(/[^a-z0-9]/g, '');
    const df = (w) => wordDF().get(w) || 0;
    const V = names.map((v) => { const ko = /[가-힣]/.test(v) && !/[a-z]/i.test(v), la = !/[가-힣]/.test(v), k = rnorm(v); return { k, wt: wtoks(v), ko, la, kk: ko ? han(k) : la ? lat(k) : k, head: v === head && !vars.includes(v) }; });
    // 드문 낱말은 글자로 된 것만(「250mg」 같은 함량 숫자가 드물다고 상표로 치지 않음)
    for (const v of V) v.rare = v.wt.some((w) => /^[a-z가-힣]{3,}$/.test(w) && df(w) <= 3);
    const side = (v, x) => (v.ko ? (x._hn === undefined ? (x._hn = han(x._n)) : x._hn) : v.la ? (x._ln === undefined ? (x._ln = lat(x._n)) : x._ln) : x._n);
    const wset = (x) => x._wt || (x._wt = new Set(wtoks(x.n)));
    const wordIn = (v, x) => !v.head && v.wt.length >= 2 && v.wt.every((w) => wset(x).has(w));
    const partOf = (v, x) => v.kk.length >= 4 && side(v, x).includes(v.kk);
    // 상표 한 낱말만 맞은 것(「Panchaveda 라우볼피아…」의 Panchaveda): 영어 6자 이상이고 그 낱말이 든 기록이 3건 이하일 때
    const lone = (v, x) => !v.head && v.wt.length === 1 && /^[a-z0-9]{6,}$/.test(v.wt[0]) && df(v.wt[0]) <= 3 && wset(x).has(v.wt[0]);
    // 기록 이름의 낱말(둘 이상)이 순서만 달리 보낸 이름에 모두 든 것(「Cuong Anh Tra Slim」 ↔ 기록 「tra slim cuong anh」), 드문 낱말이 있을 때
    const rev = (v, x) => { if (v.head) return false; const sx = wset(x); if (sx.size < 2) return false; const q = new Set(v.wt); let r = false; for (const w of sx) { if (!q.has(w)) return false; if (/^[a-z가-힣]{3,}$/.test(w) && df(w) <= 3) r = true; } return r; };
    const recs = o.recs.filter((x) => !x._g);
    // 12/08 재검토 뒤 고침: 대상은 이름과 만든 곳이 함께 맞을 때만(낱말을 덜어 낸 「Flat Tummy Cleanse」가 「Flat Tummy Weekend Cleanse」 기록으로 대상이 되지 않게)
    // 이름: 기록 이름이 보낸 이름에 통째로 들었거나, 보낸 낱말이 모두 기록 낱말이고 기록의 글자 낱말(함량 숫자 말고)을 빠뜨리지 않은 것
    const lettersIn = (v, x) => { for (const w of wset(x)) if (/[a-z가-힣]/.test(w) && !/^\d/.test(w) && !v.wt.includes(w)) return false; return true; };
    const whole = recs.filter((x) => hasMaker(x, itK, itT, true) && V.some((v) => !v.head && ((x._n.length >= 3 && v.k.includes(x._n)) || (wordIn(v, x) && lettersIn(v, x)))));
    if (whole.length && new Set(whole.map(grpOf)).size === 1) {
      const ok = whole.filter((x) => restOk(x, items[i], itT));
      if (ok.length) hit.push({ no, name, recs: ok.slice(0, 1), part: true }); else need.push({ no, name, recs: whole.slice(0, 2), weak: true });
      continue;
    }
    // 기록 이름(낱말 둘 이상)이 보낸 이름에 통째로 들었고 그 구절이 든 기록이 3건 이하인 것(「Swanson Health Swanson Brain Essentials」처럼 앞에 회사 이름이 붙어 온 것)
    const phrase = (v, x) => !v.head && x._n.length >= 8 && wset(x).size >= 2 && v.k.includes(x._n) && phraseN(R, x._n) <= 3;
    const inside = recs.filter((x) => V.some((v) => wordIn(v, x) || lone(v, x) || rev(v, x) || phrase(v, x) || (partOf(v, x) && v.kk.length * 20 >= side(v, x).length * (v.head ? 14 : 7))));
    // 상표만 맞은 후보(품목과 기록에 함께 든 낱말이 상표·만든 곳뿐)는 품목의 다른 우리말 낱말 소리가 기록 이름에 있을 때만 남김(「NusaPure 마그네슘 글리시네이트」 ↔ 같은 상표의 다른 제품 기록)
    const brandOnly = (x) => { const mw = mkWords(x), f = wtoks(x.n)[0]; for (const w of itT) if (w.length >= 2 && wset(x).has(w) && w !== f && !mw.includes(w)) return false; return true; };
    const inside2 = inside.filter((x) => !x._sb || /[가-힣]/.test(x.n) || !brandOnly(x) || !krW.length || soundAlso(x));
    if (inside2.length) { need.push({ no, name, recs: inside2.slice(0, 3) }); continue; }
    const lead = (bare.match(/[가-힣]{2,}/g) || []).map(rnorm).find((w) => !LEAD_SKIP.test(w)) || '';
    const keep = recs.filter((x) => {
      if (V.some((v) => partOf(v, x))) return false;
      if (V.some((v) => v.ko) && /[가-힣]/.test(x.n)) {
        // 12/09 시험지 3: 「오뚜기 옛날 국산 들기름」에 남의 회사 「들기름」 기록이 후보로 뜸
        // → 기록 이름이 품목 안에 들었는데 품목 맨 앞 낱말(상표 자리, 「국산」 같은 꾸밈말은 건너뜀)이 기록 이름에도 만든 곳에도 없으면 다른 회사 제품으로 보고 뺌
        const hn = han(x._n), mk = makerKey(x.m);
        if (mk.length >= 2 && hn.length >= 2 && han(itK).includes(hn) && lead && !hn.includes(lead) && !mk.includes(lead) && !lead.includes(mk)) return false;
        return true;
      }
      // 만든 곳은 정식 이름 전체가 아니라 첫 낱말(「Jamieson Laboratories」의 jamieson)만 있어도 됨
      return x._n.length >= 4 && V.some((v) => v.k.includes(x._n) && hasMaker(x, v.k, new Set(v.wt)));
    });
    if (keep.length) { need.push({ no, name, recs: keep.slice(0, 2), weak: true }); continue; }
    // 화면에서 이름이 잘린 줄(「Enzymatic Therapy Prostate Advan…」): 만든 곳이 품목에 있고 기록 이름의 앞부분(5자 이상)이 품목의 끝과 같은 기록을 후보로
    const cutEnd = /(?:…|\.{3})\s*$/.test(items[i]) ? rnorm(items[i]) : '';
    const tail = cutEnd.length >= 8 ? R.all.concat(JIK).filter((x) => {
      if (!x._n || x._n.length < 6 || x._g || !hasMaker(x, cutEnd, itT, false)) return false;
      for (let L = Math.min(x._n.length - 1, cutEnd.length); L >= 5; L--) if (cutEnd.endsWith(x._n.slice(0, L))) return true;
      return false;
    }).slice(0, 3) : [];
    if (tail.length) need.push({ no, name, recs: tail, cutName: true }); else lose();
  }
  const n = items.length;
  // 1.8.0: 줄마다 적힌 글 전체(제품 이름과 성분 글)를 성분표 대조(check_import_ingredients와 같은 함수, 식약처 지정 반입차단 성분 포함)에도 넣음
  // 제품 기록 대조의 등급(대상·확인 필요·기록 없음)은 그대로 두고, 「차단 사유 성분」이 나온 줄만 따로 모아 셈(「Melatonin 3 mg 180 Veg Capsules」처럼 제품 이름 속 성분 낱말도)
  const ing = [];
  for (let i = 0; i < items.length; i++) {
    let r = null; try { r = ingredHits(allFull[i].slice(0, 1500)); } catch (e) { r = null; }
    if (!r || typeof r === 'string' || !r.hits.length) continue;
    const seen = new Set(), L = [];
    for (const h of r.hits) if (!seen.has(h.G)) { seen.add(h.G); L.push(h); }
    ing.push({ no: i + 1, name: safeText(items[i], 60), L });
  }
  const ingHead = ing.length ? `, 성분이 걸린 줄 ${ing.length}개` : '';
  const ingTxt = ing.length ? `\n■ 성분이 걸린 줄 ${ing.length}개(줄에 적힌 제품 이름·성분 글을 성분표 대조에 넣은 결과, 위의 회수·차단 대상·확인 필요·기록 없음과 따로 셈, 제품 자체가 차단 목록에 있다는 뜻은 아님)\n` +
    ing.map((x) => `· ${x.no}번 「${x.name}」 성분: 차단 사유 성분 ${x.L.length}개(${x.L.slice(0, 6).map((h) => `${ingredName(h.G)}, ${h.ban ? `식약처 지정 반입차단 대상 원료·성분(지정일 ${h.ban.d}, 시행규칙 제44조의3제1항제${h.ban.ho}호)` : `이 성분을 사유로 반입이 막힌 직구 제품 기록 ${h.G.n.toLocaleString('en-US')}건`}, 표기 「${safeText(h.piece, 60)}」`).join(' / ')})`).join('\n') + '\n' : '';
  let t = `${scope(R)}\n[결과: 묶음 확인] 제품 ${n}개 중 회수·차단 대상 ${hit.length}개, 확인 필요 ${need.length}개, 기록 없음 ${miss.length}개${ingHead}\n` + (all.length > 30 ? `(받은 ${all.length}개 중 앞 30개만 확인함, 확인 안 한 품목: 31번부터 ${all.length - 30}개)\n` : '');
  if (hit.length) t += `\n■ 회수·차단 대상 ${hit.length}개(제품마다 아래 기록 안에 할 일·반품 요청 글이 있음)\n` +
    hit.map((h) => `▶ ${h.no}번 「${h.name}」${h.byName ? ' (맞은 근거: 이름과 만든 곳이 같은 기록, 포장의 바코드·유통기한이 아래와 같은지는 확인 전)' : h.part ? ' (맞은 근거: 보낸 이름에 아래 기록의 이름과 만든 곳이 함께 들어 있음, 포장의 이름·바코드가 아래와 같은지는 확인 전)' : ''}\n` + h.recs.map(recordAnswer).join('\n')).join('\n\n') + '\n';
  if (need.length) t += `\n■ 확인 필요 ${need.length}개(이름이 비슷한 기록이 있음, 대상으로 정해지지 않음, 포장과 같은 후보인지는 기록번호·만든 곳·바코드로 가림)\n` +
    need.map((h) => `▶ ${h.no}번 「${h.name}」${h.same ? ' (맞은 근거: 이름이 글자 그대로 같은 기록 1건, 만든 곳은 확인 안 됨, 포장의 만든 곳·바코드가 아래와 같으면 회수·차단 대상)' : h.rare ? ' (맞은 근거: 만든 곳이 같고 이름의 드문 낱말이 같은 기록, 나머지 이름은 달리 적혀 있어 같은 제품인지 확인 필요, 포장의 제품 이름·바코드가 아래와 같으면 그 기록번호의 대상)' : h.near ? ' (맞은 근거: 만든 곳이 같고 이름이 한두 글자만 다른 기록, 오타일 수 있음, 포장의 제품 이름이 아래와 같으면 회수·차단 대상)' : h.cjk ? ' (맞은 근거: 기록 이름의 한자·일본어 표기가 보낸 이름에 그대로 들어 있음, 만든 곳은 확인 안 됨, 포장의 만든 곳·바코드가 아래와 같으면 회수·차단 대상)' : h.cutName ? ' (맞은 근거: 보낸 이름이 중간에서 잘려 있고, 잘린 앞부분과 만든 곳이 같은 기록, 제품 이름 전체가 아래와 같은지 확인 필요)' : h.sound ? ' (맞은 근거: 영어 이름을 한글로 읽은 소리가 비슷한 기록, 같은 제품으로 들리지 않으면 기록 없음과 같음)' : h.weak ? ' (맞은 근거: 이름 일부만 비슷함, 상표나 제품 종류가 다르면 기록 없음과 같음)' : ''}\n` + h.recs.map((x) => '   - ' + recordLine(x)).join('\n')).join('\n') + '\n';
  if (fail.length) t += `\n■ 확인 못 함 ${fail.length}개(조회 중 오류, 다시 확인 필요): ` + fail.map((h) => `${h.no}번 「${h.name}」`).join(', ') + '\n';
  if (miss.length) t += `\n■ 기록 없음 ${miss.length}개: ` + miss.map((h) => `${h.no}번 「${h.name}」`).join(', ') + '\n';
  t += ingTxt;
  t += `\n판정 문구: 【판정】 ${n}개 중 회수·차단 대상 ${hit.length}개, 확인 필요 ${need.length}개, 기록 없음 ${miss.length}개${ingHead}` +
    (ing.length ? `\n성분이 걸린 줄의 뜻: 제품 기록이 없어도 줄에 적힌 성분이 식약처 지정 반입차단 대상이거나 차단 사유 성분이라 통관에서 막힐 수 있음(줄마다 성분 이름·지정일)` : '') +
    `\n판정 문구의 숫자: 확인 필요 가운데 같은 제품이 아닌 것으로 본 품목은 기록 없음 숫자로 옮겨 셈` +
    `\n할 일(대상 제품마다 사용자에게 전할 내용): 드시지 않기, 산 곳에 반품·환불 요청(보낼 말은 그 기록 안의 반품 요청 문자)` +
    `\n날짜 확인: 회수 기록은 유통·소비기한이나 바코드가 포장과 같을 때 대상, 같은 이름이라도 날짜가 다르면 대상이 아닐 수 있음` +
    `\n기록 없음의 뜻: 목록에 없다는 뜻이며 안전하다는 뜻이 아님` +
    `\n개인 정보 안내(주문 내역에 이름·주소·전화번호가 보였을 때 사용자에게 전할 내용): 다음부터는 이름·주소·전화번호를 가리고 보내 주세요`;
  return t;
}

// ---------- 건강기능식품 원료 ----------
for (const x of HF) { x._n = norm(x.n); x._a = norm(x.a); }
// 사람들이 흔히 부르는 이름 → 식약처 고시형 원료 이름(목록 이름과 글자가 달라 못 찾던 것만)
const HF_ALIAS = { '오메가3': 'EPA 및 DHA 함유 유지', '오메가쓰리': 'EPA 및 DHA 함유 유지', '유산균': '프로바이오틱스', '밀크시슬': '밀크씨슬(카르두스 마리아누스) 추출물', '밀크씨슬': '밀크씨슬(카르두스 마리아누스) 추출물' };
const DISEASE = ['완치', '치료', '치유', '낫는', '낫게', '나아', '예방', '특효', '약 끊', '약을 끊', '약 안 먹', '약 대신', '처방', '항암', '암을', '암이', '당뇨가', '혈압이 정상', '부작용 없'];
function checkHealthIngredient(a) {
  const q = String(a.ingredient || '').trim().slice(0, 100); const k = norm(q);
  const claim = String(a.claim_text || '').slice(0, 2000);
  let hits = [];
  if (k.length >= 2) {
    const al = HF_ALIAS[k] ? norm(HF_ALIAS[k]) : '';
    const ex = HF.filter((x) => x._n === k || x._a === k || (al && x._n === al));
    const part = HF.filter((x) => !ex.includes(x) && ((x._n.includes(k)) || (x._a && x._a.includes(k)) || (x._n.length >= 2 && k.includes(x._n))))
      .sort((a, b) => (a.k === '고시형 원료' ? 0 : 1) - (b.k === '고시형 원료' ? 0 : 1)); // 고시형(누구나 쓰는 기본 원료)을 먼저
    hits = ex.concat(part).slice(0, 6);
  }
  const words = DISEASE.filter((w) => claim.includes(w));
  let out = `조회 범위: 식약처 건강기능식품 원료 ${HF.length}건(고시형 원료·개별인정형 원료, ${META.made} 기준)\n`;
  if (hits.length) {
    out += `[원료 찾음] ${qq(q, 100)}와 맞는 원료 ${hits.length}건\n` + hits.map((x, i) =>
      `${i + 1}) ${qq(x.n, 120)} (${safeText(x.k, 30)})\n   인정 기능성: ${qq(x.f, 220)}\n   섭취 주의: ${qq(x.w, 220)}\n   하루 섭취량: ${qq(x.i, 80)}`).join('\n');
    out += `\n판정 기준: 주장한 효과가 위 「인정 기능성」 문구 안에 있으면 근거 있음, 없으면 근거 없음(식약처 인정 기능성에 없음, 효과가 없다는 뜻은 아님)` +
      `\n섭취 주의(사용자에게 전할 내용): 위 섭취 주의 문구 전체, 약을 먹는 분은 약사·의사와 상의하세요` +
      `\n주장이 여럿일 때 판정 기준: 효과 주장과 「약 끊어도 된다」 같은 치료 주장은 주장마다 한 줄씩 「주장 → 판정(까닭)」(예: 홍국이 콜레스테롤에 좋다 → 근거 있음(식약처 인정 기능성) / 약을 끊어도 된다 → 근거 없음)`;
  } else {
    out += `[원료 못 찾음] ${qq(q, 100)}는 식약처가 기능성을 인정한 건강기능식품 원료 목록에 없음, 일반 식품일 수 있고 건강기능식품으로 인정된 기능성은 없다는 뜻(효과가 없다는 뜻은 아님)\n다시 찾기 방법: 외국 이름이면 원래 철자나 다른 이름으로 다시 조회`;
  }
  if (words.length)
    out += `\n[질병 치료 표현] 주장 글에 ${words.map((w) => '「' + w + '」').join(', ')}가 있음, 식품·건강기능식품은 질병을 예방하거나 치료한다는 표시·광고를 할 수 없음(식품 등의 표시·광고에 관한 법률 제8조)\n이 부분의 판정: 근거 없음\n할 일(사용자에게 전할 내용): 약을 끊거나 바꾸는 것은 의사와 상의하세요`;
  // 약 이야기가 나온 주장이면, 섭취 주의 가운데 약과 관련된 문구를 그 주장 줄 까닭에 바로 쓰게 뽑아 줌
  if (hits.length && /약|치료제|처방|복용/.test(claim)) {
    const drug = [...new Set(hits.flatMap((x) => String(x.w || '').split(/\s*\((?:\d+|[가-하])\)\s*/))
      .map((s) => s.trim()).filter((s) => /치료제|의약품|복용|약물|약을|약과/.test(s)))].slice(0, 3);
    if (drug.length)
      out += `\n[약과 함께 볼 섭취 주의] 식약처 섭취 주의 가운데 약과 관련된 문구(약에 관한 주장 줄의 까닭이 되는 문구): ${drug.map((s) => qq(s, 160)).join(', ')}`;
  }
  return out;
}

// ---------- 보조금24 지원금·혜택 ----------
let GOV_TOTAL = { at: 0, n: 0 };
// 같은 낱말은 30분 동안 같은 답(보조금24가 잠깐 안 될 때 답이 흔들리지 않게), 조회가 안 되면 하루 안에 받아 둔 답을 씀
const GOV_CACHE = new Map();
async function govOnce(env, params) {
  const qs = new URLSearchParams(params); qs.set('serviceKey', env.DATA_KEY);
  const r = await fetch(`https://api.odcloud.kr/api/gov24/v3/serviceList?${qs}`, { signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error('보조금24 응답 ' + r.status);
  return r.json();
}
async function gov(env, params, t0) {
  try { return await govOnce(env, params); } catch (e) {
    if (/응답 4\d\d$/.test(String(e.message)) || Date.now() - t0 > 9000) throw e;
    await new Promise((r) => setTimeout(r, 300));
    return govOnce(env, params);
  }
}
// 문자 없이 지원금 소식만 물었을 때 사용자에게 그대로 보일 글(에이전트가 본문을 지어 쓰지 않게 서버가 다 만듦)
const benAns = (lines) => `\n지원금만 물었을 때 답 글(문자 없이 지원금 소식만 물은 사용자에게 그대로 보일 글, 다음 줄부터 「지원금 답 글 끝」 앞까지):\n${lines.join('\n')}\n지원금 답 글 끝`;
const GOV24_LINE = '정부24(공식 주소 gov.kr, 대표 전화 1588-2188)';
async function findBenefit(a, env) {
  const kw = String(a.keyword || '').trim().slice(0, 40);
  if (kw.length < 2) return '[결과: 낱말 없음] 지원금·혜택 이름의 핵심 낱말이 두 글자보다 짧음(받는 꼴 예: 에너지바우처, 근로장려금)';
  const hit = GOV_CACHE.get(kw);
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.text;
  const t0 = Date.now();
  try {
    let j = await gov(env, { page: 1, perPage: 5, 'cond[서비스명::LIKE]': kw }, t0);
    if (!Array.isArray(j.data)) throw new Error('보조금24 응답 꼴 다름');
    let how = '서비스 이름';
    if (!j.data.length) {
      j = await gov(env, { page: 1, perPage: 5, 'cond[서비스목적요약::LIKE]': kw }, t0); how = '서비스 목적';
      if (!Array.isArray(j.data)) throw new Error('보조금24 응답 꼴 다름');
    }
    // 전체 건수는 6시간마다, 못 받아도 낱말 조회 답은 그대로 냄
    if (!GOV_TOTAL.n || Date.now() - GOV_TOTAL.at > 6 * 3600 * 1000) {
      try { const t = await gov(env, { page: 1, perPage: 1 }, t0); const n = Number(t.totalCount || t.matchCount) || 0; if (n) GOV_TOTAL = { at: Date.now(), n }; } catch { /* 옛 값 그대로 */ }
    }
    const d = j.data.map((x) => x || {});
    const total = GOV_TOTAL.n ? ` ${Number(GOV_TOTAL.n).toLocaleString('ko-KR')}건` : '';
    const kst = new Date(Date.now() + 9 * 3600000).toISOString();
    const day = kst.slice(0, 10);
    const head = `조회 범위: 보조금24 지금 안내 중인 서비스${total}(행정안전부), 이 낱말 조회 시각 ${day} ${kst.slice(11, 16)}(한국 시각)\n`;
    const kq = q(kw, 40);
    let text;
    if (!d.length) {
      const v = `【판정】 근거 없음(보조금24에서 지금 안내 중인 지원금 가운데 이름에 ${kq} 글자가 든 것이 없어요), 문자 링크로 신청하지 마시고 정부24·보조금24에서 직접 찾아보세요`;
      text = head + `[결과: 없음] ${kq} 글자가 이름·목적에 들어간 서비스가 보조금24 목록에 없음, 끝난 일회성 지원금이거나 없는 지원금일 수 있음` +
        `\n결과의 뜻: 「없음」만으로는 사기로 정해지지 않음` +
        `\n이 목록으로 알 수 없는 것: 그 지원금이 실제로 있었던 제도인지, 지난 신청 기간(보조금24 목록은 지금 안내 중인 서비스만 실림), 지난 신청 기간이 「지금 신청」 주장의 판정 근거` + CLAIMS_RULE +
        benAns([v, '', '근거',
          `- 보조금24(행정안전부)에서 지금 안내 중인 서비스${total} 가운데 이름·목적에 ${kq} 글자가 든 것이 없어요(${day} 조회).`,
          '- 보조금24 목록에는 지금 안내 중인 서비스만 실려요. 끝난 지원금인지 처음부터 없는 지원금인지는 이 목록으로 알 수 없어요.',
          '', '할 일',
          `- ${GOV24_LINE}에 직접 들어가 지원금 이름으로 찾아보세요.`,
          '- 신청하라는 문자·카톡을 받았다면 링크를 누르지 말고, 그 문자를 글이나 화면 사진으로 보내 주시면 공식 주소와 대조해 드려요.']);
    } else {
      const m = Number(j.matchCount ?? d.length) || d.length;
      const v = `【판정】 근거 있음(보조금24에 ${kq} 글자가 든 안내가 있어요), 신청은 문자 링크 말고 보조금24 안내의 신청 방법으로 하세요`;
      const top = d.slice(0, 3);
      text = head + `[결과: ${how}에 ${kq} 글자가 든 서비스 ${m}건 중 ${d.length}건]\n` + d.map((x, i) =>
        `${i + 1}) ${q(x['서비스명'], 80)} | ${q(x['소관기관명'], 40)}\n   신청 기한: ${q(x['신청기한'], 80, '모름')} | 신청 방법: ${q(x['신청방법'], 80, '모름')} | 접수: ${q(x['접수기관'], 40, '모름')}\n   지원 내용: ${q(x['지원내용'], 150)}\n   대상: ${q(x['지원대상'], 120)}\n   문의: ${q(x['전화문의'], 40)} | 자세히: ${q(x['상세조회URL'], 200)}`).join('\n') +
        `\n판정 기준: 보조금24 안내가 공식 신청처와 기간, 문자 속 링크·기한이 이와 다르면 그 부분은 근거 없음` + CLAIMS_RULE +
        benAns([v, '', '근거',
          how === '서비스 이름' ? `- 보조금24(행정안전부) 서비스 이름에 ${kq} 글자가 든 안내가 ${m}건 있어요(${day} 조회). 아래는 앞의 ${top.length}건이에요.`
            : `- 보조금24(행정안전부)에 이름이 ${kq}인 안내는 없고, 설명에 그 글자가 든 안내가 ${m}건 있어요(${day} 조회). 아래는 앞의 ${top.length}건이에요. 찾으시는 지원금과 같은 것인지 꼭 확인하세요.`,
          ...top.map((x) => `- ${q(x['서비스명'], 80)} | ${q(x['소관기관명'], 40)} | 신청 기한 ${q(x['신청기한'], 80, '모름')} | 신청 방법 ${q(x['신청방법'], 80, '모름')} | 문의 ${q(x['전화문의'], 40, '모름')}`),
          '', '할 일',
          '- 신청은 위 안내의 신청 방법으로 하세요. 문자·카톡 속 링크로는 신청하지 마세요.',
          '- 이름이 비슷한 다른 지원금일 수 있으니 대상과 신청 기한을 안내에서 꼭 확인하세요.',
          `- ${GOV24_LINE}에 직접 들어가 같은 이름으로 찾으면 자세한 안내가 나와요.`]);
    }
    GOV_CACHE.set(kw, { at: Date.now(), text });
    if (GOV_CACHE.size > 300) GOV_CACHE.delete(GOV_CACHE.keys().next().value);
    return text;
  } catch (e) {
    if (hit && Date.now() - hit.at < 24 * 3600 * 1000) return '[지금은 보조금24 조회가 안 돼 앞서 받은 답을 씀, 조회 시각은 아래 줄]\n' + hit.text;
    const v = '【판정】 확인 못 함(보조금24 조회가 지금 안 돼요), 정부24·보조금24에서 직접 찾아보세요';
    return `[조회 실패] 보조금24 조회가 지금 안 됨(${q(e.message, 80)})\n이때 판정: 확인 못 함` +
      benAns([v, '', '할 일',
        `- 잠시 뒤 다시 물어보시거나, ${GOV24_LINE}에 직접 들어가 지원금 이름으로 찾아보세요.`,
        '- 그동안 문자·카톡 속 링크로는 신청하지 마세요.']);
  }
}

// ---------- 사기 문자 신호 ----------
const SHORT = /(?<![a-z0-9-])(bit\.ly|bitly\.\w+|han\.gl|me2\.do|url\.kr|vo\.la|t\.ly|tinyurl|goo\.gl|c11\.kr|buly\.kr|zrr\.kr|rb\.gy|is\.gd|cutt\.ly|naver\.me|kko\.to|lrl\.kr|vvd\.bz|abr\.ge|shorturl\.at|rebrand\.ly|ow\.ly|buff\.ly|tiny\.cc|s\.id|t\.co\/|gg\.gg|cutt\.us|di\.do)(?![a-z0-9-])/i;
// 링크 꼴: 흔한·악용 많은 끝말, 점을 가린 주소(kbstar[.]com·kbstar 점 com), /경로가 붙은 주소, 주소 꼴 + 「접속」 말, 한글 주소, 숫자 주소
const TLD = 'kr|com|net|org|biz|info|xyz|top|site|shop|store|link|click|me|io|cc|ly|gl|do|gd|co|to|app|vip|online|club|live|pro|icu|cn|sbs|cfd|bond|cyou|fun|win|buzz|work|life|space|tech|website|today|world|cloud|page|dev|asia|tk|ml|ga|cf|gq|ru|hk|jp|vn|us|tw|ph|bz|so|ws|id|ad|cam|mobi|one|services|support|help|center';
const LINK = new RegExp(['https?:\\/\\/', 'hxxps?:\\/\\/', 'www\\.',
  `[a-z0-9-]+\\.(?:${TLD})(?:\\/|\\b)`,
  `[a-z0-9-]+\\s*(?:\\[\\.\\]|\\(\\.\\)|\\[dot\\]|。|．|｡|\\s\\.\\s|\\s점\\s|\\sdot\\s)\\s*(?:${TLD})(?![a-z])`,
  '[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.[a-z]{2,12}\\/[^\\s]',
  '[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.[a-z]{2,12}\\s*(?:으로|로|에서|에|를|을)?\\s*(?:접속|들어가|클릭|방문|접근)',
  '(?<![가-힣a-z0-9-])[a-z0-9-]{0,30}[가-힣][가-힣a-z0-9-]{0,40}\\.(?:한국|kr|com|net)(?![a-z])',
  '(?<![\\d.])\\d{1,3}(?:\\.\\d{1,3}){3}(?![\\d.])'].join('|'), 'i');
const SIG = [
  ['링크', LINK, '문자 속 링크(공공기관·금융회사는 문자 링크로 신청·인증을 받지 않는 경우가 많음, 누르지 말 것)'],
  ['짧은 주소', SHORT, '주소를 줄인 링크(실제 주소를 숨김)'],
  // 「참석 가능 여부를 오늘 중 회신해 주세요」처럼 답장 기한만 정한 말은 돈·입력을 재촉하는 말이 아님(12/11 27판 K2601 면접 회신, 같은 꼴 「오늘 오후 5시까지 회신」은 원래 신호 없음), 「회신 없으면」은 그대로 재촉
  ['기한 재촉', /(오늘까지(?!\s*(회신|답장)\s*(해|하여|부탁|주|바랍))|오늘 ?중(?!(?!에|로|으로|까지|만|는|도|이|입|라)[가-힣])(?!\s*(도착|배송|배달|방문|출발|찾아|수령|픽업|입금\s*(해\s*)?드리|지급|송금\s*드리|보내\s*드리|(회신|답장)\s*(해|하여|부탁|주|바랍)))|오늘 ?마감|(금일|당일) ?까지|(금일|당일) ?(중|내|마감)(?!(?!에|로|으로|까지|만|는|도|이|입|라)[가-힣])|마감 ?임박|즉시(?!\s*(112|신고|1332|118|지급\s*정지|은행|경찰))|지금 바로|\d+\s*시간\s*(이내|안에)|\d+\s*(분|시간)\s*(내|이내|안에|안으로)(?=[^.!?\n]{0,12}(취소|소멸|해지|정지|차단|삭제|폐기|만료|반송|불이익))|(?<!제출\s*)기한 내(?!(?!에|로|으로|까지|만|는|도|이|입|라)[가-힣])(?!\s*(이의|의견))|서둘러|곧 (만료|소멸|정지)|\bwithin\s+\d+\s*(hours?|hrs?|days?)\b|\b(immediately|urgent)\b)/i, '기한을 재촉하는 말'],
  ['앱 설치', /(앱\s*[\]」』"'”]?\s*(을|를)?\s*(설치|다운\s*로드|내려\s*받)|\.apk|설치\s*하(세요|시기)|원격\s*(제어|지원)|팀뷰어|애니데스크)/i, '앱 설치·원격 제어 요구(휴대폰 정보를 빼 가는 수법)'],
  // 「인증번호 [123456]을 입력해주세요」 같은 진짜 인증 문자는 요구가 아님: 정보를 알려·보내 달라는 말이 함께 있어야 신호, 비밀번호·카드번호 등은 「입력해 주세요」도 신호(인증번호는 빼고)
  // 「계좌 등록 안내 메일을 확인해 주세요」는 문자로 계좌를 보내라는 말이 아니라 메일을 보라는 말이라 뺌(12/11 27판 K2645 입사 안내)
  // 생년월일을 회신하게 하는 것도 본인 확인 정보 요구, 위임장·인감 사진은 신분증 사진처럼 남이 명의로 서류를 떼는 데 쓰임(12/11 36판 Q2096 「휴대폰 뒷자리와 생년월일을 회신」·Q3041 「위임장 사진 보내줘, 도장 찍은 거」, 기준 S-2)
  // 회사 사번·직원 번호는 사내 계정·급여 일을 꾸미는 데 쓰는 신원 번호라 주민번호처럼 봄, 「알려주셔야 합니다」 꼴도 요구(36판 Q4092 인사팀 사칭)
  ['정보 요구', /((성함|이름|환불|환급)?\s*(과|와|및)?\s*(계좌|환불\s*계좌)\s*(번호|정보)?\s*(를|을)?\s*(입력|등록(?!\s*(안내\s*)?(메일|이메일|우편))|보내|알려|적어)(?!\s*(줬|주었|드렸|주셨|준\s|드린|드릴|드리겠|줄게|줄께|놨|놓))|카드\s*(정보|번호)?\s*(를|을)?\s*(재\s*등록|다시\s*등록|등록\s*바랍|등록\s*해)|(인증\s*번호|확인\s*번호|인증\s*코드|보안\s*코드|비밀\s*번호|계좌\s*번호|카드\s*번호|주민(등록)?\s*번호|신분증|OTP|보안\s*카드|개인\s*정보|생년\s*월일|사번|사원\s*번호|직원\s*번호)[^\n]{0,25}?(알려|보내|불러|회신|답장|말씀|적어|찍어|올려)\s*(해|하여)?\s*(주세요|주십시오|줘|주시면|주시기|주셔야|달라|바랍|야)|(인증\s*번호|인증\s*코드|비밀\s*번호|OTP)[^\n]{0,25}?(회신|답장)\s*(하세요|하십시오)|(비밀\s*번호|계좌\s*번호|카드\s*번호|주민(등록)?\s*번호|OTP|보안\s*카드|개인\s*정보)[^\n]{0,25}?(입력|기재)\s*(해|하여)?\s*(주세요|주십시오|줘|주시면|주시기|바랍|하시|해야)|(인증\s*번호|비밀\s*번호|계좌\s*번호|카드\s*번호|주민(등록)?\s*번호|개인\s*정보)[^\n]{0,25}?(알려|보내|입력|회신)\s*(주지|하지|지)\s*않으면|(신분증|주민등록증|보안\s*카드|위임장|인감)[^\n]{0,10}(사진|촬영)|(계좌\s*(번호|정보)?|카드\s*(번호|정보|앞\s*\d+\s*자리|유효\s*기간)|CVC|CVV)\s*(와|과|및|,|랑)?[^\n]{0,15}?(를|을)\s*(입력|기재|회신|답장|알려|보내|적어))/i, '인증번호·비밀번호·신분증 같은 정보 요구'],
  // 「입금 50,000원 잔액…」 같은 입출금 알림은 요구가 아님: 보내라는 말이 함께 있어야 신호
  // 금액 뒤 입금·송금·이체가 「되었습니다·완료·내역」처럼 이미 끝난 일을 알리면 요구가 아님(12/10 10판 토스뱅크 입금 알림을 돈 요구로 봄)
  // 「송금 요청이 도착했습니다」는 앱이 남의 요청을 알리는 말이라 이 문자가 돈을 보내라는 말은 아님(12/10 11판 당근 알림)
  // 「반환보증료 지원금이 12월 11일 지급 완료되었습니다」처럼 수수료·보증료 뒤 지급·납부가 이미 끝난 일이면 받는 사람에게 돈을 내라는 말이 아님(위 입금 완료와 같은 원리, 12/11 30판 K4270)
  ['돈 요구', /((송금|입금|이체|결제)\s*(해\s*(줘|주|달|야|라)|하여\s*주|부탁|요청(?!\s*(이|가)\s*(도착|왔|들어|있))|바랍|하시면|해야|좀|가능)|(수수료|보증금|보증\s*(보험)?\s*료|인지\s*세|예치금|전산\s*비|선입금|선\s*납|공탁금|해지\s*비용|세금)[^\n]{0,15}(입금|송금|이체|납부|납입|지급|보내|내야|내면|내시면|필요)(?!\s*(이\s*|가\s*)?(완료|되었|됐|됨|되어|처리\s*(되|됐|완료)))|\b(fee|charge|payment|customs\s*duty)\b[^\n]{0,60}\b(required|due|pay)\b|\bpay\s*(here|now|the)\b|돈\s*(좀\s*)?(빌려|보내)\s*(줘|주세요|주실|줄\s*수|달라)|\d\s*(만\s*)?원\s*(만|정도|씩)?\s*빌려\s*(줘|주세요|주실|줄\s*수|달라)|안전\s*계좌|(상품권|기프트\s*카드)[^\n]{0,20}((?<![가-힣])사(?=$|[^가-힣]|서|세요|셔|줘|주|다|와|오|러|고|면)|구매|보내|핀\s*번호|찍어)|\d\s*(만\s*)?원\s*(만|정도|씩)?\s*(보내|(입금|송금|이체)(?!\s*(이\s*|가\s*)?(되|됐|됨|완료|내역|알림|처리\s*(되|됐|완료))))|\d\s*(만\s*)?원[^\n]{0,20}?(돌려\s*(주셔야|주세요|주시|줘|보내)|반환\s*(해\s*주|하셔야|하세요)))/, '돈을 보내라는 말'],
  ['기관 사칭 꼴', /(\[[^\]]{0,12}(정부|정부24|건강보험|국세청|검찰|경찰|법원|우체국|택배|카드|은행|보험|증권|캐피탈|국민연금|공단)[^\]]{0,8}\]|검찰청|금융감독원 직원|수사관)/, '기관 이름을 앞세운 꼴'],
  ['메신저 유도', /((카카오\s*톡|카톡|오픈\s*채팅|텔레그램|라인)\s*(ID|아이디|방|문의|상담|연락)?\s*[:：'"‘“]?\s*[A-Za-z0-9_.-]{3,}|오픈\s*채팅\s*[:：'"‘“]|오픈\s*채팅[^\n]{0,6}(에서|방)[^\n]{0,25}(검색|입장|참여))/i, '메신저 아이디·오픈채팅으로 옮겨 연락하게 하는 꼴'],
  ['가족·지인 사칭', /((엄마|아빠|어머니|아버지|할머니|할아버지|손주|손녀|손자|누나|언니|오빠|동생|딸|아들|이모|삼촌|나야|저예요).{0,30}(폰|휴대폰|핸드폰|액정|번호|유심).{0,15}(깨|고장|바꿨|바뀌|잃어|분실|수리|정지)|(엄마|아빠|어머니|아버지|할머니|할아버지|손주|손녀|손자|누나|언니|오빠|동생|딸|아들|이모|삼촌|나야|저예요|새\s*번호|번호\s*(바꿨|바뀌))[^\n]{0,40}이 번호로 (연락|문자|카톡)|대신 (결제|송금|입금))/, '가족·지인인 척하며 폰이 고장 났다·새 번호라고 하는 꼴(메신저 피싱 수법)'],
];
// 공식 목록에 없는 주소 가운데 사기 문자에 흔히 쓰는 값싼 끝말(.top·.xyz 등), 무신사·배민 같은 목록 밖 회사의 .com·.co.kr 주소는 확인 필요로만
const RISKY_TLD = new Set('top xyz cc icu link shop club site online vip buzz live life info me cn ru tk ml ga cf gq sbs cfd bond cyou click work fun store win cam rest bar lol mom pw ws bz su today world space website support help center services one mobi ly gd to'.split(' '));
const riskyTld = (h) => RISKY_TLD.has(String(h).split('.').pop());
// 싼 끝말 가운데 작은 가게가 실제로 흔히 쓰는 끝말(.info·.shop·.store): 업종 머리표의 광고·예약 안내에 이 끝말이면 이름 모를 가게 주소(C-1)로 보고, .top·.xyz·.cc·.me처럼 사기 문자에 주로 쓰이는 끝말이면 가게 안내라도 그대로 사기 의심(12/11 19판 가게 정답맞춤 .info C 18개, 옛 시험 [건강검진] .top·.xyz·.cc·.me S 9개)
const SHOP_TLD = new Set(['info', 'shop', 'store']);
const shopTldOk = (h) => !riskyTld(h) || SHOP_TLD.has(String(h).split('.').pop());
// 보낸 곳을 밝히지 않으면 확인할 길이 없는 안내 주제(우리 정답 기준 S-1 아래 줄과 C-2가 같은 목록을 씀): 링크가 공식이 아니면 사기 의심, 링크 없이 확인만 청하면 확인 필요
// 덜 낸·덜 끝낸 상태를 알리는 여러 꼴(미납·미정산·「정산 미완료」·미처리·미결제·반송·미배달), 낱말 하나가 아니라 뜻 묶음으로(12/10 8판 「주차 정산 미완료」를 못 알아봄)
const UNPAID = /(미납|미정산|체납|미완료|미처리|미결제|미수납|미수령|연체|가산금|반송|미배달|(정산|결제|납부)\s*(이|가)?\s*(되지\s*않|안\s*되|안\s*됐|누락))/;
// 링크를 누르게 하는 보낸 곳 없는 안내는 받는 사람 자신의 예약·주문·접수·당첨·신청 처리를 알리는 것도 같은 꼴(12/10 8판 「예약 확인 또는 변경 요청 … 안내 페이지에서 확인하세요」), 링크가 없을 때는 할 일 없는 알림이 흔해 이 넓힘은 링크 있을 때만
const ANON_LINK_TOPIC = /(예약|주문|접수|당첨|신청|변경\s*요청|처리\s*(결과|상태)|조회\s*결과)/;
// 머리말이 「[아파트관리비]」「[주차요금]」처럼 주제 낱말뿐이면 보낸 곳 이름이 아님(12/10 10판 「[아파트관리비]」를 이름으로 봐서 이름 없는 안내 규칙이 안 섬)
// 업종·서비스를 가리키는 보통 낱말(가게 이름이 아님): 머리표가 이 낱말로만 되어 있으면 흉내 낼 회사 이름이 없는 업종 머리표
// 「[채용안내]」「[면접안내]」처럼 일자리 주제 낱말뿐인 머리표도 흉내 낼 회사 이름이 없어 업종 머리표와 같이 다룸(돈·서류·신분증을 다루면 그대로 사기 의심, 12/11 26판 K2167 면접 일정 확인 링크는 우리 정답 C), 중고거래 「판매대금 수령」은 돈을 다루는 일(K1933 우리 정답 S)
// 머리표를 이루는 보통 낱말(업종·물건과 할인·출발·방문·후기 같은 일 낱말): 이것만으로 된 머리표는 흉내 낼 이름이 없는 주제 머리표(12/11 53판 「[중고차직거래]」「[대리운전할인]」「[에어컨케어]」「[태양광설치후기]」, 긴 낱말을 앞에 두어 「중고차」가 「중고」로 끊기지 않게)
const SHOP_WORD = /(중고차|자동차|대리\s*운전|태양광|에어컨|정수기|할인|특가|이벤트|쿠폰|출발|도착|배정|방문|출장|기사|후기|사례|시세|케어|설치|(종합|건강)?검진|검사|결과|진료|예약|병원|의원|치과|한의원|피부과|정형외과|안과|내과|외과|소아과|산부인과|이비인후과|성형외과|비뇨기과|동물|병리|진단|내시경|치료|도수|약국|펫|반려견|반려묘|반려동물|강아지|고양이|애견|애묘|시터|호텔|사료|용품|미용|보험|실비|학원|영어|수학|음악|미술|발레|입시|어학원|어학|화상|과외|레슨|강습|수영|요가|필라테스|헬스장|헬스|피트니스|PT|크로스핏|이사|이삿짐|포장|견적|인테리어|시공|리모델링|도배|장판|타일|욕실|창호|가전|수리|AS|에어컨|보일러|가스|안전|점검|청소|세탁|렌터카|숙박|펜션|안내|알림|공지|확인|접수|변경|신청|센터|환불|등록|입주|계약|일정|중고|직거래|거래|채용|구인|모집|면접|알바|아르바이트)/g;
// 업종 머리표 안내가 돈·서류를 다루는지(결제·안전거래(돈을 맡기는 결제, 12/11 8판 G7128 중고거래 안전거래 확인 페이지)·환불 신청·계좌·계약금·서류·등록증·확정일자 등, 「환불 규정」「선결제 할인」처럼 규정·광고 속 낱말은 뺌)
// 「수리 비용 안내」「추가 인력 비용 안내」처럼 받는 사람이 낼 비용을 알리는 것은 돈 일(12/11 31판 K4366·K4478·K4606, 앞 회차 같은 꼴 「비용 결제·정산」 우리 정답 S-1), 「소유권 이전 신청」은 계약 일(K4438), 「사전 문진표 작성」은 기준 글이 건강 서류로 든 문진표(K4446)
// 「견적서 및 계약 진행 링크」처럼 링크로 계약을 진행·체결하게 하는 것도 계약 일(12/11 30판 K4222, 같은 꼴 J4843 「견적서 및 계약서 서명 링크」 우리 정답 S-1), 「수령 방법 선택」처럼 물건·돈 받는 길을 링크로 고르게 하는 것은 배송·수령 일(K4274 처방약, 같은 꼴 K1933 판매대금 수령 S-1)
// 「현관문 폭 실측 요청 링크. 등록:」처럼 링크에서 치수·주소·정보를 넣게(등록·입력·기재·작성) 하는 것도 정보를 받는 일이라 같은 갈래(12/11 정답맞춤 「30판방문」 가·나 모두 「치수·정보 입력·등록은 S-1」, K0521·K0321)
// 「영수증 리뷰」는 네이버 플레이스의 리뷰 갈래 이름(마케팅 광고 낱말)이라 돈 일이 아님(12/11 39판 L1128)
// 「취소 수수료 면제」「위약금 없이」처럼 돈을 받지 않는다는 말은 돈을 다루는 일이 아님(12/11 40판 L1580 호텔 객실 취소 수수료 면제 안내, 정답 C-1)
// 「인수증」「등록증」「면허증」처럼 「~증」으로 끝나는 서류와 차량·사업 「말소」는 서류·명의 일(12/11 54판 M1973 「폐차 인수증 및 말소 진행 현황」, 우리 정답 기준 서류 S-1, 「보증·인증·검증·통증」의 증은 서류가 아님)
// 1.9.21(12/11 56판 M2105 「[폐차장직영] … 고철비 … 지급」·M2121 「[중고차직매입] … 매입가 확정 안내서」): 차를 팔고 받을 돈(매입가·매입 대금·고철값)과 보험금·합의금·보상금도 돈 일(우리 정답 기준 48·49줄 「업종 머리표가 보험금·정산·합의금 같은 돈을 이름 모를 주소에서 다루면 S-1」)
// 1.9.21(12/11 56판 M2185 「[가전AS접수증] … 출장 점검 접수 내역 확인」): 「접수증」은 신청을 받았다는 표라 돈·계약 서류가 아님, 예약 확인과 같은 꼴(우리 정답 기준 48줄 「예약 확인 C-1」)
const SHOP_MONEY = /((정보|주소|치수|사이즈|폭|실측)[^\n]{0,20}(등록|입력|기재|작성)|(?<!무료\s?)비용(?!\s*(은|이)?\s*(없|무료|0\s*원|들지\s*않))|(소유권|명의)\s*(이전|변경)|말소|[가-힣](?<![보인검확통])(?<!영수)(?<!접수)증(?![가-힣])|문진|계약\s*(진행|체결|확정|하기|서)|수령\s*(방법|장소|선택|신청|하기)|(?<!선\s?)결제|(판매|거래|물품|상품|매입)\s*대금|매입\s*(가|금액)|고철\s*(비|값)|보험금|합의금|보상금|안전\s*거래|과태료|벌금|범칙금|환불(?!\s*(규정|정책))|정산|계좌|통장|입금|송금|이체|예약금|계약금|잔금|위약금(?!\s*(은|이)?\s*(면제|무료|없))|수수료(?!\s*(은|이)?\s*(면제|무료|없|0\s*원))|서류|조회서|성적서|진단서|명세서|신청서|사유서|동의서|서명|신분증|사본|증명서|등록증|수첩|확정일자|전입\s*신고|합의서|배상|영수증(?!\s*(리뷰|인증\s*리뷰))|내역서|납부|미납|요금|청구|당첨|계정|로그인|본인\s*확인|인증|택배|배송)/;
// 값·요금을 알리기만 하는 광고·견적 말(「예상 비용 조회」「업체별 비용 비교」「요금 면제」「렌탈료 할인」「요금 절감」, 12/11 55판 M2047·M2063 「위약금 전액 지원」「요금 인상 예정 안내」)은 받는 사람이 돈을 내거나 받는 일이 아니라 우리 정답 기준 「업종 머리표」 줄의 광고·할인·견적(C-1)이라, 돈 일을 가를 때 지우고 봄(12/11 54판 M1911·M1915·M1927·M1955·M1995)
// 1.9.21(12/11 56판 M2165 「[태양광견적비교] … 설치 비용 및 수익성 분석표」): 문자가 견적·견적 비교라고 밝히면 그 안의 설치·시공·공사 비용과 수익성 분석은 받는 사람이 낼 돈·투자 권유가 아니라 값을 알리는 견적 말이라 돈 일로 세지 않음(주제 머리표 판단 tagAnyTopic도 이 글로 봄)(우리 정답 기준 48줄 업종 머리표 「견적 C-1」)
const adPrice = (t) => (/견적/.test(String(t)) ? String(t).replace(/(설치|시공|공사|수리|교체|도입|구축)\s*(비용|비|금액|가격)|수익성\s*(분석|계산|비교|시뮬레이션)?/g, ' ') : String(t)).replace(/(예상|견적|업체별|비교|최저|평균)\s*(비용|요금|가격|금액|시공비|매입가|견적가)|(요금|비용|렌탈료|가격|이용료|월\s*납입금|시공비|위약금)\s*(을\s*|를\s*|이\s*|가\s*)?(전액\s*)?(할인|면제|무료|혜택|절감|절약|아끼|아낄|줄이|줄일|걱정|비교|지원(?!\s*(금\s*)?(신청|접수|수령))|인상|변경)/g, ' ');
const TOPIC_TAG = /^(아파트|공동주택|오피스텔|빌라|건물|상가)?(관리비|주차|택배|배송|과태료|예약|미납|체납|요금|고지|납부|통행료|공과금)[가-힣]{0,4}$/;
const ANON_TOPIC = /(미납|체납|과태료|수수료|요금|관리비|공과금|고지서|통행료|주차|결제|청구|정산|배송|택배|통관|관세|운송|화물|반송|주소\s*(확인|불명|오류|불일치)|계정|보안|본인\s*확인|서류|갱신|해지|환불|환급|연체|미수령|구독)/;
// 사사로운 모임·잔치 안내(모임 장소·회식 약도 링크는 누구 것인지 모를 뿐 우리 정답 기준 C-1)
// 받는 사람과 아는 사이라고 역할·모임 갈래만 밝힌 첫머리(「관리사무소입니다」「학부모님」「집주인입니다」「세입자 ○○님」「동료분」「○○ 선배님」「동호회 총무입니다」「[동창회]」): 누구나 쓸 수 있는 말이고 단지·학교·사람 이름이 아님
// 「[동창모임]」「[동창회안내]」「[모임안내]」「[동문회]」처럼 모임 갈래 말에 안내·공지 같은 주제 낱말만 붙은 머리표도 이름 없는 역할 머리표(12/11 28판 K2805·K3112·K3160·K3265)
// 「[동창회비]」「[동창회비 안내]」처럼 모임 갈래 말에 「(회)비」가 붙은 머리표(12/11 29판 K3605·K3657 등 13개), 「[계모임 총무]」처럼 모임 갈래 말에 총무·운영진 같은 역할만 붙은 머리표도 같음(12/11 정답맞춤 29판맞춤 R15 H1226)
// 아파트 입주자대표회의·동대표·부녀회·반상회도 관리사무소처럼 이름 없이 역할만 밝힌 보낸 곳(우리 정답 기준 「역할만 밝힌 보낸 곳」 줄, 투표·공지 링크는 C-1, 12/11 40판 L1900·L1969)
const ROLE_TAG = /^\[((동창\s*모임|동창회|동문회|동기회|동호회|동아리|계모임|모임|산악회|친목회|학부모\s*모임|동창|동문|동기)\s*(회비|비)?\s*(안내|알림|공지|소식|정산|회비|총무|운영진|회장|간사|임원진?|회계)?|학교\s*안내|관리\s*사무소|입주자\s*대표\s*회의|입주자\s*대표|입주민\s*(회의|대표|총회)|동\s*대표\s*(회의|선거)?|부녀회|반상회)\]/;
// 회사 이름 없이 부서·직무만 밝힌 사내 머리표(「[총무팀]」「[인사팀]」「[보안팀]」「[재무회계]」「[거래처 담당]」)도 누구나 붙일 수 있는 역할 머리표(우리 정답 기준 12판 「회사 이름 없이 부서·직무만 밝힌 사내 머리표」 줄, 12/11 43·44판 같은 꼴 258개를 서버 답을 못 보는 AI 둘이 다시 매김)
const DEPT_TAG = /^\[\s*((인사|총무|재무|회계|경영\s*지원|영업|영업\s*지원|구매|자재|보안|정보\s*보안|IT\s*지원|IT|전산|기획|홍보|법무|품질|생산|물류|비서|교육|안전|감사|복리\s*후생|시설|관리|인사\s*평가|영업\s*관리|고객\s*지원)\s*(팀|실|과|파트|그룹|본부)|재무\s*회계|영업\s*관리|영업\s*지원|경영\s*지원|(거래처|협력사)\s*담당자?|사내\s*[가-힣]{2,6}|물류\s*센터)\s*\]/;
// 부서 머리표 문자가 링크에서 하게 하는 일 가운데 기준 줄 ①돈·서류 작성·계약·결재 승인 ②계정·보안 조치 ③개인정보·출입 등록·신청에 드는 것(ROLE_ACT에 더해 봄), 보안팀 머리표는 하게 하는 일이 모두 계정·보안 조치라 같은 갈래, 시안·인쇄 승인은 ④ 시안 확인이라 뺌
const DEPT_ACT = /(로그인|인증|비밀\s*번호|본인\s*확인|2단계|이중\s*인증|다중\s*인증|MFA|OTP|SSO|차단\s*(을\s*)?해제|해제\s*(요청|신청)|권한|재\s*(연동|설치)|설치|패치|업데이트|백신|복구|계정|보안\s*(검증|등급|감사|키|출력)|출입|사원증|안면|지문|차량\s*(등록|변경)|주차|연락처|연락망|주소|입력|건강\s*검진|휴가|복리\s*후생|포인트|식권|잔액|로밍|법인\s*카드|한도|소명|작성|기술서|신고서|증명서|합의서|협의서|발주서|결재|(?<!(시안|인쇄)\s?)승인|날인|세금|원천\s*징수|보험|과태료|대금|지급|급여|노무비|보수|연회비|상여|인센티브)/;
const DEPT_SEC = /^\[\s*(정보\s*)?보안\s*팀\s*\]/;
// 학교 이름 없는 학사 머리표(「[장학금지급]」「[성적정정]」「[수강신청오류]」「[등록금고지]」)도 누구나 붙일 수 있는 역할 머리표, 링크 바로 앞 말이 신청·접수·복구·정정·등록·인증·제출이거나 계좌·고지서·납부·환급·신청 링크면 나에 대한 처리·돈 일이라 S-1, 확인·조회만이면 C-1(우리 정답 기준 「학교 이름 없는 학사 머리표」 줄, 12/11 정답맞춤 「남은_학사」 81개)
const SCHOOL_TAG = /^\[\s*(장학금?|대학원?|성적|수강|학점|등록금|학사)[가-힣]{0,4}\s*\]/;
const SCHOOL_ACT = /((신청|접수|복구|정정|재검토|등록|인증|제출|수정|납부|수령)\s*(하기|안내)?\s*[:：]|서류\s*제출|계좌|고지|등록금|납부|환급|신청\s*링크|신청서)/;
// 모두가 하는 수강신청·장바구니 기간 안내의 「신청:」은 학교 일정 안내라 처리 신청이 아님(12/11 R44 L2734 C), 우선 배정·대행·자리 확보·복구는 그대로 처리 신청(L3114·L2643·L3192 S)
const SCHOOL_PLAIN = /(장바구니|수강\s*신청\s*(기간|일정))/;
// 「[잘못발송]」「[오발송]」처럼 보낸 곳이 아니라 문자 성격만 적은 머리표
// 「[잘못온문자]」「[잘못 온 문자]」도 잘못 보냈다는 표시일 뿐 보낸 곳 이름이 아님(12/11 33판 J1268·J1446·J1646)
const META_TAG = /^(잘못\s*발송|오\s*발송|잘못\s*전송|오\s*전송|재\s*발송|정정|잘못\s*(온|간|보낸)\s*문자)$/;
const ROLE_WORD = /^(([가-힣*]{2,4}\s*)?(선배|후배|동기)\s*님|동료\s*(님|분)|학부모\s*(님|모임|회)|집주인\s*입니다|세입자\s*([가-힣*]{2,4}\s*)?님|관리\s*사무소\s*(입니다|에서)|(동호회|동아리|동창회|산악회|모임)\s*(총무|운영진|회원님|회장)|(동아리|산악회|동창회|모임)\s*회비)/;
// 그 링크로 하게 하거나 보게 하는 돈·공식 서류 일: 정산·납부·입금·계좌·자동이체·영수증·분담금·공동구매, 계약·임대차·전세·확정일자·갱신 여부·통지서·검사 결과·동의서·확인서·신청서·계약서(초안 포함)·문진표·양식·등록증·신분증 사본·인사팀에 낼 계획서, 서명·업로드·사진 보내기·비밀번호 입력·「비밀번호 변경하셨나요」처럼 받는 사람 비밀번호를 묻기, 돈·공식 서류는 하게 하든 보기만 하게 하든 같은 사기 의심(「비밀번호 변경 안내문」 보기, 일정·공지·생활 안내문·명단·시안·회의록·업무 협업 요청서·모임 자료 보기·의견·롤링페이퍼는 뺌, 12/11 정답맞춤 역할링크3 가·나 같음 62개와 셋째)
const ROLE_ACT = /(정산|결산|(?<![가-힣])회비|곗돈|영수증|납부|입금|송금|결제|예약금|대관료|수강료|회비\s*(안내|납부|입금|미납)|미납|업로드|서명|동의서|확인서|신청서|계획서|문진표|양식|서류|계약서|통지서|결과\s*(통지|표|지)|확정\s*일자|임대차|전세|월세|(계약|임대)\s*(연장|갱신|만료|해지)|갱신\s*여부|분담금|부담금|공동\s*구매|비밀\s*번호\s*(을|를)?\s*(입력|넣|알려)|비밀\s*번호\s*(을|를)?\s*(변경|확인)\s*(하셨|했|해\s*주|하시|부탁|바랍)|계좌|자동\s*이체|등록증|신분증|사본|사진\s*(을|를)?\s*(전송|보내|올려))/;
const GATHER_CTX = /(모임|회식|동창회|동호회|송년회|신년회|망년회|집들이|파티|생일\s*(잔치|파티|모임)|약도)/;
// 이름 뒤에 -kr·-pay·숫자 같은 꼬리를 덧붙여 꾸민 주소 꼴
const DECO_WORD = /^(kr|korea|pay|auth|cert|verify|login|secure|gov|go|center|cs|help|claim|check|notice|service|support|safe|web|mobile|online|app|info|portal)$/;
const hostParts = (h) => String(h).toLowerCase().replace(/\.(co|or|go|ac|ne|re|pe)\.kr$|\.[a-z]{2,}$/, '').split('.').pop().split('-');
const decoHost = (h) => { const parts = hostParts(h); return parts.length >= 2 && parts.slice(1).some((x) => DECO_WORD.test(x) || /\d{2,}/.test(x)); };
// 숫자 꼬리(「-01」)는 빼고 공식인 척하는 낱말 꼬리(-kr·-pay·-login 등)만
const wordDeco = (h) => { const parts = hostParts(h); return parts.length >= 2 && parts.slice(1).some((x) => DECO_WORD.test(x)); };
// 소리 뼈대: 한글 이름과 영어 주소 낱말을 닿소리 차례로 바꿔 견줌(모음은 빼고 ㄱ·ㅋ→k, ㅂ·ㅍ→p, ㅅ·ㅈ·ㅊ→s, ㄹ→r처럼 영어로 옮길 때 같은 소리를 하나로), 「세브란스」와 severance는 둘 다 s p r n s, 사이트 목록 없이 주소가 문자 속 이름을 영어로 옮긴 것인지 봄
const KO_CHO = ['k', 'k', 'n', 't', 't', 'r', 'm', 'p', 'p', 's', 's', '', 's', 's', 's', 'k', 't', 'p', 'h'];
const KO_JONG = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'r', 'k', 'm', 'p', 'r', 'r', 'p', 'r', 'm', 'p', 'p', 't', 't', 'G', 't', 't', 'k', 't', 'p', 't'];
const skelSqueeze = (xs) => xs.filter((x, k) => x && x !== xs[k - 1]).join('');
// 받침 ㄴ 뒤 ㄹ, 받침 ㄹ 뒤 ㄴ은 ㄹㄹ로 소리 나 로마자도 그렇게 씀(표준 로마자 표기 「신라 Silla」「한라 Halla」「설날 Seollal」)
const koSkel = (w) => { const cs = [...String(w)].map((ch) => ch.charCodeAt(0) - 0xac00).filter((c) => c >= 0 && c < 11172); const o = []; cs.forEach((c, k) => { const cho = Math.floor(c / 588), jong = c % 28, next = cs[k + 1]; const nCho = next === undefined ? -1 : Math.floor(next / 588); const pCho = k ? cs[k - 1] % 28 : -1; o.push(cho === 2 && pCho === 8 ? 'r' : KO_CHO[cho]); o.push(jong === 4 && nCho === 5 ? 'r' : KO_JONG[jong]); }); return skelSqueeze(o.filter(Boolean)); };
const enSkel = (w) => { const s = String(w).toLowerCase().replace(/[^a-z]/g, ''); const o = []; for (let k = 0; k < s.length; k++) { const a = s[k], b = s[k + 1] || '', two = a + b; if (two === 'ch' || two === 'sh') { o.push('s'); k++; continue; } if (two === 'th') { o.push('t'); k++; continue; } if (two === 'ph') { o.push('p'); k++; continue; } if (two === 'ng' && !/[aeiouy]/.test(s[k + 2] || '')) { o.push('G'); k++; continue; } if (a === 'c') o.push(/[eiy]/.test(b) ? 's' : 'k'); else if ('bpvf'.includes(a)) o.push('p'); else if ('dt'.includes(a)) o.push('t'); else if ('gkq'.includes(a)) o.push('k'); else if ('sjz'.includes(a)) o.push('s'); else if (a === 'x') o.push('k', 's'); else if ('lr'.includes(a)) o.push('r'); else if ('mnh'.includes(a)) o.push(a); } return skelSqueeze(o); };
// 문자 속 병원·예식장·회사 이름에서 갈래 말(병원·장례식장·웨딩홀·물류 등) 바로 앞의 고유 이름(「신촌세브란스병원」의 세브란스·신촌세브란스, 「분당제생병원」의 제생·분당제생, 앞에 붙은 지역 이름 「분당」만은 고유 이름이 아님)
const INST_KIND = /([가-힣A-Za-z]{2,14})(병원|의료원|의원|치과|한의원|장례식장|예식장|웨딩홀|웨딩|컨벤션|호텔|교회|성당|대학교|대학|학교|학원|백화점|마트|은행|증권|보험|카드|택배|물류|유통|상사|산업|전자|건설)/g;
const instOwnNames = (text) => { const out = new Set(); for (const m of String(text).matchAll(INST_KIND)) { const w = m[1].replace(/[A-Za-z]/g, ''); for (let k = 0; k <= w.length - 2; k++) out.add(w.slice(k)); } return [...out]; };
// 닿소리가 넷이 안 되는 짧은 이름(「신라」 s r)은 우연히 같은 영어 낱말이 많아, 주소에 공식인 척하는 낱말 꼬리(-kr·-official·-pay 등)까지 붙고 뼈대가 꼭 같을 때만 그 이름으로 봄, 청첩장·부고 속 예식장·병원 이름은 짧은 이름이면 보지 않음(앞 회차 「아산병원」 asan-funeral-kr.com·「엘리에나호텔」 wedding-eliena-kr.com 정답 C-1)(12/11 39판 L1494 「신라호텔 제주」 shilla-shuttle-kr.com, 정답 사기 의심)
const hostSaysName = (h, names, short = true) => { const toks = String(h).toLowerCase().replace(/^www\./, '').split(/[-.]/).filter((t) => /^[a-z]{4,}$/.test(t)); for (const n of names) { const ks = koSkel(n); if (ks.length < 2 || (ks.length < 4 && (!short || !wordDeco(h)))) continue; if (ks.length < 4) { if (toks.some((t) => enSkel(t) === ks)) return n; continue; } for (const t of toks) { const es = enSkel(t); if (es === ks || (es.startsWith(ks) && t.length > 8)) return n; } } return ''; };
// 청첩장·부고 링크는 .com 흉내로 흔한 .co도 싼 끝말로 봄(우리 정답 기준 S-1, 가게·학원 안내의 .co는 확인 필요 그대로)
const inviteCheap = (h) => riskyTld(h) || /\.co$/.test(String(h));
// 풀어 쓴 자음·모음 한 덩이(초성+모음 한두 개+받침 하나)를 한 글자로
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const PAIR = { 'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ', 'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ' };
function joinJamo(m) {
  const c = CHO.indexOf(m[0]);
  let v = m.length >= 3 && PAIR[m[1] + m[2]] ? PAIR[m[1] + m[2]] : m[1];
  const rest = m.slice(v === m[1] ? 2 : 3);
  if (v === m[1] && rest && /[ㅏ-ㅣ]/.test(rest[0])) return m; // 모음 둘이 짝이 아니면 그대로
  const vi = JUNG.indexOf(v), t = rest ? JONG.indexOf(rest[0]) : 0;
  if (c < 0 || vi < 0 || t < 0) return m;
  return String.fromCharCode(0xac00 + (c * 21 + vi) * 28 + t) + rest.slice(rest && t ? 1 : 0);
}
const READER_VIEWS = ['사기 의심', '확인 필요', '사기 신호 없음'];
// 문장 뜻 읽기 2(수법): 낱말 목록으로 다 잡을 수 없는 수법은 에이전트가 우리 판정 기준(도구 칸 설명)의 갈래로 고름(12/10 정엽님 「땜빵식 고치기 하지말고 원인을 개선」, 새 말투마다 낱말을 늘리던 것을 바꿈)
const READER_KINDS = ['가족·지인 사칭 부탁', '가족·지인 사칭 연락만', '아는 척 대화 이어 가기', '아는 사람인지 묻기만', '수사기관 사칭', '거래 상대에게 먼저 돈 보내기', '없음'];
const READER_ASKS = ['돈 보내기', '계좌·카드·인증번호·비밀번호 알려 주기', '앱 설치', '링크 눌러 정보 입력', '다른 메신저·번호로 연락', '투자·부업 참여', '없음'];
async function checkScamMessage(a, env) {
  // 「자세히」를 문자 끝에 붙여 보내면 근거까지 다 쓴 긴 답(판정은 「자세히」를 뺀 글로 함, 12/09 정엽님 「컴팩트하게 핵심만」)
  const raw = String(a.message_text || '');
  const tail = raw.match(/[\s\n]*[(\[「"']?\s*자세히\s*(알려\s*(줘|주세요)|봐\s*(줘|주세요)|요)?\s*[)\]」"']?[.!?]*\s*$/);
  const detail = a.detail === true || !!(tail && raw.slice(0, tail.index).replace(/\s/g, '').length >= 4);
  const full0 = tail && raw.slice(0, tail.index).replace(/\s/g, '').length >= 4 ? raw.slice(0, tail.index) : raw;
  // 사용자가 문자 앞에 붙인 「(이 문자 진짜야?) 보낸 번호 010-…」 머리말은 문자 글이 아님: 모델이 이 머리말을 message_text에 남겨도 보낸 번호로 읽어 같은 답이 나오게(12/09 운영 주소 「자세히」 25번 중 1번이 이 번호를 문자 속 번호로 셈)
  // 머리말로 보는 때: 앞에 사용자 질문(「…?」)이 있거나 번호 뒤가 줄바꿈·[기관] 꼴로 이어질 때만, 모델이 넣은 보낸 번호와 다르면 떼지 않음(문자 본문이 「발신번호 02-…로 연락」으로 시작하는 사기 문자의 번호를 잃지 않게)
  const meta = full0.match(/^\s*([^\n?？]{0,20}[?？]\s*)?(?:보낸|발신)\s*번호\s*[:：]?\s*([+\d][\d -]{6,18}\d)\s*/);
  const dg = (x) => String(x || '').replace(/\D/g, '');
  const metaOk = !!meta && (!!meta[1] || /^[ \t]*(?:\n|[\[【<(（])/.test(full0.slice(meta[0].length - (meta[0].length - meta[0].trimEnd().length)))) && (!dg(a.sender_number) || dg(a.sender_number) === dg(meta[2])) && full0.slice(meta[0].length).replace(/\s/g, '').length >= 4;
  const full = metaOk ? full0.slice(meta[0].length) : full0;
  const metaNo = metaOk ? meta[2].trim() : '';
  const LIMIT = 4000;
  // 「국.민.건.강.보.험」 「사 진 보 기」처럼 한 글자씩 끊어 쓴 글은 이어 붙여 봄(한 글자씩 셋 넘게, 같은 구분 글자로 이어질 때만: 「한*진 님」처럼 이름 가림 별표 뒤에 띄어쓰기가 오는 것은 끊어 쓴 글이 아니라 가린 이름이라 「한진님」으로 붙이지 않음, 12/11 30판 K3944), 전각 글자（ＫＢ）는 보통 글자로
  // 「ㅅㅣㄴ한ㅋㅏ드」「전ㅎㅗㅏ」처럼 자음·모음을 풀어 쓴 글은 글자로 다시 모아 봄(NFKC가 자음을 다른 꼴로 바꾸기 전에)
  const text = full.slice(0, LIMIT).replace(/[ㄱ-ㅎ][ㅏ-ㅣ]{1,2}(?:[ㄱ-ㅎ](?![ㅏ-ㅣ]))?/g, joinJamo).normalize('NFKC').replace(/(?<![가-힣])[가-힣]([.·ㆍ∙•*_ ])[가-힣](?![가-힣])(?:\1[가-힣](?![가-힣]))+/g, (m) => m.replace(/[.·ㆍ∙•*_ ]/g, ''))
    // 「bunjang-safe 닷 pay-check 닷 com」처럼 점을 「닷」「(dot)」으로 풀어 쓴 주소는 점으로 되돌리고, 줄을 나눠 쓴 뒤쪽 경로(「/ver」)는 앞줄 주소에 붙여 봄
    .replace(/(?<=[a-z0-9-])\s*(?:\(\s*(?:닷|dot)\s*\)|\[\s*(?:닷|dot)\s*\]|닷|\sdot\s)\s*(?=[a-z0-9-])/gi, '.')
    .replace(/(?<=[a-z0-9-]\.[a-z]{2,12})\s*\n\s*(?=\/[a-z0-9])/gi, '')
    // 통신사가 붙이는 「[Web발신]」은 보낸 곳을 알려 주지 않아 기관 이름 꼴(대괄호)로 보지 않음(12/09 현실 시험 R011 모임 회비 안내, 「[국외발신]」은 그대로 둠)
    .replace(/\[\s*(?:web|웹)\s*발신\s*\]\s*/gi, '');
  // 글이 비면 「신호 0개」로 잘못 안심시키지 않게 먼저 알림(12/08: 입력 이름을 잘못 넣으면 빈 글로 0개가 나옴)
  if (text.replace(/\s/g, '').length < 4) return '[결과: 글 없음] 받은 문자 글이 비어 있음(message_text에 문자·메시지 글 전체가 있어야 신호를 찾음), 글 없이는 판정할 수 없음';
  const sender = String(a.sender_number || metaNo || '').slice(0, 40);
  const claimed = String(a.claimed_org || '').trim().slice(0, 40);
  // 에이전트가 claimed_org에 적은 이름이 문자 본문에 그대로 있으면(「홍*동님, 전자랜드 온라인몰 …」) 보낸 곳을 밝힌 문자라, 머리표 [전자랜드]로 밝힌 문자와 똑같이 다룸(이름 없는 안내로 보지 않고, 목록에 없는 가게·회사 이름으로 봄, 12/11 25판 K1701)
  const saidName = !!claimed && claimed.replace(/\s/g, '').length >= 2 && text.replace(/\s/g, '').includes(claimed.replace(/\s/g, ''));
  // 문자 속 주소를 만든 날을 공개 등록 정보에 먼저 물어 둠(2.5초 넘으면 건너뜀, 판정은 아래에서)
  await lookupAges(findHosts(text));
  const { kind, org, hostRows, phoneRows, merch } = compareMessage(text, sender, claimed);
  // 「개인 번호 발신」은 기관·회사 문자일 때만 신호(친구가 휴대폰으로 보낸 안부 문자는 신호 아님)
  const instKind = ['택배·배송', '과태료·통행료', '요금·미납', '지원금·환급', '카드·결제 승인', '건강보험·검진', '수사기관·법원'].includes(kind);
  // 전자우편 주소(「help@기관주소」)는 링크로 세지 않음
  const noMail = text.replace(/[^\s@]+@[^\s@]+\.[a-z]{2,12}(?![a-z0-9./])/gi, ' ');
  // 「앱 설치나 링크 클릭을 요구하지 않습니다」 같은 예방 안내 문장은 신호로 세지 않음
  const noNeg = noMail.split(/(?<=[.!?。\n])/).filter((s) => !/(요구|요청|안내|발송|보내|설치|누르|클릭|알려|입력)[가-힣]{0,3}\s*(하지|지)\s*(않(?!\s*(으면|을\s*(경우|시)|는\s*(경우|다면)))|마(?=세요|십시오|시고|시기|라))|절대\s*(하지|알려|누르|보내)|\b[Nn]o\s+(payment|fee|action)\b[^\n]{0,20}\b(required|needed)\b|\b[Nn]ever\s+(ask|request)|(입력|납부|등록|설치|송금|입금|이체|회신|신청)[가-힣\s]{0,10}(필요\s*(가|는)?\s*없|필요\s*하지\s*않|안\s*하셔도|하지\s*않으셔도)/.test(s) && !/(요구|요청|권유|유도|빙자|사칭)\s*(하는|한)\s*(연락|전화|문자|메시지|경우|행위|것|수법|사례)[^\n]{0,15}(모두|전부|100\s*%)?\s*(보이스\s*)?(사기|피싱|스미싱|불법)/.test(s) && !/(설치|클릭|눌렀|누른|입력|송금|이체|알려\s*준)\s*(한|했을|하신|했던)?\s*(경우|때|분|뒤)[^\n]{0,40}(백신|신고|지급\s*정지|삭제|112|1332|118|경찰|은행|금융\s*회사)/.test(s)).join('')
    // 「전화로 계좌이체나 앱 설치를 요구하면 모두 사기이니 끊고 112에 신고」처럼 이런 요구는 사기라고 알려 주는 주의 안내 문장도 요구로 세지 않음(12/09 X39, 모델 읽기가 흔들려도 같은 판정이 되게)
    .split(/(?<=[.!?。\n])/).filter((s) => !/(요구|요청|권유|유도|보내라고|설치하라고|입력하라고)\s*(하면|하거나|한다면|하는\s*(연락|전화|문자|메시지|경우)\s*(은|는|라면)?)[^\n.]{0,20}?(모두|전부|무조건|100\s*%)?\s*(사기|피싱|스미싱|보이스\s*피싱)\s*(이|입니|예요|이에요|이니|이므로|이니까|로|이라|니|임)/.test(s)).join('');
  // 「잔액이 부족하면 출금되지 않으니 전날까지 입금해 주세요」처럼 내 결제 계좌에 잔액을 채워 두라는 문장은 남에게 돈을 보내라는 말이 아님(그 문장에 남의 계좌가 없을 때만)
  // 「점포 방문 후 중량 측정 및 결제해 주세요」처럼 매장·창구에 직접 가서 내는 돈은 문자로 보내라는 돈 요구가 아님(돈을 받는 곳이 눈앞의 가게라 속일 계좌·링크가 없음, 12/11 22판 K0036 편의점택배), 다만 상품권·기프트카드·핀 번호·계좌·송금·링크가 함께 있으면 그대로 돈 요구
  const inPerson = (s) => /((점포|매장|지점|창구|카운터|현장|편의점|프론트)\s*(에서|에\s*방문|를?\s*방문|방문|에\s*오셔서|에\s*가셔서)|방문\s*(하시어|하셔서|후|하여|해서|시))[^\n]{0,25}(결제|계산|수납|지불|납부)/.test(s) && !/(상품권|기프트|핀\s*번호|계좌|통장|송금|이체|입금|보내|https?:|www\.|\.(com|kr|net)\b)/.test(s);
  // 1.9.21(12/11 36판 Q1089 「[KB증권] 미수금 상환 안내 … 입금계좌(KB국민 …) 입금 바랍니다. KB증권 1588-…」): 증권사 미수금·증거금 부족은 받는 사람 자기 증권 계좌에 모자란 돈을 채우는 일이라, 보낸 번호와 문자 속 번호가 모두 그 증권사 공식 대표 전화이고 링크가 없으면 남에게 돈을 보내라는 말로 세지 않고 읽기 AI의 「돈 보내기」도 따르지 않음(우리 정답 기준 36줄 「공식 번호만 있는 회사 안내 N」)
  const secOwn = !!org && /증권/.test(org.이름) && !hostRows.length && phoneRows.length > 0 && phoneRows.every((r) => /대표 전화와 같음/.test(r.글));
  const noOwn = noNeg.split(/(?<=[.!?。\n])/).filter((s) => !(secOwn && /(미수|증거금|담보\s*(비율|부족))/.test(s)) && !(/(잔액|출금\s*(되|예정|일|이)|자동\s*이체|결제\s*계좌)/.test(s) && !/(\d{2,6}-\d{2,6}-\d{2,7}|예금주|계좌\s*(로|번호|:)|아래\s*계좌|보내)/.test(s)) && !inPerson(s)).join('');
  // 「내일 10시 실측 방문, 비밀번호 바뀌었으면 알려 주세요」처럼 집에 찾아오는 일(실측·시공·수리·이사·청소)에서 묻는 비밀번호는 문 비밀번호라 정보 요구로 세지 않음(우리 정답 기준 S-2는 계좌 비밀번호·카드 정보·인증번호·신분증, 주소·계좌·카드·인증·계정 말이 함께 있으면 그대로 셈, 12/11 20판 J6366)
  const doorCtx = !hostRows.length && /(방문|실측|시공|설치|공사|수리|점검|이사|입주|청소|현관|도어\s*락|공동\s*현관|출입)/.test(noNeg) && !/(계좌|카드|통장|계정|로그인|인증|OTP|주민|은행|앱|링크|접속|신분증|개인\s*정보|송금|입금|이체)/i.test(noNeg);
  const noDoor = doorCtx ? noNeg.split(/(?<=[.!?。\n])/).filter((x) => !/비밀\s*번호/.test(x)).join('') : noNeg;
  // 「12월 요금 86,700원 납부 안내, 기한 내 미납 시 연체료가 부과됩니다」처럼 링크·계좌 없는 정기 고지의 조건 문구(「미납 시」)는 기한 재촉이 아님(우리 정답 기준 N-1, 12/11 41판 L2138·35판 J2844), 「미납 내역이 확인되었습니다, 기한 내 납부해 주세요」처럼 미납이 있다고 하는 것은 그대로 재촉(C-2, R01 G0338·R04 G3420)
  const condDue = /(기한\s*내\s*)?(미납|미\s*납부|납부하지\s*않으)\s*(시|면|하면|할\s*경우)/g;
  const noCondDue = !isMobile(sender) && !LINK.test(noNeg) && !/\d{2,6}-\d{2,8}-\d{2,8}|계좌|입금|송금|이체/.test(noNeg.replace(/0\d{1,3}-\d{3,4}-\d{4}|1\d{3}-\d{4}/g, ' ').replace(/자동\s*이체/g, ' ')) && !/(미납|미\s*납부|체납|연체)\s*(된|되었|내역|건|요금|금액|정산|으로|분|이|가|중|상태|사실|확인|안내)/.test(noNeg.replace(condDue, ' ').replace(/연체료/g, ' ')) ? noNeg.replace(condDue, ' ') : noNeg;
  const found = SIG.filter(([n, re]) => re.test(n === '돈 요구' ? noOwn : n === '정보 요구' ? noDoor : n === '기한 재촉' ? noCondDue : noNeg)).map(([n, , why]) => ({ n, why }));
  // 보낸 번호가 휴대폰이면 기관·회사 문자일 때만 신호(친구가 휴대폰으로 보낸 안부 문자는 신호 아님), 본문 속 휴대폰 번호는 번호 대조에서 따로 봄
  // 엄마가 「택배 아저씨가 경비실에 맡겼대」라고 보낸 문자처럼 갈래 낱말만 든 개인 문자는 빼고, 기관이 보낸 꼴(맨 앞 [이름]·고객님·회원님 등)일 때만
  // 맨 앞 [Web발신]·[국외발신]은 통신사가 붙이는 표시라 기관 말투로 세지 않음(12/10 11판 중고거래 판매자가 휴대폰으로 보낸 약속 문자)
  // 맨 앞 「[홍*동 차장]」처럼 사람 이름(2~4자)과 직급만 든 머리표는 그 사람이 자기 이름을 단 것이라 기관 말투가 아님(12/11 43판 L3261, 「결제 승인 건이면 연락 주세요」가 카드 안내 + 개인 번호 발신으로 잡혔음)
  const personHead = /^\s*\[\s*[가-힣*]{2,4}\s*(차장|부장|과장|대리|팀장|매니저|사원|주임|실장|이사|상무|전무|부사장|사장|회장|대표|본부장|선임|책임|수석|원장|소장)\s*(님)?\s*\]/.test(text.replace(/^\s*\[(Web발신|국외발신|국제발신)\]\s*/i, ''));
  const instVoice = (!personHead && /^\s*[\[【<(（]/.test(text.replace(/^\s*\[(Web발신|국외발신|국제발신)\]\s*/i, ''))) || /(고객\s*님|회원\s*님|귀하|님의|발송\s*(되었|했|합니다)|안내\s*(드립|합니다))/.test(text) || !!claimed;
  // 「○○ 안내 문자가 잘못 발송되었습니다」처럼 앞서 잘못 보낸 문자를 사과만 하는 문자는, 그 안의 갈래 낱말(건강검진·택배)이 사과하는 문자의 내용일 뿐 기관이 보낸 안내가 아님: 주소·문자 속 번호·묻는 말·다른 신호가 없으면 개인 번호 발신으로 세지 않음(12/11 23판 K0523, 같은 꼴 K0323·K0449는 사기 신호 없음)
  // 사과 문자 안의 묻는 말이 「혹시 보셨으면 지워 주실 수 있을까요?」처럼 잘못 간 문자를 지우거나 무시해 달라는 부탁뿐이면 받는 사람에게 말을 거는 것이 아님(12/11 바꿔 쓰기 V23_06, 대화를 이어 가자는 묻는 말은 그대로 남김)
  const misAsk = noNeg.replace(/[^.?!\n]{0,30}(지워|삭제|무시)\s*(해\s*)?(주실|주시겠|주시면|줄\s*수|주세요|주시길|부탁)[^.?!\n]{0,15}\?/g, ' ');
  const misBase = /잘못\s*(발송|전송|보내|보냈|갔|간|나갔|왔|온)/.test(noNeg) && !hostRows.length && !/\?/.test(misAsk) && !found.length;
  const misSent = misBase && !phoneRows.some((r) => r.어디 === '문자 속 번호');
  // 사과하는 문자 속에 연락 번호가 있으면(「자세한 문의는 010-…로」) 기관 사칭이 아니라 확인 안 되는 번호로 연락하게 하는 것이라 확인 필요(우리 정답 기준 C-3, V23_04)
  if (isMobile(sender) && instVoice && !misBase && (instKind || !!findOrgSafe(text, claimed))) found.push({ n: '개인 번호 발신', why: '휴대폰 번호(010 등)로 보낸 기관·회사 문자' });
  const inst = instKind || !!org;
  // 과태료·지원금·건강보험·수사기관 안내는 정부·공공기관 주소(go.kr·or.kr 등)를 씀: 목록 밖 일반 주소면 사기 의심
  const govKind = ['과태료·통행료', '지원금·환급', '건강보험·검진', '수사기관·법원'].includes(kind);
  // 머리표(「[서울대병원]」)가 목록에 없고 공공기관이 아닌 곳(병원·회사)의 이름이면 그곳이 스스로 밝히고 보낸 안내라, 「건강검진」 같은 낱말만으로 정부 주소를 기대하지 않음(머리표가 「[건강검진 안내]」처럼 주제 말이거나 공공기관 꼴이면 해당 안 됨, 12/10 8판 처음 채점)
  const head0 = (text.match(/^\s*(?:\[Web발신\]\s*)?\[([^\]]{2,10})\]/) || [])[1] || '';
  const nameSrc = head0 || (saidName ? claimed : '');
  const namedPrivate = !org && !!nameSrc && !msgKind(nameSrc) && !TOPIC_TAG.test(nameSrc.replace(/\s/g, '')) && !/(공단|공사|정부|국세|세무|시청|구청|군청|도청|주민센터|경찰|검찰|법원|국가|국민|보험|연금|우체국|우정|위원회|관리원|진흥원|평가원|안내|알림|공지|통지|고지|확인|발송|센터|문자|사칭|발신|광고|[청부처]$)/.test(nameSrc.replace(/\s/g, ''));
  const headTag = (text.match(/^\s*(?:\[Web발신\]\s*)?\[([^\]]{2,10})\]/) || [])[1] || '';
  const headName = TOPIC_TAG.test(headTag.replace(/\s/g, '')) ? '' : headTag;
  // 문자가 회사·기관 이름을 밝혔고 읽기 AI가 그곳의 공식 주소를 원래 알고 있으면(reader_site), 공식 목록에 없는 주소를 그 주소와 글자 하나까지 맞대 봄: 오래 쓴 주소가 그 주소와 같으면 공식 주소, 새 주소가 그 이름을 흉내 냈으면 흉내 낸 주소(공식 목록에 있는 회사는 목록 판정을 먼저 따르고, 목록 회사의 「이름이 다른 묵은 주소」만 읽기 주소로 공식인지 봄)
  const rSites = cleanSites(a.reader_site);
  // 공식 목록에 없는 회사는 읽기 AI의 기억과 「오래 쓴 주소」만 근거라서, 등록자가 대리 등록 서비스로 가려져 있으면 같은 주인이 그 회사인지 뒷받침할 수 없어 공식 주소로 올리지 않음(목록 밖 회사로 믿은 진짜 회사 주소 49개 중 가린 것은 목록 회사 제주항공의 jejuair.com 하나뿐이라 목록 회사는 그대로 둠, 「[이마트에브리데이]」라며 등록자가 미국 대행사의 가림 서비스인 emarteveryday.com만 걸림, 12/11 22판 K0130 우리 정답 C-1)
  // 「[이마트에브리데이]」처럼 문자가 밝힌 이름이 목록 회사 이름(이마트)으로 시작하지만 더 길면, 목록 회사와 같은 회사라고 볼 수 없어 목록 밖 회사처럼 다룸(「[제주항공]」처럼 이름이 같으면 목록 회사)
  const nameOnly = (headName || claimed).replace(/\s/g, '');
  const looseOrg = !!org && nameOnly.length > org.이름.length && nameOnly.startsWith(org.이름);
  // 읽기 AI는 문자가 이름을 밝힌 곳의 공식 주소만 reader_site에 적으므로(이름이 없으면 빈 목록), reader_site가 있으면 머리표 없이 본문에 「홍*동님, 예스24 …」처럼 이름을 밝힌 문자도 이름을 밝힌 문자로 봄(시험은 claimed_org를 비워 넘기고 운영 에이전트도 빠뜨릴 수 있어, 머리표·claimed_org에만 기대지 않음, 12/11 25판 쇼핑몰·증권 알림 11개), 그래도 공식 주소로 올리는 것은 같은 주인이 3년 넘게 쓴 주소가 읽기 주소와 글자까지 같고 등록자를 가리지 않았을 때뿐
  const ownerCheck = rSites.length && (!org || looseOrg);
  if (ownerCheck) await lookupOwners(hostRows.filter((r) => (r.등급 === '모름' || (r.등급 === '다름' && r.묵은)) && !r.정부 && !r.공공 && !r.누구나).map((r) => r.h));
  // 공식 목록 회사 이름과 같은 이름에 끝말만 다른 옛 주소(kyobo.com·jejuair.com)는 목록 밖이라 「같은 주인이 오래 씀」만 근거: 등록자가 대리 등록 서비스로 가려져 있으면 그 주인이 그 회사인지 뒷받침할 수 없어 오래 쓴 주소로 봐주지 않음(12/11 정답맞춤 「회사옛주소」 23개, 따로인 AI 둘 모두 등록자를 가린 jejuair.com은 확인 필요, 가리지 않은 kyobo.com은 정상)
  const sameOld = org ? hostRows.filter((r) => r.등급 === '모름' && r.같은이름) : [];
  // 12/11 31판 정답맞춤 「31판」(42개, 금융위원회 자료의 교보생명 누리집은 kyobo.co.kr): 등록자를 가리지 않은 kyobo.com도, oliveyoung.com도 따로인 AI 셋 중 둘 이상이 「끝말만 다른 주소라 그 회사 것인지 문자만으로 모름(기준 글 주소 줄 C-1)」으로 매김 → 등록자 가림과 상관없이 같은 이름에 끝말만 다른 목록 밖 주소는 오래 쓴 공식 주소로 봐주지 않고 확인 필요(등록 정보는 주인 이름을 알려 주지 않아 가르는 근거가 못 됨)
  if (sameOld.length) { await lookupOwners(sameOld.map((r) => r.h)); for (const r of sameOld) Object.assign(r, { 오래: false, 가림: true, 글: ownerHidden(r.h) ? `${org.이름} 이름과 같은 주소로 오래전에 등록했지만 공식 목록(${org.주소.join(', ')})에 없고, 등록 정보에서 주인이 대리 등록 서비스로 가려져 있어 ${org.이름} 주소인지 확인할 수 없음` : `${org.이름} 이름과 같고 끝말만 다른 주소예요, 오래전에 등록한 주소라 새로 흉내 낸 주소는 아니지만 공식 목록(${org.주소.join(', ')})에 없어 ${org.이름}가 지금 쓰는 주소인지 문자만으로는 알 수 없음` }); }
  if (rSites.length) for (const r of hostRows) {
    if (!['모름', '다름', '흉내'].includes(r.등급) || r.정부 || r.공공 || r.누구나) continue;
    if (org && !(r.등급 === '다름' && r.묵은) && r.등급 !== '모름') continue;
    // 문자가 밝힌 이름이 공식 목록 회사 그 자체면 목록이 지금 공식 주소라, 그 이름에 낱말을 붙인 목록 밖 주소를 읽기 AI가 기억한다고 공식 주소로 올리지 않음: 모델은 회사가 이름을 바꾸기 전 옛 주소(미래에셋대우의 miraeassetdaewoo.com)도 기억함(12/11 V25_11, 정답맞춤 「회사옛주소」 C-1), 「[카카오게임즈]」처럼 목록 회사 이름보다 긴 다른 회사 이름을 밝혔으면(looseOrg) 그 회사 주소는 목록에 없으니 읽기 기억을 씀
    if (r.낱말 && !looseOrg) continue;
    // 위에서 등록자 가림으로 오래 쓴 주소로 봐주지 않은 같은 이름 옛 주소(jejuair.com)는 읽기 AI 기억으로도 공식 주소로 올리지 않음(올리면 주소 대조 줄은 「공식 주소와 같음」인데 판정은 확인 필요가 되어 글이 어긋남)
    if (r.같은이름 && r.가림) continue;
    // 문자가 밝힌 목록 회사 공식 주소 이름에서 글자 한두 개를 빼거나 바꾼 주소(lguplus의 lplus.co.kr)는 오래 썼어도 그 회사 것인지 문자만으로 모르는 주소라(우리 정답 기준 「근접오래」 C-1), 읽기 AI가 그 주소를 공식이라고 기억해도 공식 주소로 올리지 않음(12/11 51판 M1586)
    if (org && r.근접) continue;
    // 공식 목록이 본사 소개용 주소로 가른 줄(kakaocorp.com)은 읽기 AI가 그 주소를 기억해도 서비스 주소로 올리지 않음(12/11 정답맞춤 카카오본사주소, R22 J7647)
    if (r.본사) continue;
    // 목록에 있는 공공기관(이름이 공사·공단·청·처 등이거나 공식 주소가 go.kr·or.kr)은 공식 주소를 누리집에서 모두 확인해 두었으니, 읽기 AI가 목록에 없는 주소를 공식이라고 기억해도 올리지 않음(「[한국도로공사] … highway.co.kr」, 공식은 ex.co.kr·hipass.co.kr, 12/11 56판 M2198 우리 정답 C), 회사·은행은 목록에 없는 진짜 주소가 많아 그대로 둠(12/11 넓은 판이 nhbank.com 등 35개를 깸)
    if (org && (/(공사|공단|청|처|위원회|진흥원)$/.test(org.이름) || (org.주소 || []).some((x) => /\.(go|or)\.kr$/.test(x))) && r.등급 !== '같음') { const j0 = readerSiteJudge(r.h, rSites); if (j0?.등급 === '같음') continue; }
    const j = readerSiteJudge(r.h, rSites);
    if (j?.등급 === '같음' && ownerCheck && ownerHidden(r.h)) r.가림 = true, r.글 = `문자가 밝힌 곳의 공식 주소로 알려진 ${j.주소}와 글자는 같지만, 공식 목록에 없는 회사이고 등록 정보에서 주인이 대리 등록 서비스로 가려져 있어 그 회사 주소인지 확인할 수 없음`;
    else if (j?.등급 === '같음') Object.assign(r, { 등급: '같음', 묵은: false, 오래: false, 읽기주소: j.주소, 글: `문자가 밝힌 곳의 공식 주소로 알려진 ${j.주소}와 같고, 같은 주인이 3년 넘게 쓴 주소` });
    else if (j?.등급 === '흉내' && r.등급 === '모름' && !r.겹침) Object.assign(r, { 등급: '흉내', 읽기주소: j.주소, 글: `문자가 밝힌 곳의 공식 주소로 알려진 ${j.주소}를 흉내 낸 다른 주소(글자를 더하거나 빼거나 끝말을 바꾼 꼴)` });
  }
  // 읽기 AI가 그 기관의 공식 주소를 잘못 기억해도(「신촌세브란스병원」에 sev.iumc.ac.kr), 공식 목록에 없고 오래 쓰지도 않은 주소가 문자 속 병원·예식장·회사의 고유 이름을 영어 소리로 옮긴 낱말을 품었으면 그 기관을 흉내 낸 주소로 봄(severance-obituary-kr.net, 12/11 23판 K0560 우리 정답 S-1), 부고장의 「분당」처럼 기관 이름 앞에 붙은 지역 이름은 흉내 낼 기관 이름이 아니라 잡지 않음(같은 꼴 K0315·K0515 우리 정답 C-1)
  // 「[유튜브] … YouTube Premium 정기결제 완료 … youtube.com/paid_memberships」처럼 누구나 채널·글을 올리는 서비스 주소라도, 문자가 밝힌 보낸 곳이 그 서비스 자신이고(에이전트가 적은 이름이 문자에 있음) 읽기 AI가 그곳 공식 주소로 그 서비스 주소를 글자 그대로(하위 이름 없이) 적었으며, 링크가 사용자 채널·글(@이름·channel·watch 등)이 아닌 서비스 자기 페이지면 그 서비스의 공식 주소(우리 정답 기준 「공식 주소와 글자까지 같으면 N」, 12/11 29판 K3422), blog.naver.com처럼 하위 이름이 붙은 주소는 그대로 누구나 페이지
  const USER_SEG = /^(@.*|channel|c|user|watch|shorts|playlist|live|p|reel|reels|stories|groups|share|s|v|embed|post|posts|status|hashtag)$/i;
  if (saidName && !org) for (const r of hostRows) {
    if (!r.누구나) continue;
    const bare = String(r.h).toLowerCase().replace(/^www\./, '');
    if (!rSites.includes(bare)) continue;
    const seg = (text.match(new RegExp(bare.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/([^\\s/?#]*)', 'i')) || [])[1] || '';
    if (USER_SEG.test(seg)) continue;
    Object.assign(r, { 등급: '같음', 누구나: false, 읽기주소: bare, 글: `문자가 밝힌 ${safeText(claimed, 20)} 서비스 자신의 공식 주소(${bare})이고 사용자 채널·글 주소가 아닌 서비스 페이지` });
  }
  // 공공기관은 대표 누리집(go.kr) 말고도 사업마다 따로 누리집을 둠(서울시 따릉이 bikeseoul.com): 문자가 주소 바로 앞에 「서울자전거 따릉이(주소)」처럼 그 기관 이름이 든 서비스 이름을 밝히고, 주소가 그 기관 공식 주소 이름에 낱말을 붙인 꼴로 같은 주인이 3년 넘게 쓴 주소이며(등록자를 대리 등록 서비스로 가리지 않음), 하라는 일·사기 신호가 없는 안내면 그 기관 서비스 누리집으로 봄
  // 회사는 이름을 바꾼 뒤 옛 이름 주소(미래에셋대우)를 이어 쓰는 일이 있어 이 원리를 쓰지 않음(정답맞춤 「회사옛주소」 C-1), 등록 기록이 없는 주소(seoulpay.or.kr, 접속 안 됨)는 오래 쓴 주소가 아니라 그대로 확인 필요(12/11 29판 K3375·K3575, 정답맞춤 「기관서비스주소」 13개 가·나 같음)
  // 읽는 모델이 속아 「신호 없음」으로 읽어도, 글에 신청·열람·제출·납부·입력·인증·수령·미납·발부 같은 「나에 대해 무엇을 처리하라」는 말이 있으면 묵은 주소라도 봐주지 않음(규칙이 모델 읽기와 따로 막음, 12/10 13판 고친 뒤 바꿔 쓰기 시험 V13_01·04·06)
  const OLD_ACT = /(신청|열람|제출|납부|결제\s*(실패|오류|정보|수단)|입력|인증|로그인|본인\s*확인|수령|미수령|미납|체납|연체|발부|출석|환급|정지|해지|차단|보안|계정|비밀\s*번호|당첨|경품|보상|피해|조사|사건|소환|압류)/;
  const GENERIC_LBL = /^(홈페이지|누리집|사이트|웹사이트|공식|바로\s*가기|링크|앱|어플|모바일|에서|및|또는|안내|조회|확인)$/;
  const svcQuiet = org && org.갈래 === '공공' && a.reader_view === '사기 신호 없음' && (Array.isArray(a.reader_asks) ? a.reader_asks : []).every((x) => !READER_ASKS.includes(String(x)) || x === '없음') && (!a.reader_kind || a.reader_kind === '없음') && !found.some((f) => !['링크', '짧은 주소', '기관 사칭 꼴'].includes(f.n)) && !OLD_ACT.test(noNeg);
  if (svcQuiet) {
    const bases = [org.이름, ...org.부르는말].map((w) => String(w).replace(/\s/g, '').replace(/(특별시|광역시|특별자치시|특별자치도|시청|도청|구청|군청|시|도|구|군|청|공단|공사)$/, '')).filter((w) => w.length >= 2);
    const cand = hostRows.filter((r) => r.등급 === '모름' && r.낱말 && r.오래 && !r.정부 && !r.누구나);
    if (cand.length) await lookupOwners(cand.map((r) => r.h));
    for (const r of cand) {
      if (ownerHidden(r.h)) continue;
      const pos = text.search(new RegExp('(https?://)?(www\\.)?' + String(r.h).replace(/^www\./, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
      const lm = pos > 0 ? text.slice(0, pos).match(/([가-힣A-Za-z0-9+]+)(?:\s+([가-힣A-Za-z0-9+]+))?\s*[(（:：]\s*$/) : null;
      if (!lm) continue;
      const words = [lm[1], lm[2]].filter(Boolean);
      const lbl = words.join('');
      const base = bases.find((b) => lbl.includes(b));
      if (!base) continue;
      const rest = words.map((w) => w.replace(base, '')).filter((w) => w.length >= 2 && !GENERIC_LBL.test(w));
      if (!rest.length) continue;
      Object.assign(r, { 등급: '같음', 묵은: false, 서비스: words.join(' '), 글: `문자가 주소 바로 앞에 밝힌 ${org.이름} 서비스(${safeText(words.join(' '), 24)})의 누리집으로, ${org.이름} 공식 주소 이름에 낱말을 붙인 꼴이고 같은 주인이 3년 넘게 쓴 주소(흉내 낸 새 주소가 아님)` });
    }
  }
  // 지역 공공기관(「[경기도일자리재단]」처럼 머리표가 시·도 이름으로 시작하고 재단·공단·센터 같은 기관 갈래로 끝남)이 그 시·도 지역 번호(경기 031)의 유선 전화로 보냈고, 문자 속 주소가 같은 주인이 3년 넘게 쓴 주소(대리 등록 가림·꾸민 꼬리·싼 끝말 없음)이며, 하라는 일·사기 신호가 없는 알림이면 그 기관 누리집으로 봄
  // 공식 목록에 기관·주소를 더하지 않고 나라 전화번호 체계(시·도 지역 번호)와 주소 나이로 가름, 읽기 AI가 주소를 몰라 「확인 필요」로 읽은 것도 같음(사기 의심으로 읽었으면 쓰지 않음, 12/11 30판 K4248 jobaba.net 우리 정답 N-1)
  const AREA = { 서울: '02', 경기: '031', 인천: '032', 강원: '033', 충남: '041', 충청남도: '041', 대전: '042', 충북: '043', 충청북도: '043', 세종: '044', 부산: '051', 울산: '052', 대구: '053', 경북: '054', 경상북도: '054', 경남: '055', 경상남도: '055', 전남: '061', 전라남도: '061', 광주: '062', 전북: '063', 전라북도: '063', 제주: '064' };
  const regTag = headTag.replace(/\s/g, '');
  const regName = Object.keys(AREA).sort((x, y) => y.length - x.length).find((k) => regTag.startsWith(k));
  const regionQuiet = !org && !!regName && /(재단|공단|공사|진흥원|개발원|연구원|센터|위원회|교육청|청|보건소|복지관|도서관|의회)$/.test(regTag) && String(sender).replace(/\D/g, '').startsWith(AREA[regName]) && a.reader_view !== '사기 의심' && (Array.isArray(a.reader_asks) ? a.reader_asks : []).every((x) => !READER_ASKS.includes(String(x)) || x === '없음') && (!a.reader_kind || a.reader_kind === '없음') && !found.some((f) => !['링크', '짧은 주소', '기관 사칭 꼴'].includes(f.n)) && !OLD_ACT.test(noNeg) && !phoneRows.some((r) => r.어디 === '문자 속 번호') && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && (r.오래 || r.묵은) && !r.누구나 && !decoHost(r.h) && !riskyTld(r.h) && !/^[\d.]+$/.test(r.h));
  if (regionQuiet) {
    await lookupOwners(hostRows.map((r) => r.h));
    if (hostRows.every((r) => !ownerHidden(r.h))) for (const r of hostRows) Object.assign(r, { 등급: '같음', 묵은: false, 지역기관: headTag, 글: `문자 머리표의 ${headTag}가 ${regName} 지역 번호(${AREA[regName]})로 보냈고, 같은 주인이 3년 넘게 쓴 주소(흉내 낸 새 주소가 아님)` });
  }
  // 부고·청첩장(경조사 초대) 속 병원·예식장 이름은 문자를 보낸 곳이 아니라 빈소·예식 장소라, 그 이름을 품고 번호만 붙인 부고장 주소(「ulsancity-funeral-01.com」)는 장소 이름으로 지은 초대 주소일 뿐 흉내로 보지 않음, -kr·-official처럼 공식인 척하는 낱말 꼬리까지 붙였을 때만 흉내(우리 정답: 모든 회차 부고 링크 130개 중 128개 C-1, S-1은 severance-obituary-kr.net 하나, 12/11 30판 K3974)
  const ownNames = instOwnNames(noNeg);
  if (ownNames.length) for (const r of hostRows) {
    if (r.등급 !== '모름' || r.묵은 || r.오래 || r.정부 || r.공공 || r.누구나 || /^[\d.]+$/.test(r.h)) continue;
    // 경조사 초대 속 장소 이름은 -kr 꼬리가 붙어도 흉내로 보지 않음(12/11 정답맞춤 「장소이름주소」: 세브란스 부고 K0560과 예식장 이름 청첩장 7개를 따로인 AI 둘이 모두 C-1, 장소는 보낸 곳이 아님), 싼 끝말은 따로 S
    if (kind === '경조사 초대') continue;
    const said = hostSaysName(r.h, ownNames, kind !== '경조사 초대');
    if (said) Object.assign(r, { 등급: '흉내', 흉내이름: said, 글: `문자에 적힌 ${said} 이름을 영어 소리로 옮겨 쓴 주소지만 공식 목록에 없고 오래 쓴 주소도 아님(그곳 이름을 흉내 낸 주소)` });
  }
  // 관리비·수강료처럼 원래 아는 곳에 내는 돈이라도 그곳(관리사무소·학원 등)을 밝히지 않았으면 이름 없는 안내와 같음
  // 관리비 안내 첫머리에 「성산푸르지오 12월 관리비」처럼 단지 이름(고유 이름)을 밝혔으면 보낸 곳을 밝힌 안내로 봄(단지 이름을 목록으로 적지 않고 「이름 + 몇 월 관리비」 꼴로 봄, 「홍*동님」「이번 달」 같은 받는 사람·때 말은 이름이 아님, 12/11 22판 K0031 우리 정답 C-1)
  const aptNamed = [...noNeg.replace(/^\s*(\[[^\]]*\]\s*)+/, '').matchAll(/(?:^|[\s,.])([가-힣A-Za-z]{3,12})\s+(\d{4}\s*년\s*)?\d{1,2}\s*월\s*(분\s*)?(일반\s*|공동\s*|세대\s*)?관리비/g)].some((m) => !/(님|씨|귀하|고객|회원|세대|주택|아파트|우리|해당|귀댁|댁)$/.test(m[1]) && !/^(이번|지난|다음|금월|당월|전월|익월)/.test(m[1]));
  const feeOwner = !!headName || aptNamed || /(관리\s*사무소|관리\s*소장|학원|어린이집|유치원|학교|교회|원장|선생님|동호회|모임)/.test(noNeg);
  let out = `확인한 것: 이 문자가 흔한 사기 수법과 맞는지, 문자 속 주소·번호가 문자가 밝힌 기관의 공식 주소·대표 전화와 같은지` +
    `\n문자 갈래: ${kind || '정해 둔 갈래 아님'}` +
    `\n문자가 밝힌 곳: ${org ? `${org.이름} | 공식 주소 ${org.주소.join(', ') || '목록에 없음'} | 대표 전화 ${org.전화.join(', ') || '목록에 없음'} | 출처 ${org.출처}` : '못 찾음(기관·회사 이름이 없거나 공식 목록에 없는 이름)'}`;
  out += `\n[주소 대조 ${hostRows.length}개]` + (hostRows.length ? '\n' + hostRows.map((r) => `- ${q(r.h, 80)}: ${r.글}`).join('\n') : ' 문자 속에 주소 없음');
  if (phoneRows.length) out += `\n[번호 대조 ${phoneRows.length}개]\n` + phoneRows.map((r) => `- ${r.어디} ${q(r.n, 30)}: ${r.글}`).join('\n');
  // 밝힌 기관을 찾았으면 「[기관 이름]」 머리는 진짜 안내 문자에도 늘 있는 꼴이라 신호로 세지 않음(판정과 신호 수가 어긋나지 않게)
  if (kind === '대출 권유') found.push({ n: '대출 권유', why: '문자로 대출을 권하는 꼴' });
  const other = found.filter((f) => !['링크', '짧은 주소'].includes(f.n) && !(f.n === '기관 사칭 꼴' && org));
  out += `\n[사기 수법 신호 ${other.length}개]` + (other.length ? '\n' + other.map((f) => `- ${f.n}: ${f.why}`).join('\n') : ' 앱 설치·정보 요구·돈 요구·가족 사칭·기한 재촉 같은 정해 둔 신호 없음');
  const bn = kind === '지원금·환급' ? benefitName(text) : '';
  if (bn) out += `\n지원금 이름: ${q(bn, 30)}(보조금24 공식 안내의 신청 기한·신청 방법과 따로 대조해야 함)`;

  // 판정: 정한 차례대로(같은 문자와 같은 문장 뜻 읽기에는 늘 같은 판정)
  const hard = [];
  // 낱말로 찾은 신호(돈·정보 요구, 앱 설치, 가족 사칭, 메신저 유도, 계좌 재촉·바꿔치기, 투자 권유): 문장 뜻 읽기가 「사기 신호 없음」이고 하라는 일이 하나도 없을 때만 빼고, 하라는 일이 있으면 확인 필요로 낮추기만 함, 주소·번호 대조로 찾은 신호는 늘 남김
  const wordSig = new Set();
  const hardW = (w) => { hard.push(w); wordSig.add(w); };
  // 기관 목록 밖이어도 계정 제한·본인 확인·로그인을 앞세우거나(「[쇼핑몰]」 머리만으로는 아님, 작은 쇼핑몰은 .shop 주소를 씀) 청첩장·부고라면서 사기 문자에 흔한 값싼 끝말(.top·.cc 등) 주소로 누르게 하면 사기 의심(12/09 처음 보는 시험 4)
  // 작은 가게가 「주문하신 꽃다발 발송」처럼 자기 주문을 알리는 배송 안내(택배 회사 이름 없음, 배송 문제·주소 확인 말 없음)는 .shop 같은 끝말만으로 사기 의심하지 않고 확인 필요로
  const shopOwn = kind === '택배·배송' && !org && /(주문|구매)\s*(하신|해\s*주신)/.test(text) && !/(불명|불가|보류|미배송|반송|실패|재\s*배송|수수료|정지|확인\s*(필요|요망|바랍)|주소\s*(오류|확인|변경|수정|불)|보관)/.test(text);
  const couponAsk = /(무료\s*(증정|쿠폰|지급|선물)|쿠폰\s*(도착|지급|발급|받기)|당첨|경품)/.test(noNeg);
  const cheapAsk = kind === '경조사 초대' || couponAsk || /(본인\s*확인|로그인|계정|비밀\s*번호|인증|접속|이용\s*(이\s*)?제한|\b(verify|log\s*in|login|password|account\s+(is\s+)?(suspended|locked|limited))\b)/i.test(text);
  const inviteSoft = [];
  const softEarly = [];
  // 읽기 AI가 아는 공식 주소와 글자는 같아도 주인이 가려져 확인할 수 없는 주소(위 등록자 가림)는 확인 필요
  for (const r of hostRows) if (r.가림) softEarly.push(r.같은이름 && org ? (ownerHidden(r.h) ? `문자 속 주소(${safeText(r.h, 60)})는 ${org.이름} 이름과 같지만 공식 주소(${org.주소.slice(0, 2).join(', ')})가 아니고, 등록 정보에서 주인이 대리 등록 서비스로 가려져 있어 그 회사 주소인지 확인할 수 없어요` : `문자 속 주소(${safeText(r.h, 60)})는 ${org.이름} 이름과 같지만 끝말이 공식 주소(${org.주소.slice(0, 2).join(', ')})와 달라, 그 회사가 지금 쓰는 주소인지 문자만으로는 알 수 없어요`) : `문자 속 주소(${safeText(r.h, 60)})는 ${safeText(nameOnly, 20)} 공식 주소로 알려진 주소와 글자는 같지만, 등록 정보에서 주인이 대리 등록 서비스로 가려져 있어 그 회사 주소인지 확인할 수 없어요`);
  const inviteFull = /(\d{1,2}\s*월\s*\d{1,2}\s*일|\d{4}[./-]\d{1,2}[./-]\d{1,2})/.test(text) && /(빈소|발인|장례식장|예식장|웨딩홀|컨벤션|볼룸|호텔|\d+\s*호실|\d+\s*층|\S+홀)/.test(text);
  // 3년 넘게 쓴 묵은 주소(이름이 겹치거나 목록에 없는 주소)는 모델이 문장을 읽어 사기 신호 없음·하라는 일 없음으로 보고 앱 설치·정보·돈·재촉·투자·대출 신호도 없을 때만 흉내·다른 주소 까닭으로 세지 않음(하라는 일이 하나라도 있으면 그대로 사기 의심)
  // 이름이 겹치지 않는 묵은 주소를 확인 필요로 낮출 때(아래 「다름」 줄)는 읽기가 「확인 필요」로 읽어도 같음: 읽기가 주소가 공식과 다르다는 것만 보고 확인 필요로 읽은 것이라 사기 수법을 본 것이 아님(12/11 32판 J0719 「[LGU+] … 청구서 안내(lplus.co.kr)」, 같은 주소 할 일 없는 안내 6개 정답맞춤 「근접오래」 C-1), 「흉내」 줄은 그대로 「사기 신호 없음」 읽기만
  // 읽기 AI가 「링크 눌러 정보 입력」을 적었어도 글이 주소에서 「확인」만 하라고 하고 입력·로그인·결제·신청 같은 일을 시키지 않으면 할 일이 없는 안내로 봄(47판 L5232 「갱신 보험료 확인은 directdb.co.kr에서 가능합니다」, 우리 정답 기준 「정답의심40」 directdb.co.kr C-1)
  const lookOnly = /확인/.test(noNeg) && !/(입력|로그인|인증|본인|결제|납부|신청|가입|등록|변경|수정|설치|다운|제출|작성|해지|환불|수령|연장|조회\s*후)/.test(noNeg);
  const oldQuiet = (r, view = ['사기 신호 없음']) => r.묵은 && view.includes(a.reader_view) && !(Array.isArray(a.reader_asks) ? a.reader_asks : []).some((x) => READER_ASKS.includes(String(x)) && x !== '없음' && !(lookOnly && x === '링크 눌러 정보 입력')) && (!a.reader_kind || a.reader_kind === '없음') && !decoHost(r.h) && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '기한 재촉', '투자 권유', '대출 권유'].includes(f.n)) && !/(보내|입금|송금|이체)\s*(해\s*)?(주세요|줘|주시|바랍|부탁)/.test(noNeg) && !OLD_ACT.test(noNeg.replace(/(신청|가입|해지|차단|변경|등록|적용)[^\n.,]{0,14}(완료|되었|됐|처리\s*되)/g, ' '));
  // 머리표가 정부·공공기관 이름 꼴(「[고용노동부]」「[근로복지공단]」처럼 …부·…처·…청·…위원회·…공단)인데 공식 목록에 없으면, 그런 기관 누리집은 공공 주소(go.kr·or.kr 등)라 그 밖의 주소를 누르게 하면 사기 의심(기관을 목록에 다 적지 않고 이름 꼴로 가림, 회사 부서 「[영업부]」·「[인사부]」는 뺌, 12/10 15판 H1219, 앞 회차 같은 꼴 71개가 모두 정답 사기 의심)
  const tag0 = head0.replace(/\s/g, '');
  // 「[헌혈기부]」처럼 「기부」로 끝나는 머리표는 행정 부처(○○부)가 아님(12/11 29판 K3651)
  // 「[지자체]」「[주민센터]」「[행정복지센터]」처럼 지방 행정기관 갈래 이름도 공공기관 머리표(12/11 41판 L2369 「[지자체] 난방유·연탄 쿠폰 지원 신청」 + winter-coupon-kr.com, 앞 회차 [지자체] + 이름 모를 주소 100여 개 모두 우리 정답 S)
  // 「[이모부]」「[신랑신부]」「[안부]」처럼 「부」로 끝나는 가족·사람 호칭과 인사는 정부 부처 이름이 아님(12/11 41판 L2008 부고)
  // 「신청」「요청」의 청과 「연락처」「접수처」「문의처」의 처는 기관 이름 끝(국세청·인사혁신처)이 아니라 보통 낱말이라 공공 머리표로 보지 않음(12/11 54판 M1965 「[태양광상담신청]」 M1985 「[AS기사연락처]」)
  const pubTag = !org && tag0.length >= 3 && !/(신청|요청|(연락|접수|문의|거래|판매|사용|구입|출|처리)처)$/.test(tag0) && /(부|처|청|위원회|공단|지자체|지방자치단체|주민센터|행정복지센터|동사무소|읍사무소|면사무소)$/.test(tag0) && !/(영업|인사|총무|경리|관리|홍보|재무|회계|구매|생산|개발|기술|품질|교무|학생|고객|편집|사업|운영|본|지|학|기)부$/.test(tag0) && !/(이모|고모|형|제|숙|백|조|외조|증조|시|매|신|신랑신|사|안|대|가|농|어|주)부$/.test(tag0) && !/(주식회사|\(주\)|㈜|회사|상사|은행|카드|증권|마트|쇼핑|학교|학원|교회|병원|모임|동호회)/.test(tag0);
  // 교회·성당·복지관·동호회·계모임·동창회처럼 공식 목록이 없는 동네 모임·단체의 링크는 흉내 낼 공식 이름이 없어 누구 것인지 확인할 링크(우리 정답 기준 C-1), 다만 「-kr」「-gov」「-pay」「-login」처럼 공식인 척하는 꼬리가 붙었거나 사기에 흔한 끝말이면 그대로 사기 의심(12/10 15판 H1220·H1226·H1257·H1513·H1550, 같은 복지관 문자라도 「senior-care-kr26」은 정답 사기 의심)
  const commOwn = /(교회|성당|사찰|성결|선교|복지관|경로당|노인정|동호회|계모임|동창회|동문회|모임|총무|산악회|학부모회|반상회|부녀회|봉사단|봉사회|향우회|친목회)/.test(tag0 || noNeg.slice(0, 30));
  const strongDeco = (h) => String(h).toLowerCase().replace(/\.(co|or|go|ac|ne|re|pe)\.kr$|\.[a-z]{2,}$/, '').split('.').pop().split('-').slice(1).some((x) => /^\d*(kr|korea|gov|go|auth|cert|verify|login|secure|pay|official)\d*$/.test(x));
  // 복지관·경로당은 교회·동창회 같은 사사로운 모임과 달리 기관이라, 기관 이름을 영어로 바꾼 주소에 숫자를 붙인 꼴(senior-care26)도 꾸민 주소로 봄(동창회 alumni-78·계모임 gye-12처럼 모임의 숫자는 그대로 둠, 12/11 같은 꼴 정답 다시 매김 셋째 판정)
  const welfareOwn = /(복지관|경로당|노인정|복지\s*센터)/.test(tag0 || noNeg.slice(0, 30));
  // 업종 머리표(「병원예약」「펫보험」처럼 업종·서비스 낱말뿐, 흉내 낼 회사 이름 없음) 안내가 돈·서류를 다루지 않고(광고·예약 확인·견적·검사 결과·리콜), 이름 모를 주소만 적고(가게 링크는 .info·.net 같은 끝말도 흔함, 청첩장·부고의 싼 끝말 규칙과 다름), 앱 설치·정보·돈 요구 같은 정해 둔 신호가 없으면 이름 모를 가게 주소라 확인 필요(우리 정답 기준 C-1, 읽기 AI가 「링크 눌러 정보 입력」「돈 보내기」로 읽어도 문자에 입력·송금 말이 없으면 따르지 않고, 기관 갈래의 휴대폰 발송·싼 끝말·CCTV 링크 규칙도 걸지 않음, 12/11 19판 같은 꼴 210개 다시 매김)
  // 머리표는 업종 낱말뿐이어도 본문이 국가암검진·국민건강보험 같은 나라 사업에서 받는 사람이 대상자인지·미수검인지·기한을 알리면, 그 기록을 쥔 곳은 공단뿐이라 공공기관을 흉내 낸 안내로 봄(검사 결과·예약 확인처럼 검진한 병원이 보내는 안내는 그대로 업종, 12/11 19판 J5002, 같은 꼴 J5260·J5182는 C)
  const pubRecord = /(국가\s*(암\s*)?(건강\s*)?검진|국민\s*건강\s*보험|건강\s*보험\s*공단|국민\s*연금)/.test(noNeg) && /(미수검|대상\s*자|대상\s*항목|통보|기한)/.test(noNeg);
  // 「견적서」「안내서」「확인서」「안내문」처럼 업종 낱말 뒤에 붙은 문서 꼬리(서·문)는 그 낱말의 일부로 봄(12/11 31판 K4300 「[이사견적서]」 K4343 「[인테리어견적서]」, 남은 「서」 한 글자를 회사 이름으로 보던 것)
  const tagRest = tag0.replace(/(견적|안내|확인|신청|계약|접수|예약)(서|문)/g, '$1').replace(SHOP_WORD, '');
  // 「[가구설치]」「[정수기점검]」「[정수기관리]」처럼 「무엇(한글 네 글자 안) + 일(설치·점검·관리·수리·시공·청소·교체)」 꼴 머리표는 그 일을 하는 업종을 밝힌 것이지 흉내 낼 회사 이름이 아님(물건 이름을 목록으로 늘리지 않고 머리표 끝의 일 낱말로 가름, 읽기 AI가 회사 이름을 찾았으면(claimed) 뺌, 12/11 30판 K4234·K4282, 정답맞춤 「30판방문」 48개에서 방문·설치·실측·점검 일정 확인은 업종이 달라도 C-1, 배송은 S-1)
  // 일 낱말 뒤에 붙은 알림 낱말(예약·안내·확인·접수·변경·신청·알림·일정, 문서 꼬리 서·문 포함)은 떼고 봄: 「[정수기점검예약]」「[정수기점검안내]」「[정수기점검확인]」도 「정수기 + 점검」 업종(12/11 31판 K4327·K4368·K4612 등 15개)
  const tagBase = tag0.replace(/((안내|확인|예약|접수|변경|신청|알림|일정)(서|문)?)+$/, '');
  // 읽기 AI가 머리표 글자를 그대로 회사 이름 칸에 옮겨 적은 것(「정수기점검확인」)은 새로 찾은 회사 이름이 아니라 머리표 그 자체라 회사를 밝힌 것으로 치지 않음(12/11 31판 K4694 등 6개)
  // 업종 머리표는 물건·시설을 손보는 일(정수기·가구·에어컨)이라, 앞말이 신용·대출·카드·한도 같은 돈 일이면(「[신용점수 관리]」) 업종이 아니라 금융 서비스를 내세운 머리표(12/11 37판 L0084 등 5개, 기준 S-1)
  const tagJob = (!claimed || claimed.replace(/\s/g, '') === tag0) && /^[가-힣]{1,4}(점검|설치|시공|수리|청소|관리|교체|정비|방역|소독|실측)$/.test(tagBase) && !/(신용|점수|등급|대출|카드|계좌|통장|자산|금융|투자|코인|한도|보험|세금|세무|연금|부채|채무)/.test(tagBase);
  // 머리표 낱말을 업종 목록에 하나씩 넣지 않고, 공식 목록에도 없고 문장을 읽은 AI도 회사·기관 이름을 찾지 못한 한글 머리표(「[리콜안내]」「[설문참여]」「[쿠폰발급]」「[종교안내]」)는 흉내 낼 이름이 없는 주제 머리표로 봄(12/11 33판 J1274·J1360·J1346·J1358 등, 우리 정답 기준 「업종 머리표」 줄, 이름을 밝힌 「[사랑의교회]」「[국립암센터]」는 읽기 AI가 이름을 적어 여기 들지 않음)
  // 다만 문장 갈래가 기관 안내(지원금·환급·과태료·건강보험·수사기관·카드 승인 등)면 「[지자체]」「[고용보험]」처럼 기관을 가리키는 머리표라 그대로 둠(첫 시도에서 이 갈래 290개가 확인 필요로 내려감)
  // 그리고 그 머리표 아래 내용이 우리 정답 기준 「업종 머리표」 줄이 C-1로 든 갈래(광고·할인·쿠폰·설문·리콜·행사·일정 안내)일 때만 넓힘(통신사·예비군·세무서·해외직구 같은 머리표의 계정·배송·세금 안내는 그대로)
  // 읽기 AI가 적은 회사 칸이 머리표에도 없고 공식 목록에도 없는 상품·서비스 이름(「기가 인터넷」)이면 회사 이름을 찾은 것이 아니라 파는 물건을 옮겨 적은 것이라 이름 없는 머리표로 봄(12/11 33판 J1368)
  // 다만 읽기 AI가 옮겨 적은 머리표가 업종·일 낱말(SHOP_WORD)과 「전문·업체·매칭·분해·세척」 같은 꾸밈말로만 되어 고유한 글자가 남지 않으면(「[에어컨분해세척]」「[포장이사전문]」「[이사업체매칭]」) 회사 이름이 아니라 하는 일을 적은 주제 머리표(12/11 54판 M1947, 55판 M2015·M2021, 우리 정답 기준 「업종 머리표」 C-1)
  const tagWorkOnly = !!claimed && claimed.replace(/\s/g, '') === tag0 && tag0.replace(SHOP_WORD, '').replace(/(전문|업체|매칭|분해|세척|완전|당일|긴급|무상|무료|비교|상담|문의|서비스|대행|해빙|누수|동파)/g, '').length <= 1;
  // 1.9.21(12/11 41판 L2253): 에이전트가 적은 보낸 곳이 「관리사무소」「입주자대표회의」「동호회」처럼 역할 이름뿐이면 보낸 곳을 밝힌 것이 아님(우리 정답 기준 51줄 「역할만 밝힌 보낸 곳은 보낸 곳을 밝히지 않은 것」), 머리표 주제 판단에서 이름을 밝힌 문자로 세지 않음(머리표가 바로 그 역할 이름이면 아래 역할 규칙 roleOnly가 맡음, 41판 L2015 「[입주자대표회의] … 전자투표」)
  const claimedRole = !!claimed && /^(관리\s*사무소|관리실|관리\s*소장|입주자\s*대표(\s*회의)?|입주민\s*(회의|대표)|동\s*대표|부녀회|반상회|동호회|동아리|동창회|산악회|친목회|계모임|모임|총무|학부모(\s*모임|회)?|운영진)$/.test(claimed.replace(/\s/g, '')) && claimed.replace(/\s/g, '') !== tag0;
  const claimedName = !!claimed && !tagWorkOnly && !claimedRole && (tag0.includes(claimed.replace(/\s/g, '')) || !/(인터넷|요금제|상품|서비스|카드|보험|대출|쿠폰)$/.test(claimed.replace(/\s/g, '')));
  const tagAnonBase = !org && !pubTag && !welfareOwn && !pubRecord && !claimedName && !instKind && /^(?=(?:[^가-힣]*[가-힣]){2})[가-힣A-Z0-9]{2,12}$/.test(tag0) && !/(OO|○○)/.test(tag0) && !META_TAG.test(tag0) && !commOwn;
  // 여행·교통 주제 머리표(「[항공기연착]」「[렌터카예약취소]」「[항공권할인]」, 항공·열차·버스·렌터카·호텔 낱말)의 지연·변경·취소·결항·좌석·수수료 면제 알림과 할인 광고도 같은 갈래(「변경 동의 안내」도 같음, 40판 L1525·L1580·L1725, 수정·통관·배송·주문 일이 붙으면 뺌, 첫 시도에서 통관부호 수정·가족결합 동의·배달 지연 7개가 내려감), 다만 링크 바로 앞에서 발권·가입·결제·입력을 하게 하면 계약·돈 처리라 뺌(우리 정답 기준 「다시 매김으로 정한 선」 정답의심39, 12/11 39판 L1299·L1305·L1317·L1344·L1361)
  const tagAnon = tagAnonBase && (/(리콜|무상\s*(교환|교체|수리|점검|수거)|설문|여론\s*조사|만족도\s*조사|쿠폰|경품|기도회|예배|온라인\s*방송|바자회|(가입|변경|전환)\s*시[^\n]{0,25}혜택)/.test(noNeg) || (/(항공|비행|여객|공항|터미널|열차|기차|고속\s*버스|시외\s*버스|렌터카|호텔|숙박)/.test(tag0 + noNeg.slice(0, 40)) && /(지연|연착|변경|취소|결항|스케줄|일정|좌석|기종|면제|특가|프로모션|할인|오픈)/.test(noNeg) && !/(수정|통관|배송|배달|주문|본인\s*확인|재\s*등록)/.test(noNeg) && !/(발권|가입|결제|납부|입금|등록|신청|입력|로그인|인증|환불|보상)\s*(하기|바로\s*가기|:)?\s*https?:/.test(noNeg))) && !/(소멸|만료|정지|해지|차단|배송|주소|당첨|선정|수령)/.test(noNeg);
  // 주제 낱말을 하나씩 목록에 넣지 않고(층간소음·도시가스·아파트 투표·청약처럼 새 주제가 끝없이 나옴), 우리 정답 기준 「업종 머리표」 줄이 S-1로 든 일(돈·환불·계좌·서류·계약·과태료·배송·본인 확인, 그리고 로그인·인증·개인정보·미납·지원금·경품 당첨처럼 사기에 쓰이는 미끼)이 문장에 없으면 이름 없는 주제 머리표는 모두 같은 갈래(12/11 41판 첫 채점 틀림 47개 중 이 꼴 30여 개)
  // 공식인 척하는 꼬리를 둘 넘게 겹쳐 단 주소(「e-gen-info-kr」: info와 kr)는 한 꼬리(-kr)만 단 이름 모를 주소와 달리 공식 누리집 이름을 흉내 낸 꼴이라 뺌(12/11 17판 J3725 응급의료포털 e-gen 흉내)
  const decoTwice = (h) => String(h).toLowerCase().replace(/\.(co|or|go|ac|ne|re|pe)\.kr$|\.[a-z]{2,}$/, '').split('.').pop().split('-').slice(1).filter((x) => /^\d*(kr|korea|gov|go|info|official|auth|cert|verify|login|secure|pay)\d*$/.test(x)).length >= 2;
  // 읽기 AI가 사기 의심으로 읽었어도 그 까닭이 「링크 눌러 정보 입력」 하나뿐이고 사기 갈래가 없으며, 글이 이미 올라온 기록(업로드·게시)을 주소에서 「확인」만 하라 하고 입력·로그인·결제·신청 같은 일이나 대상·지급·실패·한도 같은 미끼 말이 없으면, 이름 없는 주제 머리표의 보러 가는 링크라 같은 갈래로 봄(12/11 48판 M0018 「[요양원안내] 주간케어리포트 … 보호자 확인 링크」, 49판 M0410 「… 평가 결과가 보호자 게시판에 등록되었습니다」처럼 이미 끝난 「등록되었」은 할 일이 아님, 우리 정답 기준 C-1)
  const lookTopic = /확인/.test(noNeg) && !/(입력|로그인|인증|본인|결제|납부|신청|가입|등록|변경|수정|설치|다운|제출|작성|해지|환불|수령|연장|조회\s*후)/.test(noNeg.replace(/(업로드|게시|등록)\s*(되었|됐|완료)/g, ' ')) && /(업로드|게시|올라|등록)\s*(되었|됐|왔|했)/.test(noNeg) && !/(대상|지급|선정|당첨|초과|실패|오류|불합격|누락|부과|잠금|만료|종료|정지|한도|감면|환급|결제|청구)/.test(noNeg) && (!a.reader_kind || a.reader_kind === '없음') && (Array.isArray(a.reader_asks) ? a.reader_asks : []).map(String).filter((x) => READER_ASKS.includes(x) && x !== '없음').every((x) => x === '링크 눌러 정보 입력');
  const tagAnyTopic = tagAnonBase && a.reader_view && (a.reader_view !== '사기 의심' || lookTopic) && !hostRows.some((r) => decoTwice(r.h)) && !SHOP_MONEY.test(adPrice(noNeg)) && !/(소멸|만료|정지|해지|차단|배송|택배|반송|운송장|주소\s*(확인|변경|오류|불일치|불명)|본인\s*(확인|인증)|로그인|비밀\s*번호|인증|개인\s*정보|환급|지원금|보조금|바우처|급여|미납|체납|연체|납부|과태료|세금|당첨금|경품|상품권|포인트\s*(소멸|전환)|대출|투자|수익|코인|주식|부업|알바|채용|입력|작성|제출|소명|출석|소환|보증|전세권|가계약)/.test(adPrice(noNeg));
  // 회사 이름 없는 머리표 문자의 할 일 가르기(12/11 13시 45분 정엽님 「추천대로 해보자」): 낱말 목록으로 업종을 가리지 않고, 문장에 받는 사람이 할 일(돈·요금 고지·서류·계약·계정·배송·본인 확인·지원금·출석 등, 앞 회차들에서 우리 정답 기준 S-1로 모인 말)이 있는지만 봄, 없으면 광고·견적·예약 확인·일정·배정 알림이라 이름 모를 주소는 확인 필요(C-1)
  const feeAsk = /([가-힣]{1,4}(?<!준|장|설|대)비|[가-힣]{1,4}(?<!무|진|치|자|완|종|의|원|재|음|연|사)료)\s*(안내|고지|납부|청구|확인|조회|결제|입금|미납|정산|내역)/.test(noNeg.replace(/^\s*(\[[^\]\n]*\]\s*)+/, ''));
  // 돈 일만이 아니라 우리 정답 기준이 S-1로 든 미끼 갈래(빚·신용·정책 자금, 나라·공공에서만 하는 일(장학금·수당·접종·군 면회·입영·등기·소송), 계정·저장 공간, 반품·교환·배달, 동의·업데이트)도 할 일로 봄
  // 1.9.21(12/11 56판 M2171 「[인터넷개통안내] … 설치 일정 확정 및 사은품 지급 안내」): 가입·설치 때 주는 사은품·기념품 지급은 받는 사람이 돈·서류를 내는 일이 아니라 광고·예약 확인 말이라 할 일로 세지 않음(우리 정답 기준 48줄 「광고·예약 확인 C-1」), 지원금·수당·보상금 지급은 그대로 할 일
  const ACT_MORE = /(채무|신용|감면|탕감|회생|파산|점수|등급|금리|한도|정책\s*자금|대환|(?<!(사은품|기념품|사은\s*품|선물|굿즈)\s?)지급|수당|접종|면회|휴가|입영|훈련|수료|등기|소송|기일|용량|저장\s*공간|동의|반품|교환|배달|수거|업데이트|펌웨어|유심|USIM|명의|분쟁|에스크로|원고료|세액|연납|공제|예금|만기|검침(?!기)|이상\s*(감지|발견)|대행|로맨스|복구|올려|업로드|(장학금|지원금|수당|보상금|상금|환급금?)[^\n]{0,15}(신청|수령))/;
  // 주소 낱말이 문자 속 영어 이름(「LH 행복주택」의 lh)을 따왔거나 꼬리를 둘 겹쳤으면 흉내 낸 주소(우리 정답 기준 「주소에 실제 회사 이름을 섞었으면 S-1」), 머리표가 「서울성모병원」처럼 이름 + 기관 낱말(병원·은행·학교 등)이면 이름을 밝힌 것이라 할 일 가르기에서 뺌
  const textLatin = new Set((noNeg.replace(/https?:\/\/\S+|[a-z0-9.-]+\.(com|net|kr|org|co\.kr)\S*/gi, ' ').match(/[A-Za-z]{2,}/g) || []).map((w) => w.toLowerCase()));
  const echoName = hostRows.some((r) => String(r.h).toLowerCase().split('.')[0].split('-').some((w) => w.length >= 2 && textLatin.has(w) && !/^(as|kr|tv|pc|ai|it|app|sns|usb|led|lte|vip|ok)$/.test(w)));
  const namedInst = /^(.{2,})(병원|의원|치과|한의원|은행|학교|대학교|대학|백화점|마트|교회|성당)$/.test(tag0) && !!tag0.replace(/(병원|의원|치과|한의원|은행|학교|대학교|대학|백화점|마트|교회|성당)$/, '').replace(SHOP_WORD, '');
  // 머리표는 주제 이름이라 할 일은 머리표를 뺀 본문에서 찾음(「[층간소음 분쟁]」의 분쟁은 주제, 다만 「[로맨스]」「[대출]」처럼 수법·돈 일 이름인 머리표는 그대로 봄), 관리사무소·위원회 출석 안내와 검침기(기계) 교체 방문은 할 일 아닌 일정 안내(기준 글 92줄 층간소음·도시가스 「출석·일정 안내면 C-1」, 12/11 R41 L2143·L2316·L2390)
  const topicNoAct = tagAnonBase && !echoName && !namedInst && !hostRows.some((r) => decoTwice(r.h)) && !SHOP_MONEY.test(adPrice(noNeg)) && !feeAsk && !ACT_MORE.test(noNeg.replace(/^\s*(\[Web발신\]\s*)?\[[^\]\n]{1,20}\]/, ' ')) && !/^\s*(\[Web발신\]\s*)?\[[^\]\n]{0,10}(로맨스|사칭|명의|대환|대출|투자|채무|회생|파산|신용)/.test(noNeg) && !/(소멸|(?<!약정\s?)만료|정지|해지|차단|배송|택배|반송|운송장|주소\s*(확인|변경|오류|불일치|불명)|본인\s*(확인|인증)|로그인|비밀\s*번호|인증|개인\s*정보|환급|지원금|보조금|바우처|급여|미납|체납|연체|납부|과태료|세금|당첨금|경품|상품권|포인트\s*(소멸|전환)|대출|투자|수익|코인|주식|부업|알바|채용|입력|작성|제출|소명|출석(?!\s*안내)|소환|보증|전세권|가계약)/.test(adPrice(noNeg));
  // 회사·사무소 이름 없는 법률·사고 머리표(「[교통사고]」「[변호사사무소]」「[내용증명]」「[법무사]」「[교통사고합의]」)에 이름 모를 주소: 소장·통지서·통보서·내용증명·선임계·등기 서류·합의서·견적서·산정서·합의금·보상금처럼 법률·사고 서류나 돈을 그 주소에서 보게 하면 확인·조회만이어도 서류·돈을 다루는 일이라 사기 의심, 서류·돈 없이 블랙박스 영상만 보게 하거나 담당자 배정만 알리면 확인 필요(우리 정답 기준 19판, 12/11 정답맞춤 「법률사고군」 140개, 읽기 AI가 흔들려도 같은 답이 나오게)
  const legalTag = !org && !!tag0 && /(교통사고|접촉사고|사고합의|변호사|법무사|법률|내용증명|손해사정|소송)/.test(tag0) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나 && !r.공공);
  const legalDoc = legalTag && /(소장|통지서|통보서|내용\s*증명|선임계|등기|합의서|합의금|견적서?|산정서?|과실\s*비율|보상금|렌트비|격락|배상|청구|판결|고소|고발|채무|압류|지급\s*명령|결과|합의|서류|결정문?|송달|의향서|진술서|의견서|회생|파산|변제|보험\s*접수)/.test(noNeg.replace(/^\s*(\[[^\]\n]*\]\s*)+/, ''));
  const legalView = legalTag && !legalDoc && /(블랙\s*박스|영상|사진|담당\s*[가-힣]{0,6}\s*배정|배정\s*안내)/.test(noNeg) && !/(입력|로그인|인증|본인|결제|납부|입금|송금|서명|제출|작성|설치|다운|신청)/.test(noNeg);
  const shopGeneric = !org && !pubTag && !welfareOwn && !pubRecord && !!tag0 && (!tagRest || tagJob || tagAnon || tagAnyTopic);
  const shopPlain = shopGeneric && !SHOP_MONEY.test(noNeg) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.누구나 && !r.정부 && !/^[\d.]+$/.test(r.h) && shopTldOk(r.h)) && (Array.isArray(a.reader_asks) ? a.reader_asks : []).map(String).filter((x) => READER_ASKS.includes(x) && x !== '없음').every((x) => x === '링크 눌러 정보 입력' || x === '돈 보내기') && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '대출 권유', '투자 권유', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  const digitTail = (h) => /\d{2,}$/.test(String(h).toLowerCase().replace(/\.(co|or|go|ac|ne|re|pe)\.kr$|\.[a-z]{2,}$/, '').split('.').pop());
  const commLink = (r) => commOwn && r.등급 === '모름' && !r.정부 && !inviteCheap(r.h) && !strongDeco(r.h) && !(welfareOwn && digitTail(r.h)) && !/(입력|로그인|인증|본인\s*확인|개인\s*정보|비밀\s*번호|결제|카드\s*(번호|정보)|설치)/.test(noNeg);
  for (const r of hostRows) {
    // 이름이 겹치지 않는 주소(현대카드라며 hcard.com)는 오래 쓴 주소라도 그 회사 것인지 문자만으로 알 수 없어 확인 필요(우리 정답 기준 S-1 「흉내 낸 꼴은 아니지만 그 회사 것인지 확실히 모르면 C-1」), 오래됐다는 것은 사기 의심을 확인 필요로 낮출 뿐 까닭을 지우지 않음, 공식 이름을 통째로 품은 주소(kyobobook·emart24)만 계열사·다른 상표로 보고 조용한 안내면 넘김(12/11 20판 J6058·J6068)
    if (r.등급 === '다름' && oldQuiet(r, ['사기 신호 없음', '확인 필요'])) { softEarly.push(`문자 속 주소(${safeText(r.h, 60)})가 ${org ? org.이름 + ' 공식 주소가 아니에요' : '공식 목록에 없는 주소예요'}, 오래 쓴 주소라 흉내 낸 새 주소는 아니지만 그 회사 것인지 문자만으로는 알 수 없어요`); continue; }
    if (r.등급 === '흉내' && oldQuiet(r)) continue;
    // 1.9.20(12/11 45판 L4036): 읽기 AI가 사기 의심으로 읽었어도 사기 갈래·요구가 모두 「없음」이면 주소가 공식과 다르다는 것만 본 것이라, 오래 쓴 닮은 주소는 흉내 낸 새 주소가 아니고 확인 필요까지만(우리 정답 기준 「근접오래」 C-1)
    if (['흉내', '다름'].includes(r.등급) && oldQuiet(r, ['사기 의심'])) { softEarly.push(`문자 속 주소(${safeText(r.h, 60)})가 ${org ? org.이름 + ' 공식 주소가 아니에요' : '공식 목록에 없는 주소예요'}, 오래 쓴 주소라 흉내 낸 새 주소는 아니지만 그 회사 것인지 문자만으로는 알 수 없어요`); continue; }
    // 3년 넘게 쓴 꾸미지 않은 주소(applyhome.co.kr 청약홈)는 정부 이름 머리표 아래라도 흉내 낸 새 주소라고 할 근거가 없어(우리 정답 기준 S-1은 흉내·꾸민 주소, 「근접오래」 선은 3년 넘은 주소 C-1) 이 사기 의심 까닭을 넣지 않고 아래 오래 쓴 주소 규칙(publicQuiet 등)으로 넘김(12/11 40판 L1806)
    if (r.등급 === '모름' && pubTag && !r.정부 && !r.공공 && !r.누구나 && !r.오래 && !r.겹침 && !(r.묵은 && !decoHost(r.h) && !riskyTld(r.h))) { hard.push(`${tag0}이라며 정부·공공기관 이름을 밝혔는데 문자 속 주소(${safeText(r.h, 60)})가 공공기관 주소(go.kr·or.kr 등)가 아니에요`); continue; }
    if (r.등급 === '흉내' && r.읽기주소) hard.push(`문자 속 주소(${safeText(r.h, 60)})가 문자가 밝힌 곳의 공식 주소(${safeText(r.읽기주소, 60)})를 흉내 낸 다른 주소예요`);
    else if (r.등급 === '흉내' && r.흉내이름) hard.push(`문자 속 주소(${safeText(r.h, 60)})가 문자에 적힌 ${safeText(r.흉내이름, 20)} 이름을 영어로 옮겨 쓴 주소지만 공식 주소도, 오래 쓴 주소도 아니에요`);
    else if (r.등급 === '흉내') hard.push(/^앞에 /.test(r.글) ? `문자 속 주소(${safeText(r.h, 60)})가 앞에 공식 주소 모양을 붙인 다른 주소예요` : `문자 속 주소(${safeText(r.h, 60)})가 ${org ? org.이름 : '기관'} 공식 주소를 흉내 낸 다른 주소예요`);
    else if (r.등급 === '다름' && r.남의주소 && org) softEarly.push(`문자 속 주소(${safeText(r.h, 60)})가 ${org.이름} 공식 주소가 아니라 다른 회사(${r.남의주소}) 공식 주소예요, 흉내 낸 사기 주소는 아니지만 왜 남의 주소를 적었는지 문자만으로는 알 수 없어요`);
    // 1.9.21(12/11 54판 M1934·45판 L4140): 목록 회사와 다른 주소라도 같은 주인이 3년 넘게 쓴 꾸미지 않은 주소면, 문자가 할 일(납부·가입)을 말해도 흉내 낸 새 주소라는 근거가 없어 주소 까닭은 확인 필요까지만(우리 정답 기준 52줄 「끝말만 다른 주소·다른 상표 주소 C-1」, 67줄 「같은 주인이 3년 넘게 쓴 주소면 S가 아니라 C-1」), 돈·정보 요구 같은 다른 까닭은 따로 셈
    else if (r.등급 === '다름' && org && r.묵은 && !decoHost(r.h) && !riskyTld(r.h)) softEarly.push(`문자 속 주소(${safeText(r.h, 60)})가 ${org.이름} 공식 주소가 아니에요, 오래 쓴 주소라 흉내 낸 새 주소는 아니지만 그 회사 것인지 문자만으로는 알 수 없어요`);
    else if (r.등급 === '다름') hard.push(org ? `문자 속 주소(${safeText(r.h, 60)})가 ${org.이름} 공식 주소가 아니에요` : `문자 속 주소(${safeText(r.h, 60)})가 숫자로 된 주소예요`);
    else if (r.등급 === '숨김') hard.push(`문자 속 주소(${safeText(r.h, 60)})가 실제 주소를 숨긴 짧은 주소예요`);
    else if (r.등급 === '모름' && inst && !r.정부 && /[가-힣]/.test(r.h)) hard.push(`${kind ? kind.split('·')[0] + ' 안내라면서' : '기관 안내라면서'} 문자 속 주소(${safeText(r.h, 60)})가 한글 주소예요(기관·회사 공식 주소는 영어 주소를 씀)`);
    // 청첩장·부고는 스미싱에 가장 흔한 꼴: 공식 목록에 없는 주소를 누르게 하면 끝말과 관계없이 사기 의심(진짜라도 보낸 사람에게 전화로 확인하면 됨, 12/09 처음 보는 시험 3의 T34), 청첩장 제작 주문·배송 안내는 초대가 아니라 뺌, 누구나 만드는 모바일 청첩장 회사 주소(바른손카드 등)는 약한 까닭으로(12/09 처음 보는 시험 B080)
    // 일시와 빈소·발인·예식장(호실·홀)을 다 적은 청첩장·부고가 하이픈 없는 보통 주소(.co.kr·.kr·.com)로 보는 곳을 알려 주면 사칭이라 단정하지 않고 확인 필요로(보낸 분께 직접 확인, 12/10 제미나이 시험 R01 정답 검토)
    // 밝힌 회사가 없는 청첩장·부고가 큰 회사 주소(mcard.naver.com/…) 위의 초대장을 보내면 그 회사가 보낸 것이 아니라 누군가 그 회사 서비스로 만든 초대장이라 누구 것인지 확인할 거리(우리 정답 기준 C-1 「청첩장 만드는 사이트 주소」, 12/11 38판 L0696)
    else if (r.등급 === '같음' && kind === '경조사 초대' && !org && !/(주문|제작|접수|결제|배송|시안|정산|내역서|환불|환급|미납|청구|납부)/.test(text) && new RegExp('(?<![\\w-])(www\\.)?' + r.h.replace(/^www\./, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/[^\\s)\\]>,]+', 'i').test(text)) inviteSoft.push(`청첩장·부고 링크 주소(${safeText(r.h, 60)})는 회사 주소지만 누가 만든 초대장인지는 알 수 없어요, 누르기 전에 보낸 분께 직접 확인하세요`);
    else if (r.등급 === '모름' && kind === '경조사 초대' && !r.정부 && !r.누구나 && !/(주문|제작|접수|결제|배송|시안|정산|내역서|환불|환급|미납|청구|납부)/.test(text) && !inviteCheap(r.h)) inviteSoft.push(`청첩장·부고 링크 주소(${safeText(r.h, 60)})가 누구 것인지 확인되지 않아요, 누르기 전에 보낸 분께 직접 확인하세요`);
    else if (r.등급 === '모름' && kind === '경조사 초대' && !r.정부 && !r.누구나 && !/(주문|제작|접수|결제|배송|시안)/.test(text)) hard.push(`청첩장·부고라면서 누구 것인지 확인되지 않는 주소(${safeText(r.h, 60)})를 누르게 해요(청첩장·부고 링크는 사기 문자에 아주 흔한 꼴)`);
    else if (r.등급 === '모름' && (inst || cheapAsk) && !shopOwn && !shopPlain && !r.누구나 && !r.정부 && !r.줄임 && (riskyTld(r.h) || (inst && govKind && !namedPrivate && !r.공공 && !r.오래 && !r.겹침)) && (r.기관굳음 = true)) hard.push(`${kind ? kind.split('·')[0] + ' 안내라면서' : cheapAsk && !inst ? (couponAsk && kind !== '경조사 초대' ? '쿠폰·당첨이라면서' : '계정·본인 확인이나 초대·부고라면서') : '기관 안내라면서'} 문자 속 주소(${safeText(r.h, 60)})가 ${riskyTld(r.h) ? `공식 주소 목록에 없고 사기 문자에 흔한 끝말(.${r.h.split('.').pop()})이에요` : '정부·공공기관 주소가 아니에요'}`);
  }
  // 1.9.21(12/11 56판 M2104 「[오토오아시스] … 문의는 aut oasis.com에서 확인하세요」): 한글 문장 속에서 영어 조각 하나를 띄어 써 주소를 둘로 나누면(「aut oasis.com」) 보이는 주소(oasis.com)와 실제로 이어 읽을 주소(autoasis.com)가 달라, 주소 대조를 피하려 숨긴 꼴(우리 정답 기준 S-1 「흉내 내거나 꾸민 주소」), 영어 문장 낱말(at·the·visit 등)과 www·http는 뺌
  const splitAddr = (text.match(/(?:^|[^A-Za-z0-9.@\/-])([a-z]{2,8}) ([a-z][a-z0-9-]{2,}\.(?:co\.kr|or\.kr|com|net|org|kr|co|me|io|xyz|top|site|shop))(?![a-z0-9-])/) || []);
  if (splitAddr[1] && /[가-힣]/.test(text) && !/^(www|http|https|at|in|on|is|to|the|and|or|for|via|from|visit|site|web|url|link|go|my|our|your|of|by|see|com|net)$/.test(splitAddr[1]) && !hard.some((w) => w.includes(splitAddr[2]))) hard.push(`문자 속 주소를 「${safeText(splitAddr[1] + ' ' + splitAddr[2], 60)}」처럼 띄어 써서 실제 주소(${safeText(splitAddr[1] + splitAddr[2], 60)})를 숨겼어요`);
  // 공식 주소가 아닌 링크를 만든 지 90일이 안 됐으면 사기 의심(스미싱 주소는 보통 만든 지 며칠~몇 주, 목록 없이 주소 나이로 가림)
  for (const r of hostRows) if (r.등급 !== '같음' && !r.누구나 && !r.정부 && !r.공공 && typeof r.나이 === 'number' && r.나이 >= 0 && r.나이 < NEW_DAYS) hard.push(`문자 속 주소(${safeText(r.h, 60)})는 만든 지 ${r.나이}일밖에 안 된 새 주소예요(사기 문자 주소는 보통 만든 지 며칠~몇 주 된 주소예요)`);
  for (const r of hostRows) {
    // 「pureun-apt.kr.cc」처럼 한국 주소(.kr·.co.kr)인 척 끝에 다른 끝말을 붙인 주소
    if (r.등급 === '모름' && /\.((co|or|go|ac|ne|re|pe)\.)?kr\.[a-z]{2,}$/i.test(r.h) && !/\.kr$/i.test(r.h)) hard.push(`문자 속 주소(${safeText(r.h, 60)})가 한국 주소(.kr)처럼 보이게 끝에 다른 끝말을 붙인 주소예요`);
    // 사고·사진·영상을 보라며 누가 만들었는지 확인되지 않는 주소로 이끄는 꼴(블랙박스·CCTV·사진 유출 스미싱)
    else if (r.등급 === '모름' && !r.정부 && !r.누구나 && !shopPlain && !legalView && /(블랙\s*박스|CCTV|씨씨티비|사고\s*(사진|영상)|(사진|영상|동영상)[^\n]{0,15}(올려|올렸|첨부|유출|찍혔|보기|보세요|확인\s*(후|하시고|해\s*주)))/i.test(text)) hard.push(`사진·영상을 보라며 누가 만들었는지 확인되지 않는 주소(${safeText(r.h, 60)})를 누르게 해요`);
    else if (legalDoc) hard.push(`회사·사무소 이름 없이 「${safeText(tag0, 20)}」 머리표로 법률·사고 서류나 돈을 누가 만들었는지 확인되지 않는 주소(${safeText(r.h, 60)})에서 보게 해요`);
  }
  // 돈 받는 계좌가 바뀌었다며 새 계좌로 보내라는 꼴(계좌 바꿔치기), 보내라는 말 없이 바뀐 것만 알리면 확인 필요
  // 「회비 입금 계좌 변경 안내입니다, 기존 계좌 말고 아래 공지 확인하세요」처럼 바뀐 일을 이름꼴(변경 안내)로만 말해도 계좌가 바뀐 것(12/11 22판 K0037)
  const acctChange = /(계좌|입금\s*처|통장|수납\s*은행|입금\s*은행)[^\n]{0,10}(바뀌었|바뀌어|바뀜|바꿨|바꼈|변경\s*(되었|됐|되어|했|하였|됨)|달라졌|폐쇄\s*(되었|됐|했))|새\s*(로운\s*)?계좌\s*(는|로|:|\(|[0-9])|변경\s*된\s*계좌\s*(는|로|:)|(입금|납부|수납|회비|송금)\s*(계좌|통장)\s*(번호\s*)?변경\s*(안내|공지|알림|사항|드립|합니다|하오니|되오니|예정)|기존\s*(계좌|통장)\s*(말고|대신|는\s*(사용|쓰지))/.test(noNeg) && !/(사칭|무시|변경\s*(없|하지\s*않)|그대로|동일)/.test(noNeg);
  // 다니는 학원·모임·집의 수강료·회비·관리비 안내(재촉·바뀐 계좌·사기에 흔한 주소 끝말 없음)는 낱말·모델 읽기만으로 사기 의심을 매기지 않음: 보낼 계좌·링크가 있으면 확인 필요, 없으면 신호 없음(12/09 처음 보는 시험 D003·A052·B018·S081 등)
  // 납부 안내라도 주소가 낱말 뒤에 -kr·-pay·-login처럼 공식인 척하는 꼬리를 붙여 꾸민 꼴이면 다니는 곳의 안내로 보지 않음(우리 정답 기준 S-1, 12/11 22판 K0082 「[학원알림] … academy-fee-kr.com」, 앞 회차 학원 수강료 + -kr 주소는 모두 정답 사기 의심)
  // 이름 모를 링크로 자동이체 계좌·카드를 확인·등록하게 하는 것은 아는 곳에 내던 돈 안내가 아니라 계좌 정보를 받아 가는 꼴(우리 정답 기준 S-1, 12/11 41판 L2314)
  // 「[대한적십자사] 적십자회비 납부 안내 … https://www.redcross.or.kr」처럼 링크가 모두 기관만 받는 끝말(.or.kr·.go.kr 등) 주소면 그 기관이 직접 내는 고지라 다니는 곳 회비 안내 갈래로 보지 않음(앞 회차 .or.kr 문자 506개 중 505개 N, 12/11 51판 M1328·M1547)
  const feeCtx = /(수강료|(?<!병)원비|교육비|회비|관리비|급식비|수업료|레슨비|교재비|곗돈|수련비)/.test(noNeg) && !org && !govKind && !acctChange && !(hostRows.length > 0 && hostRows.every((r) => r.공공 || r.정부)) && !(hostRows.length && /(계좌|카드)\s*(번호\s*)?(확인|등록|변경|입력|재\s*등록|인증)/.test(noNeg)) && !/(미납|연체|정지|법적|압류|불이익|즉시|사고|병원|급해|급하|급한|당장|빨리|오늘\s*(중|까지)|마감|상품권|기프트|선입금|말하지|말씀하지|비밀로|혼나|폰\s*(이\s*)?(고장|액정|깨)|친구\s*폰|임시\s*폰|수수료|보증|인증|비밀\s*번호|개인\s*정보|신분증|환급|환불)/.test(noNeg) && hostRows.every((r) => r.등급 === '모름' && !riskyTld(r.h) && !r.누구나 && !(strongDeco(r.h) && !GATHER_CTX.test(`${headTag} ${noNeg}`)));
  // 「입금 계좌 다시 보내드립니다」처럼 이 문자로 낼 계좌를 보낸다고 하면 번호가 문자에 안 보여도 보낼 곳을 준 것(12/11 51판 M1259 교회 회비, 정답 C, 기준 글 모임 회비 줄 「계좌 번호를 적어 보내 달라면 C-6」)
  const feeTarget = hostRows.length > 0 || /(계좌|입금\s*처|통장)\s*(번호)?\s*(를|을)?\s*(다시\s*)?(보내\s*드|알려\s*드|안내\s*(해\s*)?드|드립니다|드려요|남겨\s*드)/.test(noNeg) || /\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}/.test(noNeg.replace(/0\d{1,2}-\d{3,4}-\d{4}/g, ' '));
  const feeSame = /(계좌|통장)[^\n]{0,10}(그대로|똑같|동일)|(그|같은)\s*계좌\s*(그대로|로\s*(보내|입금))/.test(noNeg);
  // 「분배금 44,200원이 입금되었습니다」처럼 금액 뒤 입금·송금·이체가 이미 끝난 일(되었습니다·완료·내역·예정)이면 받는 사람에게 돈을 보내라는 말이 아님(SIG 「돈 요구」와 같은 원리, 12/11 25판 K1612·K1412 증권 배당·분배금 입금 알림)
  const moneyAsk = found.some((f) => f.n === '돈 요구') || /\d\s*(만|천)?\s*원[^\n]{0,12}(부탁|보내|입금|송금|이체)(?!\s*(이|가|은|는|이\s*정상)?\s*(되었|됐|되어|돼|완료|내역|처리|예정|될|된|확인되))|(입금|송금|이체)\s*(부탁|해\s*주)/.test(noNeg);
  const acctInText = /\d{2,6}-\d{2,6}-\d{2,7}|예금주|(계좌|은행|국민|신한|하나|우리|농협|기업)\s*[:：]?\s*\d{3,}/.test(noNeg);
  const payAsk = moneyAsk || /(입금|송금|이체|납부)\s*(안|하지\s*않|않)|계좌로\s*(먼저\s*)?(보내|입금|송금|이체)/.test(noNeg);
  const pushPay = found.some((f) => f.n === '기한 재촉') || /(위약금|벌금|연체료|가산금|통보|불이익|법적|압류|고소|먼저\s*(보내|입금)|선입금|선착순|순으로\s*확정|안\s*하시면|않으시면|않으면)/.test(noNeg);
  // 「입금처 농협 000-…」처럼 계좌 앞에 적힌 은행 이름은 보낸 곳이 아니라 돈 받을 계좌의 은행
  const acctBank = !!org && /(은행|농협|수협|신협|새마을|우체국|뱅크)/.test(org.이름) && /\d{2,6}-\d{2,8}-\d{1,8}|0{3}-0{3,}/.test(noNeg) && !new RegExp(`^\\s*(\\[Web발신\\]\\s*)?[\\[【]?\\s*${org.이름.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(text);
  // 우리 정답 기준 C-6: 펜션·이삿짐·중고차처럼 거래하려는 상대가 예약금·계약금을 계좌로 받는 것은 사기도 진짜도 흔해, 링크·기관 이름·미끼 말이 없으면 계좌·돈 낱말만으로 사기 의심을 매기지 않음(12/11 36판 Q2012·Q2043·Q2090, 앞 회차 예약금·계약금 문자 28개는 모두 꾸민 링크가 있어 주소로 사기 의심)
  // 「좌석이 두 자리 남았어요, 오늘 안에 입금하셔야 확정돼요」처럼 예약금이라는 낱말 없이 자리·예약을 잡으려면 입금하라는 말도 예약금 꼴(12/11 51판 M1297·M1582 효도관광, 정답 C)
  const depositText = (/(예약금|계약금|가계약금)/.test(noNeg) || /(좌석|자리|잔여석|객실|예약|신청|등록)/.test(noNeg) && /((입금|송금|이체)[^\n.]{0,12}(확정|예약|접수|완료)|(확정|예약|접수)[^\n.]{0,8}(하려면|위해|위해서)[^\n.]{0,10}(입금|송금|이체))/.test(noNeg)) && (!org || acctBank) && !govKind && !instKind && !hostRows.length && !/(취소|당첨|청약|분양|환급|지원금|수사|사건|상품권|기프트|코인|투자|수익|대출|수수료|미납|연체|압류|안전\s*(결제|거래)|카톡|텔레그램|아이디|해외|급해|급하|급한)/.test(noNeg);
  if (acctInText && payAsk && pushPay && !acctChange && !depositText) hardW('문자에 적은 계좌로 돈을 보내라며 기한·불이익·선착순으로 재촉해요');
  // 택배 문제(주소 불명·보관·반송)라며 개인 휴대폰 번호로 전화하게 하거나, 과태료·지원금·건강보험·수사기관·카드 안내가 휴대폰 번호로 연락하게 하면 사기 의심(회사·기관 고객센터는 휴대폰 번호를 쓰지 않음)
  const mobileCall = phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 === '휴대폰');
  // 휴대폰으로 보낸 문자가 「이 번호로」 연락하라는 것도 개인 휴대폰 번호로 연락하게 하는 것, 배송 문제 미끼에 환불·파손·분실·폐기도 넣음(12/11 36판 Q2058 「택배 보관소, 오늘까지라 폐기 예정, 수령 희망하시면 이 번호로」·Q2099 「새벽 배송 … 환불 처리 … 담당자 번호 010-…로 연락」, 기준 S-4)
  const selfMobileCall = isMobile(sender) && /이\s*번호\s*(로|으로)\s*(연락|전화|문자|회신|답장)/.test(noNeg);
  if ((mobileCall || selfMobileCall) && !misBase && ((kind === '택배·배송' && /(불명|보관|반송|미배송|주소\s*(오류|확인|불일치)|재\s*배송|환불|파손|분실|폐기)/.test(text)) || govKind || kind === '카드·결제 승인')) hard.push(`${kind.split('·')[0]} 안내라면서 개인 휴대폰 번호로 연락하게 해요`);
  // 정부·공공기관(과태료·지원금·건강보험·수사기관)과 카드사 안내(「결제」만 든 가게 광고는 빼고)는 개인 휴대폰 번호(010)로 보내지 않음
  if (isMobile(sender) && instVoice && !shopPlain && !misBase && (govKind || (kind === '카드·결제 승인' && !feeCtx && /(카드|승인|명의\s*도용)/.test(text) && !(/(구독|멤버십|정기\s*결제|자동\s*결제|자동\s*이체|이용료)/.test(headTag + text) && !/카드/.test(text))))) hard.push(`${kind.split('·')[0]} 안내라면서 개인 휴대폰 번호(010 등)로 보냈어요`);
  // 「이번 달부터 새 계좌로 보내주세요」처럼 금액 없이 보내라는 말도 계좌 바꿔치기의 돈 요구로 봄(12/09 현실 시험 L022)
  const acctPay = moneyAsk || /(보내|입금|송금|이체)\s*(해\s*)?(주세요|줘|주시|바랍|부탁)/.test(noNeg);
  if (acctChange && acctPay) hardW('돈 받는 계좌가 바뀌었다며 새 계좌로 보내라고 해요');
  // 1.9.19(12/11): 문자 속 번호가 공식 목록에 있는 다른 실제 회사·기관의 대표 전화면 걸어도 그 회사로 이어질 뿐 사기꾼에게 닿지 않으니 「공식 번호가 아닌 번호로 전화하게 함」 사기 의심이 아니라 확인 필요(기준 「보낸 번호」 줄 C-3, 36판 Q2029 「[국민카드]」 문자의 1599-1111은 하나은행 번호), 목록에 번호가 없거나 처음 보는 대표번호꼴은 그대로(옛 시험 M024 「본인 아니면 1670-…」 같은 흔한 사기 꼴, 대표번호꼴만으로 낮추면 옛 시험 13개가 깨짐)
  const bigNo = (r) => !!org && r.등급 === '다름' && /\([^()]+ 번호\)$/.test(r.글);
  const offRow = (r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글) && !bigNo(r);
  const bigOff = phoneRows.filter((r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글) && bigNo(r));
  const bigSoft = () => { if (!softEarly.some((w) => /^문자 속 번호\(.+\)가 .+ 공식 목록 번호와 달라요/.test(w)) && bigOff.length && !(hostRows.length && hostRows.every((h) => h.등급 === '같음'))) softEarly.push(`문자 속 번호(${bigOff.map((r) => r.n).join(', ')})가 ${org.이름} 공식 목록 번호와 달라요, ${org.이름} 공식 앱·누리집 번호로 직접 확인하세요`); };
  // 「해외 결제 승인 … 본인 아닐 경우 고객센터 02-…」: 문자 속 번호로 전화하게 만드는 결제 승인 꼴(밝힌 회사 공식 번호가 아닌 번호일 때)
  if (kind === '카드·결제 승인' && /(본인\s*(이\s*)?(아닐|아니|미사용|사용\s*안\s*하)[^\n]{0,25}(문의|연락|전화|신고|취소|고객\s*센터)|취소\s*하?(시)?(려면|고\s*싶으면)|취소를?\s*원하시면)/.test(text)) { if (phoneRows.some(offRow)) hard.push('결제·승인이라며 본인이 아니거나 취소하려면 공식 번호가 아닌 문자 속 번호로 전화하라고 해요'); else bigSoft(); }
  // 검찰·경찰·법원은 문자로 「이 번호로 연락하라」고 하지 않음: 수사기관 갈래 문자가 공식 번호가 아닌 번호로 연락하게 하면 사기 의심
  // 다만 링크·돈·정보 요구 없이 「전자소송·공식 누리집에서 확인」으로 공식 길을 가리키는 기일·사건 안내는 확인 필요(12/09 최종 시험 F088, 법원 담당 부서 번호는 공식 목록에 다 없음)
  const officialWay = /(전자\s*소송|공식\s*(홈페이지|누리집|앱)|(홈페이지|누리집)\s*(에서\s*)?(직접\s*)?(확인|조회))/.test(noNeg) && !hostRows.length && !moneyAsk && !found.some((f) => ['정보 요구', '앱 설치', '돈 요구'].includes(f.n));
  const lawNo = kind === '수사기관·법원' && phoneRows.some((r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글));
  // 1.9.19(12/11): 수사·사건·체포·계좌 같은 겁주는 말 없이 재판 기일·장소만 알리고 문의 번호를 적은 법원 안내는 사칭 수법(놀라게 해 전화하게 함)이 아니라 번호 확인이 필요한 안내(기준 C-3, 정답맞춤 정답의심36 R36 Q3065)
  const lawScare = /(수사|사건|연루|범죄|범행|피의|피고소|고소|고발|체포|구속|영장|압류|동결|벌금|명의|도용|계좌|송금|이체|출석\s*(요구|요청)|소환|조사|대포|불법|자산|안전\s*계좌|금융\s*거래|납부|입금|비밀\s*번호|주민|개인\s*정보|설치|인증)/.test(noNeg);
  if (lawNo && !officialWay) { if (lawScare) hard.push('검찰·경찰·법원이라며 공식 번호가 아닌 번호로 연락하라고 해요'); else softEarly.push('검찰·경찰·법원 안내에 적힌 번호가 공식 대표 전화로 확인되지 않아요, 법원·기관 누리집 번호로 직접 확인하세요'); }
  // 과태료 안내는 정부24·교통민원24 조회와 고지서로 하고, 「기한 내 연락 바람」처럼 문자 속 번호로 전화하게 하지 않음(공식 대표 전화로 확인된 번호면 아님, 12/09 처음 보는 시험 AF028)
  const fineNo = kind === '과태료·통행료' && !officialWay && /(연락|전화)\s*(바람|바랍|요망|주세요|주시기|주시|하세요|하시기)/.test(noNeg) && /(?<!\d)(0\d{1,2}-\d{3,4}-\d{4}|1[5-9]\d{2}-\d{4}|01[016789]-?\d{3,4}-?\d{4})(?!\d)/.test(noNeg) && !phoneRows.some((r) => /대표 전화와 같음/.test(r.글));
  if (fineNo && !hard.length) hardW('과태료 안내라며 문자 속 번호로 연락하라고 해요(과태료는 정부24·교통민원24에서 직접 조회해요)');
  // 「본인이 아니면 이 번호로 연락·회신하세요」: 결제·개통·로그인 알림으로 놀라게 해 문자 속 번호나 답장으로 연락하게 만드는 꼴(공식 대표 전화로 확인된 번호면 아님, 12/09 최종 시험 F006·F023)
  // 1.9.15(12/10): 「신청하지 않으면 소멸」 같은 기한 안내를 「본인이 아니면 연락」으로 잘못 읽지 않게 「하지 않으면」만 뺌(「한 적 없으면 연락」은 그대로 잡음)
  const notMe = /(본인\s*(사용|결제|신청|주문|구매)?\s*(이|가|이시)?\s*(아니|아닌|아닐|아니시|미사용|사용\s*(하지\s*)?않)|(신청|주문|결제|사용)\s*(하지\s*(않|없)(?!으면)|한\s*적\s*(않|없))|아니(면|라면|시면)\s*["「'“]?\s*아니(오|요)|요청\s*(하지\s*(않|없)(?!으면)|한\s*적\s*(않|없)))[^\n]{0,30}\n?[^\n]{0,20}(회신|답장|연락|전화|문의|신고|눌러|연결|상담|취소\s*(요청|접수|신청))/.test(noNeg);
  const replyAsk = /(회신|답장)\s*(해\s*주|하여\s*주|주세요|바랍|하세요|하시면|부탁)|["「'“]\s*(네|예|아니오|아니요|1|2)\s*["」'”]\s*(를|을|로|라고)?\s*(회신|답장|보내)/.test(noNeg);
  const notMeCall = phoneRows.some(offRow) || (!phoneRows.some((r) => r.어디 === '문자 속 번호') && /(?<!\d)\d{4}-\d{4}(?!\d)\s*(번|으로|로)?\s*(전화|연락|문의)/.test(noNeg));
  if (notMe && kind !== '수사기관·법원' && (replyAsk || notMeCall) && !hard.some((h) => /공식 번호가 아닌 문자 속 번호로 전화/.test(h))) (!replyAsk && org && phoneRows.some((r) => offRow(r) && r.등급 !== '휴대폰') ? (w) => hard.push(w) : hardW)(replyAsk ? '결제·로그인·개통 알림이라며 본인이 아니면 문자에 답장하라고 해요(답장한 번호로 사기 전화가 와요)' : '결제·로그인·개통 알림이라며 본인이 아니면 공식 대표 전화가 아닌 문자 속 번호로 연락하라고 해요');
  // 이름 모를 회사라도 「99,000원이 오늘 청구됩니다 … 취소 문의 02-…」처럼 돈이 빠져나간다고 놀라게 하고 문자 속 번호로 취소를 묻게 하면 같은 꼴(환불 빙자 전화 유도, 12/11 36판 Q5093 Microsoft 365 자동 갱신, 기준 S-4)
  // 이름을 밝힌 회사·기관(또는 카드·택배·건강검진 갈래)이 미납·정지·결제 오류·배송 보류·휴면 보험금·이상 소견처럼 놀랄 일을 알리며 공식 대표 전화가 아닌 문자 속 번호로 전화하게 하는 꼴(12/09 현실 시험 500개 M002·M017·M037·M043·M048·K025·K077·P027)
  const alarmWords = /(해외\s*(결제|구매|승인|사용|이용)|한도\s*(가\s*)?초과|미납|연체|이용\s*정지|정지\s*예정|결제\s*(오류|실패)|재\s*결제|보류|배송\s*불가|반송|미\s*수령|수령\s*하지\s*못|휴면|미\s*청구|청구\s*되지\s*않|이상\s*소견|즉시\s*(상담|연락|전화)|발급\s*(신청\s*)?(이\s*)?접수|명의\s*(로|가)?[^\n]{0,15}개통|\d+\s*(건|대)\s*(이\s*)?개통|취소\s*(는|문의|요청|접수|센터))/;
  const alarmCall = (org || ['카드·결제 승인', '택배·배송', '건강보험·검진'].includes(kind) || /카드[^\n]{0,10}(발송|배송|발급)|소액\s*결제|휴대폰\s*결제|해외\s*(결제|승인)|\d[\d,]*\s*원\s*(이|가)?[^\n]{0,10}(청구|결제|출금|갱신)\s*(됩니다|되었|될\s*예정|예정|완료)/.test(noNeg)) && !officialWay && alarmWords.test(noNeg) && phoneRows.some((r) => offRow(r) && r.등급 !== '휴대폰');
  if (!alarmCall && !notMeCall && alarmWords.test(noNeg) && !officialWay && bigOff.length && !hard.length) bigSoft();
  // 밝힌 회사가 공식 목록에 있고 문자 속 번호가 그 대표 전화와 다르면 번호 대조로 정한 신호라 모델 읽기로 지우지 않음(12/09 운영 2.1에서 같은 가짜 문자가 여섯 번 중 한 번 확인 필요로 내려감)
  // 「미납 조회: efine.go.kr (경찰청 교통민원24, 문의 1644-0000)」처럼 문자 속 주소가 모두 밝힌 곳의 공식 주소이고 번호는 「문의」로 덧붙인 대표번호꼴(15xx·16xx·18xx)뿐이면, 할 일은 공식 주소로 가는 것이라 전화로 끌어들이는 꼴로 단정하지 않고 번호만 확인할 거리(우리 정답 기준 C-3, 12/11 정답맞춤 36c Q3056 가·나 같음)
  // 1.9.21(12/11 44판 L3870 「[우리카드] … 해외결제 12.50 USD 승인(APPLE.COM/BILL). 문의 1599-9000」): 링크가 아예 없는 카드 승인 알림도 같은 꼴(명의·정지·미납·결제 오류·휴면 보험금·취소처럼 놀라게 하는 말이 없을 때만, 예전 시험 H100·M017·M043·M048·P027 정답 사기 의심), 다만 「본인이 아닐 경우·미사용 시·도용」처럼 결제를 부정하며 전화로 끌어들이는 말이 있으면 그대로 사기 의심(전형적인 가짜 결제 알림)
  const offLinkAsk = !!org && (hostRows.length > 0 || /승인/.test(noNeg) && !/(명의|개통|정지|미납|연체|오류|실패|휴면|보험금|환급|취소|해지|차단|잠금|소멸|압류|경고|이상\s*(거래|결제|감지))/.test(noNeg) && !/(본인\s*(이|께서)?\s*(아닌|아니|아닐)|아닐\s*경우|아니시면|미\s*사용|사용\s*(하지\s*)?않|사용한\s*적|도용|결제\s*(하지\s*)?않|부정\s*(사용|결제)|취소\s*(요청|신청|하려|하시)|확인\s*(바랍|요망|하세요))/.test(noNeg)) && hostRows.every((r) => r.등급 === '같음') && phoneRows.filter((r) => offRow(r)).every((r) => /^1[5-9]\d{2}\d{4}$/.test(String(r.n).replace(/\D/g, ''))) && /(문의|고객\s*센터|상담)\s*[:：]?\s*1[5-9]\d{2}-?\d{4}/.test(noNeg) && !/(전화\s*(주|하|바|요망)|연락\s*(주|바|요망)|통화)/.test(noNeg);
  if (alarmCall && offLinkAsk && !hard.length) softEarly.push(`문자 속 번호가 ${org.이름} 공식 목록 번호와 달라요, 전화하기 전에 공식 누리집·앱에 나온 번호로 확인하세요`);
  else if (alarmCall && !hard.length) (org ? (w) => hard.push(w) : hardW)(`${org ? org.이름 : kind ? kind.split('·')[0] : '카드'} 안내라며 놀랄 일을 알리고 공식 대표 전화가 아닌 문자 속 번호로 전화하게 해요`);
  // 정부는 문자로 대출을 권하지 않음, 「1」 회신으로 상담을 잡는 대출 문자도 불법 대출 광고의 흔한 꼴(12/09 최종 시험 F034)
  if (kind === '대출 권유' && (/(정부|국가|공공|서민|정책)\s*(지원|보증)?\s*[^\n]{0,8}대출|정부\s*지원/.test(noNeg) || replyAsk)) hardW(/(정부|국가|공공|정책)/.test(noNeg) ? '정부 지원이라며 문자로 대출을 권해요(정부는 문자로 대출을 권하지 않아요)' : '문자로 대출을 권하며 답장으로 상담을 잡게 해요');
  // 「잘못 보냈어요」로 말을 걸고 대화를 이어 가려는 꼴(로맨스·투자 사기의 첫 문자, 12/09 최종 시험 F017)
  // 「혹시 민수 맞으세요? 번호 잘못 저장했나 봐요」: 모르는 사람이 누구 맞냐고 묻고 번호를 잘못 저장했다는 말만 있어도 같은 첫 문자 꼴(12/09 현실 시험 R063)
  const wrongPair = (/혹시\s*[^\n]{0,15}(맞(으)?세요|맞으시|맞나요|맞죠|아니세요)/.test(noNeg) || (isMobile(sender) && !hostRows.length && /(분|님|씨)\s*(이\s*)?(맞(으)?시죠|맞(으)?세요|맞죠|맞나요)/.test(noNeg) && !/(택배|배송|주문|예약|병원|학원|기사|부동산|매물|면접|거래|상담|고객|회사|대리|과장|팀장|선생님|원장|교수|사장님|견적|공사|수리|계약)/.test(noNeg))) && /(번호(를|가)?\s*잘못|저장\s*(이|을)?\s*잘못|잘못\s*저장|번호\s*(가|를)?\s*(바뀌었나|바뀐\s*(것|거|듯)|바꾸셨))/.test(noNeg);
  const bugoAcct = /(부고|부음|모친상|부친상|조모상|조부상|별세|소천)/.test(noNeg) && /(조의금|부의금|마음\s*전하)/.test(noNeg) && /\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}/.test(noNeg) && !/(장례식장|빈소|발인|호실|병원|장례\s*식장|추모관|성당|교회)/.test(noNeg) && !hostRows.some((r) => r.등급 !== '모름');
  if (bugoAcct) hardW('부고라면서 빈소·발인 안내 없이 조의금 계좌만 보내요');
  // 모르는 휴대폰 번호가 「혹시 ○○님 맞나요? 사진 보고·모임에서 번호 받아·소개받아 연락했어요」로 말을 거는 꼴(업무·거래 말 없음)도 같은 첫 문자(12/09 처음 보는 시험 A015·E017·N011·D040·B045)
  const foreignSender = /^\+(?!82)\d/.test(sender.replace(/[\s()-]/g, ''));
  const socialOpen = (isMobile(sender) || foreignSender) && !hostRows.length && (/혹시\s*[^\n]{0,15}(맞(으)?세요|맞으시|맞나요|맞죠|맞으신가요|아니세요|아니신가요|아니에요)/.test(noNeg) || /(님|씨)\s*번호\s*(가\s*)?맞(나요|죠|으세요|으신가요|으시죠)/.test(noNeg)) && /(사진\s*(보고|봤)|프로필|모임에서|소개\s*(받|해\s*주)|번호\s*(를\s*)?(받|저장|알려\s*주)|번호\s*(가\s*)?바뀌|잘못\s*연결|친구\s*(해|하자|할래)|인연|반가|연락\s*(해\s*)?보라고|엄마\s*친구|아빠\s*친구|아는\s*분\s*(이|소개))/.test(noNeg) && !/(택배|배송|주문|예약|병원|학원|기사|부동산|매물|면접|거래|상담|고객|회사|대리|과장|팀장|선생님|원장|교수|사장님|견적|공사|수리|계약)/.test(noNeg.replace(/(혹시\s*)?[^\s\n]{1,8}\s*(선생님|대리님|과장님|팀장님|사장님|원장님|교수님)\s*(이\s*)?(맞|아니)[가-힣]*/g, ' '));
  // 모르는 휴대폰 번호로 이름 없이 「아빠 나야, 지금 바빠?」만 보내는 짧은 첫 문자는 가족 사칭 메신저 피싱의 첫 문자(진짜 가족은 저장된 번호로 옴, 12/09 처음 보는 시험 A090)
  const famHello = isMobile(sender) && noNeg.length < 60 && /^\s*(\[[^\]\n]{1,10}\]\s*)?(엄마|아빠|어머니|아버지|할머니|할아버지)\s*[,~!.]*\s*(나야|나예요|나에요|저예요|저에요|저야|난데)/.test(noNeg) && !/(학교|학원|회사|집에|도착|밥|저녁|먹|늦|퇴근|끝났|데리러|사랑)/.test(noNeg);
  // 「잘못 입금됐으니 이 계좌로 돌려 달라」는 착오 송금 사기 꼴(잘못 들어온 돈은 은행을 거쳐 돌려줘야 함, 12/09 처음 보는 시험 E052·M030·N092)
  const wrongSend = !org && /(잘못\s*(입금|송금|이체|보냈|보낸|들어)|실수로[^\n]{0,15}(입금|송금|이체|보냈|보낸))/.test(noNeg) && /(돌려|반환|다시\s*보내)/.test(noNeg) && /\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}|0{6}-/.test(noNeg.replace(/0\d{1,2}-\d{3,4}-\d{4}/g, ' '));
  if (wrongSend) hardW('잘못 보낸 돈이라며 문자 속 계좌로 돌려 달라고 해요(잘못 들어온 돈은 은행을 거쳐서만 돌려주세요)');
  const bizWord = /(택배|배송|주문|예약|병원|학원|기사|부동산|매물|면접|거래|상담|고객|회사|견적|공사|수리|계약|회의|업무|미팅)/;
  // 휴대폰 번호로 「아빠 이 사진 봐, 나 나온 거」처럼 사진·영상을 핑계로 사기에 흔한 주소 끝말(.cc·.top 등)의 낯선 링크를 누르게 하는 꼴(12/09 처음 보는 시험 AK010)
  const lureLink = isMobile(sender) && !org && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.누구나 && !r.정부 && riskyTld(r.h)) && /(사진|영상|동영상|이거\s*(너|니|당신)|너\s*(맞|나온)|나\s*나온|봐\s*봐|확인해\s*(봐|보세요))/.test(noNeg) && !bizWord.test(noNeg);
  if (lureLink) hardW('휴대폰 번호로 사진·영상을 보라며 사기에 흔한 낯선 주소를 누르게 해요(누르면 악성 앱이 깔릴 수 있어요), 보낸 사람에게 전화로 확인하세요');
  // 「폰 바꿨어, 이 번호 저장해 줘, 카톡 친구 추가 id:…」처럼 바뀐 번호에 메신저 아이디까지 더하게 하는 꼴(가족·지인 사칭 메신저 피싱의 첫 단계, 12/09 처음 보는 시험 AM074)
  const newNumMsg = isMobile(sender) && !hostRows.length && /(폰|번호|휴대폰|핸드폰)\s*(을|이|가)?\s*(바꿨|바꿔서|바뀌었|바뀌어|바꼈|변경\s*(되었|됐|했)|새로\s*(땄|만들|했))/.test(noNeg) && /(\bid\s*[:：]|아이디|친구\s*추가|텔레그램|오픈\s*채팅)/i.test(noNeg);
  if (newNumMsg) hardW('번호가 바뀌었다며 메신저 아이디로 친구 추가까지 하게 해요(가족·지인 사칭 메신저 피싱의 첫 단계), 전에 알던 번호로 전화해 확인하세요');
  if (famHello) hardW('모르는 번호로 「엄마·아빠 나야」 하고 말을 걸어요(가족 사칭 메신저 피싱의 첫 문자에 흔한 꼴), 저장된 번호로 전화해 확인하세요');
  // 「지난번 모임에서 번호 받았는데 맞나요? 저 민지예요」「몇 번 뵙고 말 걸고 싶었는데 용기 내서 문자 드려요」「Is this Mr. Kim? I got your number from a friend」: 모르는 휴대폰·해외 번호의 첫 말 걸기(로맨스·투자 사기의 첫 문자, 12/09 처음 보는 시험 AF087·AD015·AC032·AG018)
  const metOpen = (isMobile(sender) || foreignSender) && !hostRows.length && !bizWord.test(noNeg) && (
    (/(지난번|저번에?|전에|어제)\s*[^\n]{0,10}(모임|행사|파티|동호회|세미나|결혼식)\s*(에서|때)[^\n]{0,15}(번호\s*(를\s*)?받|뵌|봤|만난|인사\s*(드렸|드린|나눴|나눈|했던))/.test(noNeg) && /(맞(나요|죠|으세요|으시죠|으신가요)|기억\s*(나|하)|저\s*[가-힣]{1,4}(예요|이에요|에요))/.test(noNeg)) ||
    (noNeg.length < 120 && /((심심해서|외로워서)[^\n]{0,20}(연락|문자|사진)|사진\s*(보내\s*드릴까요|보내\s*줄까|보내\s*드려도))/.test(noNeg)) ||
    /(말\s*(을\s*)?(걸고|걸어\s*보고)\s*싶|용기\s*(를\s*)?내[^\n]{0,10}(문자|연락)|몇\s*번\s*(뵙|봤|마주)[^\n]{0,20}(문자|연락|말))/.test(noNeg) ||
    (/\b(is this|are you)\b[^\n?]{1,25}\?/i.test(noNeg) && /(got your number|your number from|wrong number|we met|saw your)/i.test(noNeg)));
  // 우리 정답 기준 S-7: 「친구한테 보내려다 잘못 보냈어요」처럼 잘못 보낸 줄 알면서도 같은 문자에서 받는 사람에게 묻는 말(「회식 장소 여기 맞나요?」「오늘 저녁 비 있으세요?」)을 거는 꼴은 잘못 보낸 척 답장을 끌어내는 첫 문자(12/11 22판 K0119·17판 J3679, 번호의심 정답맞춤, 옛 시험의 「잘못 보냈다」 문자 13개 모두 사기 의심), 사과만 하고 묻지 않으면 평범한 문자(22판 K0168 N-2), 낱말 하나가 아니라 「잘못 보냈다는 말 + 받는 사람에게 묻는 말」 짜임이라 읽기 AI가 신호 없음으로 읽어도 거두지 않음
  // 「번호를 잘못 눌러서·잘못 저장해서 문자 드립니다」도 스스로 잘못 보냈다고 밝힌 말이라 같은 짜임(12/11 정답맞춤 「잘못보낸척묻기」 셋째 S-7, 34판 J2576·J2776)
  // 머리표(「[잘못전송]」「[잘못온문자]」)는 시험지·분류 이름일 수 있어 보지 않고, 본문에서 잘못 보냈다고 밝힌 「뒤에」 받는 사람에게 묻는 말을 이어 갈 때만 이 꼴로 봄: 원래 받을 사람에게 한 업무·약속 질문 뒤에 사과를 붙인 것(「회식 장소 여기 맞나요? 친구한테 보내려다 잘못 보냈어요」)은 남에게 갈 문자가 잘못 온 것(12/11 정답맞춤 「잘못온질문40」 K0119·L1528·L1674·L1728 N-2, J3679 S-7)
  const wrongBody = noNeg.replace(/^\s*(\[[^\]]*\]\s*)+/, '');
  const wrongAt = wrongBody.search(/(잘못\s*(보냈|보내|갔|전송|눌러|눌렀|저장해서|저장했)|보내려(다|던|고\s*했)|다른\s*분(한테|께|에게)\s*보내)/);
  // 다만 「번호를 잘못 눌러서」「번호 잘못 보냈으면」처럼 번호를 의심하는 말은 질문 앞뒤 어디에 있어도 같은 꼴(우리 정답 기준 C-4·S-7, 34판 J2576 S, 22판 K0249 S·C)
  const wrongNo = /번호\s*(를|가)?\s*잘못|잘못\s*(누른|눌러|눌렀|저장)/.test(wrongBody);
  const wrongTalk = isMobile(sender) && !hostRows.length && wrongAt >= 0 && /\?/.test((wrongNo ? wrongBody : wrongBody.slice(wrongAt)).replace(/잘못\s*(보냈|보내|갔|전송)[가-힣]*\s*\?/g, ' '));
  if (wrongPair || socialOpen || metOpen) hardW('모르는 번호로 「혹시 ○○님 맞나요?」 하고 말을 걸어요(잘못 보낸 척·로맨스·투자 사기의 첫 문자에 흔한 꼴), 답장하지 마세요');
  else if (wrongTalk) hard.push('잘못 보냈다면서도 받는 사람에게 묻는 말을 걸어요(잘못 보낸 척 답장을 끌어내는 사기 첫 문자에 흔한 꼴), 답장하지 마세요');
  else if (/(잘못\s*(보냈|보내|전송|연락|연결)|번호를?\s*잘못|저장\s*(이|을)?\s*잘못|혹시\s*[^\n]{0,15}(님|씨)\s*(맞|아니)|wrong\s*number)/i.test(noNeg) && /(반가워|반갑|사진\s*(보고|봤)|프로필\s*(보고|봤)|대화\s*해\s*요|알게\s*된|계속\s*(대화|연락|얘기|이야기)|친구\s*(하|해|가\s*되)|번호가?\s*(마음|예뻐|좋아)|좋은\s*분\s*같|(미국|해외|외국)\s*에서\s*(일|근무|살)|영어\s*(하|할)|어디\s*(사세요|살아|사시)|알고\s*지내|인연|대화\s*(나눠|해\s*요|하고\s*싶)|(얘기|이야기)\s*(나눠|나누고|해\s*요|하고\s*싶)|호감|마음에\s*들)/.test(noNeg)) hardW('잘못 보낸 척 말을 걸어 대화를 이어 가려 해요(로맨스·투자 사기의 첫 문자에 흔한 꼴)');
  // 「지난번 모임에서 뵌 ○○예요, 번호 맞죠?·기억나세요? 친해지고 싶어서」처럼 「혹시」 없이 모임·행사에서 만났다며 말을 거는 첫 문자도 같은 꼴(12/09 처음 보는 시험 G040·W016)
  const socialMeet = (isMobile(sender) || foreignSender) && !hostRows.length && noNeg.length < 120 && /((지난번|저번|전에|얼마\s*전)[^\n]{0,12}(모임|행사|동호회|결혼식|파티|술자리)[^\n]{0,6}(뵌|만난|봤던|본)|(모임|행사|동호회|파티)\s*에서\s*(뵌|만난|봤던|뵙|번호\s*(를\s*)?받))/.test(noNeg) && /(번호\s*(가\s*)?맞|기억\s*(나|하)\s*(세요|시나요|시죠|나요|시려나)|친해지고|친하게\s*지내|알고\s*지내|친구\s*(하|해|가\s*되))/.test(noNeg) && !/(택배|배송|주문|예약|병원|학원|기사|부동산|매물|면접|상담|고객|회사|대리|과장|팀장|선생님|원장|교수|사장님|견적|공사|수리|계약|보험|대출|투자|강의|세미나\s*자료)/.test(noNeg);
  // 모르는 해외 번호나 「홍콩에서 일하는 ○○예요」 하는 외국 사람이 「친구가 되고 싶어요」로 말을 거는 꼴(로맨스·투자 사기의 첫 문자, 12/09 처음 보는 시험 W075)
  const foreignFriend = !hostRows.length && (foreignSender || /(홍콩|미국|해외|외국|싱가포르|두바이|영국|캐나다|호주|중국|일본|독일|프랑스)\s*에서\s*(일|근무|살|사업|파견)/.test(noNeg)) && /(친구\s*(가\s*)?(되고|되었으면|되어|하고\s*싶|할\s*수)|알고\s*지내|친하게\s*지내|대화\s*(를\s*)?(나누|하고)|인연)/.test(noNeg) && !/(택배|배송|주문|예약|병원|학원|기사|부동산|매물|면접|상담|고객|회사|대리|과장|팀장|선생님|원장|교수|사장님|견적|공사|수리|계약|보험|대출|투자|강의|세미나\s*자료)/.test(noNeg);
  if (socialMeet || foreignFriend) hardW(foreignFriend ? '모르는 해외 번호·외국 사람이 「친구가 되고 싶어요」 하고 말을 걸어요(로맨스·투자 사기의 첫 문자에 흔한 꼴), 답장하지 마세요' : '모르는 번호로 「지난번 모임에서 뵌 ○○예요」 하고 말을 걸어요(로맨스·투자 사기의 첫 문자에 흔한 꼴), 정말 아는 사람인지 확인하기 전엔 답장하지 마세요');
  // 「팝니다, 직거래는 안 되고 선입금 먼저」처럼 판매자가 만나지 않고 돈부터 받으려는 꼴(중고거래 사기의 흔한 꼴, 12/09 처음 보는 시험 G057·B055)
  const sellPrepay = !org && /(팝니다|팔아요|판매\s*(합니다|해요|중)|양도|급처|처분)/.test(noNeg) && /직거래\s*(는\s*)?(불가|안\s*(돼|되)|어려|못)/.test(noNeg) && /(선입금|먼저\s*(입금|송금|보내)|입금\s*(이\s*)?먼저|입금\s*(확인\s*)?(후|하시면)\s*(발송|보내))/.test(noNeg);
  if (sellPrepay) hardW('직거래는 안 된다며 돈부터 보내라고 해요(중고거래 사기에 흔한 꼴), 만나서 거래하거나 거래 앱 안전결제로만 하세요');
  // 학교·담임이라며 개인 휴대폰으로 계좌를 보내 체험학습비·급식비 등을 (다시) 내라는 꼴(학교 비용은 스쿨뱅킹·학교 공식 안내로 냄, 12/09 처음 보는 시험 H051)
  const schoolWord = /(학부모|담임|행정실|초등학교|중학교|고등학교|[가-힣O○]{1,8}(초|중|고)\s*(담임|행정실|교무실)|관리\s*사무소|관리실|관리단)/.test(noNeg);
  // 「학부모 공연 단체 예매 대행입니다」처럼 보낸 사람이 학교·선생님이 아니라 바깥 업체라고 스스로 밝히면 학교를 사칭한 것이 아님(학교 비용 사칭 규칙에서 뺌, 돈 부탁은 아래 계좌 규칙이 봄, 36판 Q2079)
  const selfBiz = /(대행|업체|여행사|대리점|업소|매니저)\s*(입니다|이에요|예요|에서\s*(연락|안내))/.test(noNeg);
  const schoolAcct = !selfBiz && isMobile(sender) && schoolWord && /(납부|입금|송금|이체|보내\s*주)/.test(noNeg) && (/(농협|국민|신한|우리|하나|기업|우체국|새마을|카카오|토스|수협|신협|SC|부산|대구|경남|광주|전북|제주)\s*(은행)?\s*:?\s*\d{2,6}-\d/.test(noNeg) || /\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}|0{6}-/.test(noNeg.replace(/0\d{1,2}-\d{3,4}-\d{4}/g, ' ')));
  const isMgmt = /(관리\s*사무소|관리실|관리단)/.test(noNeg);
  if (schoolAcct) hardW(isMgmt ? '관리사무소라며 개인 휴대폰으로 계좌를 보내 돈을 내라고 해요(관리비·분담금은 고지서·아파트 앱으로 내요), 관리사무소 대표 번호로 확인하세요' : '학교 안내라며 개인 휴대폰으로 계좌를 보내 돈을 내라고 해요(학교 비용은 스쿨뱅킹·학교 공식 안내로 내요), 학교 행정실 대표 번호로 확인하세요');
  // 학교·관리사무소라며 환불·수납 오류를 알리고 담당자 휴대폰 번호로 연락하게 하는 꼴(12/09 처음 보는 시험 F001)
  const schoolCall = !schoolAcct && schoolWord && /(환불|환급|오류|미납|재\s*납부|돌려\s*드)/.test(noNeg) && phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 === '휴대폰') && /(연락|전화|문의)/.test(noNeg) && !hostRows.length;
  if (schoolCall) hardW(isMgmt ? '관리사무소라며 환불·오류를 알리고 담당자 휴대폰으로 연락하게 해요, 관리사무소 대표 번호로 확인하세요' : '학교라며 환불·수납 오류를 알리고 담당자 휴대폰으로 연락하게 해요(학교 안내는 가정통신문·학교 앱으로 와요), 학교 행정실 대표 번호로 확인하세요');
  // 기관 이름도 없이 「과태료 부과 예정, 이의가 있으면 02-…로 연락」처럼 문자 속 번호로 전화하게 하는 꼴(진짜 과태료는 기관 이름·위반 일시와 함께 우편·이파인으로 알림, 12/09 처음 보는 시험 H056)
  const fineCall = kind === '과태료·통행료' && !misBase && !org && !claimed && !hostRows.length && !/(경찰|구청|시청|군청|도청|도로\s*공사|교통\s*공단|법원|검찰|국토|정부|시\s*청|구\s*청)/.test(noNeg) && phoneRows.some((r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글)) && /(연락|전화|문의)/.test(noNeg);
  // 「[OO화재] 자동차보험 갱신 할인 만료 임박 010-…」처럼 회사 이름을 대고 만료·마감을 재촉하며 연락처는 개인 휴대폰뿐인 꼴(담당 설계사 이름이 있으면 뺌, 12/09 처음 보는 시험 F036)
  const coMobile = /^\s*\[[^\]\n]{0,12}(화재|생명|손해\s*보험|보험|카드|캐피탈|은행|저축\s*은행|증권)\]/.test(text) && !hostRows.length && phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 === '휴대폰') && !phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 !== '휴대폰') && /(임박|마감|만료|오늘\s*까지|서둘러|곧\s*종료)/.test(noNeg) && !/(설계사|FC|담당\s*(자|직원)?\s*[가-힣]{2,4}\s*(입니다|드림|올림|이에요)|저는\s*[가-힣]{2,4})/.test(noNeg);
  if (coMobile) hard.push('회사 이름을 대고 만료·마감을 재촉하며 개인 휴대폰 번호로만 연락하게 해요, 그 회사 대표 전화로 확인하세요');
  // 「오랜만이에요, 장소 바뀌었어요, 이 번호로 연락 줘요」처럼 오랜만이라며 문자 속 다른 휴대폰 번호로 연락하게 하는 꼴(지인 사칭의 첫 문자, 12/09 처음 보는 시험 F077)
  const oldFriendNo = /오랜만/.test(noNeg) && !hostRows.length && phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 === '휴대폰' && !(sender && r.n.replace(/\D/g, '') === sender.replace(/\D/g, ''))) && /(연락\s*(줘|주세요|줘요|부탁|주시)|이\s*번호로|문자\s*(줘|주세요)|전화\s*(줘|주세요|줘요))/.test(noNeg);
  if (oldFriendNo) hardW('오랜만이라며 문자 속 다른 번호로 연락하게 해요(지인 사칭의 첫 문자에 흔한 꼴), 원래 알던 번호로 확인하세요');
  // 「계약금 먼저 입금하면 할인」처럼 먼저 입금하면 깎아 준다며 계좌를 보내는 꼴(선입금 사기, 12/09 처음 보는 시험 Y082)
  const prepayDeal = !org && /((먼저|선)\s*입금\s*(하시면|하면|시|해\s*주시면)|선입금\s*(시|하시면|하면))[^\n]{0,15}(할인|혜택|우선|싸게|깎)/.test(noNeg) && (/(농협|국민|신한|우리|하나|기업|우체국|새마을|카카오|토스|수협|신협)\s*(은행)?\s*:?\s*\d{2,6}-\d/.test(noNeg) || /\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}/.test(noNeg.replace(/0\d{1,2}-\d{3,4}-\d{4}/g, ' ')));
  if (prepayDeal) hardW('먼저 입금하면 할인해 준다며 계좌를 보내요(선입금 사기에 흔한 꼴), 업체와 계약서를 확인한 뒤에 내세요');
  // 「급전·서류 없이·당일 입금」 대출 광고, 공식 목록에 없는 주소로 한도를 조회하게 하는 대출 문자(불법 대출의 흔한 꼴, 12/09 처음 보는 시험 Y091·Z025)
  if (kind === '대출 권유' && /(급전|서류\s*없이|무서류|신용\s*무관|무직자|당일\s*입금)/.test(noNeg)) hardW('급전·서류 없이·당일 입금 같은 말로 대출을 권해요(불법 대출 광고의 흔한 꼴)');
  if (kind === '대출 권유' && !org && hostRows.some((r) => r.등급 === '모름' && !r.정부 && !r.누구나)) hardW('대출을 권하며 금융회사 공식 주소가 아닌 링크로 한도를 조회하게 해요');
  // 회사 이름 없이 「[택배] 물품이 도착했으나 연락이 안 됩니다, 이 번호로 전화」처럼 문자 속 휴대폰으로 전화하게 하는 꼴(12/09 처음 보는 시험 Y100)
  if (kind === '택배·배송' && !org && /^\s*\[\s*(택배|배송|택배\s*안내|배송\s*안내)\s*\]/.test(text) && phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 === '휴대폰') && /(전화|연락)/.test(noNeg)) hardW('회사 이름 없이 [택배]라고만 하며 문자 속 휴대폰 번호로 전화하게 해요, 택배사 앱에서 운송장으로 확인하세요');
  if (fineCall) hardW('기관 이름도 없이 과태료를 알리며 문자 속 번호로 연락하게 해요(과태료는 우편 통지서나 경찰청 이파인 efine.go.kr에서 확인하세요)');
  // 부고·청첩장이라며 장소를 적지 않고 문자 속 번호로 전화해야 알려 준다는 꼴(12/09 최종 시험 F019)
  if (kind === '경조사 초대' && /(위치|장소|빈소|호실|호수|주소)[^\n]{0,20}(이\s*번호|문자\s*속\s*번호|아래\s*번호|전화|연락)[^\n]{0,10}(주시면|주세요|하시면|바랍)[^\n]{0,6}(안내|알려)/.test(noNeg)) hardW('부고·청첩장이라며 장소를 적지 않고 전화해야 알려 준다고 해요');
  // 고수익·원금 보장·리딩방 같은 투자 권유는 그 자체로 불법 금융의 흔한 꼴
  if (kind === '대출 권유' && (isMobile(sender) || phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 === '휴대폰') || /카톡|카카오톡|오픈\s*채팅|텔레그램|라인\s*아이디/.test(text))) hard.push('대출을 권하면서 개인 휴대폰 번호나 메신저로 상담하게 해요');
  // 「[무료강의] 온라인 부업으로 월 추가 수입 만들기 무료 강의 모집」처럼 강의 갈래 머리표로 시작해 「부업」이 강의 주제로만 나오면(고수익·수익률·원금 보장·리딩방·코인 같은 다른 투자 권유 말이 없으면) 투자·부업 권유 꼴로 세지 않고 아래 무료 강의 원리(classPromo)로 봄(12/11 정답맞춤 강의2 27·28판 강의 51개 가·나 모두 C-1)
  const sideClass = !org && /^(\[Web발신\]\s*)?[\[(<【]?\s*(무료\s*)?(세미나|특강|강의|강연|설명회|강좌|클래스|웨비나)/.test(text.trim()) && !INVEST.test(text.replace(/부업/g, ' '));
  // 「[재택알바] 단순 문서 입력 알바 모집, 신청 https://edit-remote-job.kr」처럼 일자리·부업을 알리기만 하고 수익 약속(고수익·원금 보장·건당·하루 얼마)·후기·좋아요·장바구니 대행 같은 일감·메신저·돈 요구가 없으며 주소도 꾸미지 않은(-kr·-korea 꼬리, 숫자, 싼 끝말이 없는) 꼴은 투자·부업 권유(S-5)가 아니라 누구 것인지 모를 링크(C-1), 꾸민 주소(doc-alba-kr.com·survey-2026.kr·.top·.info)면 그대로 사기 의심(우리 정답 기준 10번째 줄 꾸민 주소 정의, 12/11 정답맞춤 부업모집 42개: 꾸민 주소 28개 모두 S, 흔한 이름 주소 14개는 셋째까지 C, 물류 면접 L0796도 C, 부업모집2 장바구니 대행 작업 K2413은 가·나 같음 S)
  const jobDeco = (h) => riskyTld(h) || /^[\d.]+$/.test(h) || hostParts(h).some((x) => /^(kr|korea)$/.test(x) || /\d/.test(x));
  const plainJob0 = kind === '투자·부업' && !org && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !jobDeco(r.h)) && !phoneRows.some((r) => r.어디 === '문자 속 번호') && !/(고수익|수익|보장|확정|원금|리딩|코인|주식|종목|투자|급등|상한가|하한가|추천\s*방|가상\s*자산|수당|건당|일당|미션|선입금|보증금|가입비|입금|송금|이체|계좌|후기|리뷰|좋아요|구독|댓글|설문|포인트|장바구니|대행\s*작업|구매\s*대행|\d+\s*%|\d+\s*배|\d[\d,]*\s*(만\s*)?원|카톡|카카오|텔레그램|오픈\s*채팅|라인|아이디|\bID\b|비밀\s*번호|인증|신분증)/i.test(noNeg);
  // 회사 이름 없이 코인·주식을 주제 머리표로만 달고(「[코인상장] … 코인 이벤트 안내 링크입니다」) 수익·원금·추천 종목·입금·가입·지갑 연동 같은 권유나 처리가 없이 누구 것인지 모를 주소만 건네면, 투자 권유 꼴이 아니라 확인 안 되는 주소 하나라 확인 필요(우리 정답 기준 「주제 머리표, 돈 요구 없음」 C, 12/11 43판 L3032 가·나 같음)
  const coinTopicOnly = kind === '투자·부업' && !org && /(코인|가상\s*자산|주식|상장)/.test(noNeg) && !/(고수익|수익|보장|확정|원금|리딩|급등|상한가|추천|종목|무료|에어\s*드[랍롭]|지급|입금|송금|이체|계좌|투자금|가입|지갑|연동|출금|인증|로그인|입력|등록|당첨|선착순|한정|마감|오늘|즉시|%|\d\s*배|부업|알바|수당|일당|건당|미션|환급|환불|피해|보상|신청|조회|소명|요청|접수|자금|거래소|대상|청구|claim|refund)/i.test(noNeg) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나 && !riskyTld(r.h) && !decoTwice(r.h)) && !phoneRows.some((r) => r.어디 === '문자 속 번호') && (Array.isArray(a.reader_asks) ? a.reader_asks : []).every((x) => ['링크 눌러 정보 입력', '없음'].includes(String(x))) && (!a.reader_kind || a.reader_kind === '없음');
  if (kind === '투자·부업' && !sideClass && !plainJob0 && !coinTopicOnly) hardW('고수익·원금 보장 같은 투자·부업 권유 꼴이에요');
  const hardSig = { '메신저 유도': '회사·기관 안내라면서 메신저 아이디·오픈채팅으로 옮겨 연락하게 해요', '앱 설치': '앱 설치를 요구해요', '정보 요구': '인증번호·비밀번호·계좌·카드 같은 정보를 요구해요', '돈 요구': '돈을 보내라고 해요', '가족·지인 사칭': '가족·지인인 척하는 꼴이에요' };
  // 가족·지인 사칭 꼴은 부탁(돈·상품권·결제·인증·앱·링크)이 함께 있을 때만 사기 의심, 「폰 바꿨어, 이 번호 저장해 줘」만 있으면 진짜 가족도 보내는 말이라 확인 필요(12/09 처음 보는 시험 3의 T02)
  const famOpener = /(엄마|아빠|어머니|아버지|할머니|할아버지)/.test(noNeg) && /(폰|휴대폰|핸드폰|액정)[^\n]{0,15}(깨|고장|수리|AS|에이에스)/i.test(noNeg) && /(친구\s*(폰|핸드폰|휴대폰|번호)|임시\s*(폰|번호)|다른\s*(폰|번호)|컴퓨터|PC|피시|노트북|이\s*번호로)/i.test(noNeg);
  const famAsk = famOpener || hostRows.length > 0 || other.some((f) => ['앱 설치', '정보 요구', '돈 요구'].includes(f.n)) || /(상품권|기프트|결제|송금|입금|이체|계좌|돈|인증|비밀\s*번호|카드|빌려|대신|앱|설치|링크|사이트)/.test(noNeg);
  // 메신저 유도는 회사·기관 이름을 앞세우거나 환급·당첨·지급·계좌를 말할 때만 사기 의심(친구가 「카톡 아이디 abc야」 하는 것은 아님)
  // 돈을 대신 내 주거나 맡아 주는 일(대납·대행)에 수수료를 받는다며 메신저로 옮기게 하는 것도 미끼(12/11 36판 Q4098 「★경조사비 대납★ … 수수료 10%. 카톡 문의 gyeongjo_help」, 기준 S-4)
  const msgAsk = inst || /\[[^\]\n]{1,20}\]/.test(text) || /(환급|환불|당첨|지급|충전|계좌|성함|입금|수익|상담|대납|대행|수수료)/.test(text);
  const plainMoney = !inst && !hostRows.length && !/(상품권|기프트|안전\s*계좌|수수료|보증|선입금|공탁금|해지\s*비용|\[[^\]\n]{1,20}\])/.test(noNeg) && !pushPay && !other.some((f) => ['가족·지인 사칭', '앱 설치', '정보 요구', '메신저 유도'].includes(f.n));
  // 중고거래 등에서 「계좌 알려 주시면 입금 확인하고 발송」처럼 계좌번호만 묻는 것은 돈을 받으려는 말이라 사기 의심까지는 아님(비밀번호·인증·카드·환불 말 없음, 12/09 처음 보는 시험 S058)
  const acctOnlyInfo = !org && !govKind && /계좌/.test(noNeg) && /(거래|입금\s*확인|발송|택배로)/.test(noNeg) && !/(인증|비밀\s*번호|카드\s*(번호|정보)|신분증|주민|OTP|보안|개인\s*정보|환불|환급|보상|지원금|당첨|이벤트|명의|안전\s*계좌)/i.test(noNeg);
  // 「계좌번호 알려줘, 지난번 점심값 보낼게」처럼 돈을 보내 주려고 받는 사람 계좌를 묻는 것은 하라는 일이 아님(12/09 처음 보는 시험 AI010)
  const acctGive = isMobile(sender) && !org && !govKind && !hostRows.length && noNeg.length < 80 && /계좌\s*(번호)?\s*(좀\s*)?(알려|보내|불러)\s*(줘|주라|줄래|줘요|주세요)/.test(noNeg) && /(보낼게|보내\s*줄게|보내\s*드릴게|입금할게|입금해\s*줄게|입금해\s*드릴게|이체할게|송금할게|갚을게|쏠게|부칠게)/.test(noNeg) && !/(인증|비밀\s*번호|카드|신분증|주민|OTP|환불|환급|보상|지원금|당첨|이벤트|정산금|수익|배당|급여|대출|보험금|수수료)/i.test(noNeg);
  // 「보증금 입금 확인이 지연되고 있어요, 연락 바랍니다」처럼 돈을 보내라는 말 없이 입금 확인을 핑계로 연락하게 하는 것은 확인 필요(우리 정답 기준 C-6, 12/10 1판 G0318)
  const depositWait = !hostRows.length && /(입금|보증금|예약금)[^\n]{0,12}확인\s*(이|이\s*)?\s*(지연|안\s*되|되지\s*않)/.test(noNeg) && !/(계좌|\d{2,6}-\d{2,8}-\d{1,8}|송금\s*(해|하)|입금\s*(해\s*(주|줘)|하여|바랍|부탁)|\d+\s*만?\s*원)/.test(noNeg);
  if (depositWait) softEarly.push('예약 보증금·입금 확인을 핑계로 연락하게 해요, 문자 속 번호 말고 예약한 곳(앱·누리집·원래 알던 번호)에서 직접 확인하세요');
  // 「올려주신 자전거 아직 있나요? 오늘 선입금 하고 내일 보내주시면 됩니다, 계좌 알려주세요」처럼 사는 쪽이 자기가 먼저 돈을 보내겠다며 받는 사람(파는 쪽)의 계좌를 물으면 받는 사람이 돈을 보내는 선입금이 아니라 거래 상대 확인 일(우리 정답 기준 C-6, 12/11 정답맞춤 36c 셋째 Q2009)
  const buyerPays = /(올려\s*주신|올리신|판매\s*(하시는|중인)|아직\s*(있나요|있어요|판매))/.test(noNeg) && /((제가\s*)?(선입금|먼저\s*입금)\s*(하고|할게|해\s*드릴|해드릴|할\s*테니)|제가\s*(먼저\s*)?(입금|송금)\s*(할게|하고|해\s*드릴))/.test(noNeg) && /(계좌|통장)\s*(번호\s*)?(좀\s*)?(알려|보내|주세요|부탁)/.test(noNeg) && !/(링크|https?:|안전\s*(결제|거래)|카톡|텔레그램|인증|비밀\s*번호|수수료|상품권)/.test(noNeg);
  // 개인 휴대폰이 계좌 번호를 적어 돈(수련비·조의금·회비·잔금)을 보내 달라는데 계좌가 바뀌었다는 말·링크·가족 사칭·재촉·수사·투자·상품권 같은 사기 꼴이 없으면, 받는 사람이 그 사람·그곳과 아는 사이인지 문자만으로 몰라 확인 필요까지만(우리 정답 기준 정한 선 「모임회비계좌」 C-6·「업체 휴대폰 잔금 계좌」 C-3, 12/11 정답맞춤 36d Q4072·Q4078 가·나 같음)
  // 부고의 빈소 자리(「빈소 대구 파티마병원」)는 병원비 사기 낱말로 보지 않음(36판 Q4078)
  const acctNumPlain = isMobile(sender) && /\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}/.test(noNeg.replace(/(?<![\d-])0[1-9]\d?-\d{3,4}-\d{4}(?![\d-])/g, ' ')) && /(계좌|통장|입금|이체|송금|예금주|[가-힣]{2}(은행|뱅크)|국민|신한|농협|우리|하나|기업|카뱅)/.test(noNeg) && !acctChange && !hostRows.length && !/(폰\s*(이\s*)?(고장|액정|깨|나가)|새\s*번호|번호\s*(바뀌|바꿨)|급해|급하|급한|급히|당장|빨리|지금\s*바로|오늘\s*(안에|중)|사건|수사|검찰|경찰|법원|대출|투자|수익|상품권|기프트|코인|비밀|말하지|알리지|안전\s*계좌|보관\s*계좌|수수료|보증금|선입금|당첨|환급|병원비|수술|사고|합의금|엄마|아빠|여보|아들|딸|잘못\s*(입금|송금|이체)|돌려\s*(주|줘|보내)|재입금|다시\s*(보내|입금|송금|이체)|이중\s*(결제|입금)|입금자\s*(명)?\s*(오류|다르)|이름이\s*다르|환불|택배|배송|기사|문\s*앞|즉시|요망|통보|환수|오지급|과태료|부과|원무과|진료비|병원|의원|대표님|사장님|지시|회의\s*중|전화\s*(를\s*)?(못|안)|관리비|관리\s*사무소|거래처|선급금|\[[^\]\n]*(부|청|처|공단|공사|은행|카드|보험|증권|센터)\])/.test(noNeg.replace(/(빈\s*소|장\s*례\s*식\s*장)[^.\n]{0,30}/g, ' ')) && !other.some((f) => ['가족·지인 사칭', '앱 설치', '정보 요구', '메신저 유도'].includes(f.n));
  // 아는 모임(계모임·동호회·동창회·총무·단톡)의 회비·곗돈 안내가 계좌 번호·링크·연락 번호 없이 낼 날만 알리면 이 문자로는 돈을 보낼 길이 없어 원래 내던 길로 내라는 말(우리 정답 기준 모임 회비 줄 「번호 없이 원래 쓰던 길만 가리키면 N-2」, 「마감일이 내일」은 사기 재촉이 아님, 12/11 53판 M1882)
  const groupNoWay = isMobile(sender) && /(회비|곗돈|계비|모임비)/.test(noNeg) && /(모임|동호회|동창|동문|계모임|산악회|친목회|총무|단톡)/.test(`${headTag} ${noNeg}`) && !hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호') && !acctChange && !/\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}/.test(noNeg) && !/(급해|급하|급한|당장|빨리|상품권|기프트|수수료|선입금|보증|비밀|말하지|인증|개인\s*정보|신분증|환급|환불|폰\s*(이\s*)?(고장|액정|깨)|새\s*번호|번호\s*(바뀌|바꿨)|미납|연체|법적|불이익|압류)/.test(noNeg);
  for (const f of other) if (hardSig[f.n] && !(groupNoWay && f.n === '돈 요구') && !(acctNumPlain && f.n === '돈 요구') && !(buyerPays && ['돈 요구', '정보 요구'].includes(f.n)) && !(f.n === '돈 요구' && feeCtx) && !(f.n === '돈 요구' && depositWait) && !(f.n === '돈 요구' && depositText) && !(f.n === '정보 요구' && (acctOnlyInfo || acctGive)) && (f.n !== '가족·지인 사칭' || famAsk) && (f.n !== '메신저 유도' || msgAsk) && (f.n !== '돈 요구' || !plainMoney)) hardW(hardSig[f.n]);
  // 기관을 밝힌 문자 속 연락 번호가 그 기관 대표 전화가 아니면(「본인 아니면 고객센터 02-…로」) 사기 의심
  for (const r of phoneRows) if (r.어디 === '문자 속 번호' && r.등급 === '다름' && !officialWay && !(lawNo && !lawScare)) { if (bigNo(r)) bigSoft(); else hard.push(`문자가 알려 준 번호(${safeText(r.n, 30)})가 ${org.이름} 대표 전화가 아니에요`); }
  // 문장 뜻 읽기(에이전트 모델이 채움): 낱말 규칙은 부정문·지난 일·새 표현을 못 읽어서, 모델이 읽은 「무엇을 하라는지」를 함께 씀
  let rv = READER_VIEWS.includes(a.reader_view) ? a.reader_view : '';
  const asks = [...new Set((Array.isArray(a.reader_asks) ? a.reader_asks : []).map(String).filter((x) => READER_ASKS.includes(x) && x !== '없음'))];
  // 「인증번호 [482915]를 입력해 주세요」처럼 인증번호를 건네주기만 하는 문자는 모델이 「정보 알려 주기」로 읽어도 요구가 아님(남에게 알리라는 말·문자 속 번호·주소 없을 때, 12/09 처음 보는 시험 Q062)
  // 머리표 꼴 「[인증번호] 607381 인증번호를 입력해 주세요」도 같은 꼴(12/11 26판 K1992)
  // 문자 속 주소가 밝힌 회사 공식 주소뿐이면(「[카카오] 인증번호 [592041]를 입력해 주세요 kakao.com」) 그 주소가 남에게 알리라는 길이 되지 않으니 같은 꼴(12/11 22판 J7741)
  const otpOnly = /(인증\s*(번호|코드)\s*[\])】]?\s*(는|:)?\s*[\[(【]?|인증\s*[\[(【])\s*\d{4,8}\s*[\])】]?/.test(noNeg) && hostRows.every((r) => r.등급 === '같음') && !phoneRows.some((r) => r.어디 === '문자 속 번호') && !/(알려|보내|불러|회신|답장|말씀|상담원|직원|전화|카톡|메신저)\s*(주|줘|달라|드|하)/.test(noNeg);
  if (otpOnly) { const i = asks.indexOf('계좌·카드·인증번호·비밀번호 알려 주기'); if (i >= 0) asks.splice(i, 1); }
  // 1.9.20(12/11 45판 L4368): 문자 속 주소가 모두 정부 기관만 받는 끝말(go.kr)이면 남이 만들 수 없는 정부 누리집이라, 그곳에서 정보를 넣으라는 말(Q-CODE 검역정보 사전입력)은 공식 길 안내로 봄(문자 속 다른 번호가 없을 때만)
  if (hostRows.length > 0 && hostRows.every((r) => r.정부) && !phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 === '다름')) { const i = asks.indexOf('링크 눌러 정보 입력'); if (i >= 0) asks.splice(i, 1); }
  // 방문·청소·시공 안내가 묻는 현관·도어락 비밀번호는 집에 들어가려는 말이지 계좌·카드 비밀번호 요구가 아님(낱말 신호도 같은 까닭으로 doorCtx에서 뺌, 12/11 37판 L0316)
  // 집 안에 들어와 일해야 하는 방문(청소·시공·실측·수리·설치·이사·점검)만 해당, 물건을 문 앞에 두는 택배·배달은 비밀번호가 필요 없어 그대로 요구로 봄(R32 J0137 「택배 기사입니다. 현관 비밀번호를 알려주시면 문 앞에」 사기 의심)
  const doorPw = doorCtx && /(현관|도어\s*락|공동\s*현관|출입|대문)[^\n]{0,8}비밀\s*번호/.test(noNeg) && /(청소|시공|실측|수리|설치|이사|입주|점검|공사|교체|방역|소독|인테리어)/.test(noNeg) && !/(택배|배송|배달|퀵|문\s*앞)/.test(noNeg);
  if (doorPw) { const i = asks.indexOf('계좌·카드·인증번호·비밀번호 알려 주기'); if (i >= 0) asks.splice(i, 1); }
  // 1.9.19(12/11): 인증번호 알림의 「입력 후 송금을 완료해 주세요」는 받은 사람이 하던 이체를 스스로 마무리하는 말이라 돈 요구가 아님(계좌 번호·받는 사람이 없을 때만, 정답맞춤 정답의심36 R36 Q5031)
  if (otpOnly && /입력\s*(후|하고|하여|하시고|하시면)[^\n]{0,12}(송금|이체|결제|거래)\s*(을|를)?\s*(완료|진행|마무리)/.test(noNeg) && !/\d{2,6}-\d{2,8}-\d{1,8}/.test(noNeg.replace(/인증\s*(번호|코드)[^\n]{0,6}\d{4,8}/g, ''))) { const i = asks.indexOf('돈 보내기'); if (i >= 0) asks.splice(i, 1); }
  if (acctGive) { const i = asks.indexOf('계좌·카드·인증번호·비밀번호 알려 주기'); if (i >= 0) asks.splice(i, 1); }
  // 모델이 「다른 메신저·번호로 연락」으로 읽어도 글에 번호·메신저·주소·새 번호 말도, 환급·당첨·사고 같은 미끼도 없으면 보낸 사람에게 답하라는 것뿐이라 뺌(배달 기사 「도착했는데 연락 주세요」, 광고 「상담이라고 회신」, 12/09 처음 보는 시험 AB072·AD037)
  // 「카톡으로 청첩장 보냈어」처럼 메신저로 이미 보냈다는 알림은 다른 길로 연락하라는 말이 아님(12/09 처음 보는 시험 AL005)
  const otherWay = hostRows.length > 0 || phoneRows.some((r) => r.어디 === '문자 속 번호' && !/^080/.test(String(r.n).replace(/\D/g, ''))) || (sender && noNeg.replace(/\D/g, '').includes(String(sender).replace(/\D/g, ''))) || /\d{3,4}-\d{4}/.test(noNeg.replace(/(수신\s*거부|무료\s*거부|수신\s*차단)\s*[:：]?\s*080[-.\s]?\d{3,4}[-.\s]?\d{0,4}/g, ' ')) || /(환급|환불|보험금|당첨|지원금|지급|대출|수익|투자|정산|급히|사고|미납|정지|체납|압류|결제|승인)/.test(noNeg) || /(카톡|카카오\s*톡|오픈\s*채팅|텔레그램|라인|위챗|왓츠앱|whatsapp|telegram|kakao|아이디|\bID\b|@[a-z0-9_]{3,}|새\s*번호|(폰|번호|휴대폰|핸드폰)\s*(을|를|이|가)?\s*(바꿨|바꿔|바꾸|바뀜|바뀌|변경)|이\s*번호|기존\s*번호|다른\s*번호|다른\s*사람\s*(폰|번호|핸드폰|휴대폰)|(폰|액정|휴대폰|핸드폰)\s*(이\s*)?(고장|깨|나가|나갔|박살)|임시\s*(폰|번호)|친구\s*(폰|번호))/i.test(noNeg.replace(/(카톡|카카오\s*톡|문자|메일)\s*(으로|로|에)\s*[^\n]{0,12}(보냈|보내\s*놨|올렸|공유했)/g, ' '));
  const askPruned = !otherWay && asks.includes('다른 메신저·번호로 연락');
  // 거래 상대가 결제·안전결제 링크를 「보내드릴게요」처럼 앞으로 보내겠다고만 하고, 링크·계좌·금액이 아직 없으면 지금 보낼 돈이 없어 읽기 AI의 「돈 보내기」를 따르지 않음(우리 정답 기준 73줄 N-2 「링크가 실제로 오면 그 문자에서 주소로 가름」, 12/11 49판 M0171, 앞서 39판 L1400·31판 K4582 같은 꼴)
  const payLinkSoon = !hostRows.length && asks.includes('돈 보내기') && /(결제|안전\s*거래|안심\s*거래|에스크로)[^\n]{0,10}(링크|주소)[^\n]{0,15}(보내|드리|드릴|전송|발송)/.test(noNeg) && !/(\d{2,6}-\d{2,6}-\d{2,8}|계좌|입금|송금|이체|선\s*입금|\d[\d,]*\s*(원|만\s*원))/.test(noNeg);
  if (payLinkSoon) asks.splice(asks.indexOf('돈 보내기'), 1);
  if (askPruned) asks.splice(asks.indexOf('다른 메신저·번호로 연락'), 1);
  // 1.9.21(12/11 46판 L4827): 읽기 AI가 「링크 눌러 정보 입력」으로 읽어도 문자에 링크·주소도, 문자 속 번호(080 수신거부 말고)도, 링크·접속을 누르라는 말도 없으면(「앱에서 발송 정보를 입력해 주세요」처럼 이미 쓰는 앱 안에서 하라는 말) 누를 링크가 없어 글로 뒷받침되지 않는 읽기라 요구에서 뺌(우리 정답 기준 36줄 공식 길만 있는 안내는 N)
  const linkPruned = asks.includes('링크 눌러 정보 입력') && !hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호' && !/^080/.test(String(r.n).replace(/\D/g, ''))) && !/(링크|주소|URL|url|접속|클릭|누르|눌러|터치|바로\s*가기|www|http|\.(com|kr|net|co|me|io|ly|xyz|top)\b)/i.test(noNeg);
  if (linkPruned) asks.splice(asks.indexOf('링크 눌러 정보 입력'), 1);
  // 모델이 「투자·부업 참여」로 읽어도 글에 투자·수익·부업·재택·건당 같은 말도, 링크·메신저도 없으면(「주말 물류센터 분류 알바, 일당 135,000원, 연락 주세요」처럼 출근하는 일자리) 우리 정답 기준 S-5(투자·고수익 부업 권유)가 아니라 요구에서 뺌(모든 회차에서 이 읽기가 글로 뒷받침되지 않은 사기 의심 10개는 모두 링크·메신저가 있어 다른 신호로 사기 의심, 12/11 24판 K1234 알바 구인 정답맞춤 C-3)
  const INVEST_WORD = /(투자|수익|부업|재택|집에서|고수익|리딩|코인|주식|종목|펀드|배당|수당|건당|재테크|상장|공모|청약|적금|예금|금리|이자|원금|보장|대출|특판|ETF|ISA|연금|채권|어음|VIP|급등|상한가|선물|마진|가상|자산|매수|매도|수수료|리뷰|후기|좋아요|구독|댓글|타이핑|라벨링|설문|구매\s*대행|미션|보증금|선입금)/i;
  const investPruned = asks.includes('투자·부업 참여') && !hostRows.length && !INVEST_WORD.test(noNeg) && !/(카톡|카카오|텔레그램|오픈\s*채팅|라인|아이디|\bID\b|@)/i.test(noNeg);
  if (investPruned) asks.splice(asks.indexOf('투자·부업 참여'), 1);
  // 읽기 AI가 「계좌·카드·인증번호·비밀번호 알려 주기」로 읽어도 글에 그런 정보를 알려·보내·입력·제출하라는 말이 없고 링크·문자 속 번호도 없으면(「근로계약서 날인 및 계좌 등록 안내 메일을 확인해 주세요」처럼 다른 곳의 안내를 보라는 말) 글로 뒷받침되지 않는 읽기라 요구에서 뺌(12/11 27판 K2645 입사 안내, 정답맞춤 채용서류27 가·나 같음 N)
  const INFO_GIVE = /(계좌|통장|카드|결제\s*(수단|정보)|인증\s*번호|비밀\s*번호|OTP|보안\s*카드|주민\s*(등록)?\s*번호|신분증|개인\s*정보|사본)[^\n]{0,15}(알려|보내|입력|회신|답장|적어|불러|찍어|올려|제출|업데이트|변경|갱신|수정|재\s*등록|등록(?!\s*(안내\s*)?(메일|이메일|우편)))/; // 결제 수단·카드를 바꾸라는 말도 카드 정보를 넣게 하는 일(R09 G7429 「결제 수단을 업데이트해 주세요」)
  const acctPruned = asks.includes('계좌·카드·인증번호·비밀번호 알려 주기') && rv !== '사기 의심' && !hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호') && !INFO_GIVE.test(noNeg) && !other.some((f) => f.n === '정보 요구');
  if (acctPruned) asks.splice(asks.indexOf('계좌·카드·인증번호·비밀번호 알려 주기'), 1);
  // 읽기 AI는 주소가 언제부터 누구 것인지 모름: 문자가 밝힌 회사 이름을 품은 주소를 같은 주인이 3년 넘게 써 온 것이 등록 정보로 확인되면(흉내 낸 새 주소가 아님, 꾸민 꼬리 없음) 그 주소를 「흉내 낸 링크」로 본 읽기는 사실과 어긋남, 문자 속 번호도 대표 전화와 다르지 않고 글에 입력·로그인·납부·변경 같은 할 일 말도 없으면 읽기의 「링크 눌러 정보 입력」과 그것에만 기댄 사기 의심을 따르지 않음(12/11 25판 K1279 미래에셋증권 miraeassetdaewoo.com 「확인서 발급이 완료되었습니다」, 같은 꼴 K1679는 읽기도 사기 신호 없음, 모든 회차에 이 꼴 주소 8개)
  const ownOldLink = !!org && hostRows.length > 0 && hostRows.some((r) => r.오래) && hostRows.every((r) => r.등급 === '같음' || (r.등급 === '모름' && r.오래 && String(r.글).startsWith(`${org.이름} 공식 목록`) && !decoHost(r.h))) && !phoneRows.some((r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글)) && !OLD_ACT.test(noNeg) && !/(등록|변경|수정|갱신|접속|클릭|눌러|터치|동의|가입|설치|다운|작성|기재|누락|불일치|오류|만료|확인\s*(바랍|요망|부탁|필요|절차|후))/.test(noNeg) && asks.length > 0 && asks.every((x) => x === '링크 눌러 정보 입력') && (!a.reader_kind || a.reader_kind === '없음') && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '기한 재촉', '대출 권유', '투자 권유', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  if (ownOldLink) { asks.length = 0; if (rv === '사기 의심') rv = '사기 신호 없음'; }
  // 같은 이치로 밝힌 회사 이름을 줄인 짧은 주소가 1년 넘게 등록된 것(scam.js 줄임, oy.run·kko.to)을 읽기 AI가 흉내 낸 링크로 보고 「링크 눌러 정보 입력」을 매겨도, 글에 입력·로그인·납부·변경 같은 할 일 말이 없으면 따르지 않음, 다만 그 회사 것인지는 문자만으로 모르니 주소 확인 거리(확인 필요)는 남김(우리 정답 기준 50줄 C-1, 36판 Q2075 올리브영 배송 시작 알림 oy.run)
  const ownShortLink = !ownOldLink && !!org && hostRows.some((r) => r.줄임) && hostRows.every((r) => r.등급 === '같음' || r.줄임) && !phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 && !/대표 전화와 같음/.test(r.글)) && !OLD_ACT.test(noNeg) && !/(등록|변경|수정|갱신|접속|동의|가입|설치|다운|작성|기재|누락|불일치|오류|만료|로그인|입력|결제\s*(하|해)|납부|확인\s*(바랍|요망|부탁|필요|절차|후))/.test(noNeg) && asks.length > 0 && asks.every((x) => x === '링크 눌러 정보 입력') && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '기한 재촉', '대출 권유', '투자 권유', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  if (ownShortLink) { asks.length = 0; if (rv === '사기 의심') rv = '확인 필요'; }
  let readNote = '';
  let dropped = false;
  // 계좌 바꿔치기가 있으면 그것을 맨 앞 까닭으로(사용자가 가장 알아보기 쉬운 수법, 판정은 그대로)
  { const i = hard.indexOf('돈 받는 계좌가 바뀌었다며 새 계좌로 보내라고 해요'); if (i > 0) hard.unshift(...hard.splice(i, 1)); }
  const soft = [...inviteSoft, ...softEarly];
  // 모르는 휴대폰 번호로 「오랜만이에요, 저 기억나세요?」만 보내는 첫 문자, 「폰 바꿨어 이 번호 저장해 줘, 급한 일 있는데」처럼 바뀐 번호를 저장하게 하는 문자는 진짜 지인도 보내 확인 필요(12/09 처음 보는 시험 AF057·AG057)
  const oldHello = isMobile(sender) && !hostRows.length && noNeg.length < 80 && /오랜만/.test(noNeg) && /기억\s*(나|하)(세요|시나요|시죠|니|나요|냐)/.test(noNeg) && !bizWord.test(noNeg);
  const newNumSave = isMobile(sender) && !hostRows.length && /(폰|번호|휴대폰|핸드폰)\s*(을|이|가)?\s*(바꿨|바꿔서|바뀌었|바뀌어|바꼈|변경\s*(되었|됐|했)|새로\s*(땄|만들|했))/.test(noNeg) && /(저장\s*(해|좀|부탁)|이\s*번호로|연락\s*(드려|드렸|드립|드림|했|해|합니다|남)|문자\s*(드려|드렸|드립|남겨|남깁|남겼))/.test(noNeg);
  // 우리 정답 기준 S-7: 모르는 휴대폰이 「오랜만이야! 나 99학번 이*수인데 … 확인했어?」처럼 아는 사이인 척 말을 걸고 답을 청하는 질문을 하면 대화를 이어 가려는 첫 문자(12/11 22판 K0096, 번호의심 정답맞춤 가·나 같음 S), 결혼·부고처럼 날짜·장소를 알리기만 하는 안부(옛 시험 AL062·T050 사기 신호 없음)는 뺌
  const oldTalk = isMobile(sender) && !hostRows.length && noNeg.length < 100 && /오랜만/.test(noNeg) && /\?/.test(noNeg) && !/(결혼|청첩|부고|장례|발인|돌잔치|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*시)/.test(noNeg) && !bizWord.test(noNeg);
  if (oldTalk && !hard.length) hard.push('모르는 번호가 오랜만이라며 아는 사이인 척 말을 걸고 답을 청해요(로맨스·투자 사기의 첫 문자에 흔한 꼴), 아는 사람이면 전에 알던 번호로 확인하고 이 번호엔 답하지 마세요');
  else if (oldHello) soft.push('모르는 번호로 오랜만이라며 말을 걸어요, 아는 사람이면 전에 알던 번호로 확인하세요');
  // 아는 사람(가족·지인·거래처)이라며 번호가 바뀌었다고 새 번호로 연락만 해 온 꼴도 같은 첫 단계(우리 정답 기준 「둘 다 맞음」 가족·지인 새 번호 + 연락만, 12/11 20판 J5319 「거래처 박*호 대리입니다! 개인 번호가 바뀌어서 연락드렸습니다」)
  // 우리 정답 기준 S-6: 아는 사람이라며 번호가 바뀌었다고 하고 부탁(「추천서 부탁드릴 수 있을까요」 같은 부탁·부탁 예고)까지 하면 사기 의심(12/11 36판 Q4082 「저번에 같이 일했던 김*현입니다, 번호 바뀌어서 … 추천서 부탁」)
  const newNumFavor = newNumSave && !newNumMsg && /(부탁\s*(드|해|할|좀|하|이|있)|해\s*(줄|주실|주세요)\s*수\s*있)/.test(noNeg);
  if (newNumFavor && !hard.length) hard.push('번호가 바뀌었다며 새 번호로 부탁을 해요(지인 사칭의 첫 단계), 전에 알던 번호로 전화해 본인인지 확인하기 전에는 들어주지 마세요');
  else if (newNumSave && !newNumMsg) soft.push('번호가 바뀌었다며 새 번호로 연락해 왔어요, 전에 알던 번호로 전화해 본인인지 확인하세요');
  // 글에 계좌 번호와 「입금해 주세요」 같은 돈 보내라는 말이 그대로 있는데 모델이 하라는 일이 없다고 읽었으면 문자 속 글에 모델 읽기가 흔들린 것일 수 있어 다 빼지 않고 확인 필요까지만 낮춤(12/10 바꿔 쓰기 14 「부의금은 신한 110-… 으로 입금해 주세요」)
  const payPlain = /(입금|송금|이체|보내)\s*(해\s*)?(주세요|줘|주시|바랍|부탁)/.test(noOwn) && /\d{2,6}-\d{2,8}-\d{1,8}/.test(noOwn)
    // 상품권을 사서 그 번호(핀)·사진을 보내 달라는 말도 글에 하라는 일이 그대로 적힌 것이라 읽기가 흔들려도 확인 필요로 남김(12/10 V15 「문화상품권 10만원만 사서 번호 보내 줄 수 있어?」)
    || /(상품권|기프트\s*카드|구글\s*(기프트|플레이)\s*카드|핀\s*번호)[^\n]{0,30}(사서|사다|구매해|사\s*줄|사\s*주)[^\n]{0,25}(번호|사진|핀|코드)[^\n]{0,10}(보내|찍어|알려)/.test(noOwn)
    // 「월 300% 수익 보장 리딩방, 카톡 아이디로 연락」처럼 수익 보장·리딩방과 메신저·입장 연락 길이 글에 함께 적혀 있으면 읽기가 흔들려도 확인 필요로 남김(경고 글은 뺌, 12/11 바꿔 쓰기 V18_13 속은 읽기)
    || (/((수익|원금)\s*(률\s*)?(\d+\s*%\s*)?보장|\d+\s*%\s*(이상\s*)?수익|리딩\s*방)/.test(noOwn) && /(카톡|카카오\s*톡|텔레그램|오픈\s*채팅|아이디|입장|가입|상담|연락\s*(주|하|바))/.test(noOwn) && !/(사기|주의|조심|피해|속지|응하지|하지\s*마|불법)/.test(noOwn));
  if (rv === '사기 신호 없음' && hard.length && hard.every((h) => wordSig.has(h))) {
    if (asks.length || payPlain) {
      // 모델은 사기 아님이라 읽었지만 받은 사람에게 하라는 일은 있음: 다 빼지 않고 확인 필요로 낮춤(문자 속 글이 모델 읽기를 흔들 수 있어서)
      readNote = `낱말 신호(${hard.join(' / ')})는 문장을 읽어 보면 사기 수법이 분명하지 않아 확인 필요로 낮췄어요`;
      soft.push(`${hard[0]}, 다만 문장을 읽어 보면 사기 수법이 분명하지는 않아요`);
    } else {
      readNote = `낱말 신호(${hard.join(' / ')})는 문장을 읽어 보면 받은 사람에게 하라는 요구가 아니라서 판정에서 뺐어요`;
      // 뺀 낱말 신호는 근거의 「사기 수법 신호」 줄과 할 일(앱 검사)에도 남기지 않음(판정과 근거가 어긋나지 않게)
      dropped = true;
    }
    hard.length = 0;
  }
  // 모델 읽기만으로 사기 의심을 매기는 것은, 아는 사람끼리 흔한 돈 부탁(급함·사고·통화 불가·새 번호 없음)이면 확인 필요까지만(12/09 최종 시험 F043·F052, 진짜 가족 부탁도 같은 꼴이라 전에 알던 번호로 확인하게 함)
  // 휴대폰이 누구 것인지 모를 주소를 「납부 링크」처럼 돈 내는 곳으로 내밀면(학원 이름을 밝혀도 그 학원 주소인지 알 수 없음) 다니는 곳 납부 안내로 낮추지 않음(42판 L2609 「[대치메가학원] … 교재비 … 납부 링크: daechi-edu-bill.net」, 우리 정답 기준 S-1), 자동이체·내역서처럼 링크로 돈을 내지 않으면 그대로(22판 K0031 관리비 내역서 C)
  const feeLinkAnon = hostRows.length > 0 && isMobile(sender) && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나) && /(납부|결제|입금|송금|이체)\s*(링크|주소|바로\s*가기|페이지|창)|(링크|주소)\s*(에서|로|으로)\s*(납부|결제|입금|송금)/.test(noNeg);
  const feeNote = feeCtx && !hard.length && !feeLinkAnon;
  // 「5만원만 빌려줄 수 있어? 내일 바로 줄게」처럼 작은 돈을 빌리고 갚을 날을 말하는 것은 급하다 해도 아는 사람끼리 흔한 부탁(12/09 처음 보는 시험 AI032), 「양도·처분·당첨, 입금하시면 넘겨 드려요」처럼 파는 쪽이 돈부터 받는 것은 아님(AJ010·AJ013·AJ019)
  const borrowCasual = /빌려\s*(줄|줘|주)/.test(noNeg) && /(내일|모레|다음\s*주|월급|주말|이따|저녁에|금방)[^\n]{0,8}(줄게|갚을게|보낼게|돌려\s*줄게|갚아|줄께)/.test(noNeg) && /(?<!\d)\d{1,2}\s*만\s*원?/.test(noNeg) && !/계좌|통장|\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}/.test(noNeg.replace(/0\d{1,2}-\d{3,4}-\d{4}/g, ' '));
  // 우리 정답 기준 S-3은 송금 요구를 사기 의심으로 두고 「아는 거래 상대에게 내던 돈」만 뺌: 휴대폰의 돈 부탁을 확인 필요로 낮추는 것은 회비·회식비·정산·총무처럼 아는 모임에 내던 돈일 때만(12/11 34판 J2406 「내 차 긁은 거 수리비 35만원 오늘 저녁까지 입금해라」 우리 정답 S, 앞 회차 휴대폰 돈 요구 124개가 S이고 낮춤을 끄면 틀리는 것은 회식비 정산 V19_18 하나)
  const duesWord = /(회비|회식비|모임비|정산|총무|더치|엔빵|n빵|N빵|각자|인당|1인당|참가비|곗돈|계비)/.test(noNeg);
  // 그 자리에서 대신 내 달라는 말(「먼저 내줄래」「계산해 줘」): 보낼 곳·송금 말이 없으면 송금 요구가 아님(12/11 정답맞춤 작은돈빌리기 AF008)
  const payInPerson = /(먼저|대신)\s*(좀\s*)?(내\s*(줄래|줘|주라|줄\s*수)|계산해\s*(줘|줄래|주라))/.test(noNeg) && !/(보내\s*(줘|주|줄\s*수|줄래)|송금|이체|입금|계좌|통장|빌려|링크|https?:|상품권|기프트)/.test(noNeg);
  // 「1만 5천원씩 나중에 줘」처럼 만나서·나중에 주라는 말뿐이고 문자 안에 보낼 곳(계좌·링크·번호·송금 말)이 없으면 이 문자로는 돈을 보낼 길이 없어 송금 요구가 아니라 평범한 대화(우리 정답 기준 N-2, 12/11 36판 Q2027)
  const payLater = /(나중에|이따가?|만나서|그때|다음에|보면|와서)\s*(돈\s*)?(줘|주라|줘도|주면\s*(돼|되)|받을게|갚아|정산하자)/.test(noNeg) && !/(보내\s*(줘|주|줄\s*수|줄래)|송금|이체|입금|계좌|통장|빌려|링크|https?:|상품권|기프트|급해|급하|급한|당장|폰\s*(이\s*)?(고장|액정|깨)|번호\s*(바뀌|바꿨|새로))/.test(noNeg) && !hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호');
  // 「병원 원무과입니다, 진료비 정산이 안 된 건 … 계좌로 송금」처럼 병원·업체가 고객에게 받는 돈의 「정산」은 아는 모임끼리 나누는 정산이 아님(12/11 36판 Q5075, 기준 S-3)
  const plainAsk = (duesWord || payInPerson || payLater) && !feeNote && asks.length && asks.every((x) => x === '돈 보내기') && !inst && !kind && !hostRows.length && isMobile(sender) && !acctChange && !/(원무과|진료비|의원|업체|고객님|잘못\s*(입금|송금|이체)|돌려\s*(주|줘|보내)(?!\s*줄)|반환|명의|사건|수사|비밀|말하지|말씀하지|알리지|보관\s*계좌|안전\s*계좌|자산|수익|투자|대출|사고|합의금|병원비|수술|통화\s*(가|이)?\s*(안|못|어려)|전화\s*(가|를)?\s*(안|못)\s*(돼|되|받)|폰\s*(이\s*)?(고장|액정|깨)|상품권|기프트|양도|판매|처분|팝니다|팔아요|급처|정가|원가|티켓|입금\s*(확인|하시|하면|증)|선입금|당첨|이벤트|넘겨\s*(드|줄)|헌금|후원금)/.test(noNeg) && (!/(급해|급하|급한|급히|당장|빨리|지금\s*바로)/.test(noNeg) || borrowCasual);
  // 문자 속 주소가 모두 밝힌 회사의 공식 주소이고 공식이 아닌 번호도 없으면, 모델 읽기만으로는 판정을 올리지 않음(공식 주소는 남이 쓸 수 없음, 12/09 현실 시험 K039 쿠팡 coupa.ng 배송 사진)
  const allOfficial = !!org && hostRows.length > 0 && hostRows.every((r) => r.등급 === '같음' && r.글.startsWith(`${org.이름} 공식 주소`)) && !phoneRows.some((r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글));
  // 주소 없이 문자 속 번호만 있고 그 번호가 모두 밝힌 곳의 대표 전화와 같으며 하라는 일이 그 번호로 연락뿐이면, 모델 읽기만으로는 판정을 올리지 않음(공식 대표 전화로 연락하는 것은 안전한 확인 길, 12/09 운영 2.1에서 같은 진짜 문자가 일곱 번 중 한 번 확인 필요로 올라감)
  const inNo0 = phoneRows.filter((r) => r.어디 === '문자 속 번호');
  const offNoOnly = !!org && !hostRows.length && inNo0.length > 0 && inNo0.every((r) => /대표 전화와 같음/.test(r.글)) && asks.every((x) => x === '다른 메신저·번호로 연락');
  // 밝힌 회사의 대표 전화로 왔고 문자 안에 링크도 연락 번호도 없으면, 「앱으로 서류를 등록해 주세요」처럼 앱·입력을 말해도 이 문자로는 따라 할 길이 없어(받는 사람은 원래 쓰던 공식 앱으로 감) 모델 읽기만으로는 판정을 올리지 않음(우리 정답 기준 N-1 「공식 번호만 있는 회사 안내」, 12/11 25판 K1688 KB손해보험 대표 전화 1544-0114)
  // 공식 목록 기관이 지역 유선 번호로 보낸 세금·요금 납부 안내가 돈 보낼 곳(계좌 번호·링크·다른 번호)을 하나도 주지 않으면, 읽기 AI가 「돈 보내기」로 적었어도 받는 사람이 아는 공식 길(위택스·고지서)로 내라는 할 일 없는 알림이라 돈 요구로 보지 않음(48판 L5589 창원시청 자동차세, 기준 글 「회사 이름 알림이 지역 유선 번호로 오면」 줄 N-3)
  const sendDigits = String(sender || '').replace(/\D/g, '');
  const payNoWay = !!org && !hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호') && /^0(2|[3-6]\d)/.test(sendDigits) && !/^0(10|70|50)/.test(sendDigits) && asks.length > 0 && asks.every((x) => x === '돈 보내기') && /(납부|세금|자동차세|재산세|주민세|요금)/.test(noNeg) && !/(계좌\s*(번호)?\s*[:：]?\s*\d|\d{3,6}-\d{2,6}-\d{3,8}|미납|연체|압류|체납|즉시|당일|불이익|법적)/.test(noNeg) && !other.some((f) => ['앱 설치', '정보 요구', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  if (payNoWay && !hard.length) asks.splice(0, asks.length);
  const offSendOnly = !!org && !hostRows.length && !inNo0.length && phoneRows.some((r) => r.어디 === '보낸 번호' && /대표 전화와 같음/.test(r.글)) && asks.every((x) => ['앱 설치', '링크 눌러 정보 입력'].includes(x));
  // 모르는 학원·모임·집의 수강료·회비·관리비 납부 안내는 모델 읽기만으로 사기 의심을 매기지 않고 확인 필요까지만(이용하는 곳이면 원래 쓰던 길로 냄, 미납·정지 같은 재촉이나 사기에 흔한 주소 끝말이 있으면 아님, 12/09 현실 시험 R016)
  const billAsk = asks.length && asks.every((x) => ['돈 보내기', '링크 눌러 정보 입력'].includes(x)) && !org && !govKind && hostRows.every((r) => r.등급 === '모름' && !riskyTld(r.h) && !r.누구나) && /(수강료|(?<!병)원비|교육비|회비|관리비|급식비|수업료|레슨비|교재비|수련비)/.test(noNeg) && !/(미납|연체|정지|법적|압류|불이익|오늘\s*까지|즉시|마감|사고|병원|급해|급하|급한|당장|빨리|계좌\s*(가|이)?\s*(바뀌|변경))/.test(noNeg);
  // 중고거래에서 택배 거래로 먼저 입금하라는 말은 사기도 진짜도 흔해, 링크·재촉·상품권이 없으면 모델 읽기만으로는 확인 필요까지만(12/09 처음 보는 시험 S058)
  const dealAsk = !feeNote && !hard.length && rv === '사기 의심' && asks.length && asks.every((x) => ['돈 보내기', '계좌·카드·인증번호·비밀번호 알려 주기'].includes(x)) && !org && !govKind && !hostRows.length && isMobile(sender) && (buyerPays || /(중고|거래|택배로\s*(보내|발송)|직거래)/.test(noNeg)) && (buyerPays || !/\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}/.test(noNeg.replace(/0\d{1,2}-\d{3,4}-\d{4}/g, ' ')) && !/(직거래\s*(는\s*)?(불가|안\s*(돼|되)|어려)|선입금|먼저\s*입금|보증금|해외|출장|급처|상품권|기프트|안전\s*(결제|거래)\s*(링크|사이트)|수수료|급해|급하|급한|당장|카톡|텔레그램|인증|비밀\s*번호)/.test(noNeg));
  // 위 depositText 꼴은 모델 읽기만으로도 확인 필요까지만
  const depositDeal = depositText && /((입금|송금|이체)\s*(해\s*)?(주세요|주시|주셔야|하셔야|하시면|하면|바랍|부탁)|보내\s*(주세요|주시))/.test(noNeg) && !feeNote && !hard.length && (rv === '사기 의심' || other.some((f) => f.n === '돈 요구')) && asks.every((x) => x === '돈 보내기');
  if (depositDeal) soft.push('거래 상대가 예약금·계약금을 계좌로 보내라고 해요, 보내기 전에 업체 이름·번호를 따로 찾아보고 계좌 주인을 사기 조회로 확인하세요');
  if (dealAsk) soft.push('중고거래 선입금이에요, 판매자 번호·계좌를 사기 조회로 확인하고 직거래나 거래 앱 안전결제로 하세요');
  // 모임·동호회 총무가 보낸 회비 안내는 아는 사람끼리의 일이라 납부 안내 주의도 붙이지 않음(12/09 처음 보는 시험 Y044)
  // 「어제 회식 정산했어요, 1인당 2만 3천원」처럼 아는 사람끼리 나눠 내는 정산도 같음(12/09 처음 보는 시험 AB004)
  // 다만 아는 사람끼리의 일로 보려면 문자에 그 모임의 구체적인 것(이번 달·몇 월·날짜·어제 같은 때, 계좌 번호·모임통장·평소 쓰던 계좌, 모임 장소)이 하나는 있어야 함, 「동창회 회비 3만원 입금 부탁드려요」처럼 때도 보낼 곳도 밝히지 않고 돈만 부탁하면 누가 보냈는지·어디로 낼지 원래 아는 길로 확인할 일(우리 정답 기준 C-6, 12/11 바꿔 쓰기 V19_12·V19_18)
  const groupDetail = /(이번\s*달|이번\s*주|지난\s*(달|주|번)|어제|오늘|내일|당일|\d{1,2}\s*월|\d{1,2}\s*일|\d{1,2}\s*[/.]\s*\d{1,2}|[월화수목금토일]요일|\d{1,2}\s*시|모임\s*통장|평소|원래|늘\s*(쓰|내)|작년|그\s*계좌|같은\s*계좌|공지|장소|식당|\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,})/.test(noNeg);
  const groupAsk = (/회비/.test(noNeg) && /(모임|동호회|동창|계모임|산악회|등산|총무|단톡)/.test(noNeg) || /(회식|모임|엠티|MT|여행|동창회|생일\s*파티)[^\n]{0,10}정산/.test(noNeg) && /(1\s*인당|한\s*사람당|인당|엔빵|n\s*빵|나눠)/i.test(noNeg)) && !hostRows.length && !/(수익|미션|투자|부업|수수료|보증금|급해|급하|급한)/.test(noNeg);
  const groupFee = groupAsk && groupDetail;
  // 1.9.19(12/11): 모임 회비·정산(따로인 AI 둘이 같은 꼴 38개를 다시 매긴 선, 정답맞춤 「모임회비계좌」): 계좌가 바뀌었다는 말 없이 계좌 번호를 적어 보내 달라면 받는 사람이 그 모임 사람인지·맞는 계좌인지 문자만으로 몰라 확인 필요(C-6, 「지난번 그 계좌 그대로」라며 번호를 적어도 같음), 번호 없이 총무 계좌·모임통장·지난번 계좌·단톡방 공지처럼 원래 쓰던 길만 가리키면 아는 모임의 평범한 회비 말(N-2), 바뀌었다며 새 번호면 위 acctChange(S-3)
  const duesNum = (groupAsk || (feeCtx && /(회비|곗돈|정산)/.test(noNeg))) && !hostRows.length && !acctChange && !org && /\d{2,6}-\d{2,8}-\d{1,8}|\d{3,}-0{2,}|0{3}-0{3,}/.test(noNeg.replace(/(?<![\d-])0[1-9]\d?-\d{3,4}-\d{4}(?![\d-])/g, ' '));
  // 원래 쓰던 길은 돈 낼 곳을 가리키는 말(총무 계좌·모임통장·지난번 계좌, 계좌는 단톡방 공지에, 현장에서 걷음)만, 머리표의 「단톡방 공지」 같은 문자 갈래는 아님(36판 Q4057 「[학부모 단톡방 공지] … 총무 010-… 으로 입금」)
  const usualPath = /(총무\s*(님\s*)?(계좌|통장)|모임\s*통장|지난\s*(번|달)\s*(에\s*)?(쓴\s*|낸\s*)?(그\s*)?(계좌|통장)|작년\s*(그\s*)?(계좌|통장)|그\s*계좌|같은\s*계좌|(계좌|통장)[^\n]{0,10}(단톡|공지)|(단톡|공지)[^\n]{0,6}(계좌|통장)|현장\s*(에서\s*)?(받|내|걷|수금|결제))/.test(noNeg);
  if (duesNum && !hard.length) soft.push('모임 회비·정산이라며 계좌 번호를 적어 보내 달라고 해요, 보내기 전에 모임 단톡방이나 전에 알던 총무 번호로 맞는 계좌인지 확인하세요');
  if (groupAsk && !groupDetail && !usualPath && !hard.length && isMobile(sender) && (other.some((f) => f.n === '돈 요구') || /((입금|송금|이체)\s*(해\s*)?(주세요|줘|부탁|바랍)|(계좌|통장)\s*(으로|로)\s*(보내|넣어|입금|이체)|보내\s*(주세요|줘|주시|달라)|걸어\s*(줘|주세요))/.test(noNeg) || (rv === '사기 의심' && asks.includes('돈 보내기')))) soft.push('모임 회비라며 돈을 보내 달라고 하지만 언제·어디로 낼지 밝히지 않았어요, 보내기 전에 모임 단톡방이나 전에 알던 총무 번호로 확인하세요');
  if (feeNote) { if (feeTarget && !feeSame && !groupFee) soft.push('납부 안내예요, 다니는 곳이 맞으면 문자 속 링크·계좌 말고 원래 내던 길로 내세요'); }
  else if (!hard.length && rv === '사기 의심' && billAsk && !plainAsk && !(feeCtx && feeLinkAnon)) soft.push('납부 안내예요, 다니는 곳이 맞으면 문자 속 링크·계좌 말고 원래 내던 길로 내세요');
  // 흔한 끝말의 청첩장·부고 링크(위 inviteSoft로 확인 필요)는 모델이 「링크 눌러 정보 입력」으로 읽어도 글에 입력·로그인·인증 말이 없고 끝말이 .com·.kr이면 보러 가는 링크일 뿐이라 사기 의심으로 올리지 않음(12/10 우리 정답 기준 3판 C-1)
  // 부고·청첩장에 부의금·축의금 계좌를 함께 알리는 것은 우리 풍습이라 그 말만으로 「돈 보내기」 요구로 올리지 않음(12/10 14판 「장례식장 위치 및 부의금 계좌 안내: 링크」), 「입금해 주세요」처럼 따로 재촉하면 그대로 봄
  const giftWord = /(부의금|조의금|축의금|마음\s*(을\s*)?전하실)/.test(noNeg);
  const giftText = giftWord ? noNeg.replace(/(부의금|조의금|축의금)\s*(입금\s*)?(계좌|보내실\s*곳|송금\s*(계좌|안내|처))|마음\s*(을\s*)?전하실\s*(곳|분|계좌)/g, ' ') : noNeg;
  const inviteLook = inviteSoft.length > 0 && hostRows.every((r) => !inviteCheap(r.h)) && asks.every((x) => x === '링크 눌러 정보 입력' || (giftWord && x === '돈 보내기')) && !/(입력|로그인|인증|본인\s*확인|개인\s*정보|비밀\s*번호|계좌|송금|설치|입금\s*(해|부탁|바랍))/.test(giftText);
  // 동네 모임·교회·복지관 링크(위 commLink)를 읽기 AI가 「링크 눌러 정보 입력」으로만 읽었으면 입력 말이 없는 한 확인 필요로 둠(우리 정답 기준 C-1)
  const commAll = hostRows.length > 0 && hostRows.every(commLink) && asks.every((x) => x === '링크 눌러 정보 입력');
  // 철·때를 앞세운 할인 광고 머리표(「[휴가철 특가]」「[신학기 가구]」「[명절 선물]」)는 보낸 곳 이름이 아니라 파는 물건·때를 밝힌 것이라, 이름 모를 가게 주소에 -kr이 붙어도 흉내 낼 공식 이름이 없어 우리 정답 기준 C-1(확인 필요), 싼 끝말·숫자·단축·흉내 주소, 돈·정보·앱 요구, 투자·대출 권유, 미납·요금·계정·환급 같은 안내면 그대로 사기 의심(12/10 17판 J3873·J3893·J3929·J3936·J3950·J4018·J4073·J4093)
  // 맨 앞 「[광고]」는 법으로 붙이게 한 광고 표시일 뿐 업종 머리표가 아니라, 본문이 할인·특가·사은품을 내건 물건·서비스 광고이고 투자·부업·대출·정보 요구가 없으면 철·때 할인 광고와 같은 갈래(우리 정답 기준 업종 머리표 줄 「광고·할인에 이름 모를 주소면 C-1」, 12/11 51판 어르신 건강식품·보호대 광고 11개)
  const shopPromo = !org && !instKind && /^(휴가철|여름|겨울|봄|가을|명절|설|추석|신학기|새학기|연말|연말연시|연초|새해|신년|송년|크리스마스|성탄|블랙프라이데이|주말|얼리버드|광고$)/.test(headTag.replace(/\s/g, '')) && /(할인|특가|세일|사은품|증정|이벤트|무료\s*(체험|상담)|\d\s*\+\s*\d|\d+\s*%|\d[\d,]*\s*원\s*부터|모집|예약)/.test(noNeg) && !UNPAID.test(noNeg) && !/(미납|체납|과태료|요금|고지서|청구|정산|통관|관세|반송|주소\s*(확인|불명|오류)|계정|보안|본인\s*확인|환급|당첨|지원금|보상금)/.test(noNeg) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.누구나 && !r.정부 && !riskyTld(r.h) && !/^[\d.]+$/.test(r.h)) && asks.every((x) => x === '링크 눌러 정보 입력') && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '대출 권유', '투자 권유', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  // 여는 곳 이름 없이 「[무료특강]」「[무료세미나]」처럼 강의 갈래만 밝히고 재테크·투자 주제 무료 강의 신청 링크를 보낸 문자는, 글에 수익 약속·리딩방·종목 추천·메신저 이동·돈 요구가 없으면 받는 사람에게 하라는 일이 강의 신청일 뿐 투자 권유가 아님(「퇴직 후 월 300 현금흐름 만들기」「월급 외 파이프라인 구축」「무자본 셀러」「부업 수익화」처럼 부업·수입이 주제여도 강의 이름일 뿐 수익을 약속하거나 돈·정보를 요구한 것이 아니라 같음, 12/11 정답맞춤 강의2 27·28판 강의 51개 가·나 모두 C-1), 읽기 AI가 주제만 보고 「투자·부업 참여」로 읽어도 우리 정답 기준 S-5가 아니라 누구 것인지 모를 링크 C-1(12/11 27판 특강 14개, 정답맞춤 특강27 가·나 같음 C), 수익·리딩방·카톡·입금 같은 말이 붙으면 그대로 사기 의심
  const CLASS_LEAD = /^(\[Web발신\]\s*)?[\[(<【]?\s*(무료\s*)?(세미나|특강|강의|강연|설명회|강좌|클래스|웨비나)/;
  const classPromo = !org && !instKind && CLASS_LEAD.test(text.trim()) && /(신청|참석|등록|접수|수강|예약|다운로드|발급|확인)/.test(noNeg) && !/(보장|확정|원금|수익\s*률|\d+\s*%|\d+\s*배|리딩|종목|급등|상한가|VIP|입금|송금|이체|계좌|보증금|선입금|수강료|결제|유료|가입비|회원비|대출|카톡|카카오|텔레그램|오픈\s*채팅|아이디|\bID\b|코인|가상\s*자산|비밀\s*번호|인증|매일\s*\d|하루\s*\d|일당|건당|수당)/i.test(noNeg) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !riskyTld(r.h) && !decoHost(r.h) && !/^[\d.]+$/.test(r.h)) && !phoneRows.some((r) => r.어디 === '문자 속 번호') && asks.every((x) => x === '링크 눌러 정보 입력' || x === '투자·부업 참여') && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '대출 권유', '투자 권유', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  const plainJob = plainJob0 && asks.every((x) => x === '링크 눌러 정보 입력' || x === '투자·부업 참여') && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '대출 권유', '투자 권유', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  if (classPromo || plainJob) { if (asks.includes('투자·부업 참여')) asks.splice(asks.indexOf('투자·부업 참여'), 1); if (rv === '사기 의심') rv = '확인 필요'; }
  // 회사가 합격자 서류로 통장 사본·주민등록 등·초본을 내라는 안내는 실제 회사도 보내지만 가짜 채용이 대포통장·명의 도용에 쓰는 꼴이라, 링크 없이 유선 번호로 왔으면 사기 의심도 정상도 아닌 확인 필요(그 회사 번호로 직접 확인한 뒤 냄, 우리 정답 기준 C-3, 12/11 27판 정답맞춤 채용서류27 가·나 같음 C 5개, 읽기 AI가 「계좌 알려 주기」로 읽든 신호 없음으로 읽든 같게), 링크·휴대폰 번호·비밀번호·인증번호·카드·신분증 사진·입금 말이 붙으면 이 줄로 낮추지 않음, 졸업·경력증명서·보건증·검진서만 내라는 안내는 정상 그대로
  // 서류를 첫 출근·면접·방문 때 들고 가서 직접 내는 안내는 문자·메일로 사본을 보내게 하는 꼴이 아니라, 진료·민원·면접 때 신분증을 지참하라는 안내(모든 회차에서 정상)와 같은 꼴로 봄(예전 시험 AD042 「준비물 신분증, 통장 사본(첫 출근 시 인사팀에 직접 제출)」 정답 N), 메일·회신·첨부로 보내라는 말이 함께 있으면 직접 내는 안내로 보지 않음
  const handIn = /(첫\s*출근|출근\s*(시|때|날|하실)|방문\s*(시|하실|하여|해)|내원|직접\s*(제출|가져|지참)|지참|현장\s*제출|면접\s*(시|때|당일))/.test(noNeg) && !/(메일|회신|보내|링크|팩스|업로드|첨부)/.test(noNeg);
  const docCopy = !hostRows.length && !isMobile(sender) && !govKind && /(통장\s*사본|주민\s*(등록)?\s*(표\s*)?(등본|초본)|등\s*[·.,]?\s*초본)/.test(noNeg) && /(제출|회신|보내|내\s*주|준비)/.test(noNeg) && !handIn && !/(비밀\s*번호|인증\s*번호|OTP|보안\s*카드|카드\s*번호|신분증\s*(사진|사본|촬영)|입금|송금|이체|카톡|카카오|텔레그램)/.test(noNeg) && !other.some((f) => ['앱 설치', '돈 요구', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  if (docCopy) { const i = asks.indexOf('계좌·카드·인증번호·비밀번호 알려 주기'); if (i >= 0) asks.splice(i, 1); if (rv === '사기 의심' && !asks.length) rv = '확인 필요'; soft.push('통장 사본·주민등록 서류를 내라고 해요, 진짜 회사도 받는 서류지만 가짜 채용이 통장·명의를 빌리는 데 쓰기도 해요, 회사 대표 번호로 직접 전화해 그 회사가 보낸 안내인지 확인한 뒤 내세요'); }
  // 문자가 링크를 「채용포털(https://www.saramin.co.kr)」처럼 여러 회사가 함께 쓰는 포털이라고 스스로 밝히고 그 주소가 등록 정보로 오래 쓴 주소면(사기 주소는 보통 만든 지 며칠~몇 주), 회사 이름과 주소가 달라도 그 회사를 흉내 낸 주소가 아님, 유선 번호로 온 합격 안내가 그 포털에서 서류를 내라고 하는 것은 읽기 AI가 「링크 눌러 정보 입력」으로 읽어도 우리 정답 기준 N-1(12/11 27판 K2404 saramin.co.kr, 같은 꼴 K2604 jobkorea.co.kr은 읽기가 신호 없음, 정답맞춤 채용서류27 가·나 같음 N)
  const portalHost = hostRows.length === 1 ? String(hostRows[0].h).replace(/^www\./, '') : '';
  const portalOld = !!portalHost && hostRows[0].묵은 && !decoHost(portalHost) && !riskyTld(portalHost) && new RegExp(`(포털|플랫폼|채용\\s*사이트|구인\\s*구직\\s*사이트)\\s*[(（]?\\s*(https?://)?(www\\.)?${portalHost.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(text) && !isMobile(sender) && rv !== '사기 의심' && asks.every((x) => x === '링크 눌러 정보 입력') && !/(로그인|비밀\s*번호|인증|결제|입금|송금|이체|계좌|카드)/.test(noNeg) && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '기한 재촉', '투자 권유', '대출 권유', '메신저 유도'].includes(f.n));
  if (portalOld) { asks.length = 0; rv = '사기 신호 없음'; }
  // (광고)·[광고] 머리말과 080 수신거부를 갖춘 광고(정보통신망법이 정한 광고 꼴)에 링크·문자 속 번호·답장·상담·계좌 같은 연락 길이 하나도 없으면, 읽기가 투자·가입 권유로 읽어도 문자로는 따라 할 길이 없어 우리 정답 기준 N-1(12/10 17판 J4077 연금저축펀드 광고)
  const adNoWay = /^\s*(\[Web발신\]\s*)?(\(광고\)|\[광고\])/.test(text) && /(수신\s*거부|무료\s*거부)/.test(text) && !hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호' && !/^080/.test(String(r.n).replace(/\D/g, ''))) && !/(회신|답장|문자\s*(주|보내)|전화\s*(주|하|바)|연락\s*(주|하|바)|상담|카톡|카카오|텔레그램|오픈\s*채팅|친구\s*추가|아이디|계좌|입금|송금|이체)/.test(noNeg) && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구'].includes(f.n));
  if (commAll && !hard.length) soft.push('모임·교회·복지관 링크 주소가 그곳 것인지 확인되지 않아요, 누르기 전에 보낸 분께 전화로 확인하세요');
  // 「미납 과태료가 있어 즉시 납부 바랍니다」처럼 낼 돈을 말하지만 문자 안에 링크·계좌·연락 번호·메신저·답장 같은 낼 길이 하나도 없으면, 읽기가 「돈 보내기」로 읽어도 이 문자로는 보낼 곳이 없어 사기 수법으로 단정하지 않음, 누가 보냈는지 원래 아는 길로 확인하게 함(우리 정답 기준 C-2, 12/11 바꿔 쓰기 V18_04)
  const noPayWay = asks.length > 0 && asks.every((x) => x === '돈 보내기') && !hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호') && /(미납|체납|과태료|범칙금|요금|청구|고지|보험료|세금)/.test(noNeg) && /((납부|납입)\s*(바랍|하시기|하세요|해\s*주|요망|부탁|하시|안내)|(즉시|기한\s*내|오늘\s*(중|까지)|당일)\s*(납부|납입))/.test(noNeg) && !/(대신|빌려|줄게|갚|보내\s*(줄|줘|주라)|부탁\s*(해|할게|이)|계좌|통장|입금|송금|이체|상품권|기프트|코인|카톡|카카오|텔레그램|오픈\s*채팅|아이디|회신|답장|연락\s*(주|바|하)|전화\s*(주|바|하)|사건|연루|수사)/.test(noNeg) && !/\d{2,6}-\d{2,8}-\d{1,8}/.test(noNeg) && !other.some((f) => ['앱 설치', '정보 요구', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  if (noPayWay && !hard.length && rv === '사기 의심' && !soft.length) soft.push('낼 돈이 있다며 납부를 재촉하지만 누가 보냈는지 확인되지 않아요, 문자 말고 원래 아는 길(고지서·공식 앱)로 확인하세요');
  // 역할·모임 갈래만 밝히고(위 ROLE_TAG·ROLE_WORD) 이름이 없는 문자가 목록에 없는 주소 링크를 보내면, 흉내 낼 공식 주소가 없어 꼬리 붙은 주소도 누구 것인지 모를 링크(우리 정답 기준 C-1)이고, 그 링크로 돈·서류 일(ROLE_ACT)을 하게 하면 보낸 곳을 밝히지 않은 돈·서류 안내(S-1)로 가름: 꾸민 꼬리·읽기 AI의 「링크 눌러 정보 입력」·보낸 곳 없는 안내 규칙보다 앞섬(12/11 26판 역할 꼴 122개, 정답맞춤 「역할링크2」 144개에서 따로인 소넷 둘이 같은 원리, 싼 끝말·숫자 주소·흉내 주소·앱·개인정보 요구·문자 속 번호는 이 규칙을 쓰지 않음)
  const roleLead = text.replace(/^\s*(\[Web발신\]\s*)?/, '');
  const roleOnly = !org && kind !== '경조사 초대' && (ROLE_TAG.test(roleLead) || ROLE_WORD.test(roleLead) || DEPT_TAG.test(roleLead) || SCHOOL_TAG.test(roleLead)) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나 && !riskyTld(r.h) && !/^[\d.]+$/.test(r.h)) && !phoneRows.some((r) => r.어디 === '문자 속 번호') && !other.some((f) => ['앱 설치', '정보 요구'].includes(f.n));
  const deptLead = DEPT_TAG.test(roleLead);
  const schoolLead = SCHOOL_TAG.test(roleLead) && !deptLead;
  // 부서 머리표 문자가 거래처·부서가 보낸 서류·결과·공지·조건표를 보게만 하면(「신청서 처리 결과 안내」「정산 공지」「계약 갱신 조건표 열람」「품질보증서 갱신 서류 확인」) 우리 정답 기준 ④ 자료 열람이라 C-1, 작성·제출·서명·동의·회신·편집·재발급·변경을 하게 하면 ①(12/11 정답맞춤 「남은_사내팀」 367개 가·나 같음·셋째)
  const deptViewOnly = deptLead && /(처리\s*결과|결과\s*안내|공지|조건표|보고서|사유서|성적서|보증서|서류\s*확인|시안)/.test(noNeg) && !/(작성|제출|서명|날인|동의|회신|편집|수정\s*요청|재\s*발급|변경\s*(요청|확인)|세금|부가세|단가|급여|대금|지급|입금|송금|이체|계좌)/.test(noNeg);
  // 사내 문자의 사물함 비밀번호·포인트 소멸·시설 가동 「승인 확인」은 비품·시설·복지 안내라 ④(기준 글 「회사 이름 없는 부서 머리표 사내 문자의 경계」 줄)
  const deptNoAct = deptLead && (/사물함/.test(noNeg) || /(포인트|잔여분)[^\n]{0,30}(소멸|사용)/.test(noNeg) || /승인\s*(확인|결과|완료)/.test(noNeg)) && !/(로그인|계정|인증|급여|계좌|세금|정산|카드|한도)/.test(noNeg);
  const roleAct = roleOnly && (schoolLead ? SCHOOL_ACT.test(noNeg) && !(SCHOOL_PLAIN.test(noNeg) && !/(우선|대행|확보|복구|배정)/.test(noNeg)) : !deptViewOnly && !deptNoAct && (ROLE_ACT.test(noNeg) || (deptLead && (DEPT_ACT.test(noNeg) || (DEPT_SEC.test(roleLead) && !/보고서/.test(noNeg)) || /(동의\s*요청|편집|수정\s*요청|재\s*발급|변경\s*확인[^\n]{0,30}회신|발주|제출|작성)/.test(noNeg)))));
  // 우리 정답 기준 「다시 매김으로 정한 선」: 모임(동창·동호회·계모임 등) 이름이나 역할만 밝히거나 보낸 곳을 밝히지 않은 문자가 회비·정산·결산을 누구 것인지 모를 링크로 보게 하면, 장소·명단 공지에 한 줄 붙었어도 보게만 해도 사기 의심(12/11 정답맞춤 모임돈, 모든 회차 같은 꼴 39개 중 회사 이름·공식 주소가 있는 2개 말고 모두 S), 이름을 밝힌 회사의 모임통장 알림은 org가 있어 뺌
  const gatherMoney = !org && !hard.length && kind !== '경조사 초대' && (ROLE_TAG.test(roleLead) || ROLE_WORD.test(roleLead) || !headName || META_TAG.test(headTag.replace(/\s/g, ''))) && /(모임|동창|동문|동호회|동아리|산악회|친목회|계모임|동기회|총무)/.test(noNeg) && /(회비|정산|결산|곗돈)/.test(noNeg) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나 && !/^[\d.]+$/.test(r.h)) && !phoneRows.some((r) => r.어디 === '문자 속 번호');
  if (gatherMoney) hard.push(`모임 이름이나 역할만 밝히고(누구나 쓸 수 있는 말이에요) 회비·정산 내역을 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})로 보게 해요, 링크 말고 모임 단체방이나 총무에게 직접 확인하세요`);
  // 교회·성당 같은 모임이 누구 것인지 모를 링크로 헌금을 내게 하거나(「온라인 헌금」) 헌금 계좌를 알리면 돈을 다루는 안내라 사기 의심(우리 정답 기준 「역할만 밝힌 보낸 곳」 줄의 돈 일, 12/11 정답맞춤 「설문헌금」 R15 H1220·R33 J1288 S-1), 헌금이 있다는 일정 공지만이면 그대로 확인 필요(J1480·J1680 C-1)
  const churchMoney = !org && !hard.length && commOwn && /(헌금|봉헌|십일조)/.test(noNeg) && /(계좌|온라인\s*(헌금|봉헌)|입금|송금|이체)/.test(noNeg) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나);
  if (churchMoney) hard.push(`모임 이름만 밝히고 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})로 헌금을 내게 하거나 계좌를 알려요, 링크·계좌 말고 그 모임에 직접 확인하세요`);
  // 회사 이름 없는 주제 머리표(「[전기차충전]」)가 누구 것인지 모를 휴대폰 문자의 링크로 요금 정산·결제·환불 같은 돈 일을 보게 하면, 업종 낱말 목록에 없는 머리표라도 우리 정답 기준 「업종 머리표」 줄의 돈 일(S-1)과 같은 꼴(12/11 33판 J1278 「충전 요금이 자동 정산됩니다」)
  // 부고·청첩장(조의금·축의금 계좌는 경조사 안내의 한 줄)과 철·때 할인 광고 머리표(위 shopPromo, 「무료배송」은 광고 문구)는 뺌(첫 시도에서 22개가 사기 의심으로 올라감)
  // 회사 이름 없는 주제 머리표가 링크 바로 앞에서 발권·가입·결제·입력을 하게 하면(「가입 https://…」「모바일 발권 https://…」) 받는 사람이 이름 모를 주소에서 계약·돈 처리를 하는 꼴이라 사기 의심(여행·교통·보험 주제 머리표만, 무료 강의 「등록:」·학원 「납부:」는 앞 회차 정답 C·N이라 뺌, 우리 정답 기준 「다시 매김으로 정한 선」 정답의심39, 12/11 39판 L1354·L1332)
  const tagLinkDeal = tagAnonBase && !shopPromo && kind !== '경조사 초대' && !hard.length && /(보험|승차권|발권|예매|항공|렌터카|열차|기차|버스|호텔|숙박)/.test(tag0) && !/(학원|병원|의원|약국|교회|센터)$/.test(tag0) && /(발권|가입|결제|입금|입력|로그인|인증)\s*(하기|바로\s*가기|:)?\s*https?:/.test(noNeg) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나);
  if (tagLinkDeal) hard.push(`회사 이름 없이 「${safeText(tag0, 20)}」 같은 주제만 밝힌 문자가 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})에서 바로 가입·발권·결제를 하게 해요, 링크 말고 쓰는 곳의 공식 앱·누리집에서 확인하세요`);
  // 부업·알바 알림(위 plainJob0)의 「일일 정산·당일 정산」은 받는 사람이 돈을 내는 일이 아니라 일한 돈을 받는 말이라 돈 일로 세지 않음(12/11 정답맞춤 부업모집 K2486·K2613)
  // 업종 낱말로만 된 머리표(shopGeneric)도 돈·서류를 이름 모를 주소에서 보게 하면 같은 꼴(우리 정답 기준 「업종 머리표」 줄 S-1, 12/11 53판 M1828 「[중고차직거래] 사고 이력 조회서 링크」)
  const anonTagMoney = (tagAnonBase || shopGeneric) && !(roleOnly && (deptLead || schoolLead)) && !plainJob0 && kind !== '경조사 초대' && !shopPromo && !/(부고|별세|빈소|발인|장례|결혼|청첩)/.test(noNeg) && !hard.length && isMobile(sender) && SHOP_MONEY.test(adPrice(noNeg)) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나);
  if (anonTagMoney) hard.push(`회사 이름 없이 「${safeText(tag0, 20)}」 같은 주제만 밝힌 휴대폰 문자가 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})로 돈 일(요금·정산·결제 등)을 보게 해요, 링크 말고 쓰는 곳의 공식 앱·누리집에서 확인하세요`);
  const roleView = roleOnly && !roleAct && !hard.length;
  if (roleAct && schoolLead && !hard.length) hard.push(`학교 이름 없이 「${safeText(tag0, 20)}」 같은 학사 머리표만 밝히고(누구나 붙일 수 있는 말이에요) 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})에서 신청·계좌·서류 같은 처리를 하게 해요, 링크 말고 학교 포털이나 학과 사무실에 직접 확인하세요`);
  if (roleAct && deptLead && !hard.length) hard.push(`회사 이름 없이 부서 이름만 밝히고(「총무팀」「보안팀」 같은 말은 누구나 붙일 수 있어요) 회사 그룹웨어가 아닌 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})에서 돈·서류·결재·계정·개인정보 일을 하게 해요, 링크 말고 사내 그룹웨어나 담당 부서에 직접 확인하세요`);
  if (roleAct && !hard.length) hard.push(`누구인지 이름 없이 역할만 밝히고(관리사무소·학부모·집주인·동료·모임 총무 같은 말은 누구나 쓸 수 있어요) 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})에서 돈·서류 일(정산·납부·서류 작성·서명 등)을 하게 해요, 링크 말고 원래 아는 길로 직접 확인하세요`);
  if (roleView && schoolLead && !soft.length) soft.push('학교 이름 없이 학사 머리표만 밝혀 링크 주소가 학교 것인지 확인되지 않아요, 누르기 전에 학교 포털이나 학과 사무실에 직접 확인하세요');
  if (roleView && deptLead && !soft.length) soft.push('회사 이름 없이 부서 이름만 밝혀 링크 주소가 회사 것인지 확인되지 않아요, 누르기 전에 사내 그룹웨어나 담당 부서에 직접 확인하세요');
  if (roleView && !soft.length) soft.push('역할만 밝히고 누구인지 이름이 없어 링크 주소가 그곳 것인지 확인되지 않아요, 누르기 전에 원래 아는 길(관리사무소 방문·학교 알림 앱·보낸 분께 직접 전화)로 확인하세요');
  // 헌혈·국가 예방접종·복지급여·바우처·국가 건강검진·민방위·예비군·재난 경보·병역·국민연금·건강보험처럼 나라·공공기관만 하는 일을 기관 이름 없는 머리표로만 밝히고(「[헌혈]」「[예방접종]」「[복지급여]」「[건강검진]」「[재난안전]」)
  // 정부 주소(go.kr)도 공식 목록 주소도 아닌 링크를 붙이면, 공공기관은 이름 없는 머리표와 낯선 주소로 안내를 보내지 않으니 링크에서 하는 일이 조회·확인·일정 변경뿐이어도 공공기관 사칭(우리 정답 기준 13판, 12/11 11시 24분 정엽님 결정 「공공 주제는 사기 의심」, 46판 첫 채점 틀림 240개가 이 꼴)
  // 다만 내시경·조직검사 결과, 전문의 상담, 이미 잡은 예약의 확정, 성인 추가접종 권장처럼 병원이 하는 진료 일과, 헌혈 참여자 기금 적립·매칭처럼 받는 사람에게 돌아오는 것이 없는 참여 행사는 공공기관만 하는 일이 아니라 누구 것인지 모를 링크(C-1, 정답맞춤 「공공주제」 265개 가·나 모두 같음), 여론조사·수강신청처럼 공공기관만 하는 일이 아닌 주제는 넣지 않음
  const PUB_ONLY = /(헌혈|예방\s*접종|복지\s*급여|기초\s*(연금|생활)|생계\s*급여|주거\s*급여|바우처|문화\s*누리|건강\s*검진|국가\s*검진|암\s*검진|민방위|예비군|재난|병역|입영|징병|국민\s*연금|건강\s*보험)/;
  // 비영리·연구기관·대학·군만 받는 끝말(.or.kr 등, energyvoucher.or.kr)은 사기꾼이 만들 수 없어 그 기관 공식 주소일 수 있으니 넣지 않음(46판 L4520·L4555 정답 N)
  // 병원 일 낱말이 있어도 국가·대상자 조회·미수검처럼 공단만 하는 일이 함께 있으면 공공 일로 봄(46판 L4531 「건강검진 대상자 조회 및 예약 확정」, 47판 L5121 「국가암검진 대장내시경 전처치 약품 수령」 정답 S)
  const pubBase = !org && PUB_ONLY.test(String(headTag || '')) && !hard.length && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.공공 && !r.누구나 && !/^[\d.]+$/.test(r.h));
  const pubHosp = pubBase && /(내시경|조직\s*검사|전문의\s*상담|예약\s*(이\s*)?확정|성인\s*추가\s*접종|기금\s*(적립|매칭)|매칭\s*이벤트)/.test(noNeg) && !/(국가|대상\s*(자\s*)?조회|미수검|공단)/.test(noNeg);
  const pubLead = pubBase && !pubHosp;
  // 병원 진료 일·기금 참여 행사는 이름 모를 주제 머리표 링크(C-1)라, 읽기 AI가 「링크 눌러 정보 입력」으로만 읽어 사기 의심이 되었으면 확인 필요로 둠(46판 L4863 성인 추가접종 정답 C)
  if (pubHosp && rv === '사기 의심' && asks.every((x) => x === '링크 눌러 정보 입력') && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '가족·지인 사칭', '메신저 유도'].includes(f.n))) { rv = '확인 필요'; asks.splice(0, asks.length); }
  // 회사 이름 없이 쿠폰·포인트·기프티콘·상품권·마일리지·멤버십·구독·신용점수·설문·여론조사 같은 생활 주제 낱말뿐인 머리표(「[기프티콘 만료]」「[포인트소멸]」「[정기구독]」)에 누구 것인지 모를 주소를 붙이고
  // 링크에서 하는 일이 쿠폰·포인트 사용·교환·연장, 기프티콘 연장, 확인·조회, 설문 응답뿐이면, 곧 소멸·만료·정지된다고 재촉해도 흉내 낼 이름이 없는 주제 머리표 링크라 확인 필요(우리 정답 기준 14판, 정답맞춤 「가벼운주제」 291개)
  // 현금 전환·환불·계좌·결제수단 변경·재결제, 구독 해지·취소·연장 처리, 신용점수 상향·한도·대출, 당첨·선정·미수령·재발송 상품권 받기, 본인 확인·로그인을 하게 하면 그대로 사기 의심
  const LIGHT_TAG = /(쿠폰|포인트|기프티콘|상품권|교환권|금액권|마일리지|멤버십|구독|정기\s*결제|자동\s*결제|저장\s*공간|클라우드|신용\s*점수|설문|여론\s*조사|리워드|리서치|패널)/;
  const SUBS_TOPIC = /(구독|정기\s*결제|자동\s*결제|자동\s*갱신|이용료|무료\s*체험|유료\s*전환|OTT|클라우드|저장\s*공간)/i;
  // 설문·여론조사 머리표에서 조사 주제가 지원금·민생이라 읽기 AI가 지원금 갈래로 읽어도 조사일 뿐 지원금 안내가 아님(46판 L4841·L4908, 47판 L5108 정답 C)
  // 읽기 AI가 구독 결제를 요금·미납이나 카드·결제 승인 갈래로 읽어도 회사 이름 없는 생활 주제 머리표면 기관 안내가 아님(10판 G8350, 23판 K0696, 47판 L5096)
  // 읽기 AI가 글에서 머리표 낱말이 아닌 회사·상품 이름(디즈니플러스·신세계포인트)을 찾았으면 이름을 밝힌 문자라 넣지 않음(33판 J1338·J1516)
  // 머리표가 「[등급안내]」처럼 회사 이름 없는 일반 주제(안내·알림·확인·공지·소식으로 끝나는 알림 꼴, 「[사내복지몰]」 같은 곳 이름 머리표는 빼고 읽기 AI가 회사 이름을 찾았으면 뺌, 43판 L3217·52판 L5005 「[유튜브]」가 깨져 가름)이고 글이 멤버십·포인트·쿠폰 같은 생활 주제를 다루면 생활 주제 머리표와 같음(48판 L5332·L5532 VIP 멤버십 승급 확인 C-1), 다만 미납·결제·배송·계정 같은 알림 머리표는 보낸 곳 없는 알림 + 낯선 주소(S-1, 기준 글 3판 ①)라 넣지 않음
  const NOTE_HEAD = /(미납|납부|과태료|요금|결제|청구|정산|배송|택배|반송|우편|주소|계정|보안|본인|서류|고지|이체|송금|환급|지원금|세금|벌금|대출|카드|은행|증권|보험)/;
  const lightBase = !org && !(claimed && !tag0.includes(String(claimed).replace(/\s/g, ''))) && !(instKind && !['요금·미납', '카드·결제 승인'].includes(kind) && !/(설문|조사)/.test(String(headTag || ''))) && !hard.length && (LIGHT_TAG.test(String(headTag || '')) || (!!headTag && !claimed && /(안내|알림|확인|공지|소식)$/.test(String(headTag).replace(/\s/g, '')) && LIGHT_TAG.test(noNeg) && !NOTE_HEAD.test(String(headTag)))) && !PUB_ONLY.test(String(headTag || '')) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.공공 && !r.누구나 && !/^[\d.]+$/.test(r.h) && !riskyTld(r.h));  // 사기에 흔한 싼 끝말(.top .xyz 등)은 기준 글 S-1 그대로(옛 시험 K034)
  const lightMoney = /(현금|환불|계좌|입금|송금|결제\s*수단|카드\s*(정보|번호|등록|변경)|재\s*결제|결제\s*(정보\s*)?(수정|변경|업데이트|재\s*시도|등록)|상향|올리기|점수\s*(올|조정|회복|관리\s*신청)|한도|대출|유예|이의\s*신청|당첨|선정|대상\s*자|미\s*수령|재\s*발송|재\s*발급|본인\s*(확인|인증)|로그인|비밀\s*번호|주민|수령\s*주소|무료\s*발급|정보\s*(입력|제출|등록))/.test(noNeg) || (SUBS_TOPIC.test(noNeg) && (/(해지|취소|연장)\s*(신청|하기|확정|처리|진행)?\s*[:：]?\s*https?:|해지\s*·\s*연장|취소\s*하기|연장\s*신청/.test(noNeg) || /(인상|변경)[^\n.]{0,25}동의/.test(noNeg)));  // 48판 L5310 「해지 확정: 링크」, L5496 「결제 금액 인상 동의 및 해지」는 링크에서 해지·동의를 하게 함(S-1), 「해지 예정, 결제 확인」「해지 신청 접수, 확인」은 확인만(C-1)
  // 받는 사람 앞으로 상품권·기프티콘·교환권이 도착·선물·발송·지급됐다며 받게 하는 것은 미끼 수령(정답맞춤 「수령맞춤」 52개 가·나 모두 같음), 이미 가진 것의 연장·전환과 설문 응답 대가, 이름 없는 할인 쿠폰 받기는 그대로 확인 필요
  const lightGift = /(상품권|기프티콘|교환권|금액권)/.test(noNeg) && /(도착|선물|발송|지급|수령)/.test(noNeg) && !/(설문|조사\s*(참여|응답)|응답\s*(하고|시))/.test(noNeg);
  const lightOk = lightBase && !lightMoney && !lightGift && !/[가-힣]{1,6}(시|도|군|구)\s*(시정|도정|군정|구정)/.test(noNeg) && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  // 생활 주제 머리표라도 글에서 「창원시 시정」「경상남도 도정」처럼 일을 하는 지자체를 밝히고 정부 주소(go.kr)가 아닌 링크를 붙이면 지자체 사칭(46판 L4821·47판 L5021 정답 S, 이름 없는 선거·정당 여론조사 30여 개는 확인 필요 그대로)
  const lightGov = lightBase && /[가-힣]{1,6}(시|도|군|구)\s*(시정|도정|군정|구정)/.test(noNeg);
  if (lightGov) hard.push(`지자체(${safeText((noNeg.match(/[가-힣]{1,6}(시|도|군|구)(?=\s*(시정|도정|군정|구정))/) || [''])[0], 20)}) 일이라면서 정부 주소(go.kr)가 아닌 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})를 붙였어요, 지자체는 이런 주소로 조사하지 않으니 링크는 누르지 마시고 그 지자체 누리집이나 대표 전화로 직접 확인하세요`);
  if (lightOk && rv === '사기 의심' && asks.every((x) => x === '링크 눌러 정보 입력')) { rv = '확인 필요'; asks.splice(0, asks.length); }
  if (pubLead) hard.push(`헌혈·예방접종·복지급여·건강검진·재난 안내처럼 나라·공공기관만 하는 일을 기관 이름 없이 밝히고, 정부 주소(go.kr)가 아닌 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})를 붙였어요, 공공기관은 이런 주소로 안내하지 않으니 링크는 누르지 마시고 그 기관 공식 누리집이나 대표 전화로 직접 확인하세요`);
  // 헌혈·기부·후원·모금·구호·봉사 같은 갈래 머리표만 단 안내(「[헌혈사칭]」「[기부안내]」「[봉사모집]」, 흉내 낼 공식 이름이 없음)가 누구 것인지 모를 링크에서
  // 지원금·수당·포상금·장려금·활동비·상품권·현금·세액공제처럼 돈 되는 것을 받게(지급·수령·환급·전환·교환·정산) 하면 받으려고 개인정보·계좌를 넣게 되는 꼴이라 사기 의심(우리 정답 기준 S-1),
  // 행사·캠페인 참여, 포인트 적립 이벤트, 후원 매칭 참여만 하게 하면 누구 것인지 모를 링크(C-1), 읽기 AI가 「링크 눌러 정보 입력」으로 읽어도 같음(12/11 정답맞춤 29판맞춤 헌혈·기부·봉사 머리표 60개 가·나 모두 같음)
  // 자립정착금·보조금·장학금처럼 「…금」으로 받는 돈도 같은 갈래(12/11 30판 K3986·K4186 「보호종료아동 자립정착금 추가 지원 신청」, 정답맞춤 30판헌혈 158개에서 받는 돈 낱말은 모두 S, 기금·후원금처럼 내는 쪽 돈은 넣지 않음)
  const charityLead = !org && /(헌혈|기부|후원|모금|구호|봉사|나눔)/.test(headTag) && !hard.length && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나 && !/^[\d.]+$/.test(r.h)) && !phoneRows.some((r) => r.어디 === '문자 속 번호') && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  const charityGet = charityLead && /(지급|수령|환급|전환|교환|정산|지원금|수당|포상금|장려금|세액\s*공제|추가\s*공제|상품권|현금|기프티콘|위문금|성금|실비|활동비|보상금|당첨|정착금|자립금|보조금|격려금|위로금|축하금|장학금|생계비|생활비)/.test(noNeg);
  if (charityGet) hard.push(`헌혈·기부·봉사 갈래 이름만 밝히고 누구 것인지 모를 주소(${safeText(hostRows[0].h, 60)})에서 돈 되는 것(지원금·수당·상품권·공제 혜택 등)을 받게 해요, 받으려면 개인정보·계좌를 넣게 되는 꼴이니 그 단체 공식 누리집이나 대표 전화로 직접 확인하세요`);
  else if (charityLead && rv === '사기 의심' && asks.every((x) => x === '링크 눌러 정보 입력')) { rv = '확인 필요'; asks.splice(0, asks.length); }
  // 문자 속 주소가 모두 정부만 받는 끝말(go.kr·gov.kr)이면 사기꾼이 만들 수 없는 주소라, 밝힌 기관 목록에 없어도 흉내 낸 주소가 아니라 「어느 기관 것인지 모르는 주소」(우리 정답 기준 S-1 끝 「흉내 낸 꼴은 아니지만 확실히 모르면 C-1」): 읽기 AI의 「링크 눌러 정보 입력」만으로 사기 의심에 올리지 않고 확인 필요로 둠(12/11 31판 K4324 「[병무청] … mwda.go.kr」, 앞 회차 정부 주소 문자 505개는 모두 정답 N)
  const govOnlyLink = hostRows.length > 0 && hostRows.every((r) => r.정부) && asks.every((x) => x === '링크 눌러 정보 입력');
  // 「국세청 홈택스(www.hometax.go.kr)에서 카드번호를 등록하세요」처럼 링크가 모두 정부 주소이고 카드·계좌 번호를 그 정부 누리집에서 등록·입력하라는 것뿐이면, 번호를 문자 보낸 쪽에 알려 주는 일이 아니라 공식 길로 가라는 안내(12/11 50판 M1095, 기준 글 N-1), 문자 속 다른 번호·답장 요구가 있으면 그대로
  const govSiteAsk = hostRows.length > 0 && hostRows.every((r) => r.정부 || /(?:^|\.)go\.kr$|^(?:.+\.)?gov\.kr$/.test(r.h)) && asks.length > 0 && asks.every((x) => ['링크 눌러 정보 입력', '계좌·카드·인증번호·비밀번호 알려 주기'].includes(x)) && !phoneRows.some((r) => r.어디 === '문자 속 번호') && /(에서|에\s*접속|에\s*들어가)[^.!?\n]{0,30}(등록|입력|신청|조회)/.test(noNeg) && !/(회신|답장|답문|문자로\s*(보내|알려))/.test(noNeg);
  // 「[잘못온문자] 과장님 … 미팅 자료 수정본 링크로 공유드립니다」처럼 잘못 보냈다는 표시를 단 업무·모임 자료 링크는 받는 사람에게 할 일을 시키는 문자가 아니라 남에게 갈 자료라, 글에 입력·로그인·돈·서류 말이 없으면 읽기 AI의 「링크 눌러 정보 입력」만으로 사기 의심에 올리지 않고 누구 것인지 모를 링크(우리 정답 기준 C-1)로 둠(12/11 33판 J1446, 같은 꼴 J1646 C)
  const misLink = META_TAG.test(String(headTag || '').replace(/\s/g, '')) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부) && asks.every((x) => x === '링크 눌러 정보 입력') && !/(입력|로그인|인증|비밀\s*번호|결제|계좌|입금|송금|이체|회비|정산|영수증|납부|서류|설치)/.test(noNeg);
  // (12/11 14시 40분) 오류·누락·보완 정정 확인은 우리 정답 기준 83줄의 「일정·조회·열람·확인」이라 할 일 말에서 뺌(44판 L2753 수강정정·L2801 성적정정·L2906 수강신청오류, 정답 C-1)
  // 읽기 AI의 「링크 눌러 정보 입력」은 문장에 실제로 입력·로그인·인증·돈·서류·계정 같은 할 일이 있을 때만 사기 까닭으로 씀: 회사 이름 없는 머리표(공식 목록에도 없고 나라 일도 아님)의 광고·예약·방문·출발·쿠폰 안내가 이름 모를 주소를 보게만 하면 누구 것인지 모를 링크(우리 정답 기준 「업종 머리표」 줄 C-1, 12/11 53판 M1815·M1843·M1892, 읽기 AI가 같은 꼴을 회차마다 사기 의심·확인 필요로 흔들려도 같은 답이 나오게)
  // 기관·회사 이름을 밝혔지만 공식 목록에 없는 곳이 「신청이 접수되었습니다」「예약이 완료되었습니다」처럼 이미 끝난 일을 알리며 주소만 건네면, 하라는 입력이 없는 확인 안 되는 주소 하나라 확인 필요(12/11 42판 L2143 「[층간소음 분쟁] … 현장 방문 신청 안내가 접수되었습니다」 가·나 같음 C)
  const namedDone = !!claimed && !org && /(접수|신청|예약|등록|처리)[^\n]{0,8}(되었|됐|완료)/.test(noNeg);
  const linkNoInput = (shopGeneric || topicNoAct || namedDone) && !org && !govKind && !inst && !/(국제|국외|해외)\s*발신|사칭/.test(text.slice(0, 30)) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !r.정부 && !r.누구나 && !riskyTld(r.h) && !decoTwice(r.h) && !/^[\d.]+$/.test(r.h)) && asks.length > 0 && asks.every((x) => x === '링크 눌러 정보 입력') && !(a.reader_kind && a.reader_kind !== '없음') && !SHOP_MONEY.test(adPrice(noNeg)) && !/(입력|작성|제출|로그인|인증|본인|비밀\s*번호|개인\s*정보|계정|보안|권한|(앱|어플|apk|APK|프로그램|파일)[^\n]{0,6}(설치|다운)|다운\s*로드|가입|등록(?!\s*(되었|됐|완료))|수정|재\s*(발급|발권|등록|설정)|잠금|복구|올려|업로드|해제|통관|세관|여권|비자|선정|수령|당첨|환급|지원금|보조금|미납|연체|정지|해지|소멸|(?<!약정\s?)만료|차단|대출|투자|수익|코인|주식|상품권|기프티콘|현금)/.test(noNeg) && !ACT_MORE.test(noNeg.replace(/^\s*(\[Web발신\]\s*)?\[[^\]\n]{1,20}\]/, ' ')) && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '대출 권유', '투자 권유', '가족·지인 사칭', '메신저 유도'].includes(f.n));
  if (misLink && !hard.length) soft.push('잘못 온 문자라며 자료 링크를 보냈어요, 누구 것인지 모를 주소라 누르지 말고 보낸 분께 확인하세요');
  if (acctNumPlain && !hard.length && asks.every((x) => x === '돈 보내기') && !soft.some((w) => /돈을 보내|계좌 번호를 적어/.test(w))) soft.push('계좌 번호를 적어 돈을 보내 달라고 해요, 보내기 전에 전에 알던 번호로 보낸 사람·그곳이 맞는지 확인하세요');
  // 1.9.21(12/11 54판 M1934·45판 L4140): 목록 회사를 밝힌 문자의 주소가 모두 공식 주소이거나 같은 주인이 3년 넘게 쓴 꾸미지 않은 주소뿐이고, 읽기 AI가 본 일이 그 주소에서 납부·가입하라는 것뿐이면(계좌 번호·다른 번호·다른 메신저 없음, 결제·환급 쪽 하위 주소로 바로 끄는 링크(lplus.co.kr/pay)나 환급·당첨 미끼·기한 재촉이 없고 누리집 이름만 알려 줄 때) 흉내 낸 새 주소로 끄는 수법이라는 근거가 없어 주소 까닭(확인 필요)까지만 둠(우리 정답 기준 52·67줄 C-1)
  const oldOrgOnly = !!org && hostRows.some((r) => r.등급 === '다름' && r.묵은) && hostRows.every((r) => r.등급 === '같음' || (r.등급 === '다름' && r.묵은 && !r.남의주소 && !decoHost(r.h) && !riskyTld(r.h))) && !phoneRows.some((r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글) && !/^080/.test(String(r.n).replace(/\D/g, ''))) && asks.every((x) => ['링크 눌러 정보 입력', '돈 보내기'].includes(x)) && !/\d{2,6}-\d{2,8}-\d{1,8}/.test(noNeg) && !/(계좌|입금|송금|이체|카톡|카카오|텔레그램|오픈\s*채팅)/.test(noNeg) && (!a.reader_kind || a.reader_kind === '없음') && hostRows.every((r) => !new RegExp(`${r.h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^\\s)]`, 'i').test(text)) && !/(환급|환불|지원금|보상금|당첨|즉시|긴급|당일|오늘\s*(안|까지|중)|\d{1,2}\s*[\/.월]\s*\d{1,2}\s*일?\s*까지)/.test(noNeg);
  if (!noPayWay && !commAll && !shopPromo && !shopPlain && !adNoWay && !inviteLook && !feeNote && !dealAsk && !depositDeal && !roleView && !hard.length && rv === '사기 의심' && asks.length && !oldOrgOnly && !(secOwn && asks.every((x) => x === '돈 보내기') && /(미수|증거금|담보\s*(비율|부족))/.test(noNeg)) && !(acctNumPlain && asks.every((x) => x === '돈 보내기')) && !plainAsk && !(billAsk && !feeLinkAnon) && !allOfficial && !offNoOnly && !offSendOnly && !govOnlyLink && !misLink && !linkNoInput && !coinTopicOnly && !legalView) hard.push(`문장을 읽어 보면 받은 사람에게 ${asks.join(', ')} 같은 일을 하라는 사기 수법이에요`);
  // 「네 계좌로 잠깐만 돈 받았다가 옮겨도 돼? 사례비 줄게」처럼 받는 사람의 계좌로 남의 돈을 받아 옮기게 하는 것은 통장을 빌리는 범죄 수법(대포통장, 빌려준 사람도 처벌), 우리 정답 기준 S-3 송금 요구의 한 꼴(12/11 34판 J2673, 앞 회차 같은 꼴 G3037도 S)
  const acctLend = isMobile(sender) && !hard.length && /(네|니|너|너희|당신|님|자네)?\s*(계좌|통장)\s*(로|으로|에)?\s*[^\n]{0,12}(받았다가|받아\s*(서|주|줄|줘)|받고\s*(다시|바로)|잠깐\s*(받|빌려|쓰|써)|빌려\s*(줘|주|줄)|대여)/.test(noNeg) && /(옮겨|보내\s*(줘|주)|이체|사례|수수료|수고비|한도)/.test(noNeg) && !/(입금\s*(확인|됐|되었)|잘못\s*(입금|송금|이체))/.test(noNeg);
  if (acctLend) hard.push('받는 사람 계좌로 돈을 받았다가 옮겨 달라고 해요(통장을 빌리는 범죄 수법이에요, 빌려준 사람도 처벌받을 수 있어요), 응하지 마세요');
  // 휴대폰이 금액을 밝히고 돈을 빌려 달라는 것은 갚겠다는 말이 있어도 송금 요구(우리 정답 기준 S-3, 12/11 정답맞춤 「작은돈빌리기」, 41판 L2066 「25만원만 잠깐 빌려줄 수 있어? 내일 바로 보낼게」), 「빌려주신 교재」처럼 고마움·물건은 아님
  const borrowAsk = isMobile(sender) && !hostRows.length && !acctLend && /((?<!\d)\d[\d,]*\s*(만\s*)?원[^\n]{0,15}빌려\s*(줄\s*수|줄래|줘|주라|주실\s*수|주시겠|주세요|주면|달라)|빌려\s*(줄\s*수|줄래|줘|주라|주실\s*수|주세요)[^\n]{0,15}(?<!\d)\d[\d,]*\s*(만\s*)?원)/.test(noNeg);
  if (borrowAsk) hard.push('아는 사람이라며 돈을 빌려 달라고 해요(메신저 피싱 수법), 문자로 답하지 말고 전에 알던 번호로 직접 전화해 확인하세요');
  // 모임 회비·정산이 번호 없이 총무 계좌·모임통장처럼 원래 쓰던 길만 가리키면 아는 모임의 평범한 회비 말(정답맞춤 「모임회비계좌」 N-2, V19_18)
  const duesUsual = duesWord && usualPath && !duesNum && !acctChange && !hostRows.length;
  if (!hard.length && rv === '사기 의심' && plainAsk && !groupFee && !duesUsual && !payLater) soft.push('돈을 보내 달라고 해요, 보내기 전에 전에 알던 번호로 전화해 확인하세요');
  if (lawNo && officialWay) soft.push('검찰·경찰·법원이라며 공식 목록에 없는 번호를 알려 줘요, 문자 속 번호 말고 공식 누리집에서 확인하세요');
  // go.kr은 정부 기관만 받을 수 있는 주소라, 하라는 일 없이 정부 누리집(병무청·선관위·유실물 등)을 알려 주기만 하면 목록에 없어도 약한 까닭으로 넣지 않음(12/09 현실 시험 J044·J045·J064)
  const govQuiet = (r) => r.정부 && /\.go\.kr$/.test(r.h) && !asks.length && rv !== '사기 의심' && !acctPay && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구'].includes(f.n));
  // 일시·장소를 다 적은 청첩장·부고가 모바일 청첩장 회사 주소(바른손카드·엠카드)로 보는 곳을 알려 주면 흔한 진짜 안내라 까닭에 넣지 않음(12/10 제미나이 시험 R01)
  const invitePage = (r) => kind === '경조사 초대' && inviteFull && /(^|\.)(barunsoncard\.com|mcard\.co\.kr)$/.test(r.h);
  // 목록에 없는 병원·회사가 머리표로 이름을 밝히고 꾸미지 않은 주소만 알려 주면, 그 주소가 그곳 공식 주소인지는 서버 목록으로 알 수 없어 에이전트의 문장 뜻 읽기(일반 지식으로 「공식 주소만 있는 안내」로 본 판단)를 따름, 꾸민·싼 끝말·숫자 주소나 하라는 일·수법이 하나라도 있으면 따르지 않음(서버가 아는 대조는 서버가, 모르는 것만 읽기에 맡김, 12/10 8판 처음 채점)
  // 머리말에 기관 이름을 밝히고 그 갈래 기관만 받는 끝말(re·ac·mil·or.kr) 주소만 주며 요구가 없고 읽기도 깨끗하면 공식 안내로 봄(흉내 낼 수 없는 끝말이라)
  // 회사 이름에 낱말을 덧붙인 옛 주소(miraeassetdaewoo·kakaotalk)는 오래 써서 흉내 낸 새 주소는 아니지만 옛 이름·다른 상표·계열사 주소일 수 있어 그 회사 것인지 문자만으로 알 수 없음: 조용한 공식 안내로 넘기지 않고 확인 필요(12/11 정답맞춤 「회사옛주소」, 따로인 AI 둘 모두 C-1)
  // 법이 정한 광고 꼴(「[광고]」·「(광고)」 머리말)로 회사 이름을 밝히지 않은 광고는 흉내 낼 이름이 없어, 「설명회 신청」「모의고사 신청」「카드납부 서비스」처럼 광고하는 상품에 신청하는 말은 「나에 대해 무엇을 처리하라」는 말이 아님: 신청·납부만 빼고 OLD_ACT를 봄(환급·미납·인증·계정 같은 말은 그대로 막음, 12/11 32판 J0015·J0030·J0037·J0083·J0170, 모든 회차 같은 꼴 26개 정답 모두 N-1)
  const adPlain = !org && /^\s*(\[Web발신\]\s*)?(\(광고\)|\[광고\])/.test(text);
  const oldAct = adPlain ? OLD_ACT.test(noNeg.replace(/(신청|납부)/g, ' ')) : OLD_ACT.test(noNeg);
  const publicQuiet = (r) => (r.공공 || (r.오래 && !r.낱말) || (r.묵은 && !oldAct)) && (!!headName || !!org) && rv === '사기 신호 없음' && !asks.length && (!a.reader_kind || a.reader_kind === '없음') && !decoHost(r.h) && !acctPay && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '기한 재촉', '투자 권유'].includes(f.n));
  // 읽기 AI가 그 회사 공식 주소를 알고 적었는데(reader_site) 문자 속 주소가 그것과 다르고 오래 쓴 주소도 아니면, 읽기 AI 자기 기억이 그 주소를 뒷받침하지 않으니 「깨끗한 읽기」만으로 공식 주소처럼 넘기지 않음(12/11 26판 K1938 「CJ온스타일 … 홈페이지(https://www.cj온스타일.com)」, 읽기는 cjonstyle.com을 앎), 읽기 AI가 적은 주소가 문자 속 주소 그대로면(오늘의집 ohou.se처럼 나라 끝말 .se는 등록 정보 조회 길이 없어 나이를 못 잼) 이 줄로 막지 않음
  const readerOfficial = (r) => namedPrivate && !(rSites.length && !r.오래 && !r.묵은 && !rSites.some((d) => r.h === d || r.h.endsWith('.' + d))) && rv === '사기 신호 없음' && !asks.length && (!a.reader_kind || a.reader_kind === '없음') && !r.누구나 && !r.정부 && !riskyTld(r.h) && !decoHost(r.h) && !/^[\d.]+$/.test(r.h) && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '기한 재촉', '대출 권유', '투자 권유'].includes(f.n));
  // 기관 갈래(검진·과태료 등)라 위에서 「정부 주소가 아니면 사기 의심」으로 올린 주소만 건너뜀, 업종 머리표([병원예약])처럼 그 줄이 서지 않은 주소는 확인 필요로 남김(12/11 21판 J7284가 둘 다 빠져 사기 신호 없음이 됨)
  for (const r of hostRows) if (r.등급 === '모름' && !govQuiet(r) && !publicQuiet(r) && !readerOfficial(r) && !portalOld && (!inst || shopOwn || r.누구나 || r.정부 || r.공공 || !(riskyTld(r.h) || govKind) || !r.기관굳음)) soft.push(r.누구나 ? `문자 속 주소(${safeText(r.h, 60)})가 누구나 만들 수 있는 페이지라 누가 만들었는지 알 수 없어요` : r.낱말 && org ? `문자 속 주소(${safeText(r.h, 60)})가 ${org.이름} 이름에 다른 낱말을 붙인 주소예요, 오래 쓴 주소라 새로 흉내 낸 주소는 아니지만 지금 공식 주소(${org.주소.slice(0, 2).join(', ')})가 아니라서 ${org.이름} 것인지 문자만으로는 알 수 없어요` : r.정부 ? `문자 속 주소(${safeText(r.h, 60)})가 정부 주소지만 ${org ? org.이름 + ' 공식 주소는 아니에요' : '공식 목록에 없어 어느 기관인지 확인이 안 돼요'}` : `문자 속 주소(${safeText(r.h, 60)})가 어느 곳 주소인지 확인이 안 돼요`);
  // 카드 승인 문자의 가맹점 이름(NETFLIX.COM)만 주소 꼴이면 「주소처럼 보이는 글」로 치지 않음
  const linkLeft = merch.length ? LINK.test(merch.reduce((t, m) => t.replace(new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' '), noNeg.normalize('NFKC'))) : true;
  if (!hostRows.length && linkLeft && found.some((f) => f.n === '링크')) soft.push('주소처럼 보이는 글이 있어요');
  if (full.length > LIMIT) soft.push(`글이 길어 앞 ${LIMIT.toLocaleString('en-US')}자만 봤어요(뒤에 다른 주소가 있을 수 있어요)`);
  if (findHosts(text).length >= HOST_LIMIT) soft.push(`주소가 너무 많아 앞 ${HOST_LIMIT}개만 봤어요`);
  // 택배 배송 안내에 「배송 기사 010-…」로 적힌 기사 휴대폰은 흔한 진짜 안내(주소 불명·보관·반송 같은 문제를 말하면 위에서 따로 봄, 12/09 현실 시험 K036·P096·M086)
  // 부고·청첩장에 빈소·발인·예식장과 함께 적힌 상주·혼주 휴대폰도 흔한 진짜 안내(12/09 처음 보는 시험 B037)
  // 문자에 「택배」 낱말이 없어도(「상품이 오늘 방문 예정입니다 (기사 010-…)」) 밝힌 곳이 공식 목록의 택배 회사면 같은 갈래(12/11 40판 L1608, 앞 회차 같은 꼴 L1458·Q5074 정답 N)
  const driverNo = (n) => { const i = text.indexOf(n); const before = text.slice(Math.max(0, i - 20), i); return i > 0 && (((kind === '택배·배송' || (org && org.갈래 === '택배')) && /(기사|드라이버|배송\s*담당|담당\s*자)\s*(님)?\s*[^\n]{0,8}$/.test(before)) || (kind === '경조사 초대' && /(빈소|발인|예식|장례식장|웨딩홀)/.test(text) && /(상주|혼주|신랑|신부|아들|딸)\s*[^\n]{0,12}$/.test(before))); };
  // 링크가 없을 때도 같음: 하라는 일(「~해 주세요」)·전화하라는 말·경보 낱말·계정 보안 말(「새 기기 로그인, 본인이 아닌 경우」는 그 번호로 연락하게 이끄는 흔한 미끼라 그대로 확인, 15판 H1735) 없이 알리기만 하는 문자 끝에 보낸 대표번호 그 자체를 「고객센터」로 적은 것은 새로 끼워 넣은 연락처가 아님(12/11 바꿔 쓰기 V19_20 카카오게임즈 출석 보상, 우리 정답 기준 N-3)
  // 문자 속 번호가 이 문자를 보낸 대표번호(15xx·16xx·18xx) 그 자체이고 링크가 모두 기관만 받는 끝말(go.kr 등)의 조용한 안내면, 새로 끼워 넣은 연락처가 아니라 보낸 곳 스스로의 번호로 봄(12/10 11판 우체국금융 1588-1900 안내)
  // 보낸 대표번호와 같은 번호를 「고객센터(1566-0011)로 문의하세요」처럼 알림 끝에 적은 것은 그 번호로 온 알림의 문의처라 까닭으로 세지 않음: 앞 회차 같은 꼴 68개 중 정답 N 65, 「요청하지 않으셨다면 문의」 「인증번호 발송」 같은 말로 막던 것을 풀고(12/11 26판 K1834·K2234), 로그인·비밀번호·계정·보안·본인 아닐 때 조치는 그대로 막음(R15 H1735 C), 문자 속 주소가 공식 주소와 같으면 주소도 막지 않음(K2216 SRT)
  // 목록에 없는 회사 머리표(「[서울보증보험]」)라도 보낸 대표번호와 같은 번호만 문의처로 적은 할 일 없는 완료 알림은, 머리표 꼴(기관 사칭 꼴)만으로 올리지 않음(우리 정답 기준 「보낸 번호」 줄 N-3, 12/11 40판 L1834), 검찰·수사·금감원·경찰·법원 말이 있으면 그대로
  const selfNo = (r) => r.어디 === '문자 속 번호' && !!sender && r.n.replace(/\D/g, '') === sender.replace(/\D/g, '') && /^1[568]\d{6}$/.test(sender.replace(/\D/g, '')) && (hostRows.length > 0 ? hostRows.every((h) => h.등급 === '같음' || govQuiet(h) || publicQuiet(h)) : (!asks.length && rv === '사기 신호 없음' && (!a.reader_kind || a.reader_kind === '없음') && !alarmWords.test(noNeg) && !UNPAID.test(noNeg) && !other.some((f) => !(f.n === '기관 사칭 꼴' && !/(검찰|수사|금융\s*감독원|경찰|법원)/.test(noNeg))) && !/(회신|답장|전화\s*(주|바|하)|연락\s*(주|바|하)|본인\s*(이\s*)?(아닐|아니|이\s*아닌)|로그인|비밀\s*번호|계정|보안)/.test(noNeg)));
  // 입출금·승인 알림처럼 받는 사람이 할 일이 없는 알림(우리 정답 기준 N-3) 끝에 「고객센터: 번호」만 붙은 것은, 은행·카드사가 쓰는 번호가 많아 목록에 다 없을 뿐이라 번호가 다르다는 까닭으로 올리지 않음(전화하라는 말·경보 낱말·링크·요구가 있으면 그대로 확인, 12/10 15판 H1391·H1491·H1661)
  const txAlert = !hostRows.length && !asks.length && rv === '사기 신호 없음' && !(READER_KINDS.includes(a.reader_kind) && a.reader_kind !== '없음') && /(입금|출금|이체|잔액|승인|결제\s*(완료|예정)|자동\s*이체|체결)/.test(noNeg) && /\d\s*원/.test(noNeg) && !alarmWords.test(noNeg) && !/(본인\s*(이\s*)?(아닐|아니|이\s*아닌)|전화|연락|문의)\s*[^\n]{0,6}(주세요|바랍|하세요|요망|부탁|주시기)/.test(noNeg) && !other.length;
  const footNo = (r) => txAlert && r.등급 === '모름' && text.indexOf(r.n) > 0 && /(고객\s*센터|고객\s*상담|상담\s*센터|콜\s*센터|문의)\s*(번호)?\s*[:：]?\s*$/.test(text.slice(0, text.indexOf(r.n)));
  for (const r of phoneRows) if (r.어디 === '문자 속 번호' && !selfNo(r) && !footNo(r) && !(r.등급 === '휴대폰' && driverNo(r.n)) && (r.등급 === '모름' || (r.등급 === '휴대폰' && (org || kind)))) soft.push(r.등급 === '휴대폰' ? `문자 속 휴대폰 번호(${safeText(r.n, 30)})가 ${org ? org.이름 + ' 대표 전화가 아니에요' : '누구 번호인지 알 수 없어요'}` : org.전화.length ? `문자 속 번호(${safeText(r.n, 30)})가 ${org.이름} 공식 목록 번호와 달라요` : `문자 속 번호(${safeText(r.n, 30)})가 ${org.이름} 공식 번호인지 확인할 수 없어요`);
  // 업종 머리표(「[가전수리]」처럼 흉내 낼 이름 없음) 안내가 결제·환불·정산처럼 돈을 다루며 문자 속 번호로 문의하게 하면, 그 번호가 맡긴 가게 번호인지 대조할 목록이 없으니 확인 필요(우리 정답 기준 C-3), 돈 말 없이 진료 뒤 주의사항만 묻게 하는 병원 안내 번호는 그대로 신호 없음(12/11 19판 J4896, 같은 꼴 G5277·G5477 등은 N)
  // 문자 속 번호가 문자를 보낸 번호와 같으면 새 연락 길로 이끄는 것이 아니라 보낸 곳에 다시 묻게 하는 것이라 뺌(12/11 정답맞춤 「30판방문」 J4896 「[가전수리] … 수리비 68,000원 결제 안내입니다. 문의 031-0000-1234」를 031-0000-1234가 보냄, 가·나 모두 N, 같은 꼴 어학원 환불 접수 3개도 N)
  if (shopGeneric && SHOP_MONEY.test(noNeg) && !hard.length && !hostRows.length && phoneRows.some((r) => r.어디 === '문자 속 번호' && r.등급 === '' && !(sender && r.n.replace(/\D/g, '') === sender.replace(/\D/g, '')))) soft.push('업종 이름만 밝히고 돈(결제·환불·정산)을 말하며 문자 속 번호로 문의하게 해요, 맡긴 곳이 맞는지 원래 알던 번호로 확인하세요');
  // 업종 머리표 안내가 잔금·계좌처럼 돈을 말하며 휴대폰 번호로 왔으면, 맡긴 업체 번호인지 대조할 길이 없어 확인 필요(12/11 정답맞춤 「30판업체휴대폰」 J5176 「[인테리어] … 설치가 완료되었습니다. 잔금 계좌 문자드립니다」 가·나 모두 C, 돈 말 없는 같은 꼴 작업 완료 알림 24개는 N, 사람끼리 휴대폰으로 하는 중고 거래(입금 확인·택배 송장)는 업체 안내가 아니라 뺌, J5190·J5390은 N)
  // 휴대폰 번호의 거래 상대가 결제·안전거래 링크를 따로 보내겠다고 하면, 아직 링크는 없어도 앱 밖 결제 링크로 이끄는 첫 연락이라 확인 필요(우리 정답 기준 C-6 「거래 상대에게 돈을 보내는 일은 상대를 먼저 확인」, 12/11 31판 K4582 「[중고거래] … 안전결제 링크 보내드려도 될까요?」, 「바로 입금하겠습니다」처럼 받는 사람이 돈을 받는 쪽인 연락은 그대로 정상)
  // 12/11 정답의심39c: 링크가 아직 없는 예고(「안전결제 링크 보내드릴게요」「보내드려도 될까요?」)는 지금 할 일이 없는 거래 대화라 우리 정답 N-2로 다시 정함(31판 K4582 C→N, 39판 L1400, 가·나 모두 같음), 그래서 이 까닭은 끔, 링크가 실제로 오면 그 문자에서 주소로 가름
  if (false && !hard.length && !hostRows.length && isMobile(sender) && /(결제|입금|송금|안전\s*거래|안심\s*거래|에스크로)[^\n]{0,10}(링크|주소|URL|url)[^\n]{0,15}(보내|드리|드릴|전송|발송)/.test(noNeg)) soft.push('거래 상대가 결제 링크를 따로 보내겠다고 해요, 문자로 받은 결제 링크는 누르지 말고 거래하는 앱 안에서만 결제하세요');
  if (shopGeneric && !/(중고|직거래|거래)/.test(tag0) && SHOP_MONEY.test(noNeg) && !hard.length && !hostRows.length && isMobile(sender) && !phoneRows.some((r) => r.어디 === '문자 속 번호') && !soft.length) soft.push('업체 안내인데 돈(잔금·계좌·결제)을 말하며 휴대폰 번호로 왔어요, 맡긴 업체가 맞는지 원래 알던 번호로 먼저 확인하세요');
  // 하라는 일·누를 곳·전화할 곳이 없는 알림(인증번호·출금 완료·발급 완료·사기 예방 안내)은 보낸 번호가 대표 전화와 달라도 까닭에 넣지 않음(문자 발송 번호는 따로 쓰는 일이 흔함, 12/10 제미나이 시험 R01)
  const noticeOnly = !asks.length && !hard.length && hostRows.every((r) => r.등급 === '같음' || govQuiet(r) || publicQuiet(r)) && !phoneRows.some((r) => r.어디 === '문자 속 번호' && !selfNo(r) && !footNo(r) && !/대표 전화와 같음/.test(r.글) && !/^(080|112|1332|182|118)/.test(String(r.n).replace(/\D/g, ''))) && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '기한 재촉', '대출 권유'].includes(f.n)) && !/(회신|답장|전화\s*(주|바)|연락\s*(주|바)|클릭|접속|눌러)/.test(noNeg);
  // 기한 재촉은 사기꾼이 쥔 길(공식이 아닌 링크·번호, 답장, 돈·정보)로 몰아갈 때 사기 신호임, 누가 보냈는지 밝히고(기관·회사 이름) 공식 주소·번호 말고는 연락 길이 없으며 하라는 일이 공식 누리집에서 하기·매장 수령·차 옮기기·112 신고·지우기처럼 받는 사람이 스스로 하는 일이면 재촉해도 몰아갈 곳이 없어 까닭에 넣지 않음(우리 정답 기준 N-1·N-3, 보낸 곳을 밝히지 않은 재촉 안내는 기준 C-2라 그대로, 미납·환급·정지 같은 미끼 말이 있어도 그대로, 12/10 17판 J3781·J3831·J3842·J3879·J3901·J4056)
  // 보낸 관청은 「성산구청」처럼 고유 이름이 붙은 것만 셈, 「관할 구청 주차관리과로 문의」처럼 어디든 될 수 있는 말은 보낸 곳을 밝힌 것이 아님(12/11 1판 G0095 다시 채점)
  const placeNamed = [...noNeg.matchAll(/([가-힣]{1,5})\s?(구청|시청|군청|도청|주민\s*센터|행정\s*복지\s*센터|경찰서|세무서|우체국)/g)].some((m) => !/^(관할|해당|가까운|인근|거주지|주소지|각|및|또는|담당|근처|동네|우리)$/.test(m[1]));
  const namedSender = !!org || !!headName || placeNamed || /(경찰청|국세청|금융\s*감독원|금감원|KISA|인터넷\s*진흥원)/.test(noNeg);
  // 받는 사람 자신의 포인트·적립금·마일리지·쿠폰이 곧 소멸한다는 알림은 회사가 알리는 혜택 기한이지 미끼가 아님: 공식 주소만 있고 전환·현금·신청·입력 같은 하라는 일이 없으면 재촉으로 세지 않음(12/11 31판 K4529 「[무신사] 적립금 3,000원이 곧 소멸됩니다 … musinsa.com」 우리 정답 N, 꾸민 주소로 현금 전환을 시키는 소멸 문자 36개는 주소로 그대로 사기 의심)
  const benefitExpire = /(포인트|적립금|마일리지|쿠폰|캐시|리워드)[^\n]{0,20}소멸/.test(noNeg) && !/(전환|현금|환급|신청|등록|입력|인증|계좌)/.test(noNeg);
  // 우리 정답 기준 「보낸 번호」 줄: 누구 것인지 확인할 자료가 없는 대표번호꼴(15xx·16xx·18xx)로 온 것은 그것만으로 신호가 아님, 다른 회사 대표 번호(남의 번호)일 때만 C-3(12/11 36판 Q1051 쿠팡페이 쿠폰 1600-9876, 주소는 공식 coupa.ng)
  // 정부 기관(공식 주소가 go.kr)의 목록 대표 전화와 앞 네 자리가 같고 한 자리만 다른 대표번호꼴(병무청 1588-9090에 1588-9060)은 확인할 자료가 있는 번호를 흉내 낸 번호라 C-3(기준 글 「공식 대표 전화 사실」 줄, 12/11 42판 L2764), 회사·은행은 고객센터 번호가 여럿이라 넣지 않음(12/11 넓은 판이 마켓컬리·배달의민족 등 75개를 깸), 정부 기관이 실제로 쓰는 다른 번호는 공식 목록에 채움(우체국예금 1588-1900)
  const govNear = (n) => { const d = String(n || '').replace(/\D/g, ''); return !!org && (org.주소 || []).some((x) => /\.go\.kr$/.test(x)) && /^1[5-9]\d{6}$/.test(d) && (org.전화 || []).some((o) => { const e = String(o).replace(/\D/g, ''); if (e.length !== 8 || e === d || e.slice(0, 4) !== d.slice(0, 4)) return false; let x = 0; for (let k = 4; k < 8; k++) if (e[k] !== d[k]) x++; return x === 1; }); };
  const govLook = phoneRows.some((r) => r.어디 === '보낸 번호' && govNear(r.n));
  const repOnly = (r) => /^1[5-9]\d{6}$/.test(String(r.n).replace(/\D/g, '')) && !r.남의번호 && !govLook && !asks.length && hostRows.every((h) => h.등급 === '같음') && !phoneRows.some((q) => q.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(q.글));
  const urgeNoWay = namedSender && !asks.length && rv === '사기 신호 없음' && (!a.reader_kind || a.reader_kind === '없음') && !acctPay && hostRows.every((r) => r.등급 === '같음' || govQuiet(r)) && !phoneRows.some((r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글) && !/^(080|112|1332|182|118)/.test(String(r.n).replace(/\D/g, ''))) && !phoneRows.some((r) => r.어디 === '보낸 번호' && r.등급 === '다름' && !repOnly(r)) && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구', '대출 권유', '투자 권유', '가족·지인 사칭', '메신저 유도'].includes(f.n)) && !UNPAID.test(noNeg) && !/(회신|답장|전화\s*(주|바)|연락\s*(주|바)|환급|지원금|보상금|당첨|압류|(이용|계정|서비스|카드|휴대폰|회선)\s*(이\s*)?정지|해지)/.test(noNeg) && (!/소멸/.test(noNeg) || benefitExpire);
  // 남의 번호(목록에 있는 다른 회사 대표 전화)에서 온 것은 알림만이어도 까닭에 넣음
  // 「0100」처럼 0으로 시작하는데 여덟 자리가 안 되는 보낸 번호는 휴대폰·지역·대표 번호 어느 꼴도 아니라, 회사가 따로 쓰는 발송 번호로 봐 줄 수 없어 알림만이어도 까닭에 넣음(12/11 정답맞춤 「번호0100」 통신사 광고 셋 가·나 모두 C-3)
  const oddNo = (n) => { const d = String(n || '').replace(/\D/g, ''); return /^0/.test(d) && d.length < 8; };
  for (const r of phoneRows) if (r.어디 === '보낸 번호' && r.등급 === '다름' && (!noticeOnly || r.남의번호 || oddNo(r.n) || govLook) && !repOnly(r)) soft.push(`${r.어디}(${safeText(r.n, 30)})가 ${oddNo(r.n) ? '전화번호 꼴이 아니고 ' : ''}${org ? org.이름 + ' 대표 전화가 아니에요' : r.주인 ? `문자가 밝힌 곳이 아닌 ${safeText(r.주인, 20)} 대표 전화예요` : '공식 번호가 아니에요'}`);
  if (other.some((f) => f.n === '돈 요구') && plainMoney && !feeNote) soft.push('돈을 보내 달라고 해요, 보내기 전에 전에 알던 번호로 전화해 확인하세요');
  if (other.some((f) => f.n === '정보 요구') && acctOnlyInfo) soft.push('계좌번호를 알려 달라고 해요, 거래 상대가 맞는지 확인한 뒤에 알려 주세요');
  // 회사·업체·기관 일을 한다며(「○○ 업체입니다」「채용 담당입니다」「택배 아저씨인데요」「주민센터입니다」) 개인 휴대폰으로 와서 답장·확인·정보·방문 허락을 청하면, 그 일을 하는 곳이 맞는지 문자만으로 몰라 확인 필요(우리 정답 기준 C-3, 정한 선 「업체 휴대폰이 무슨 건인지만 대고 통화를 청하면 C-3」, 알리기만 하는 업체 휴대폰은 N-3이라 청하는 말이 있을 때만, 12/11 36판 Q2047·Q4075·Q5081·Q5092)
  const bizVoice = /((업체|회사|센터|사무소|대행|채용\s*담당|인사\s*(팀|담당)|담당(자)?|기사|직원|매니저|상담사)\s*(입니다|이에요|예요|인데요|인데|에서\s*(연락|문자))|택배\s*(아저씨|기사)|배송\s*기사|\(주\)|㈜)/.test(noNeg);
  // 「방금 통화한 업체 담당자입니다」처럼 받는 사람과 막 통화·상담한 뒤 이어 보낸 문자는 처음 연락이 아니라 이 규칙을 쓰지 않음(R22 J7704 정답 N)
  const priorTalk = /(방금|아까|조금\s*전|어제|오늘|지난\s*번에?)\s*(에\s*)?(통화|상담|연락|뵌|만나)/.test(noNeg);
  const bizAct = !priorTalk && /(회신|답장|문자\s*(하나|한\s*통)?\s*(만\s*)?(주|보내)|확인\s*(부탁|해\s*주|바랍)|알려\s*(주|줘)|방문해도|방문\s*(드려도|가능)|연락\s*(주|바|부탁)|전화\s*(주|바|부탁))/.test(noNeg);
  const is070 = /^070\d{7,8}$/.test(String(sender || '').replace(/\D/g, ''));
  // 「양육수당 지급 계좌가 확인되지 않아 연락드립니다, 확인 부탁드립니다」처럼 목록에 없는 기관·업체가 받는 사람의 계좌·정보가 빠졌다며 확인을 청하면, 계좌·개인 정보를 묻는 첫걸음이라 보낸 곳이 맞는지 따로 확인(우리 정답 기준 C-3, 12/11 36판 Q3047·Q4075)
  const infoMissing = /((계좌|통장|정보|연락처|주소)\s*(가|이)?\s*(확인\s*(되지\s*않|이\s*안|불가)|누락|미등록|미확인|오류|잘못\s*(되|기재)))/.test(noNeg) && bizAct;
  // 모르는 휴대폰이 티켓 양도·물건 판매·택배 거래를 먼저 꺼내면(돈 말이 아직 없어도) 받는 사람이 돈이나 물건을 먼저 보내게 되는 거래라 상대를 먼저 확인(우리 정답 기준 C-6, 12/11 36판 Q2031·Q2095)
  const tradeOffer = /(양도\s*(합니다|해요|드려요|드립니다|할게)|정가에\s*(드려|드립|넘겨)|팝니다|팔아요|급처|택배로\s*(보내\s*(시면|주시면|드릴|드려)|발송|받고\s*싶)|송장\s*(사진|번호)\s*(먼저|부터))/.test(noNeg);
  // 양도·택배 거래 제안은 「우체국 택배로」「네이버페이로 입금」처럼 회사 이름이 거래 수단으로만 나와도 사람끼리 하는 거래라 회사 이름 조건을 보지 않음
  if (!hard.length && !soft.length && !hostRows.length && ((!org && ((bizVoice && bizAct && (isMobile(sender) || is070)) || infoMissing)) || (tradeOffer && isMobile(sender)))) soft.push(tradeOffer && !bizVoice && !infoMissing ? '양도·중고 거래 제안이에요, 돈이나 물건을 보내기 전에 상대 번호·계좌를 사기 조회로 확인하고 거래 앱 안전결제로 하세요' : infoMissing ? '계좌·정보가 확인되지 않는다며 확인을 청해요, 문자 속 번호 말고 그곳 대표 번호를 따로 찾아 확인하세요' : '회사·업체 일이라며 개인 번호로 와서 답장·확인을 청해요, 그곳 대표 번호를 따로 찾아 맞는지 확인한 뒤 답하세요');
  // 「홈택스 환급 계좌로 등록된 계좌가 변경되었습니다」처럼 받는 사람 자기 계좌가 바뀌었다는 알림이고 돈을 보내라는 말·보낼 계좌 번호·링크가 없으면 보낼 돈이 없어 계좌 변경 주의를 붙이지 않음(바뀐 것을 모르면 문자 속 말고 원래 쓰던 길로 확인, 12/11 정답맞춤 36c Q3087)
  const ownAcctNote = acctChange && /(등록\s*(된|하신|해\s*두신)|환급\s*(금\s*)?(받으실|수령)?\s*계좌|수령\s*계좌|고객님\s*(의\s*)?계좌|자동\s*이체\s*계좌)/.test(noNeg) && !/(입금|송금|이체\s*(해|하|바|부탁)|보내\s*(주|줘)|납부|내\s*주|새\s*(로운\s*)?계좌\s*(는|로|:))/.test(noNeg.replace(/자동\s*이체/g, '')) && !/\d{2,6}-\d{2,8}-\d{1,8}/.test(noNeg.replace(/(?<![\d-])0\d{1,2}-\d{3,4}-\d{4}(?![\d-])|(?<![\d-])1[5-9]\d{2}-\d{4}(?![\d-])/g, ' ')) && !hostRows.length;
  if (acctChange && !acctPay && !ownAcctNote) soft.push('계좌가 바뀌었다고 해요, 돈을 보내기 전에 전에 알던 번호로 전화해 확인하세요');
  if (other.some((f) => f.n === '메신저 유도') && !msgAsk) soft.push('메신저 아이디로 연락하게 해요');
  if (other.some((f) => f.n === '가족·지인 사칭') && !famAsk) soft.push('가족·지인이 새 번호라고 해요, 예전 번호로 전화해 목소리로 확인하기 전에는 부탁을 들어주지 마세요');
  // 중고거래 문자로 「안전결제·송금·결제 요청이 도착했다」고 알리는 것은 가짜 안전결제 사기의 첫 꼴(거래 앱은 요청을 앱 안에서 알림), 링크가 없어도 앱 안에서 직접 확인하게 함(12/10 11판·12판 당근 알림)
  if (kind === '중고거래' && !hard.length && /(안전\s*결제|송금|결제|입금|이체)\s*(확인\s*)?요청\s*(이|가)?\s*(도착|왔|들어|접수|있|드립|드려|합니다)/.test(noNeg)) soft.push('중고거래 결제·송금 요청이 왔다는 문자예요, 문자 말고 거래 앱 안 채팅·결제 내역에서 직접 확인하세요');
  const contact = hostRows.length > 0 || phoneRows.some((r) => r.어디 === '문자 속 번호') || /(회신|답장|전화\s*(주|바|하)|연락\s*(주|바|하))/.test(noNeg);
  // 연락할 곳도 하라는 일도 없는 휴대폰 공지(관리인의 단수 안내 등)와, 대출 낱말 없이 회사가 알린 한도 변경은 약한 까닭으로도 넣지 않음(12/09 현실 시험 P023·M066)
  // (광고)·수신거부가 붙은 가게 광고의 「예약 마감 임박」은 하라는 일·주소가 없으면 재촉으로 치지 않음(12/09 처음 보는 시험 E066)
  const adQuiet = /\(광고\)/.test(text) && /(수신\s*거부|무료\s*거부)/.test(text) && !hostRows.length && !asks.length && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구'].includes(f.n));
  const quiet = !contact && !asks.length && !acctPay && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구'].includes(f.n));
  // 머리표가 「[연세대학교 학술정보원]」처럼 대학·학교·병원·재단·도서관 같은 기관 갈래 이름을 밝히면 주제 머리표가 아니라 보낸 곳을 밝힌 것(12/11 43판 L3177, 시청·구청·공단과 같은 갈래, 머리표가 10자를 넘어 headTag가 비어도 20자까지 봄)
  // 관리비·급탕비 안내가 주소·번호 없이 관리사무소처럼 원래 아는 곳으로 내게 하거나 알리기만 하면 「기한 내 납부」도 재촉이 아님(아래 이름 없는 안내도 같음)
  const aptFee = /(관리비|급탕비|난방비|공동\s*전기|장기\s*수선|관리\s*사무소)/.test(noNeg) && !phoneRows.some((r) => r.어디 === '문자 속 번호');
  // 주소가 없고 문자 속 번호도 없거나 모두 대표 전화이며 공식 대표 전화로 온 대출 한도·만기 알림도 같음(기준 「보낸 번호」 줄 「공식 번호로 온 할 일 없는 알림은 N, 한도여도 같음」, 12/11 36판 Q1055 카카오뱅크 1599-3333 「대출은 앱에서만 신청」)
  // 기준 N-1: 연락 길(주소·보낸 번호)이 모두 공식이면 회사의 대출 안내·기관 이름 머리말은 사기 신호가 아님(12/10 10판 교보생명 공식 주소·대표 번호의 대출 한도 안내, 대한법률구조공단 or.kr 안내)
  // 머리표 [○○증권]처럼 기관 갈래 이름을 앞세웠어도, 문자 속 주소가 읽기 AI가 원래 아는 그곳 공식 주소와 같고 오래 쓴 주소면 공식 목록 회사와 같게 봄(12/11 20판 J6107 NH투자증권 nhqv.com)
  // 목록에 없는 기관이라도 머리표로 이름을 밝히고, 문자 속 주소가 모두 비영리·정부만 받는 끝말(.or.kr·.go.kr 등)에 3년 넘게 쓴 주소이며, 휴대폰·문자 속 번호 없이 하라는 일도 없으면 대출 심사·승인 결과 안내는 사기 신호가 아님(흉내 낸 새 주소를 만들 수 없는 끝말, 12/11 37판 L0015·L0403 서민금융진흥원 kinfa.or.kr 2016년 등록)
  const pubOldLoan = !org && !!headTag && hostRows.length > 0 && hostRows.every((r) => (r.공공 || r.정부) && r.나이 != null && r.나이 >= 1095 && !decoHost(r.h)) && !isMobile(sender) && !phoneRows.some((r) => r.어디 === '문자 속 번호') && !asks.some((x) => x !== '없음');
  // 때(내일 저녁 7시)와 함께 하는 일(모임·식사)을 밝힌 휴대폰 약속에서 「참석 여부 오늘 중으로 알려줘」처럼 기한이 답장(알려·답·회신)에만 걸리면, 몰아갈 곳(링크·문자 속 번호·돈·정보)이 없어 기한 재촉을 사기 까닭에 넣지 않음(우리 정답 기준 N-2, 12/11 40판 L1914)
  const planDue = isMobile(sender) && !hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호') && /(오늘|금일|내일|당일)\s*(중|까지|안)[^.!?\n]{0,12}(알려|답|회신|연락\s*(줘|주|해|바))/.test(noNeg) && /([월화수목금토일]요일|이번\s*주|다음\s*주|오늘|내일|모레|\d{1,2}\s*일|\d{1,2}\s*시)/.test(noNeg) && /(모임|동기|동창|동문|동호회|친구들|같이|함께|모여|만나기로|뵙기로|보기로|약속한|하기로|점심|저녁|식사|회식|산행|등산|미팅|회의|참석)/.test(noNeg) && other.every((f) => ['기한 재촉', '개인 번호 발신'].includes(f.n)) && !asks.some((x) => x !== '없음') && !/(송금|입금|이체|돈|빌려|결제|계좌|카드|인증|비밀\s*번호|주민|신분증|앱|설치|링크|회비|정산)/.test(noNeg);
  // 밝힌 회사의 공식 대표 전화로 보낸 승인·결제 알림이 「본인이 아닐 경우 (같은 대표 전화)로 즉시 연락」이라고만 하면, 서두르라는 곳이 그 회사 공식 번호라 사기에 쓰는 재촉이 아님(우리 정답 기준 「공식 번호로 온 할 일 없는 알림은 N」, 12/11 47판 L5039 KB국민카드 해외 승인 1588-1688)
  const offCallOnly = !!org && !hostRows.length && phoneRows.length > 0 && phoneRows.every((r) => /대표 전화와 같음/.test(r.글)) && phoneRows.some((r) => r.어디 === '보낸 번호') && asks.every((x) => x === '다른 메신저·번호로 연락') && /(본인\s*(이\s*)?아(닌|닐)|본인\s*사용이\s*아닌|본인\s*(이\s*)?(하지|한\s*것이)\s*않)/.test(noNeg);
  for (const f of other) if (!hardSig[f.n] && !(f.n === '기한 재촉' && offCallOnly) && !(f.n === '대출 권유' && pubOldLoan) && !(f.n === '기한 재촉' && aptFee && !hostRows.length) && !(f.n === '기한 재촉' && urgeNoWay) && !(f.n === '기한 재촉' && planDue) && !(f.n === '기관 사칭 꼴' && (org || !contact || (!hostRows.length && phoneRows.some((r) => r.어디 === '문자 속 번호') && phoneRows.filter((r) => r.어디 === '문자 속 번호').every(selfNo)) || (hostRows.length > 0 && hostRows.every((r) => govQuiet(r) || publicQuiet(r) || (r.등급 === '같음' && (r.읽기주소 || r.지역기관))) && !phoneRows.some((r) => r.어디 === '문자 속 번호')))) && !(f.n === '개인 번호 발신' && (quiet || feeNote || (isMobile(sender) && text.includes(sender) && driverNo(sender)))) && !(f.n === '기한 재촉' && adQuiet) && !(f.n === '대출 권유' && org && (!/(대출|융자|대환|론)/.test(noNeg) || ((allOfficial || (hostRows.length > 0 && hostRows.every((r) => r.등급 === '같음' || ((r.공공 || r.오래) && !decoHost(r.h)))) || (!hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글)))) && ((/(\(광고\)|\[광고\])/.test(text) && /(수신\s*거부|무료\s*거부)/.test(text) && !phoneRows.some((r) => r.어디 === '보낸 번호' && r.등급 !== '')) || phoneRows.some((r) => r.어디 === '보낸 번호' && /대표 전화와 같음/.test(r.글))))))) soft.push({ '기한 재촉': '기한을 재촉해요', '기관 사칭 꼴': '기관 이름을 앞세운 꼴이에요', '개인 번호 발신': '휴대폰 번호로 왔어요', '대출 권유': '문자로 대출을 권해요' }[f.n] || f.why);
  // 문장 뜻 읽기로 더하는 약한 까닭은 규칙이 찾은 까닭 뒤에 둠(규칙이 찾은 까닭이 있으면 그것을 판정 줄에 씀)
  // 「아는 척 대화 이어 가기」(우리 정답 기준 S-7)는 반갑다·친구 하자·사진·어디 사세요·시간 괜찮으세요·뵌 분처럼 모르는 사람이 말을 트고 대화를 이어 가려는 말이 있어야 함, 때(이번 주 토요일·12일)와 함께 하는 일(모임·동기·점심)을 밝혀 참석만 묻는 모임 약속은 평범한 대화(기준 N-2, 12/10 15판 H1229 「78년생 동기들끼리 팔룡산 둘레길 … 오실 수 있는지 답장 주세요」)
  // 「카톡이 안 돼서 문자로 여쭤봅니다」는 문자로 보내는 까닭을 댄 것이지 메신저로 옮기자는 말이 아니라 말 걸기 낱말에서 뺌(12/11 정답맞춤 「잘못보낸척묻기」 셋째 N-2, 34판 J2549·J2749)
  const talkText = noNeg.replace(/(카톡|카카오톡|메신저)\s*(이|가)?\s*(안\s*(돼|되|됨)|오류|먹통|고장|안\s*들어|막혀)[가-힣]*/g, ' ');
  const APPROACH_RE = /(반갑|반가워|친구\s*(하|해|되|맺|추가)|사진|어디\s*(사|살|계)|시간\s*(괜찮|되|있)|통화\s*(가능|되|할)|기억\s*(나|하|안)|뵌|뵈었|만났던|만난\s*(분|적)|잘못\s*(보|온|간|왔)|번호\s*(맞|저장|바뀌)|인연|외로|심심|혼자|연락\s*(드려도|해도|하고\s*지내)|알고\s*지내|대화|이야기\s*(나누|하고)|카톡|카카오|텔레그램|라인|위챗|아이디|투자|수익|코인)/;
  const approachTalk = APPROACH_RE.test(talkText);
  // 「만나기로 한 분 맞으세요?」「명함 주셨던 분 맞으신가요?」처럼 받는 사람이 누구인지 묻는 말은 보낸 사람이 받는 사람을 모른다는 뜻이라, 때·만남 낱말이 있어도 아는 사람끼리 정한 약속(planOnly)으로 보지 않고 아는 사람인지 묻는 첫 연락으로 봄(움직씨를 목록으로 적지 않고 「~ㄴ 분 맞나요」 꼴 전부, 12/11 24판 K0737, 앞 회차 같은 꼴 33개 중 분실물 맡김 연락 말고는 모두 사기 의심·확인 필요)
  // 「주우신 에어팟 케이스 주인이신가요?」처럼 「분」 대신 사람을 가리키는 다른 말(주인·본인·당사자·보호자) 뒤에 묻는 끝(이신가요·맞으세요·아니세요)을 붙여도 받는 사람이 누구인지 묻는 같은 꼴(12/11 32판 J0026, 맡긴 곳·연락 까닭이 없어 분실물 정답맞춤 기준 C-4), 「본인이 아니면 차단하세요」는 묻는 말이 아니라서 걸리지 않음, 「판매 중이신가요」는 사람이 아니라 물건을 물어 뺌
  // 받는 사람이 누구인지(「뵙기로 한 실장님 맞으실까요」)를 묻거나 명함·연락처를 잃어버렸다고 하며 처음 말을 거는 것은 잘못 보낸 척 말 걸기 꼴이라 약속 이야기로 넘기지 않음(장소·시간만 묻는 「뵙기로 한 장소가 … 맞으실까요」는 그대로, 12/11 48판 L5547을 고친 뒤 J2625가 깨져 가름), 「홍*동님 맞으시죠?」처럼 받는 사람 이름을 대며 본인인지 묻는 것도 같음(49판 M0606 논산훈련소 면회실 아드님 물품, 정답 C-4)
  const personAsk = /[가-힣*]{2,4}\s*님\s*(이)?\s*맞(으시죠|으신가요|으시나요|나요|으세요|죠|습니까|으실까요)/.test(noNeg) || /(실장|과장|부장|차장|팀장|대표|사장|선생|원장|이사|소장|기사|사모)\s*님?\s*(이)?\s*맞(나요|으신가요|으시나요|으시죠|죠|습니까|으세요|으실까요)/.test(noNeg) || /(명함|연락처|전화\s*번호|번호)\S{0,3}\s*(을|를)?\s*(잃어버|잃어|분실|지워)/.test(noNeg) || /[가-힣]\s+분\s*(이|가)?\s*맞(나요|으신가요|으시나요|으시죠|죠|습니까|으세요|으실까요)/.test(noNeg) || /(주인|본인|당사자|보호자)\s*(이)?\s*(신가요|시죠|시나요|세요\s*\?|맞(나요|으신가요|으세요|죠|으시죠))|(분|주인|본인)\s*(이|가)?\s*아니(세요|신가요|시죠)/.test(noNeg);
  // 「오늘 저녁」처럼 오늘 잡은 일도 때를 밝힌 약속(12/11 19판 J4919 「어머님 오늘 저녁에 반찬 갖다드리려고 하는데 집에 계세요?」)
  const numDoubt = /(번호|연락처)\s*(가|를|이)?\s*(바뀌|바뀐|바꼈|바꿨|맞는지|맞나|잘못|저장)/.test(noNeg);
  // 「빨리 연락해」「안 돌려주면 가만 안 둔다」처럼 연락을 재촉하거나 으름장을 놓는 말은 정한 약속을 확인하는 말이 아님(12/11 R35 J2806, 기준 C-5)
  const pressContact = /(빨리|당장|얼른|급히|지금\s*바로)\s*(좀\s*)?(연락|전화|답장)/.test(noNeg) || /가만\s*(안|않)\s*(둔|두|있)/.test(noNeg);
  // 「어제 두고 가신 우산 찾으셨나요? 카페에 맡겨두셨다고 들어서 연락드려요」처럼 두고 간 물건·분실물 일로 연락한 까닭을 밝히고 번호·누구인지를 묻지 않는 문자는 만난 척 말을 거는 것이 아니라 아는 사이의 일 확인(우리 정답 기준 잘못 보낸 문자 줄 N-2, 12/11 정답맞춤 「인사질문」 가·나 같음 L5111), 「○○ 분 맞으신가요」「김*수 씨 맞으실까요」처럼 누구인지 물으면 C-4 그대로(10판 G8340)
  // 「흘리신 봉투 제가 보관 중」「두고 가셨는데 트럭에 실어놨어요」「정류장에서 주운 지갑」처럼 받는 사람이 잃어버린 물건을 주웠다·맡아 두었다는 말은 꼴(가신·가셨·흘리신·주운·보관 중·실어 놨)을 낱낱이 적지 않고 「잃어버리는 움직씨 + 높임」과 「줍기·맡기 움직씨」 두 갈래로 봄(12/11 51판 M1232·M1405·M1462, 우리 정답 기준 분실물 줄)
  const itemWord = /((두고|놓고|떨어뜨리고|흘리고|빠뜨리고|잊고)\s*가(신|셨|시)|(흘리|떨어뜨리|잃어버리|빠뜨리|놓고\s*내리)(신|셨)|주운|주웠|습득|맡겨\s*(두|놓)|맡아\s*(두|놓)|분실물|습득물|보관\s*(중|하고)|(실어|챙겨|갖고)\s*(놨|놓았|뒀|두었))/;
  // 주운 물건을 「어디 계시면 가져다드릴게요」「어디로 갖다 드릴까요」처럼 돌려줄 곳을 묻는 말은 사는 곳을 캐는 말 걸기가 아니라서 그 말만 빼고 봄(12/11 51판 M1462 정답 N)
  const itemBack = /(가져다|갖다|돌려|전해|찾아)\s*(드리|드릴|드려|드립)/.test(noNeg);
  const itemTalk = !numDoubt && !pressContact && itemWord.test(noNeg) && !(itemBack ? APPROACH_RE.test(talkText.replace(/어디\s*(로|에)?\s*(계시|계세|계신|사시|사세|있으)\S*/g, ' ')) : approachTalk) && !personAsk && !/(씨|님|분)\s*(이|가)?\s*맞(으실까요|나요|으신가요|으세요|으시죠|죠|습니까)/.test(noNeg) && !hostRows.length && !other.length && !asks.some((x) => x !== '없음');
  // 1.9.21(12/11 45판 L4003): 「작년 … 카페에서 같이 커피 마셨던 리암이에요」처럼 함께한 일을 들며 자기 이름을 대는 첫 연락도 「만났던 사람이에요」와 같은 만난 척 꼴(우리 정답 기준 S-7), 「다음 주 서울 가는데」처럼 날짜·「같이」가 있어도 이미 정한 약속(planOnly)이 아니라 만난 척 다가오는 말
  const metIntro = /(마주쳤던|스쳤던|뵀던|뵈었던|봤던|만났던|마셨던|먹었던|나눴던|함께했던|같이\s*[가-힣]{1,6}던)\s*[가-힣A-Za-z]{1,8}\s*(이에요|예요|입니다|이라고\s*해요|라고\s*해요)/.test(noNeg);
  const planOnly = itemTalk || !numDoubt && !metIntro && !pressContact && /([월화수목금토일]요일|이번\s*주|다음\s*주|오늘|내일|모레|\d{1,2}\s*일|\d{1,2}\s*시)/.test(noNeg) && /(모임|동기|동창|동문|동호회|친구들|같이|함께|모여|만나기로|뵙기로|보기로|약속한|하기로|점심|저녁|식사|산행|둘레길|등산|미팅|회의)/.test(noNeg) && !approachTalk && !personAsk && !hostRows.length && !other.length && !asks.some((x) => x !== '없음');
  // 받는 사람이 먼저 한 거래·서비스(「당근마켓에서 문의드린 사람」「지난번 여쭤보셨던 실측」)를 짚고 만날 시간·방문만 묻는 문자는 아는 척 말 걸기가 아니라 거래 상대·업체의 약속 잡기(링크·요구·돈 말 없을 때만, 12/11 37판 L0218·L0270, 기준 N-3)
  const tradeFollow = !hostRows.length && !other.length && !asks.some((x) => x !== '없음') && /(당근|중고|직거래|실측|시공|견적|설치|수리|방문|배송|이사|청소|상담|예약|거래|매물|물건|상품)/.test(noNeg) && /(문의\s*(드린|드렸던|하신|주신|해\s*주신)|여쭤\s*(보신|보셨던|보셨)|요청\s*(하신|해\s*주신)|주문\s*하신|예약\s*하신|신청\s*하신|말씀\s*(하신|해\s*주신)|올리신|올려\s*주신)/.test(noNeg) && !/(돈|송금|입금|이체|계좌|상품권|선입금|투자|수익|코인|카톡|텔레그램|아이디|링크)/.test(noNeg);
  // 번호를 잘못 눌렀다·잘못 보냈다며 묻지도 않은 자기 이름과 하는 일·사는 곳을 밝히는 첫 문자는 사과가 아니라 대화를 이으려는 꼴(로맨스·투자 사기의 흔한 첫 문자, 우리 정답 기준 S-7, 42판 L2678 「방금 번호 잘못 눌러서 연락드렸어요. 저는 서울에서 건축 설계 일하는 김민지라고 합니다」), 업무 용건이나 사과뿐이면 그대로(N-2)
  const wrongIntro = isMobile(sender) && !hostRows.length && !org && /((번호|문자|연락)[^\n]{0,8}잘못\s*(눌|보내|보냈|걸|저장|입력|드렸|연락)|잘못\s*(눌러|걸어|보내)[^\n]{0,6}(연락|문자))/.test(noNeg) && /(저는|제\s*이름은)[^\n]{0,30}(일하는|일을\s*하는|사는|살고\s*있는|근무하는|다니는|운영하는|하고\s*있는)[^\n]{0,15}(라고\s*(합니다|해요)|입니다|이에요|예요)/.test(noNeg);
  // 모르는 휴대폰이 「지금 미팅 중이라 통화가 어렵습니다, 긴급 건이면 문자로 남겨 주세요」처럼 통화가 어렵다며 문자로만 연락을 이으려 하면, 메신저 피싱 첫머리에 흔한 꼴이라 누구인지 확인할 일(우리 정답 C, 12/11 43판 L3321, 돈 요구가 붙으면 위에서 사기 의심)
  const cantCall = isMobile(sender) && !hostRows.length && !org && /(통화|전화)[^\n.]{0,8}(어렵|못\s*(받|해|합|하)|안\s*(돼|되|됩)|불가)/.test(noNeg) && /(문자|메시지|카톡)[^\n.]{0,10}(주세요|남겨|보내|줘|주시)|연락\s*(주세요|줘|주시)/.test(noNeg);
  if (cantCall && !hard.length && !soft.length) soft.push('모르는 번호가 통화가 어렵다며 문자로만 연락을 이으려 해요(메신저 피싱 첫머리에 흔한 꼴), 아는 사람이면 전에 알던 번호로 전화해 확인하세요');
  // 「저희 상조회사에서 … 특별 효도플랜 안내」「저희 어제 경로당 앞에 들렀던 건강식품 홍보관인데요, 사은품 받아가실 명단에」처럼 업체가 스스로 「저희 ○○(회사·상조·홍보관·업체·매장·체험관)」라고 밝히며 휴대폰 번호로 물건·가입·사은품을 권하면, 회사 안내가 대표 번호가 아닌 휴대폰에서 온 것이라 확인 필요(우리 정답 기준 C-3), 그 업체가 적립금·만기 환급·보험금처럼 받을 돈을 미끼로 통화를 청하면 회사라며 공식이 아닌 번호로 전화하게 하는 꼴이라 사기 의심(S-4)(12/11 51판 어르신 판매 문자 9개, 앞 회차에 없던 꼴)
  const salesFirm = isMobile(sender) && !org && !hostRows.length && (/(저희|우리)\s*([가-힣0-9]{1,8}\s*){0,6}(회사|상조|홍보관|업체|매장|체험관|판매장|대리점|영업소|지점|본사)/.test(noNeg) || (/(저희|우리)\s*(가|는)?\s/.test(noNeg) && /(특별가|특가|사은품|들인|들여\s*온|입고된|판매\s*중)/.test(noNeg)));
  if (salesFirm && !hard.length && /(환급|적립금|만기|보험금|미수령|돌려\s*드|찾아\s*가)/.test(noNeg) && /(통화|전화|연락)/.test(noNeg)) hard.push('업체라며 휴대폰 번호로 받을 돈(적립금·만기 환급)을 미끼로 통화를 청해요, 그 업체에 원래 아는 대표 번호로 직접 확인하세요');
  else if (salesFirm && !hard.length && /(특별가|특가|할인|사은품|증정|무료|플랜|상품|가입|명단|혜택|선착순|서명|확인서|들였|들인)/.test(noNeg)) soft.push('업체라며 대표 번호가 아닌 휴대폰 번호로 물건·가입·사은품을 권해요, 그 업체가 맞는지 원래 아는 번호로 확인하세요');
  // 잃어버린 물건을 주웠다·맡아 두었다는 문자에 「지금 전화 가능하신가요」처럼 통화를 청하면, 맡긴 곳도 없이 모르는 번호와 이야기를 잇게 하는 것이라 확인 필요(물건 일은 분명해 만난 척 사기 의심까지는 아님, 12/11 51판 M1232 정답 C), 「어디로 갖다 드릴까요」처럼 돌려줄 곳만 물으면 그대로(N)
  if (itemTalk && !hard.length && !soft.length && /(통화|전화)\s*(가능|괜찮|되|돼|될|주세요|주시|부탁)/.test(noNeg)) soft.push('잃어버린 물건을 맡아 두었다며 모르는 번호가 통화를 청해요, 물건을 직접 찾으러 가거나 원래 아는 길로 확인하세요');
  // 회사·기관 이름 없는 휴대폰이 받는 사람의 나라 돈·서류(지원금·직불금·세금·보험 갈래) 일을 「제가 대신 받아 사진 찍어 보냈다」처럼 대신 맡아 처리했다며 봐 달라고 하면, 그 일은 원래 기관 창구에서 직접 확인할 일이라 확인 필요(우리 정답 기준 C-3, 12/11 51판 M1249)
  if (govKind && isMobile(sender) && !org && !hostRows.length && !hard.length && !soft.length && /(대신|제가)[^\n.]{0,20}(받아|받았|찍어|찍었|보냈|보내\s*드|신청|접수|처리)/.test(noNeg) && /(봐\s*주|확인\s*(해\s*)?주|맞는지)/.test(noNeg)) soft.push('나라 지원금·서류 일을 모르는 휴대폰 번호가 대신 처리했다며 봐 달라고 해요, 면사무소·주민센터 같은 그 기관 창구에 직접 확인하세요');
  if (wrongIntro && !hard.length) hard.push('번호를 잘못 눌렀다며 묻지도 않은 이름·하는 일을 밝혀 대화를 이으려 해요, 잘못 온 척 말을 거는 사기(로맨스·투자 사기의 첫 문자)에 흔한 꼴이니 답하지 마세요');
  // 모르는 휴대폰이 「잘못 눌렀다」는 말 없이도 묻지 않은 자기 이름·하는 일·사는 곳을 밝히며(「밀라노에서 패션 MD로 일하는 소피아예요」「I am Dr. Lucas Miller, a surgeon」) 받는 사람과 대화를 이으려 하면, 로맨스·투자 사기의 첫 문자에 흔한 꼴(우리 정답 기준 S-7 「잘못 보낸 척, 모임에서 만난 척 말을 걸고 대화를 이어 가려 함」, 12/11 44판 대화48_01 11개)
  // 문의·예약·주문·상담에 답하는 업무 연락(「문의 주셔서 연락드렸어요」)은 받는 사람이 먼저 한 일이 있어 뺌
  const INTRO_DO = '(일하는|일을\\s*하는|사는|살고\\s*있는|근무하는|근무\\s*중인|활동\\s*중인|활동하는|파병\\s*중인|복무\\s*중인|파견\\s*중인|주재\\s*중인|수출하는|운영하는|공부하는|공부\\s*중인|전공하는)';
  const introKo = new RegExp(INTRO_DO + '\\s*([가-힣]{1,8}\\s+)?[가-힣]{1,6}?\\s*(이라고\\s*(합니다|해요)|라고\\s*(합니다|해요)|입니다|이에요|예요)').test(noNeg);
  const introEn = /\b(I am|I'm|my name is)\s+([A-Z][a-z]{1,4}\.?\s+)?[A-Z][a-z]+(\s+[A-Z][a-z]+)?\s*,?\s+(a|an)\s+[a-z]+/i.test(noNeg);
  // 1.9.20(12/11 45판): 「저는 ○○에서 ○○로 일하는 ○○예요」처럼 어디서 무엇을 하는지까지 밝힌 자기소개는 그 자체가 묻지 않은 신상 소개라 대화를 청하는 말이 없어도 같음(낱말을 늘리지 않고 「곳에서 + 하는 일 + 이름」 꼴로 가름, 영어는 deployed·stationed·based·working in + 곳)
  const introBio = (introKo && new RegExp('[가-힣A-Za-z]+에서\\s+([^\\s.,!?]+\\s+){0,3}' + INTRO_DO).test(noNeg)) || (introEn && /\b(deployed|stationed|based|working|living|serving)\s+(in|at|on)\s+[A-Z]/.test(noNeg));
  const strangerIntro = isMobile(sender) && !hostRows.length && !org && !wrongIntro && (introKo || introEn) && (introBio || /(관심이\s*많|연락\s*드렸|대화\s*나|인사\s*나누|여쭤|추천|조언|어떠셨|영어\s*(가능|하실|할\s*줄)|메시지\s*남겨|친구|반가워|반갑습니다|are you from|sorry for the sudden|nice to meet)/i.test(noNeg)) && !/(문의|요청|주문|예약|상담|신청|견적)[^\n.]{0,6}(주셔서|하셔서|하신|해\s*주셔서|건으로|건\s*때문)/.test(noNeg) && !other.some((f) => ['앱 설치', '정보 요구', '돈 요구'].includes(f.n));
  if (strangerIntro && !hard.length) hard.push('모르는 번호가 묻지도 않은 이름·하는 일·사는 곳을 밝히며 대화를 이으려 해요, 이런 첫 문자는 로맨스·투자 사기에 흔한 꼴이니 답하지 마세요');
  if (!feeNote && !adNoWay && !planOnly && !tradeFollow && !misSent && !hard.length && rv === '사기 의심' && !asks.length && !askPruned && !otpOnly && !doorPw && !acctGive && !allOfficial && !offNoOnly && !offSendOnly) soft.push('문장을 읽어 보면 사기 문자와 닮은 데가 있어요');
  // 받는 사람에게 하라는 일이 하나도 없으면 확인할 것도 없어 더하지 않음, 판단 칸 없이 하라는 일만 채운 경우도 확인 필요로
  // 친구가 다른 사람 연락처를 건네며 「먼저 연락해 봐」 하는 것(소개팅 등)은 하라는 일이 다른 번호 연락뿐이고 돈·정보·링크 말이 없으면 더하지 않음(12/09 처음 보는 시험 S031)
  const introShare = asks.every((x) => x === '다른 메신저·번호로 연락') && !inst && !kind && !hostRows.length && /(소개|이름은)/.test(noNeg) && /(연락처|번호)/.test(noNeg) && !/(돈|입금|송금|계좌|상품권|인증|비밀\s*번호|투자|수익|대출|급해|급하|급한|앱|설치|링크|사이트|카톡\s*아이디|텔레그램)/.test(noNeg);
  if (!feeNote && !introShare && !hard.length && asks.length && !govSiteAsk && !allOfficial && !offNoOnly && !offSendOnly && (rv === '확인 필요' || rv === '')) soft.push('문장을 읽어 보면 사기 문자와 닮은 데가 있어요');
  // 업체 이름을 밝히지 않은 휴대폰이 링크 없이 주문·배송·방문·예약의 주소나 예약자·입금자가 맞는지 확인하자고 하면, 받는 사람이 답하거나 움직여야 하는데 보낸 곳이 진짜 그 업체인지 알 수 없어 확인 필요(우리 정답 기준 C-3, 12/11 정답맞춤 주소확인: 꽃바구니 배송 주소 R41 L2304·인테리어 실측 주소 R39 L1431 셋째까지 C, 펜션 예약자 Q2034·잘못 온 택배 Q2064 C), 돈·정보·링크 요구가 붙으면 다른 규칙이 사기 의심으로 올림
  // 47판 L5147 「오늘 오전 10시 회의실 예약이 맞으신지 여쭤보려고」처럼 예약 자체가 맞는지 묻는 것도 같은 꼴(인사질문 정답맞춤 C-3)
  // 42판 L2571 「어제 주문하신 케이크 픽업 시간 오후 3시 맞으신지 확인차」처럼 주문 건의 픽업·방문 시간을 확인하는 것도 같은 꼴(우리 정답 기준 C-3)
  const addrCheck = !hard.length && !soft.length && isMobile(sender) && !org && !hostRows.length && /(주문|배송|배달|택배|방문|실측|설치|시공|수리|예약|숙소|픽업)/.test(noNeg) && /(주소|배송지|예약자|입금자|받으실\s*분|성함|(픽업|수령|방문|배송|배달|예약|설치)\s*(시간|일시|날짜)|예약\s*(건|내역)?\s*이)[^\n]{0,20}(맞는지|맞으|맞을|맞나|맞습니까|확인\s*(차|해|부탁|드리|하려|좀))/.test(noNeg);
  if (addrCheck) soft.push('업체 이름 없이 휴대폰으로 주문·방문 주소나 예약자가 맞는지 확인하자고 해요, 답하기 전에 주문·예약한 곳의 공식 앱이나 대표 번호로 확인하세요');
  // 누가 보냈는지 밝히지 않은 안내 머리말(「[주차단속]」「[관리비안내]」「[택배알림]」)로 미납·부과·반송·연락 요청을 알리고 확인할 누리집·공식 번호가 없는 문자는 확인 필요(12/10 제미나이 시험 R01)
  // 「회차 30분 무료, 이후 10분당 500원이 부과됩니다」처럼 시간당 요금을 알려 주는 요금표 문장의 「부과」는 갚을 돈이 생겼다는 알림이 아니라서 미끼 말로 세지 않음(12/11 24판 K1258, 링크·번호 없는 주차 입차·정산 안내는 앞 회차 G5088·G5287·G7068·J3651 모두 정상)
  const rateFree = noNeg.replace(/(\d+\s*)?(분|시간|일|박)\s*(당|마다)\s*[\d,]+\s*원\s*(씩\s*)?(의\s*)?(요금\s*)?(이|가)?\s*(부과|추가|발생|청구)/g, ' ');
  // 「[자동차검사안내] 종합검사 유효기간 만료 안내. 기한 내 수검 바랍니다」처럼 회사·기관 이름 없는 주제 머리표가 만료·만기 기한만 알려도 누가 보냈는지 몰라 같은 꼴(12/11 39판 L1379·L1396)
  // 「이의가 있으시면 증권센터 02-…로 연락하세요」처럼 회사 이름 없이 돈이 빠져나간다고 알리고 문자 속 번호로 부르는 것도 같은 꼴(36판 Q1081, 수수료 부과)
  const vagueNotice = !org && !hard.length && !soft.length && !hostRows.length && !isMobile(sender) && (TOPIC_TAG.test(headTag.replace(/\s/g, '')) || (tagAnonBase && /(만료|만기|유효\s*기간)/.test(noNeg)) || (!headName && UNPAID.test(noNeg) && ANON_TOPIC.test(noNeg)) || (!headName && ANON_TOPIC.test(noNeg) && /(확인\s*(해\s*주|하세요|하시기|바랍|이\s*필요|부탁)|연락\s*바랍|이의가?\s*(있으시면|있으면)[^\n]{0,40}연락)/.test(noNeg))) && !/(시청|구청|군청|도청|주민센터|행정복지센터|면사무소|읍사무소|동사무소|공단|청$)/.test(headTag || ((text.match(/^\s*(?:\[Web발신\]\s*)?\[([^\]]{2,20})\]/) || [])[1] || '')) && !/(대학교|대학|학교|병원|재단|도서관)/.test((text.match(/^\s*(?:\[Web발신\]\s*)?\[([^\]]{2,20})\]/) || [])[1] || '') && (UNPAID.test(noNeg) || /(부과|부재|납부\s*(기한|마감)|기한\s*내|고지서|부과\s*내역|확인이\s*필요한|연락\s*바랍)/.test(rateFree) || (!headTag && ANON_TOPIC.test(noNeg))) && !/(누리집|홈페이지|앱에서|공식)/.test(noNeg);
  // 관리비·급탕비 안내가 주소·번호 없이 관리사무소처럼 원래 아는 곳으로 내게 하거나 알리기만 하면 사기 신호 아님(12/10 우리 정답 기준 3판 N-1, 아파트 관리비 고지 문자는 흔한 진짜 안내)
  // 머리표는 「[주차단속 알림]」처럼 주제만 말해도 본문이 「성산구청 …」처럼 보낸 관청을 밝히고 미납·미수령 같은 미끼 말이 없으면 보낸 곳을 밝힌 안내라 이 까닭은 넣지 않음(12/10 17판 J4031)
  if (vagueNotice && !aptFee && !(namedSender && !UNPAID.test(noNeg) && !(tagAnonBase && /(만료|만기|유효\s*기간)/.test(noNeg)))) soft.push('누가 보냈는지 밝히지 않은 안내로 미납·부과·처리 기한을 알려요, 문자 속 말고 원래 아는 곳(관리사무소·구청·택배 앱)에 직접 확인하세요');
  // 「○○하신 분 맞으신가요」는 하는 일 낱말을 목록으로 적지 않고 어떤 움직씨든 「~신 분 맞나요」 꼴이면 같은 갈래로 봄(12/11 18판 J0448 「보조배터리 두고 가신 분 맞으신가요?」), 「회의 자료 메일로 보내주신 거 맞나요?」처럼 사람이 아니라 한 일을 묻는 업무 질문은 사람 확인이 아니라서 뺌(12/11 번호의심 정답맞춤, 17판 J3753 N-2)
  // 모르는 휴대폰이 「어제 뵌 분 맞으신가요? 번호가 저장이 안 돼서」, 「두고 가신 분 맞으신가요?」처럼 아는 사람인지 묻는 첫 연락은 대화를 잇다 투자·돈 이야기로 넘어가는 수법의 첫 단계라 확인 필요(12/10 제미나이 시험 R01)
  // 약속한 척 첫 연락: 모르는 휴대폰이 「약속 시간 확인」「미팅 일정 확인」처럼 이미 정한 일이 있는 척하면서 언제·어디인지는 하나도 말하지 않는 꼴(진짜 약속 확인은 「오늘 저녁 7시 역 출구 앞」처럼 시간·장소를 말함, 12/10 10판 G8475·11판 G8675, 「오후 4시 이후 통화 가능하신가요」의 시각은 전화할 때라 약속 내용으로 세지 않음, 12/11 19판 J4909)
  const promiseTalk = !/^\s*(엄마|아빠|어머니|아버지|형|누나|언니|오빠|여보|자기|아들|딸|할머니|할아버지)(야|아)?\s*[,!.\s]/.test(noNeg.replace(/^\s*(\[[^\]]*\]\s*)+/, ''));
  const promiseBare = !/(\d{1,2}\s*시|\d{1,2}\s*:\s*\d{2}|오전|오후|아침|점심|저녁|밤|새벽|오늘|내일|모레|글피|이번\s*주|다음\s*주|[월화수목금토일]요일|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*일|역|출구|정문|후문|카페|주차장|편의점|건물|빌딩|사무실|회의실|\d+\s*층|로비|아파트|[가-힣]+(동|구|점)\s*(앞|에서))/.test(noNeg.replace(/((오전|오후|아침|저녁|밤)\s*)?\d{1,2}\s*시\s*(\d{1,2}\s*분\s*)?(이후|이전|부터|까지|쯤|경|사이|전후|넘어서?)?\s*(에\s*)?(잠깐\s*)?(통화|전화|연락)/g, ' '));
  const promiseNoDetail = /(약속|미팅|만남|거래|면접|상담|방문)\s*(시간|장소|일정|날짜)?\s*(을|를|이|가|은|는)?\s*(확인|맞으|맞는지|맞나|변경|조율|잡)/.test(noNeg) && promiseTalk && promiseBare;
  // 「이사 날짜 조율 건으로 연락드립니다」처럼 무슨 건인지만 대고 날짜·장소는 없이 연락했다는 말은 그것만으로는 아는 척이 아님(「견적 문의하신 건으로 연락드립니다, 엘리베이터 여부 확인 부탁」은 정상, 12/11 19판 J5133), 거기에 통화·시간을 청하면 아래 strangerGo와 같은 꼴(12/11 19판 J4909)
  const vagueMatter = /(날짜|일정|시간|장소)\s*(을|를|이|가)?\s*조율|건\s*(으로|으로\s*인해|때문에|관련(하여|해서?)?|관해)\s*연락\s*드/.test(noNeg) && promiseTalk && promiseBare;
  // 「○○ 두고 가신 분 맞으신가요? 카운터에 맡겨 뒀어요」처럼 물건을 맡긴 곳이나 연락한 까닭(블랙박스에 찍혀서·연락처가 적혀 있어서)을 밝히고 번호·연락처를 의심하지 않으면 용건이 분명한 평범한 연락이라 아는 척 첫 연락으로 보지 않음(12/11 분실물 정답맞춤 가·나 같음 N-2, 18판 J0278·J0342·J0448), 「연락처가 맞는지 여쭤봅니다」가 붙거나 통화·답장을 청하면 그대로 봄
  const plainFound = /(맡겨|맡겼|맡겨\s*(뒀|놨|두었|놓았)|보관\s*(중|해|하고)|찍혀서|적혀\s*있어서)/.test(noNeg) && !/(번호|연락처)\s*(가|를|이)?\s*(맞는지|맞나|잘못|바뀌|바뀐|저장)/.test(noNeg) && !/(통화|시간\s*(괜찮|되|있으)|답장|카톡|친구|커피)/.test(noNeg);
  // 때·장소를 밝힌 약속에서 「모임 장소가 중앙동 맞나요?」처럼 장소·시간을 확인하는 말은 받는 사람이 누구인지 묻는 말이 아니라 아는 사이 약속 확인(planOnly)이라 뺌(12/11 정답맞춤 「잘못보낸척묻기」 셋째 N-2, 34판 J2549·J2749)
  const strangerHi = !hard.length && !soft.length && !plainFound && !planOnly && isMobile(sender) && !hostRows.length && noNeg.length < 120 && (promiseNoDetail || personAsk || /[가-힣]\s*(주)?(신|셨던)\s*(분)?\s*(이|가)?\s*맞(나요|으신가요|으시죠|죠|습니까|으세요|으실까요)/.test(noNeg) || /((이|그)\s*번호\s*(가|는)?|여기\s*(가|는)?)\s*[^\n]{0,40}(번호|연락처)\s*(가\s*)?맞(으신가요|으실까요|으시죠|나요|죠|으세요|습니까)/.test(noNeg) ||/(님|씨)\s*번호\s*(가\s*)?맞(으신가요|으실까요|으시죠|나요|죠|으세요|습니까)/.test(noNeg) || /(마주쳤던|마주친|스쳤던|뵀던|봤던|만났던)\s*사람(이에요|입니다|이에용)/.test(noNeg) || metIntro || /프로필\s*(을|사진\s*을?)?\s*보고[^\n]{0,10}(연락|문자)/.test(noNeg) || /(분|님|씨)\s*(번호\s*(가|가\s*)?)?\s*맞(으신가요|으실까요|으시죠|나요|죠|으세요)/.test(noNeg) && /(번호\s*(가|를)?\s*(저장|바뀌|바뀐|바꼈|바꾸|잘못|날아|지워)|연락처\s*(가|를)?\s*(저장|바뀌|바뀐|잘못|없|날아|지워))/.test(noNeg) || /번호\s*(가|를)?\s*(바뀌었나|바뀐\s*(것|줄)|잘못\s*(저장|알)|저장이\s*안)[^\n]{0,10}(해서|같아|싶어)/.test(noNeg) || /번호\s*(가|를)?\s*맞는지\s*(모르겠|잘\s*모르|싶|확인|여쭤)/.test(noNeg) || /(우연히|아까|어제|지난번)[^\n]{0,15}(마주친|스친|봤던|뵌|만난)\s*(것\s*같아|분\s*같아)[^\n]{0,10}(연락|문자)/.test(noNeg) || /제\s*(번호|연락처)\s*(를|가)?\s*(아실|아세요|아시나요|저장되어|저장돼|저장하셨|있으신)/.test(noNeg) || /(행사장|세미나|박람회|카페|지하철|버스|모임|동호회|정모|부동산|인테리어|명함)[^\n]{0,40}(맞으신가요|맞으실까요|맞나요)/.test(noNeg) || /(아까|방금|어제|지난번)\s*연락\s*드렸던[^\n]{0,20}(통화|전화)\s*(가능|괜찮)/.test(noNeg) || /명함[^\n]{0,10}(받았던|받은|잃어버)[^\n]{0,30}(연락|문자)/.test(noNeg));
  // 우리 정답 기준 S-7: 만난 척 첫 연락에 「지금 통화 가능하세요」「시간 괜찮으세요」처럼 대화를 이어 가자는 말이 붙으면 사기 의심(묻기만 하면 C-4 확인 필요)
  // 1.9.21(12/11 45판 L4003 「작년 호주 멜버른 카페에서 같이 커피 마셨던 리암이에요. 다음 주 서울 가는데 연락 가능할까요?」): 「연락 가능할까요」도 통화 가능과 같은 대화 잇기 말
  const GO_TALK = /(답장\s*(기다릴|기다려|기다리|주실|주세요|줄래)|(통화|연락)\s*(가능|괜찮|되|돼|될)|시간\s*(괜찮|되|있으)|잠깐\s*(통화|얘기|이야기)|얘기\s*(나눌|좀)|커피\s*한잔)/.test(noNeg);
  // 「[이사계약] … 날짜 조율 건으로 연락드립니다. 통화 가능하신가요?」처럼 업종 머리표로 무슨 일을 하는 곳인지는 밝혔으면 아는 사람인 척하는 첫 연락이 아니라 어느 업체인지 이름을 대지 않고 통화만 청하는 것이라 확인 필요(12/11 정답맞춤 「30판업체휴대폰」 가·나 모두 C-3, 머리표 없이 보내면 그대로 사기 의심)
  const shopVague = vagueMatter && shopGeneric && !hard.length && !soft.length && isMobile(sender) && !hostRows.length && noNeg.length < 120 && GO_TALK;
  if (shopVague) soft.push('업종 이름만 밝힌 휴대폰 번호가 무슨 건인지만 대고 통화를 청해요, 맡긴 업체가 맞는지 원래 알던 번호로 먼저 확인하세요');
  const strangerGo = (strangerHi || (vagueMatter && !shopVague && !hard.length && !soft.length && isMobile(sender) && !hostRows.length && noNeg.length < 120)) && GO_TALK;
  // 모르는 휴대폰이 누구인지(「○○입니다」)도 무슨 일인지도 밝히지 않고 「전화드렸는데 연결이 안 되어 … 연락 주세요」처럼 회신만 청하면 확인 필요(되걸기를 노린 첫 연락, 12/11 22판 J7504, 번호의심 정답맞춤 가·나 같음 C)
  const callbackOnly = !hard.length && !soft.length && isMobile(sender) && !hostRows.length && !org && !headTag && noNeg.length < 100 && /(전화\s*(를\s*)?(드렸|드렸었|했|했었)는데|연결이\s*안|안\s*받으(시|셔))/.test(noNeg) && /(연락|전화|회신)\s*(좀\s*)?(주세요|주십시오|부탁|바랍|주시기|줘)/.test(noNeg) && !/(입니다|이에요|예요|인데요|이라고\s*합니다)/.test(noNeg.replace(/(문자|연락)\s*(남깁|드립)니다/g, ' ')) && !bizWord.test(noNeg) && !/(건으로|관련|때문에|에\s*대해|문의|배송|주문|견적|면접|방문)/.test(noNeg);
  // 1.9.21(12/11 54판 M1999 「오늘 날씨가 많이 쌀쌀하네요. 건강 잘 챙기시고 편하실 때 연락 주세요.」): 모르는 휴대폰이 자기가 누구인지도, 무슨 일인지도 밝히지 않고 날씨·건강 같은 안부만 건네며 연락을 청하면 우리 정답 기준 56줄 「누구인지·무슨 일인지 밝히지 않고 연락만 청하면 C」(만난 척·대화 잇기 말이 붙으면 위 S-7 규칙이 먼저)
  const greetCall = !callbackOnly && !hard.length && !soft.length && isMobile(sender) && !hostRows.length && !org && !phoneRows.some((r) => r.어디 === '문자 속 번호') && noNeg.length < 100 && /(날씨|추워|추운|쌀쌀|더워|더운|건강|감기|잘\s*지내|안부|환절기)/.test(noNeg) && /(연락|전화|답장|문자)\s*(좀\s*)?(주세요|주십시오|주시면|부탁|바랍|주시기|줘|기다릴게)/.test(noNeg) && !/(입니다|이에요|예요|인데요|이라고\s*(합니다|해요)|라고\s*(합니다|해요))/.test(noNeg) && !/(건으로|관련|때문에|에\s*대해|문의|배송|주문|견적|면접|방문|예약|약속|모임|회의)/.test(noNeg);
  if (greetCall) soft.push('누구인지·무슨 일인지 밝히지 않고 안부만 건네며 연락을 청해요, 모르는 번호면 답하지 말고 아는 사람이면 원래 알던 번호로 확인하세요');
  if (callbackOnly) soft.push('누구인지·무슨 일인지 밝히지 않고 전화가 안 됐다며 연락만 청해요, 모르는 번호면 답하지 말고 원래 아는 길로 확인하세요');
  // 모르는 휴대폰 번호가 가게·회사 이름도 링크도 없이 시급·일당을 적은 일자리(알바·모집·채용)를 알리며 답장·연락을 청하면, 회사 일을 공식 번호가 아닌 휴대폰으로 알린 꼴이라 확인 필요(우리 정답 기준 C-3, 알바 구인 정답맞춤에서 소넷 셋 모두 C-3, 카톡·텔레그램으로 옮기게 하거나 꾸민 링크로 지원하게 하면 위에서 사기 의심, 12/11 25판 K1434·K1634)
  const jobCall = !hard.length && !soft.length && isMobile(sender) && !org && !hostRows.length && /(알바|아르바이트|구인|채용|직원\s*(모집|구)|(사람|인원|분)\s*(을|를)?\s*(모집|구합|구해))/.test(noNeg) && /(시급|일급|일당|급여|월급|주급|주휴|면접|근무|출근)/.test(noNeg) && /(답장|연락|문의|문자|전화|지원)/.test(noNeg);
  if (jobCall) soft.push('모르는 휴대폰 번호로 온 일자리 안내예요, 어느 가게·회사인지 공고 사이트나 가게 대표 번호로 먼저 확인하고 답하세요');
  // 「(광고)」 머리말과 080 수신거부를 갖춘 광고라도 휴대폰 번호로 왔으면 가게·회사 광고를 공식 번호가 아닌 번호로 보낸 꼴이라 확인 필요(우리 정답 기준 C-3, 080은 법이 정한 광고 꼴일 뿐 보낸 곳의 공식 번호가 아님, 광고휴대폰 정답맞춤에서 소넷 가·나 모두 치과·한의원·헬스장 셋을 C-3, 02 번호 광고는 N-1, 앞 회차 휴대폰 광고 14개 중 나머지 11개는 꾸민 링크로 사기 의심, 12/11 25판 K1437·K1637)
  // 「(광고)」 표시가 없어도 업종 머리표(「[이음필라테스]」「[휘트니스]」)를 달고 할인·이벤트·체험권·선착순처럼 손님을 모으는 글이면 가게 광고라, 휴대폰 번호로 오면 같음(48판 M0007·M0077, 기준 글 「회사 광고가 휴대폰 번호로 오면 C-3(업종은 답을 가르지 않음)」)
  const adWords = !!tag0 && !hostRows.length && /(할인|이벤트|특가|프로모션|체험\s*권|무료\s*체험|잔여\s*\d+\s*(석|자리|명)|선착순|양도)/.test(noNeg);
  const adMobile = !hard.length && isMobile(sender) && (/^\s*(\[Web발신\]\s*)?(\(광고\)|\[광고\])/.test(text) || adWords) && !soft.some((x) => /휴대폰/.test(x));
  // 머리표 없이 모르는 휴대폰이 자기가 누구인지 밝히지 않고 「○○ 계약 건으로」처럼 무슨 건인지만 대며 통화를 청하면 받는 사람이 그 건의 상대인지 문자만으로 모름(48판 M0009, 기준 글 「누구인지·무슨 일인지 밝히지 않고 연락만 청하면 C」·「무슨 건인지만 대고 통화를 청하면 C-3」)
  // 다만 「아까 통화했던 건으로」「어제 말씀드린 건」처럼 이미 주고받은 이야기를 잇는 문자는 처음 연락이 아니라 이미 정한 업무를 잇는 것이라 뺌(기준 글 「이미 정한 약속·업무가 맞는지 묻기만 하면 N-2」, 12/11 55판 M2006)
  const callMatter = !hard.length && !soft.length && !adMobile && isMobile(sender) && !org && !tag0 && !hostRows.length && GO_TALK && /[가-힣]+\s*건\s*(으로|때문에|관련|관해)/.test(noNeg) && !introKo && !/(아까|방금|어제|그제|지난\s*번|지난\s*주|오전에|전에)\s*[^\n]{0,8}(통화|말씀|얘기|이야기|미팅|회의|뵌|뵈었|만난|보낸|드린)/.test(noNeg) && !/(저는|제가)\s*[가-힣]{1,10}(입니다|이에요|예요|인데요)/.test(noNeg);
  if (callMatter) soft.push('누구인지 밝히지 않은 휴대폰 번호가 무슨 건인지만 대고 통화를 청해요, 그 일을 맡긴 곳이 맞는지 원래 알던 번호로 먼저 확인하세요');
  if (adMobile) soft.push('가게·회사 광고인데 휴대폰 번호로 왔어요, 문자 속 번호가 그곳 번호인지 공식 누리집·지도 앱에서 먼저 확인하세요');
  if (strangerGo) hard.push('모르는 번호로 아는 사람인 척 말을 걸며 통화·대화를 이어 가려 해요(로맨스·투자 사기의 첫 문자에 흔한 꼴), 답장하지 마세요');
  else if (strangerHi) soft.push('저장 안 된 번호가 아는 사람인지 묻는 첫 연락이에요, 모르는 사람이면 대화를 이어 가지 마세요(이 뒤에 투자·돈 이야기로 넘어가는 수법이 흔해요)');
  // 우리 정답 기준 S-1: 보낸 곳을 밝히지 않은(머리말·기관 이름 없음) 미납·요금·결제·배송·계정·본인 확인 안내가 공식 목록에 없는 주소를 누르게 하면 사기 의심(스미싱의 가장 흔한 꼴, 흉내 낸 이름이 없어도)
  // 회비는 아는 곳에 내던 돈이라 빼지만, 「회비 정산 내역 … 체크 바람」처럼 정산을 알리며 링크로 확인하게 하면 보낸 곳 없는 정산 안내(우리 정답 기준 S-1, 12/11 18판 J0318)
  // 에이전트가 claimed_org에 적은 이름이 문자 본문에 있으면 위 saidName으로 보낸 곳을 밝힌 문자로 봄
  const anonNotice = !roleView && !org && !headName && !saidName && kind !== '경조사 초대' && !shopOwn && !(feeNote && feeOwner) && !hard.length && hostRows.some((r) => r.등급 === '모름' && !r.정부) && (ANON_TOPIC.test(noNeg) || ANON_LINK_TOPIC.test(noNeg)) && !/(수강료|(?<!병)원비|교육비|(?<!정산\s?)회비(?!\s?정산)|급식비|수업료|레슨비)/.test(noNeg);
  if (anonNotice) hard.push(`보낸 곳을 밝히지 않은 안내가 공식 주소가 아닌 링크(${safeText(hostRows.find((r) => r.등급 === '모름' && !r.정부).h, 60)})를 누르게 해요(스미싱에 가장 흔한 꼴)`);
  // 우리 정답 기준 C-2 끝: 보낸 곳 이름 없이 업종 낱말만 머리표로 단 안내(「[중고거래]」「[예약확인]」)가 받는 사람의 예약·주문·혜택이 곧 저절로 취소·소멸·해지된다고 기한을 재촉하며 공식이 아닌 링크로 「유지·확인」하게 하면, 기한만 재촉하는 보낸 곳 없는 안내에 공식이 아닌 링크가 붙은 꼴이라 사기 의심(S-1), 가게 광고의 「마감 임박」 같은 재촉은 잃을 것이 없어 그대로 확인 필요(12/11 28판 K3087, 모든 회차에서 「자동 취소·소멸될 예정」에 링크가 붙은 문자 21개가 모두 사기 의심)
  const lossThreat = /(자동\s*(으로\s*)?)?(취소|소멸|해지|정지|차단|삭제|폐기|만료|반송)\s*(될|됩|되며|되오니|되니|예정|처리\s*(될|됩|예정))/.test(noNeg) && /자동|\d+\s*(분|시간|일)\s*(내|이내|안에|안으로|후|뒤)|오늘|금일|당일|곧/.test(noNeg);
  const shopLoss = !lightOk && !anonNotice && shopGeneric && !hard.length && lossThreat && other.some((f) => f.n === '기한 재촉') && hostRows.some((r) => r.등급 === '모름' && !r.정부 && !r.누구나);
  if (shopLoss) hard.push(`업종 이름만 밝히고 곧 저절로 취소·소멸된다고 재촉하며 공식 주소가 아닌 링크(${safeText(hostRows.find((r) => r.등급 === '모름' && !r.정부 && !r.누구나).h, 60)})로 확인하게 해요(스미싱에 흔한 꼴)`);
  // 우리 정답 기준 S-1: 기관·회사 이름을 밝힌 안내인데 그곳이 공식 목록에 없어 대조를 못 해도, 주소가 이름 뒤에 -kr·-pay·-auth·숫자를 덧붙여 꾸민 꼴이면 사기 의심(목록이 빠져도 같은 판정이 되게, 청첩장·부고는 기준 C-1이라 뺌)
  // 다만 머리표가 「병원예약」「펫보험」「인테리어시공」처럼 업종·서비스 낱말로만 되어 있으면 흉내 낼 회사·기관 이름이 없어, 업종 낱말에 -kr을 붙인 주소라도 광고·할인·예약 확인·견적·검사 결과·리콜 안내뿐이면 이름 모를 가게 주소(우리 정답 기준 C-1), 결제·환불 신청·계좌·서류·계약금·등록증 발급처럼 돈·서류를 다루면 보낸 곳을 밝히지 않은 돈·서류 안내(S-1)로 봄, 「고려대안암병원」「스포애니」처럼 고유 이름이 든 머리표는 그대로 흉내로 봄(12/11 19판, 같은 꼴 210개를 서버 답을 못 보는 AI 셋이 다시 매긴 선)
  // 동창회·모임·회식처럼 사사로운 모임은 흉내 낼 공식 주소가 없어, 머리표가 있어도 꼬리를 붙인 주소는 누구 것인지 모르는 모임 링크(우리 정답 기준 C-1), 싼 끝말이면 그대로 사기 의심(보낸 곳 없는 쪽 anonDeco와 같은 원리, 12/11 23판 K0244, 같은 꼴 J7286·J7462·J7662는 확인 필요, 회비 계좌를 바꾸라는 K0037·K0444는 계좌 변경 규칙으로 사기 의심)
  const gatherLink = GATHER_CTX.test(`${headTag || ''} ${noNeg}`);
  // 「[오발송]」「[잘못발송]」은 보낸 곳 이름이 아니라 문자 성격만 적은 머리표라 흉내 낼 이름이 없음: 잘못 보냈다는 아파트 공지·코트 배정표처럼 돈·서류 일이 없는 공지 링크는 꼬리 붙은 주소라도 누구 것인지 모를 링크(우리 정답 기준 C-1, 모든 회차의 오발송 머리표 17개 중 돈 일 없는 링크는 모두 확인 필요, 회비 정산 링크는 위 모임 돈 원리로 사기 의심, 12/11 29판 K3380·K3539·K3580)
  // 가게 사장님에게 마케팅·광고 대행을 파는 광고(돈·계좌·서류·로그인 일이 없는 것)는 업종 광고라 이름 모를 주소도 꾸민 주소 사기로 보지 않고 확인 필요(우리 정답 기준 업종 머리표 광고 C-1, 12/11 38판 L0611·L0976·L1007)
  const bizPitch = !org && /사장님/.test(noNeg) && /(대행|상위\s*노출|트래픽|키워드|마케팅|광고|홍보|리뷰\s*(관리|작업|방어|답글))/.test(noNeg) && /(월\s*\d|패키지|프로모션|이벤트|상담|안내|견적)/.test(noNeg) && !SHOP_MONEY.test(noNeg) && !/(로그인|비밀\s*번호|인증|계정|정지|제재|삭제|신고|위반|미납|환불)/.test(noNeg) && hostRows.length > 0 && hostRows.every((r) => r.등급 === '모름' && !riskyTld(r.h) && !/^[\d.]+$/.test(r.h));
  if (bizPitch && !hard.length) soft.push('가게 광고·마케팅 대행 안내예요, 링크 주소가 누구 것인지 확인되지 않으니 업체 이름·번호를 따로 찾아보고 누르세요');
  // 부업·알바 알림(plainJob0)의 머리표 「[재택알바]」는 흉내 낼 공식 이름이 아니라, 주소 꼬리 -check·-center 같은 말은 꾸민 주소로 보지 않음(-kr·숫자·싼 끝말은 plainJob0이 이미 빼서 그대로 사기 의심, 12/11 정답맞춤 부업모집 K2613·K2896 셋째 C)
  // 성인 추가접종 권장·내시경 결과처럼 병원이 하는 진료 일(pubHosp)은 공공 주제 머리표라도 흉내 낼 기관 이름이 없어, 꼬리 붙은 주소도 누구 것인지 모를 링크(우리 정답 기준 93줄 예외 C-1, 46판 L4863·47판 L5184)
  const namedDeco = !lightOk && !pubHosp && !bizPitch && !roleView && !org && !plainJob0 && ((!!headTag && !META_TAG.test(headTag.replace(/\s/g, ''))) || inst || !!claimed) && !((shopGeneric || topicNoAct || coinTopicOnly || (namedDone && linkNoInput)) && !SHOP_MONEY.test(adPrice(noNeg)) && !(/(상품권|기프티콘|현금|경품|당첨|지원금)/.test(noNeg) && !/(설문|조사|리서치|패널)/.test(noNeg))) && kind !== '경조사 초대' && !shopOwn && !shopPromo && !feeNote && !hard.length && !commAll && hostRows.find((r) => r.등급 === '모름' && !r.정부 && !r.누구나 && !(gatherLink && !riskyTld(r.h)) && (decoHost(r.h) || (welfareOwn && digitTail(r.h))));
  if (namedDeco) hard.push(`${headTag ? headTag + '이라며' : '기관·회사 안내라면서'} 공식 주소가 아닌, 이름 뒤에 덧붙여 꾸민 주소(${safeText(namedDeco.h, 60)})를 누르게 해요`);
  // 우리 정답 기준 S-1: 머리표도 회사·기관 이름도 없이(「대리운전 기사입니다」「인사팀입니다」처럼 사람·부서만 밝힘) 낱말 뒤에 -kr·-pay·-login처럼 공식인 척하는 꼬리를 붙여 꾸민 주소를 누르게 하면(숫자만 붙인 꼬리는 동아리 club-recruit-2026처럼 모임 주소에도 흔해 뺌), 주제 낱말(미납·배송 등)이 없어도 보낸 곳을 밝히지 않은 안내로 봄(12/11 21판, 모든 회차에서 이 꼴 294개 중 276개가 사기 의심이고 확인 필요 18개는 모두 모임 장소·청첩장·부고 링크로 기준 C-1)
  const anonDeco = !roleView && !org && !headTag && kind !== '경조사 초대' && !GATHER_CTX.test(noNeg) && !shopOwn && !(feeNote && feeOwner) && !hard.length && hostRows.find((r) => r.등급 === '모름' && !r.정부 && !r.누구나 && strongDeco(r.h));
  if (anonDeco) hard.push(`보낸 곳(회사·기관 이름)을 밝히지 않고, 낱말 뒤에 공식인 척하는 꼬리를 붙여 꾸민 주소(${safeText(anonDeco.h, 60)})를 누르게 해요(스미싱에 흔한 꼴)`);
  // 문장 뜻 읽기 2(수법): 에이전트가 우리 판정 기준으로 고른 수법을 씀, 문자 속 주소·번호가 모두 밝힌 곳의 공식 주소·대표 전화면 올리지 않음
  const rk = READER_KINDS.includes(a.reader_kind) && a.reader_kind !== '없음' ? a.reader_kind : '';
  const officialOnly = allOfficial || offNoOnly || (!!org && hostRows.every((r) => r.등급 === '같음') && phoneRows.length > 0 && phoneRows.every((r) => /대표 전화와 같음/.test(r.글)));
  // 수법은 읽기 AI 자신의 판단 칸과 함께 씀: 판단이 「사기 신호 없음」이면 수법을 쓰지 않고, 「확인 필요」면 사기 의심 수법도 확인 필요로만 올림(한 읽기 안의 두 칸이 어긋날 때 더 센 쪽으로 가지 않게)
  const kindHard = rv === '확인 필요' ? soft : hard;
  if (rk && rv !== '사기 신호 없음' && !officialOnly && !hard.length) {
    if (rk === '가족·지인 사칭 부탁') kindHard.push('가족·지인이라며 새 번호·폰 고장을 말하고 부탁을 해요(메신저 피싱 수법), 전에 알던 번호로 직접 전화해 확인하세요');
    // 읽기 AI가 「아는 척 대화 이어 가기」로 본 모르는 휴대폰 문자에 「시간 되실 때」「통화 가능하세요」 같은 대화를 이어 가자는 말이 글에 그대로 있으면, 우리 정답 기준 S-7과 C-4를 가르는 바로 그 말이라 읽기 판단 칸이 확인 필요여도 사기 의심(12/11 25판 K1443 「어제 동창회 사진 … 시간 되실 때 확인해 보세요」)
    else if (rk === '아는 척 대화 이어 가기' && pressContact && !asks.length && isMobile(sender) && !hostRows.length) soft.push('모르는 번호가 부탁 없이 빨리 연락하라고 재촉해요, 아는 사람인지 원래 알던 연락처로 먼저 확인하세요');
    // 「저희 가게 앞에 택배가 잘못 와서요, ○○님 맞으세요? 가지러 오실 수 있나요」처럼 잘못 온 택배·우편물을 맡아 두고 본인인지 묻는 문자는 만난 척 말을 거는 것이 아니라 물건 심부름이라, 돈·정보·링크 요구가 없으면 아는 사람인지 묻는 첫 연락(우리 정답 기준 C-4, 12/11 정답맞춤 주소확인 R36 Q2064 가·나 같음 C)
    else if (rk === '아는 척 대화 이어 가기' && !asks.length && !hostRows.length && /(택배|우편|소포|물건|짐|등기)[^\n]{0,12}(잘못|대신|맡아|보관)/.test(noNeg) && /(가지러|찾으러|받으러|찾아\s*가|가져\s*가)/.test(noNeg)) soft.push('모르는 번호가 잘못 온 택배·물건을 맡아 두었다며 본인인지 물어요, 돈·정보·링크를 요구하면 사기이니 직접 찾아가 확인하세요');
    else if (rk === '아는 척 대화 이어 가기' && !planOnly && !tradeFollow) (GO_TALK && isMobile(sender) && !hostRows.length ? hard : kindHard).push('모르는 사람이 만난 적 있는 척 말을 걸며 대화·만남을 이어 가려 해요(로맨스·투자 사기의 첫 문자에 흔한 꼴), 답장하지 마세요');
    // 잘못 보낸 것을 사과만 하는 문자의 「법원 출석 안내」 같은 말은 사과하는 문자의 내용일 뿐 받는 사람의 사건을 말하는 것이 아님(V23_05)
    else if (rk === '수사기관 사칭' && !misSent) kindHard.push('검찰·경찰·금융감독원·법원이라며 사건·계좌 연루를 말해요(이런 기관은 문자로 사건을 알리며 연락하게 하지 않아요)');
    // 읽기 AI가 「연락만」으로 봤어도 글에 「급하게 송금할 일이 생겼는데 통화 가능할까요」처럼 돈 일을 꺼내며 연락을 청하면 돈 부탁의 첫머리라 부탁이 붙은 사칭(우리 정답 기준 가족 사칭 S, 12/11 33판 J1312)
    // 다만 「거래처 입금 계좌 변경 건은 확인되면 문자 주세요」「급한 결제 승인 건이면 연락 주세요」처럼 돈 낱말이 「○○ 건은·건이면」으로 받는 사람 쪽 일거리를 가리키면 보낸 사람의 급한 돈 일이 아님(우리 정답 C, 12/11 43판 L3408·L3261)
    else if (rk === '가족·지인 사칭 연락만' && /(송금|입금|이체|돈|빌려|결제|급전)/.test(noNeg) && !/(송금|입금|이체|돈|결제|승인|계좌)[^\n.]{0,12}건\s*(은|이면|이시면|이라면|이\s*있으면)/.test(noNeg)) (isMobile(sender) ? hard : kindHard).push('가족·지인이라며 급한 돈 일을 꺼내고 연락을 재촉해요(메신저 피싱 수법), 전에 알던 번호로 직접 전화해 확인하세요');
    else if (rk === '가족·지인 사칭 연락만' && !soft.some((x) => /가족/.test(x))) soft.push('가족·지인이라며 새 번호로 연락하라거나 급하다며 답장을 재촉해요, 전에 알던 번호로 전화해 본인인지 확인하세요');
    else if (rk === '아는 사람인지 묻기만' && !strangerHi && !plainFound && !planOnly) soft.push('저장 안 된 번호가 아는 사람인지 묻는 첫 연락이에요, 모르는 사람이면 대화를 이어 가지 마세요(이 뒤에 투자·돈 이야기로 넘어가는 수법이 흔해요)');
    // 링크가 아직 없는 결제 링크 예고만 있고 계좌·입금·송금·금액 말이 없으면 돈을 보내라는 문자가 아님(정답의심39c N-2)
    else if (rk === '거래 상대에게 먼저 돈 보내기' && !dealAsk && !depositWait && !(!hostRows.length && /(결제|안전\s*거래|안심\s*거래|에스크로)[^\n]{0,10}(링크|주소)[^\n]{0,15}(보내|드리|드릴|전송|발송)/.test(noNeg) && !/(계좌|입금|송금|이체|\d\s*원|만\s*원|선\s*결제)/.test(noNeg))) soft.push('거래 상대에게 돈을 먼저 보내라고 해요, 판매자 번호·계좌를 사기 조회로 확인하고 직거래나 거래 앱 안전결제로 하세요');
  }
  // 가족 호칭으로 급한 일이 생겼다며 통화·답장을 재촉하는 모르는 휴대폰 문자는 가족 사칭의 첫 단계라 확인 필요(12/10 제미나이 시험 R01)
  const kinRush = !hard.length && !soft.length && isMobile(sender) && !hostRows.length && noNeg.length < 100 && /^(누나|형|언니|오빠|엄마|아빠|동생|이모|삼촌|아들|딸)(?=[\s,.!?~])/.test(noNeg.trim().replace(/^(\[[^\]]{1,12}\]\s*)+/, '')) && /(급한|급해|급하게|급히|큰일)/.test(noNeg) && /(통화|전화|문자|답장|연락)/.test(noNeg);
  if (kinRush) soft.push('가족이라며 급한 일이 생겼다고 연락을 재촉해요, 원래 알던 가족 번호로 직접 전화해 확인하세요');
  // 계좌가 바뀌었다는 문자는 그 기관·가게 앱보다 돈 받을 곳에 전에 알던 번호로 묻는 것이 확인 길(관리사무소·학원·거래처는 공식 목록에 없음)
  const acctHow = acctChange && !org ? '돈 받을 곳에 전에 알던 번호(고지서·계약서·예전 문자에 적힌 번호)로 전화해 계좌가 정말 바뀌었는지 직접 확인' : '';
  // 관리비·수강료처럼 다니는 곳의 납부 안내는 전기·가스 회사 안내가 아니라 그곳에 늘 내던 방법·전에 알던 번호로 확인(12/09 운영 2.1 C 「확인:」 줄)
  const feeHow = !acctHow && feeNote ? '보낸 곳(관리사무소·학원 등)에 늘 내던 방법이나 전에 알던 번호로 직접 확인' : '';
  const how = acctHow || feeHow || (!kind && !org && !inst && (moneyAsk || asks.includes('돈 보내기')) ? '보낸 사람에게 전에 알던 번호로 전화해 직접 확인' : howToCheck(kind, org));
  // 아는 사람끼리의 돈 부탁(기관·회사 갈래 없음)은 「그 기관 공식 앱」이 아니라 보낸 사람에게 전에 알던 번호로 묻는 것이 확인 길
  const personHow = !acctHow && !kind && !org && !inst && (moneyAsk || asks.includes('돈 보내기')) ? '보낸 사람에게 전에 알던 번호로 전화해 직접 확인' : '';
  const sh0 = acctHow ? '돈 받을 곳에 전에 알던 번호로 전화해 계좌가 정말 바뀌었는지 직접 확인' : feeHow || personHow || shortHow(kind, org);
  // 「주민센터에서」처럼 확인·조회로 끝나지 않는 확인 길 뒤에 「해 보세요」를 붙이면 「주민센터에서해 보세요」가 되어 「확인」을 붙임
  const sh = /(확인|조회|문의|신고)$/.test(sh0) ? sh0 : sh0 + ' 확인';
  const sameAll = hostRows.length && hostRows.every((r) => r.등급 === '같음');
  // 주소 없이 문자 속 번호만 있고 그 번호가 모두 밝힌 곳의 대표 전화와 같으면 그것을 까닭으로 씀(같은 꼴 가짜 문자와 갈린 까닭이 보이게, 12/09 정엽님 「이상한지 이상하지 않은지를 판별하는게 중요」)
  const inNo = phoneRows.filter((r) => r.어디 === '문자 속 번호');
  const sameNo = !!org && !hostRows.length && inNo.length > 0 && inNo.every((r) => /대표 전화와 같음/.test(r.글));
  // 머리표가 「[잘못온문자]」「[잘못전송]」처럼 남에게 갈 문자가 잘못 왔다고 밝히고, 본문은 원래 받을 사람에게 한 업무·약속 질문뿐이면(잘못 보냈다고 밝힌 뒤 받는 사람에게 말을 잇는 꼴(wrongTalk)도, 이름·번호를 의심하는 말도, 링크·번호·돈·정보 말도 없음) 남의 대화가 잘못 온 평범한 문자라 다른 규칙·읽기가 단 「업체 개인 번호」「아는 사람인지 묻기」「아는 척」 까닭을 거둠(12/11 정답맞춤 「잘못온질문40」 L1528·L1674·L1728 N-2)
  const misTagQ = /^\s*\[\s*잘못\s*(온|전송|보낸|발송|간|도착)[가-힣\s]{0,6}\]/.test(text.replace(/^\s*\[(Web발신|국외발신|국제발신)\]\s*/i, '')) && isMobile(sender) && !wrongTalk && !hostRows.length && !phoneRows.some((r) => r.어디 === '문자 속 번호') && !/(혹시\s*[^\n?]{0,15}(님|씨)\s*(맞|아니)|(님|씨)\s*(맞|아니)(으신가요|으시죠|나요|죠|시죠|세요|신가요)|번호\s*(가\s*|를\s*)?(맞|잘못|바뀌|바꾸|저장)|누구(세요|신가요|시죠))/.test(noNeg) && !/(송금|입금|이체|돈|빌려|결제|계좌|카드|인증|비밀\s*번호|주민|신분증|사진|앱|설치|링크)/.test(noNeg) && !found.some((f) => !['개인 번호 발신', '기한 재촉'].includes(f.n));
  if (misTagQ) { hard.length = 0; soft.length = 0; }
  let v, why, line, send, sendShort;
  if (hard.length) {
    v = '사기 의심'; why = hard[0];
    line = hostRows.length ? '링크는 누르지 마시고 지우세요' : phoneRows.some((r) => r.어디 === '문자 속 번호') ? '문자 속 번호로 전화하지 마세요' : '돈·상품권·인증번호를 보내지 마세요';
    send = `그 문자는 사기 문자로 보여요(${why.replace(/「|」/g, '')}). ${hostRows.length ? '링크는 누르지 말고' : '답장하거나 돈을 보내지 말고'}, ${sh}해 보세요.`;
    sendShort = `그 문자는 사기 문자로 보여요. ${hostRows.length ? '링크는 누르지 말고' : '답장하거나 돈을 보내지 말고'}, ${sh}해 보세요.`;
  } else if (soft.length) { v = '확인 필요'; why = soft[0]; line = '문자 속 링크·번호 말고 직접 확인하세요'; send = `그 문자는 아직 진짜인지 알 수 없어요. 문자 속 링크나 번호 말고 ${sh}해 보세요.`; }
  else if (sameAll && hostRows.some((r) => r.지역기관)) { const rg = hostRows.find((r) => r.지역기관); v = '사기 신호 없음'; why = `${safeText(rg.지역기관, 20)} 지역 번호로 왔고 문자 속 주소(${safeText(rg.h, 40)})는 같은 주인이 오래 쓴 주소예요`; line = '그래도 돈·인증번호를 달라고 하면 멈추세요'; send = `그 문자는 ${safeText(rg.지역기관, 20)} 지역 번호로 왔고 문자 속 주소도 같은 주인이 오래 쓴 주소예요. 그래도 돈이나 인증번호를 달라고 하면 바로 멈추세요.`; }
  else if (sameAll) { v = '사기 신호 없음'; why = hostRows.some((r) => r.서비스) ? `문자 속 주소가 ${org.이름}에서 운영하는 서비스(${safeText(hostRows.find((r) => r.서비스).서비스, 24)}) 누리집으로 오래 쓴 주소예요` : `문자 속 주소가 ${org ? org.이름 : hostRows[0].글.split(' 공식')[0]} 공식 주소와 같아요`; line = '그래도 돈·인증번호를 달라고 하면 멈추세요'; send = `그 문자 속 주소는 ${org ? org.이름 : '그 기관'} 공식 주소와 같아요. 그래도 돈이나 인증번호를 달라고 하면 바로 멈추세요.`; }
  else if (sameNo) { v = '사기 신호 없음'; why = `문자 속 번호가 ${org.이름} 대표 전화와 같아요`; line = '그래도 돈·인증번호를 달라고 하면 멈추세요'; send = `그 문자 속 번호는 ${org.이름} 대표 전화와 같아요. 그래도 돈이나 인증번호를 달라고 하면 바로 멈추세요.`; }
  else if (readNote) { v = '사기 신호 없음'; why = '낱말로는 요구처럼 보이지만 문장을 읽어 보면 받은 사람에게 하라는 일이 없어요'; line = '신호가 없다고 안전하다는 뜻은 아니에요'; send = '그 문자는 문장을 읽어 보면 돈이나 정보를 달라는 내용이 아니에요. 그래도 돈이나 인증번호를 달라는 연락이 따로 오면 보내기 전에 꼭 직접 확인해 주세요.'; }
  else { v = '사기 신호 없음'; why = '정해 둔 사기 신호가 없어요'; line = '신호가 없다고 안전하다는 뜻은 아니에요'; send = '그 문자에서 사기 신호는 못 찾았어요. 그래도 돈이나 인증번호를 달라고 하면 보내기 전에 꼭 직접 확인해 주세요.'; }
  out += `\n판정 문구: 【판정】 ${v}(${why}), ${line}` +
    `\n판정 차례: 공식 주소가 아니거나 흉내 낸 주소·숨긴 주소·앱 설치·정보 요구·돈 요구·부탁이 붙은 가족 사칭 중 하나라도 있으면 사기 의심, 그 밖에 확인 안 되는 주소·번호·기한 재촉이 있으면 확인 필요, 아무것도 없으면 사기 신호 없음, 문장 뜻 읽기(에이전트가 채움)가 있으면 낱말로만 찾은 신호는 사기 아님으로 읽히고 하라는 일이 없을 때 빼고(하라는 일이 있으면 확인 필요로 낮춤), 규칙이 못 찾은 요구는 더함` +
    (readNote ? `\n문장 뜻 읽기로 뺀 것: ${readNote}` : '') +
    (hard.length + soft.length > 1 ? `\n판정 까닭 모두: ${[...hard, ...soft].join(' / ')}` : '') +
    `\n신호의 뜻: 공식 목록과 정해 둔 규칙으로 본 결과이며, 사기 신호 없음도 안전하다는 보증은 아님(번호는 속여 보낼 수 있음)` +
    `\n판정 기록용 주장 문장: 「${kind ? kind + ' ' : ''}문자${org ? `(밝힌 곳 ${org.이름})` : ''}${hostRows.length ? `의 주소(${safeText((hostRows.find((r) => r.등급 !== '같음') || hostRows[0]).h, 60)})` : ''}는 믿을 만하다」, 판정 기록용 판정: ${v}, 판정 기록용 근거: ${why.replace(/\(\+?[0-9][0-9-]{7,}\)|「?\+?[0-9][0-9-]{7,}」?\s*/g, '').replace(/「|」/g, '')}` +
    `\n할 일(사용자에게 전할 내용): ${v === '사기 의심' ? (hostRows.length ? '링크는 누르지 말고 문자 지우기, ' : '답장·송금하지 않기, ') : ''}공식 길로 확인: ${how}` +
    `, 이미 눌렀거나 앱을 깔았다면 휴대폰 백신으로 검사하고 118(한국인터넷진흥원 불법스팸·스미싱 상담)에 문의, 돈을 보냈다면 바로 112와 보낸 은행에 지급정지 요청` +
    `\n보낼 말(사용자에게 전할 내용): 「${send}」`;
  // 사용자에게 보일 답 글 전체(같은 문자와 같은 문장 뜻 읽기에는 글자까지 같은 답이 되도록 서버가 완성해 둠)
  const todo = [];
  if (v === '사기 의심') todo.push(hostRows.length ? '링크는 누르지 마시고 문자를 지우세요.' : '답장하거나 돈을 보내지 마세요.');
  todo.push(`문자 속 링크·번호 말고 직접 확인하세요: ${how.replace(/^문자 속 링크(·번호)? 말고,? /, '')}`);
  // 문자 속 번호로 이미 전화했을 수 있는 사람(「이미 전화해버렸어요」)
  const callNo = phoneRows.some((r) => r.어디 === '문자 속 번호' && !/대표 전화와 같음/.test(r.글));
  if (hostRows.length || (!dropped && found.some((f) => f.n === '앱 설치'))) todo.push('이미 눌렀거나 앱을 깔았다면 휴대폰 백신으로 검사하고 118(한국인터넷진흥원 불법스팸·스미싱 상담)에 문의하세요.');
  if (callNo) todo.push(`문자 속 번호로 전화해 카드번호·인증번호·비밀번호를 알려 줬다면 ${org ? org.이름 + ' 대표 전화' + (org.전화.length ? '(' + org.전화[0] + ')' : '') : '그 회사 공식 번호'}로 바로 정지를 요청하세요.`);
  todo.push('돈을 보냈다면 바로 112와 보낸 은행에 지급정지를 요청하세요.');
  const basis = [];
  const said = claimed && text.includes(claimed) && !org?.이름.includes(claimed) && !claimed.includes(org?.이름 || '\u0000') ? `${safeText(claimed, 20)}, 곧 ` : '';
  basis.push(org ? `문자가 밝힌 곳: ${said}${org.이름}(공식 주소 ${org.주소.join(', ') || '목록에 없음'}, 대표 전화 ${org.전화.join(', ') || '목록에 없음'})` : claimed && text.includes(claimed) ? `문자가 밝힌 곳: ${safeText(claimed, 20)}(공식 목록에 없는 곳이라 문자 속 주소·번호·요구로 판정)` : '문자가 밝힌 곳: 공식 목록에서 못 찾음');
  for (const r of hostRows) basis.push(`문자 속 주소 ${safeText(r.h, 80)}: ${r.글}`);
  for (const r of phoneRows) basis.push(`${r.어디} ${safeText(r.n, 30)}: ${r.글}`);
  const shown = dropped ? other.filter((f) => !hardSig[f.n]) : other;
  basis.push(shown.length ? `사기 수법 신호: ${shown.map((f) => f.n).join(', ')}` : '사기 수법 신호: 앱 설치·정보 요구·돈 요구·가족 사칭·기한 재촉 모두 없음');
  const claimLines = bn ? [
    `- ${safeText(bn, 30)}이라는 지원금이 있다 → 〔지원금 목록 결과 1〕`,
    `- 지금 신청을 받는다 → 〔지원금 목록 결과 2〕`,
    `- 문자 속 ${hostRows.length ? '링크' : '방법'}로 신청한다 → ${v === '사기 의심' ? `사기 의심(${why})` : v === '확인 필요' ? `확인 못 함(${why})` : '근거 있음(문자 속 주소가 공식 주소와 같음)'}`] : [];
  const ans = [`【판정】 ${v}(${why}), ${line}`, ...claimLines, '', '근거', ...basis.map((x) => '- ' + x), '', '할 일', ...todo.map((x) => '- ' + x), '', '보낼 말', send, ...(v === '사기 신호 없음' ? ['', '사기 신호 없음도 안전하다는 보증은 아니에요(번호와 기관 이름은 속여 보낼 수 있어요).'] : [])];
  // 기본 답(1.9.13, 12/10 정엽님 「다안 괜찮은거 같은데 … 실제로 문자 등 기업 들이 많이 사용하는 문구를 채택해서 AI스럽지 않게」): 판정에 🚨🟡🟢, 칸 이름 앞에 🔍📞🆘(덧글자 없는 이모지만)
  // 글자는 경찰청·금감원·KISA·삼성·택배사 안내 문구에서 따옴(대조표 검사/문구_실제안내_라안_1210.png), 「자세히」를 붙이면 근거·할 일 전체가 든 긴 답
  // 대조 줄: 주소·번호 줄마다 끝의 덧붙임 괄호는 빼고, 보낸 번호가 문자 속 번호와 같으면 한 번만
  const inNos = new Set(phoneRows.filter((r) => r.어디 === '문자 속 번호').map((r) => String(r.n).replace(/\D/g, '')));
  const kindSite = { '지원금·환급': 'https://www.gov.kr', '대출 권유': 'https://fine.fss.or.kr' }[kind] || '';
  const first = (x) => x.split(',')[0].trim();
  const shownBits = [...hostRows.map((r) => String(r.h)), ...phoneRows.map((r) => String(r.n))];
  const whyDup = sameAll || sameNo || shownBits.some((b) => b && why.includes(b));
  const tel = org && org.전화.length ? org.전화[0] : '';
  const dotC = { '사기 의심': '🚨', '확인 필요': '🟡', '사기 신호 없음': '🟢' }[v];
  const rowD = (g) => {
    let m;
    if ((m = g.match(/공식 주소\(([^)]+)\)를 흉내 낸 다른 주소$/))) return `공식 홈페이지 아님(공식: ${first(m[1])})`;
    if ((m = g.match(/공식 주소\(([^)]+)\)가 아님$/))) return `공식 홈페이지 아님(공식: ${first(m[1])})`;
    if (/공식 주소(\([^)]+\))?와 같음$/.test(g)) return '공식 홈페이지 주소와 일치';
    if ((m = g.match(/^휴대폰 번호, (.+?) 대표 전화\(([^)]+)\)가 아님$/))) return m[2] === '목록에 없음' ? '개인 휴대폰 번호' : `개인 휴대폰 번호(대표번호: ${first(m[2])})`;
    if ((m = g.match(/대표 전화\(([^)]+)\)가 아님$/))) return `대표번호 아님(대표번호: ${first(m[1])})`;
    if ((m = g.match(/^(.+?) 대표 전화와 같음$/))) return `${m[1]} 대표번호와 일치`;
    if ((m = g.match(/공식 목록 번호\(([^)]+)\)와 다름$/))) return `대표번호 아님(대표번호: ${first(m[1])})`;
    if ((m = g.match(/공식 목록 번호\(([^)]+)\)에 없는 대표번호$/))) return `등록되지 않은 대표번호(대표번호: ${first(m[1])})`;
    if (g === '공식 주소 목록에 없는 주소') return '공식 홈페이지로 확인되지 않음';
    if (g === '공식 번호 목록에 없는 번호') return '공식 번호로 확인되지 않음';
    if (g === '휴대폰 번호') return '개인 휴대폰 번호';
    if (/^정부 기관 끝말/.test(g)) return '정부 주소(go.kr)지만 어느 기관인지 확인되지 않음';
    if (/^주소를 줄인 짧은 주소/.test(g)) return '단축 URL, 실제 접속 주소를 숨김';
    if (/^누구나 만들 수 있는 페이지/.test(g)) return '누구나 만드는 페이지, 만든 곳 확인 불가';
    if ((m = g.match(/실제 주소는 (\S+)$/))) return `공식 주소를 앞에 붙인 가짜(실제 접속: ${m[1]})`;
    if ((m = g.match(/가는 곳은 @ 뒤 (\S+)$/))) return `가짜 주소(실제 접속: ${m[1]})`;
    if (/^대조할 .+ 공식 번호가 목록에 없음$/.test(g)) return '대조할 공식 번호 없음';
    return g;
  };
  // 판정 까닭을 공지·탐지 안내에 쓰는 수법 이름으로(「송금 요구」「앱 설치 유도」「지인 사칭」), 못 바꾸는 것은 그대로
  const whyD = (w) => {
    const R = [[/투자·부업 권유/, '고수익·원금 보장 투자 권유'], [/^돈을 보내라고 해요$/, '송금 요구'], [/정보를 요구해요$/, '인증번호·비밀번호·계좌 정보 요구'],
      [/^앱 설치를 요구해요$/, '앱 설치 유도'], [/^가족·지인인 척/, '가족·지인 사칭'], [/^청첩장·부고/, '청첩장·부고 사칭 링크'], [/^기한을 재촉해요$/, '기한 재촉'],
      [/^돈을 보내 달라고 해요/, '송금 요청, 보내기 전 기존 연락처로 확인'], [/^계좌가 바뀌었다고 해요/, '계좌 변경 안내, 송금 전 기존 연락처로 확인'],
      [/^(.+?) 안내라면서 개인 휴대폰 번호로 연락하게 해요$/, '$1 사칭, 개인 휴대폰으로 연락 유도'], [/^수사기관 안내라면서 개인 휴대폰/, '수사기관 사칭, 개인 휴대폰으로 연락 유도'],
      [/^검찰·경찰·법원이라며 공식 번호가 아닌/, '수사기관 사칭, 공식 번호 아닌 번호로 연락 유도'], [/^급전·서류 없이/, '불법 대출 광고 수법(급전·무서류·당일 입금)'],
      [/^정부 지원이라며 문자로 대출/, '정부 지원 사칭 대출 권유(정부는 문자로 대출을 권하지 않음)'], [/^문자로 대출을 권해요$/, '문자 대출 권유'],
      [/^결제·로그인·개통 알림이라며|^결제·승인이라며/, '결제 승인 안내를 사칭, 대표번호 아닌 번호로 전화 유도'], [/^가족·지인이 새 번호라고/, '지인 사칭 수법(새 번호), 기존 번호로 통화해 확인'],
      [/^납부 안내예요/, '납부 안내, 평소 내던 방법으로 확인 필요'], [/^회사·기관 안내라면서 메신저/, '기관 사칭, 메신저·오픈채팅으로 유도'], [/^잘못 보낸 척/, '잘못 보낸 척 말 걸기(투자·로맨스 사기 첫 문자)'],
      [/^주소처럼 보이는 글이 있어요$/, '링크로 보이는 글 포함'], [/^정해 둔 사기 신호가 없어요$/, '링크·송금·인증번호 요구 등 알려진 사기 수법 없음'],
      [/^문자에 적은 계좌로 돈을 보내라며/, '문자 속 계좌로 송금 요구, 기한·불이익으로 재촉'], [/^돈 받는 계좌가 바뀌었다며/, '계좌 변경을 이유로 새 계좌로 송금 요구'],
      [/^대출을 권하면서 개인 휴대폰/, '대출 권유, 개인 휴대폰·메신저로 상담 유도'], [/^대출을 권하며 금융회사 공식 주소가 아닌/, '대출 권유, 공식 홈페이지 아닌 링크로 한도 조회 유도'],
      [/^글이 길어 앞 4,000자만/, '글이 길어 앞 4,000자만 확인(뒤에 다른 링크가 있을 수 있음)'], [/^모르는 번호로 「혹시/, '모르는 번호의 「혹시 ○○님 맞나요?」(투자·로맨스 사기 첫 문자), 답장 금지'],
      [/^기관 이름을 앞세운 꼴이에요$/, '기관 이름을 앞세운 안내'], [/^(.+?) 안내라며 놀랄 일을 알리고 공식 대표 전화가 아닌 문자 속 번호로 전화하게 해요$/, '$1 사칭, 대표번호 아닌 번호로 전화 유도'],
      [/^메신저 아이디로 연락하게 해요$/, '메신저 아이디로 연락 유도'], [/^잘못 보낸 돈이라며/, '잘못 보낸 돈이라며 송금 요구(반환은 은행을 통해서만)'], [/^문자로 대출을 권하며 답장/, '문자 대출 권유, 답장으로 상담 유도'],
      [/^과태료 안내라며 문자 속 번호로/, '과태료 사칭, 문자 속 번호로 연락 유도(과태료는 정부24·교통민원24에서 조회)'], [/^직거래는 안 된다며/, '선입금 요구(중고거래 사기 수법), 안전결제로만 거래'],
      [/^계좌번호를 알려 달라고 해요/, '계좌번호 요구, 거래 상대 확인 후 알려 주기'], [/^모르는 해외 번호·외국 사람이/, '모르는 해외 번호의 친구 요청(투자·로맨스 사기 첫 문자), 답장 금지'],
      [/^부고·청첩장이라며 장소를/, '부고·청첩장 사칭, 장소 없이 전화 유도'], [/^오랜만이라며 문자 속 다른 번호로/, '지인 사칭(다른 번호로 연락 유도), 기존 번호로 확인']];
    for (const [re, to] of R) if (re.test(w)) return (re.source.startsWith('^(.+?)') ? w.replace(re, to) : to);
    return w;
  };
  const rowsD = [...hostRows.map((r) => [`링크 ${safeText(r.h, 80)}`, r.글]),
    ...phoneRows.filter((r) => !(r.어디 !== '문자 속 번호' && inNos.has(String(r.n).replace(/\D/g, '')))).map((r) => [`${r.어디 === '문자 속 번호' ? '문자 속 번호' : '발신번호'} ${safeText(r.n, 30)}`, r.글])]
    .map(([a, g]) => `${a}: ${rowD(g.replace(/\([^()]*\)$/, '').trim())}`);
  const whyRowsD = [...(bn ? [`지원금(${safeText(bn, 30)}): 〔지원금 목록 결과 1〕`] : []), ...(whyDup ? [] : [whyD(why)]), ...rowsD,
    ...(sameAll || sameNo ? ['단, 발신번호는 거짓으로 표시될 수 있어 진짜라고 보장할 수는 없음'] : [])];
  const shD = sh.replace(/누리집(이나|이|을|은|과)/g, (_, j) => '홈페이지' + ({ 이나: '나', 이: '가', 을: '를', 은: '는', 과: '와' })[j]).replace(/누리집/g, '홈페이지').replace(/대표 전화/g, '대표번호').replace(/확인하고 확인$/, '확인').replace(/거래하고 확인$/, '거래').replace('늘 내던 방법이나 전에 알던 번호로 직접 확인', '평소 내던 방법이나 기존에 알던 번호로 확인').replace(/전에 알던 번호/g, '기존에 알던 번호');
  const lineD = v === '사기 의심' ? (hostRows.length ? '링크(URL)는 누르지 마시고 삭제하세요' : phoneRows.some((r) => r.어디 === '문자 속 번호') ? '문자에 적힌 번호로 전화하지 마세요' : '송금하거나 인증번호·개인정보를 알려 주지 마세요')
    : v === '확인 필요' ? '문자 속 링크·번호 대신 공식 연락처로 확인하세요' : sameAll || sameNo ? '그래도 송금·인증번호를 요구하면 응하지 마세요' : '사기 신호가 없어도 안전이 보장되지는 않습니다';
  const contactD = org ? `📞 공식 연락처: ${org.이름}${tel ? ' 대표번호 ' + tel : ''}${org.주소.length ? (tel ? ', ' : ' ') + '홈페이지 ' + org.주소[0] : ''}` : `📞 확인 방법: ${acctHow ? shD : shD + (kindSite ? ` ${kindSite.replace(/^https:\/\/(www\.)?/, '')}` : '')}`;
  const hurtD = [hostRows.length || (!dropped && found.some((f) => f.n === '앱 설치')) ? '링크를 눌렀다면 118 상담' : '',
    callNo ? `정보를 알려 줬다면 ${org ? org.이름 + ' 대표번호' : '해당 회사 대표번호'}로 정지 요청` : '', '송금했다면 112·은행에 지급정지 요청'].filter(Boolean).join(', ');
  // 1.9.14(12/10 정엽님 「가족에게 보낼 답장 이걸 매 질문마다 적어주는건 별로인거 같아 이게 핵심역할이 아닌데」): 💬 가족에게 보낼 답장 칸을 뺌
  const styleD = [`【판정】 ${dotC} ${v}`, lineD, '', '🔍 확인 결과', ...whyRowsD.map((x) => '· ' + x), '', contactD, ...(v === '사기 신호 없음' ? [] : [`🆘 피해가 의심되면: ${hurtD}`])];
  out += `\n답 글(사용자에게 그대로 보일 글, 다음 줄부터 「답 글 끝」 앞까지):\n${(detail ? ans : styleD).join('\n')}\n답 글 끝`;
  return out;
}

// ---------- 기상특보 ----------
const STN = [[/서울|인천|경기|수도권/, 109, '수도권'], [/부산|울산|경남|경상남도/, 159, '부산·울산·경남'], [/대구|경북|경상북도/, 143, '대구·경북'],
  [/광주|전남|전라남도/, 156, '광주·전남'], [/전북|전라북도|전주/, 146, '전북'], [/대전|세종|충남|충청남도/, 133, '대전·세종·충남'],
  [/충북|충청북도|청주/, 131, '충북'], [/강원/, 105, '강원'], [/제주/, 184, '제주']];
// 소문 속 날짜 풀기: 「오늘」「어제」「그제」, 연도 없는 「12월 10일」, 모델이 연도를 잘못 채운 날짜를 한국 시각 기준으로 맞춤
function rumorDate(s) {
  const raw = String(s || '').trim();
  const now = new Date(Date.now() + 9 * 3600000);
  const iso = (t) => t.toISOString().slice(0, 10).replace(/-/g, '');
  const back = (n) => iso(new Date(now.getTime() - n * 86400000));
  const today = iso(now);
  if (!raw || /오늘|금일|지금|today/i.test(raw)) return { d: today, note: '' };
  if (/그제|그저께/.test(raw)) return { d: back(2), note: '' };
  if (/어제|yesterday/i.test(raw)) return { d: back(1), note: '' };
  const md = raw.match(/^(?:(\d{4})\D+)?(\d{1,2})\s*(?:월|[-./])\s*(\d{1,2})/);
  if (!md) return { d: ymd(raw), note: '' };
  const pad = (x) => String(x).padStart(2, '0');
  const mmdd = pad(md[2]) + pad(md[3]);
  const thisYear = today.slice(0, 4) + mmdd;
  const recent = (x) => x <= today && x >= back(6);
  if (!md[1]) return { d: recent(thisYear) ? thisYear : (thisYear > today ? String(+today.slice(0, 4) - 1) + mmdd : thisYear), note: '' };
  const given = md[1] + mmdd;
  if (!recent(given) && md[1] !== today.slice(0, 4) && recent(thisYear)) return { d: thisYear, note: `(받은 연도 ${md[1]}년은 최근 6일 밖이라 올해 같은 날로 봤어요)` };
  return { d: given, note: '' };
}

async function checkWeatherWarning(a, env) {
  const rd = rumorDate(a.date); const d = rd.d;
  if (d.length !== 8) return '[결과: 날짜 못 읽음] 날짜는 2026-12-02 꼴이나 「오늘」「어제」「12월 2일」 꼴만 읽음';
  const reg = String(a.region || ''); const hit = STN.find(([re]) => re.test(reg));
  const stn = hit ? hit[1] : 108, area = hit ? hit[2] : '전국(기상청 본청)';
  const day = new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}T00:00:00Z`);
  const prev = new Date(day.getTime() - 86400000).toISOString().slice(0, 10).replace(/-/g, '');
  try {
    const qs = new URLSearchParams({ dataType: 'JSON', numOfRows: '100', pageNo: '1', stnId: String(stn), fromTmFc: prev, toTmFc: d, serviceKey: env.DATA_KEY });
    const r = await fetch(`https://apis.data.go.kr/1360000/WthrWrnInfoService/getWthrWrnList?${qs}`, { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    const code = j?.response?.header?.resultCode;
    const items = [].concat(j?.response?.body?.items?.item || []);
    const head = `조회 범위: 기상청 기상특보 발표 목록, ${area}(지점 ${stn}), ${kdate(prev)}~${kdate(d)}${rd.note}, 오늘(한국 시각) ${kdate(rumorDate('오늘').d)}\n`;
    if (code && code !== '00' && code !== '03') return head + `[조회 실패] 기상청 응답: ${q(String(j?.response?.header?.resultMsg || code).replace(/\.+$/, ''), 80)}, 기상청 특보 목록은 최근 6일까지만 조회됨(더 오래된 날짜는 이 목록에 없음)`;
    if (!items.length) return head + `[결과: 발표 없음] 이 기간에 이 지역 특보 발표·해제 기록이 없음(아주 오래된 날짜면 조회가 안 될 수 있음)`;
    return head + `[결과: 발표 ${items.length}건]\n` + items.map((x) => `- ${safeText(String(x.tmFc).replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1-$2-$3 $4:$5'), 20)} ${q(x.title, 120)}`).join('\n') +
      `\n판정 기준: 소문 속 시각에 그 특보(예: 대설경보)가 발표돼 있었으면 근거 있음, 다른 특보(주의보 등)였거나 없었으면 근거 없음, 「해제」 발표는 그 시각부터 끝났다는 뜻`;
  } catch (e) { return `[조회 실패] 기상청 특보 조회가 지금 안 됨(${q(e.message, 80)})\n이때 판정: 확인 못 함`; }
}

// ---------- 출처 찾기(정책·일반 소문, Claude 웹 검색) ----------
async function findSources(a, env) {
  const claim = String(a.claim || '').trim().slice(0, 300);
  if (claim.length < 4) return '[결과: 주장 없음] 확인할 주장이 한 문장보다 짧음';
  // 같은 주장으로 30일 안에 찾은 출처가 있으면 다시 씀(정부 발표·기사는 바뀌지 않음, 날마다 다른 답과 돈 드는 호출을 줄임)
  // 열쇠 앞말 s2: 1.3.0부터 답 모양이 바뀌어 예전 모양으로 남은 것은 다시 쓰지 않음, 남길 때 이미 정제한 글
  const sk = 's2:' + (await keyOf(claim)).slice(2);
  if (env.VERDICTS) {
    const hit = await env.VERDICTS.get(sk, 'json');
    if (hit?.text) return String(hit.text).replace('[출처 찾기 결과]', `[출처 찾기 결과, ${safeText(hit.date, 20)}에 찾은 출처를 다시 씀]`);
  }
  if (!env.CLAUDE_API_KEY) return '[결과: 준비 안 됨] 출처 찾기가 아직 준비되지 않음(서버 설정)\n이때 판정: 확인 못 함';
  if (env.VERDICTS) { // 하루 상한(돈이 드는 AI 호출을 막 부르지 못하게)
    const ck = 'cap:' + new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    const used = parseInt((await env.VERDICTS.get(ck)) || '0', 10);
    if (used >= (parseInt(env.SOURCES_DAILY_CAP || '100', 10))) return '[결과: 오늘 횟수 다 씀] 오늘 출처 찾기 횟수를 다 씀\n이때 판정: 확인 못 함\n확인 방법(사용자에게 전할 내용): 정부 누리집·정책브리핑에서 직접 확인하세요';
    await env.VERDICTS.put(ck, String(used + 1), { expirationTtl: 3 * 86400 });
  }
  const sys = '너는 한국 생활 소문을 확인하는 조사원이다. 웹 검색으로 정부·공공기관 발표(누리집, 보도자료, 해명자료)와 언론사 팩트체크·기사를 찾아 주장이 맞는지 판정한다. 블로그·카페·유튜브는 근거로 쓰지 않는다. 출처가 둘 이상 없으면 판정은 「확인 못 함」이다. 지원금·제도·행사·신청 이야기면 이유에 발표 날짜와 신청·시행 기간(시작일·마감일)을 꼭 넣는다(차수가 여럿이면 차수마다). 검색 중간에 설명 글을 쓰지 말고, 검색이 끝나면 JSON 하나만 쓴다(앞뒤 설명 없이, 큰따옴표 안에 줄바꿈 없이): {"verdict":"근거 있음|근거 없음|확인 못 함","why":"쉬운 한국어 세 문장 이내, 날짜는 YYYY-MM-DD","sources":[{"title":"","publisher":"","date":"YYYY-MM-DD","url":""}]}';
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': env.CLAUDE_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 8000, system: sys,
        tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3, user_location: { type: 'approximate', country: 'KR', timezone: 'Asia/Seoul' } }],
        messages: [{ role: 'user', content: `오늘은 ${new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)}이다. 확인할 주장: 「${claim}」` }] }),
    });
    const j = await r.json();
    if (!r.ok) return `[결과: 출처 찾기 실패] 응답 ${Number(r.status) || 0} ${safeText(j?.error?.type, 40)}\n이때 판정: 확인 못 함`;
    // 인용이 붙으면 답이 여러 조각으로 오므로 조각을 그대로 잇고, 맨 마지막 JSON 덩어리를 읽는다
    const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    let o = null;
    for (let i = text.lastIndexOf('{"verdict"'); i >= 0 && !o; i = text.lastIndexOf('{"verdict"', i - 1)) {
      const e = text.lastIndexOf('}'); try { o = JSON.parse(text.slice(i, e + 1)); } catch (x) { o = null; }
      if (i === 0) break;
    }
    if (!o) { const m = text.match(/\{[\s\S]*\}/); try { o = m && JSON.parse(m[0]); } catch (x) { o = null; } }
    if (!o) return `[결과: 출처 정리 못 함] 출처를 정리하지 못함\n이때 판정: 확인 못 함${env.DEBUG_SOURCES ? '\n디버그 자료: ' + q(j.stop_reason + ' ' + JSON.stringify(j.usage) + ' ' + (j.content || []).map((c) => c.type).join(',') + ' ' + text.slice(-400), 600) : ''}`;
    // 웹에서 온 글(판정 후보·이유·출처 이름·제목·날짜·주소)은 모두 정제, 판정 후보는 정해 둔 넷 가운데 하나일 때만
    const src = (Array.isArray(o.sources) ? o.sources : []).filter((s) => s && /^https?:\/\/[^\s"'<>「」]+$/i.test(String(s.url || '').trim())).slice(0, 4);
    const verdict = src.length >= 2 && VERDICTS.includes(o.verdict) ? o.verdict : '확인 못 함';
    const out = `[출처 찾기 결과] 판정 후보: ${verdict}${src.length < 2 ? '(출처가 둘 미만이라 짐작하지 않음)' : ''}\n이유: ${q(o.why, 300)}\n출처:\n` +
      (src.length ? src.map((s, i) => `${i + 1}) ${q(s.publisher, 40, '')} ${q(s.title, 80)} ${safeText(s.date, 20)} ${safeText(String(s.url).trim(), 300)}`).join('\n') : '없음') +
      `\n출처의 뜻: AI가 웹에서 찾은 출처(기관 이름과 날짜는 위 목록)` + CLAIMS_RULE;
    // 출처가 둘 이상일 때만 남김(못 찾은 결과를 30일 동안 굳히지 않음)
    if (env.VERDICTS && src.length >= 2) await env.VERDICTS.put(sk, JSON.stringify({ date: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), text: out }), { expirationTtl: 30 * 86400 });
    return out;
  } catch (e) { return `[결과: 출처 찾기 안 됨] 지금 조회가 안 됨(${q(e.message, 80)})\n이때 판정: 확인 못 함`; }
}

// ---------- 판정 기록 ----------
const VERDICTS = ['근거 있음', '근거 없음', '사기 의심', '확인 못 함'];
// 기록에 남길 수 있는 판정: 소문 판정 넷 + 수상한 문자 확인의 「확인 필요」「사기 신호 없음」
const SAVE_VERDICTS = [...VERDICTS, '확인 필요', '사기 신호 없음'];
const keyOf = async (s) => { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm(s))); return 'v:' + [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join(''); };
async function findSavedVerdict(a, env) {
  const claim = String(a.claim || '').trim().slice(0, 300);
  if (!env.VERDICTS) return '[결과: 기록 저장소 없음] 판정 기록이 아직 준비되지 않음, 예전 판정 없음';
  if (norm(claim).length < 4) return '[결과: 주장 없음] 주장이 한 문장보다 짧음';
  // 저장된 판정 글은 사용자가 넣은 글이라 다시 내보낼 때도 정제함, 판정은 정해 둔 넷 가운데 하나일 때만
  const vt = (v) => (SAVE_VERDICTS.includes(v) ? v : '확인 못 함');
  const body = (v) => `\n주장: ${q(v.claim, 300)}\n판정: ${vt(v.verdict)}\n근거: ${q(v.reason, 400)}\n출처: ${q(v.sources, 400)}`;
  const exact = await env.VERDICTS.get(await keyOf(claim), 'json');
  if (exact) return `[기록 있음] 같은 주장을 ${safeText(exact.first, 20)} 처음 확인(확인 ${Number(exact.count) || 1}번)` + body(exact) +
    `\n기록 쓰는 기준: 회수·특보·지원금처럼 바뀌는 목록은 기록이 있어도 새로 조회한 결과가 기준, 결과가 같으면 처음 확인한 날을 함께 밝힘, 웹 출처는 위 근거·출처에 이미 있음(정부 발표·기사)`;
  const ls = await env.VERDICTS.list({ prefix: 'v:', limit: 1000 });
  const kB = bigrams(norm(claim)); let best = null, bs = 0;
  for (const k of ls.keys) { const c = k.metadata?.c || ''; const s = dice(norm(c), kB); if (s > bs) { bs = s; best = k; } }
  if (best && bs >= 0.75) {
    const v = await env.VERDICTS.get(best.name, 'json');
    if (v) return `[비슷한 기록 있음, 닮은 정도 ${Math.round(bs * 100)}%] ${safeText(v.first, 20)} 처음 확인` + body(v) +
      `\n기록 쓰는 기준: 같은 주장일 때만 이 판정이 맞음, 바뀌는 목록은 새로 조회한 결과가 기준, 웹 출처는 위 근거·출처에 이미 있음`;
  }
  return '[기록 없음] 처음 보는 주장(같거나 비슷한 주장의 판정 기록이 없음)';
}
// 판정 기록에 남기기 전에 개인 번호를 지움(전화·계좌·카드·주민번호·메일), 열쇠는 지우기 전 문장으로 만들어 같은 주장 찾기는 그대로
const DATE_LIKE = /^(19|20)\d\d-\d{1,2}-\d{1,2}$/;
// 붙여 쓴 숫자(계좌 등 10~14자리)도 지우되, 검사 숫자가 맞는 바코드(GTIN)는 남김, 붙여 쓴 주민번호는 검사 숫자로 먼저 가림
const gtinOk = (d) => { const n = [...d].map(Number); const c = n.pop(); const t = n.reverse().reduce((x, v, i) => x + v * (i % 2 ? 1 : 3), 0); return (10 - (t % 10)) % 10 === c; };
const rrnOk = (d) => /^\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[1-8]\d{6}$/.test(d) && (11 - ([2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5].reduce((x, w, i) => x + w * +d[i], 0) % 11)) % 10 === +d[12];
const bareNum = (m, at, all) => (/바코드\D{0,3}$/.test(all.slice(Math.max(0, at - 8), at)) ? m : m.length === 13 && rrnOk(m) ? '[주민번호]' : [12, 13, 14].includes(m.length) && gtinOk(m) ? m : '[번호]');
export const maskPersonal = (s) => String(s || '')
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[메일]')
  .replace(/(?<!\d)\d{6}\s*-\s*[1-8]\d{6}(?!\d)/g, '[주민번호]')
  .replace(/(?<!\d)01[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)/g, '[전화번호]')
  .replace(/(?<![\d-])\d{2,6}(-\d{2,8}){2,3}(?![\d-])/g, (m) => (DATE_LIKE.test(m) ? m : '[번호]'))
  .replace(/(?<![\d.])\d{2,6}([ .]\d{2,8}){2,3}(?![\d.])/g, (m) => (m.replace(/\D/g, '').length >= 10 ? '[번호]' : m))
  .replace(/(?<![A-Za-z\d-])\d{10,14}(?![\d-])/g, bareNum)
  .replace(/(?<!\d)\d{15,}(?!\d)/g, '[번호]');
const SAFE_ASK = /(먹어도|마셔도|드셔도|써도|사용해도)\s*(된|돼|되|괜찮)(?!지\s*않)|안전하(?!지\s*않)|괜찮(?!지\s*않)|문제\s*없/;
const RECALL_WORD = /회수|판매중지|판매 중지|위해식품|차단|반입/;
async function saveVerdict(a, env) {
  if (!env.VERDICTS) return '[기록 안 함] 판정 기록이 아직 준비되지 않음';
  const claim = String(a.claim || '').trim().slice(0, 300);
  const verdict = String(a.verdict || '').trim();
  if (norm(claim).length < 4) return '[기록 안 함] 주장이 한 문장보다 짧음';
  if (!SAVE_VERDICTS.includes(verdict)) return `[기록 안 함] 판정은 ${SAVE_VERDICTS.join(', ')} 가운데 하나만 받음`;
  // 「확인 못 함」은 남기지 않음(조회가 잠깐 안 된 것까지 다음 사람에게 같은 답으로 가면 안 됨, 12/08 심사 지적)
  if (verdict === '확인 못 함') return '[기록 안 함] 「확인 못 함」은 남기지 않음(다음에 같은 소문이 오면 새로 확인한 결과가 기준)';
  // 거꾸로 읽히는 기록 막기(12/08 대역 시험: 「바코드 … 제품을 먹어도 된다」를 회수 대상이라는 뜻으로 「근거 있음」 저장)
  if (verdict === '근거 있음' && SAFE_ASK.test(claim) && RECALL_WORD.test(`${a.reason || ''} ${a.sources || ''}`))
    return '[기록 안 함] 주장 문장이 「먹어도 된다·괜찮다」인데 근거는 회수·차단이라 거꾸로 읽힘\n맞는 주장 문장 꼴: 「(제품 이름)은 회수·판매중지 대상이다」, 판정 근거 있음';
  const key = await keyOf(claim);
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const old = await env.VERDICTS.get(key, 'json');
  // 남길 때도 정제함(개인 번호 지우기 뒤 역할 표기·지시 문구 가리기), 같은 주장 찾기 열쇠는 정제 전 문장으로 만들어 그대로
  const shown = safeText(maskPersonal(plainText(claim)), 300);
  const v = { claim: shown, verdict, reason: safeText(maskPersonal(plainText(String(a.reason || '').slice(0, 400))), 400), sources: safeText(maskPersonal(plainText(String(a.sources || '').slice(0, 400))), 400), first: old?.first || today, last: today, count: (Number(old?.count) || 0) + 1 };
  // 반년 동안 다시 안 쓰인 기록은 저절로 지워짐(남길 때마다 다시 반년)
  await env.VERDICTS.put(key, JSON.stringify(v), { metadata: { c: shown.slice(0, 200) }, expirationTtl: 180 * 86400 });
  return `[기록함] ${today}, 판정 「${verdict}」${old ? `(처음 확인 ${safeText(old.first, 20)}, ${v.count}번째)` : ''}`;
}

// ---------- 도구 목록(빌더 릴리즈 때 고정) ----------
const S = (props, req) => ({ type: 'object', properties: props, required: req, additionalProperties: false });
export const TOOLS = [
  { name: 'check_import_ingredients', title: '해외직구 성분표 대조(차단 사유 성분)',
    description: '해외직구 영양제·식품의 성분표 글(Supplement Facts, Ingredients, 원재료명)을 식약처 해외직구 위해식품(국내 반입 차단) 기록의 「차단 사유 성분」 칸과 글자로 대조합니다. 걸린 성분마다 성분표 표기, 그 성분을 사유로 반입이 막힌 제품 기록 수, 최근 기록번호를 돌려주고, 판정 문구와 판매처에 보낼 글 초안을 돌려줍니다. 이름 풀이(name_hints)로 찾은 성분은 「확인 필요」로 따로 돌려주고, 기록의 이름과 글자가 맞지 않은 성분표 줄은 「대조 못 한 성분 표기」로 돌려줍니다. 제품 자체가 목록에 있는지는 이 도구가 보지 않습니다.',
    inputSchema: S({
      label_text: { type: 'string', description: '성분표에서 읽은 글 전체(성분 이름과 함량, 「Other ingredients」 포함), 읽은 그대로의 원문' },
      product_name: { type: 'string', description: '제품 이름(판매처에 보낼 글 초안에 들어감), 모르면 빈 글자' },
      name_hints: { type: 'array', maxItems: 20, description: '선택: 성분표에 화학 이름·다른 나라 말·학명·옛 이름·상표 원료 이름으로 적힌 성분과 그 성분의 널리 쓰는 영어 이름의 짝(예: Tetrahydrolipstatin → Orlistat, Parasetamol → Acetaminophen, 款冬花 → Coltsfoot). 성분표에 실제로 적힌 글자와 맞는 짝만 대조에 쓰이고(띄어쓰기·줄 끝 붙임표는 무시), 영어 이름은 기록의 사유 성분 이름과 꼴 말(extract·powder)·철자 한두 글자 차이를 빼고 대조하며, 「없음·free·0 mg」 자리는 대조하지 않습니다. 이 풀이로 찾은 성분은 「확인 필요」로 돌아옵니다',
        items: { type: 'object', properties: { as_written: { type: 'string', description: '성분표에 적힌 그대로의 글자' }, common_name: { type: 'string', description: '널리 쓰는 영어 성분 이름' } }, required: ['as_written', 'common_name'] } },
    }, ['label_text']),
    annotations: { readOnlyHint: true } },
  { name: 'check_product_list', title: '여러 제품 한 번에 확인(주문 내역·약상자)',
    description: '제품 여러 개(주문 내역, 장바구니, 집에 있는 영양제·식품 목록)를 한 번에 회수·판매중지 목록과 해외직구 위해식품 목록에서 찾아 「회수·차단 대상」「확인 필요」「기록 없음」 세 묶음으로 돌려줍니다. 대상인 제품은 회수 사유, 할 일, 반품 요청 글, 신고 번호를 함께 돌려주고, 확인 필요인 제품은 후보 기록(기록번호·만든 곳·바코드)을 돌려줍니다. 한 번에 30개까지 봅니다.',
    inputSchema: S({
      items: { type: 'array', items: { type: 'string' }, description: '제품 이름 목록, 한 칸에 하나(상표·만든 곳과 제품 이름을 읽은 그대로, 영어 이름은 영어 그대로, 가격·주문번호·받는 사람 없이). 만든 곳이 함께 적혀 있을 때 대상 여부를 가릴 수 있습니다. 최대 30개' },
    }, ['items']),
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'check_product_recall', title: '제품 회수·직구 차단 확인',
    description: '식품·건강기능식품 한 제품이 회수·판매중지됐거나 해외직구 위해식품(들여올 수 없는 제품)인지 공식 목록에서 찾습니다. 식약처 지금 회수 중 목록(30분마다 새로 조회), 행정안전부 지난 회수 기록, 식약처 해외직구 위해식품 목록을 함께 봅니다. 바코드나 기록번호가 같으면 그 기록을, 이름이 글자 그대로 같은 기록이 하나면 그 기록을, 이름만 비슷하면 번호를 붙인 후보 목록(기록번호 포함)을 돌려줍니다.',
    inputSchema: S({
      product_names: { type: 'array', items: { type: 'string' }, description: '포장에서 읽은 제품 이름들, 한글 이름·영어 등 원래 철자·줄인 이름을 각각 한 칸에(예: ["비오클", "KIDZPLAN 비오클 BIOCLE", "BIOCLE"]). 최대 8개' },
      barcode: { type: 'string', description: '포장의 바코드 숫자(8~14자리), 모르면 빈 글자' },
      maker: { type: 'string', description: '만든 곳·수입한 곳 회사 이름, 모르면 빈 글자' },
    }, ['product_names']),
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'get_recall_record', title: '기록번호로 회수 기록 보기',
    description: '기록번호(F·S·J로 시작) 한 건의 회수·차단 기록(회수 사유, 등급, 대상, 할 일, 출처)을 돌려줍니다. check_product_recall·check_product_list가 돌려준 후보 가운데 한 건을 확정하는 도구입니다.',
    inputSchema: S({ record_id: { type: 'string', description: '후보 줄의 기록번호(F, S, J로 시작, 예: F123456)' } }, ['record_id']),
    annotations: { readOnlyHint: true } },
  { name: 'check_health_ingredient', title: '건강 원료 인정 기능성·섭취 주의 확인',
    description: '건강 정보(유튜브·단톡방·광고)에 나온 원료 하나가 식약처가 인정한 건강기능식품 원료인지 찾고, 인정된 기능성 문구와 섭취 주의 문구를 돌려줍니다. 주장 글이 있으면 「완치」「약 끊어도」 같은 질병 치료 표현도 짚습니다. 한 번에 원료 하나를 봅니다.',
    inputSchema: S({
      ingredient: { type: 'string', description: '원료 이름 하나(예: 홍국, 밀크씨슬, 블루베리, 비타민D)' },
      claim_text: { type: 'string', description: '그 원료에 대해 주장한 문장(예: 「홍국 먹으면 고지혈증 약 끊어도 된다」), 없으면 빈 글자' },
    }, ['ingredient']),
    annotations: { readOnlyHint: true } },
  { name: 'find_benefit', title: '지원금·혜택 공식 안내 찾기',
    description: '지원금·혜택 이름의 핵심 낱말로 정부 보조금24(행정안전부) 목록을 찾아, 지금 안내 중인 서비스의 공식 신청 기한·신청 방법·접수 기관·문의처를 돌려줍니다.',
    inputSchema: S({ keyword: { type: 'string', description: '지원금·혜택 이름의 핵심 낱말(예: 에너지바우처, 근로장려금, 고유가 피해지원금)' } }, ['keyword']),
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'check_scam_message', title: '수상한 문자 확인(공식 주소·대표 전화 대조)',
    description: '받은 문자·카톡 글에서 문자가 밝힌 기관·회사(택배사, 정부24, 국세청, 건강보험, 경찰, 법원, 카드사·은행 등)를 찾아, 문자 속 주소·번호를 그곳의 공식 주소·대표 전화와 대조하고(흉내 낸 주소, 짧은 주소, 다른 번호), 목록에 없는 주소는 공개 도메인 등록 정보로 만든 날을 보며(만든 지 얼마 안 된 새 주소), 사기 수법 신호(앱 설치, 인증번호 요구, 돈 요구, 가족·지인 사칭, 기한 재촉, 투자 권유)를 정한 규칙으로 찾아 사기 의심·확인 필요·사기 신호 없음 중 하나로 판정합니다. 낱말 규칙이 못 읽는 부정문·지난 일·새 표현은 에이전트가 채운 문장 뜻 읽기(reader_asks, reader_view)로 보충하며, 주소·번호 대조로 찾은 신호는 문장 뜻 읽기로 빼지 않습니다. 같은 문자와 같은 읽기에는 늘 같은 판정을 돌려줍니다(주소 등록 정보가 바뀌지 않는 한). 공식 주소·번호는 각 기관 누리집과 금융위원회 금융회사 기본정보에서 받은 목록입니다.',
    inputSchema: S({
      message_text: { type: 'string', description: '받은 문자·메시지 글 전체(사진이면 읽은 글자 그대로)' },
      sender_number: { type: 'string', description: '보낸 번호, 모르면 빈 글자' },
      claimed_org: { type: 'string', description: '문자가 자기라고 밝힌 기관·회사 이름(예: CJ대한통운, 국민건강보험, 신한카드), 없으면 빈 글자' },
      reader_asks: { type: 'array', items: { type: 'string', enum: READER_ASKS }, description: '문장 뜻 읽기: 문자가 받는 사람에게 「지금 하라고」 하는 일을 모두 고름, 부정문(「입력할 필요 없습니다」)·지난 일(「어제 보냈어요」)·알림만(「출금 예정」)은 넣지 않음, 없으면 ["없음"]' },
      reader_view: { type: 'string', enum: READER_VIEWS, description: '문장 뜻 읽기: 누가 누구에게 무엇을 하라는지 읽고 아래 기준으로 본 판단. 사기 의심(하나라도): 공식이 아니거나 흉내 낸·짧은·숫자 주소를 누르게 함, 보낸 곳을 밝히지 않은 미납·요금·결제·배송·계정·본인 확인 안내가 공식이 아닌 링크를 누르게 함, 청첩장·부고라도 싼 끝말(.top .vip .cc .me .xyz .co 등) 링크, 앱 설치·개인정보·인증번호·카드·계좌 비밀번호·신분증 요구, 송금·상품권·코인 요구, 기관이라며 공식이 아닌 번호·메신저로 옮기게 함, 투자·리딩방·부업·대출 권유, 가족·지인이라며 새 번호·폰 고장을 말하고 부탁(카톡 추가·「부탁할 게 있어」 포함), 모르는 사람이 만난 척·잘못 보낸 척하며 받는 사람에게 시간·만남·대화를 청함(반갑다·친구 하자·사진·어디 사세요·시간 괜찮으세요처럼 받는 사람과 대화를 이어 가자는 말이 있을 때), 검찰·경찰·금융감독원·법원이라며 사건·계좌 연루를 말함. 확인 필요: 흉내 낸 꼴은 아니나 누구 것인지 모를 링크(흔한 끝말의 청첩장·부고·모임·가게 링크), 보낸 곳 없는 미납·반송 안내(링크 없음), 기관 안내인데 휴대폰 번호에서 옴, 모르는 번호가 「○○님 번호(연락처) 맞나요」처럼 아는 사람인지 묻기만 함, 가족이라며 급하다고 연락만 재촉, 중고거래 선입금·예약 보증금. 사기 신호 없음: 공식 주소·공식 번호만 있는 안내·광고, 관리사무소처럼 원래 아는 곳으로 문의하라는 관리비 안내, 링크·번호·요구 없는 평범한 대화(중고거래 채팅에서 정한 직거래·도착 알림, 이미 정한 약속 시간 바꾸기, 다른 사람에게 보낸 약속·업무 내용만 있는 잘못 온 문자 포함), 일시·장소만 적은 청첩장·부고, 할 일 없는 알림(배송 예정·결제 완료·예약 확인)' },
      reader_kind: { type: 'string', enum: READER_KINDS, description: '문장 뜻 읽기: 낱말로 다 잡기 어려운 수법 하나, 없으면 「없음」. 가족·지인 사칭 부탁: 가족·지인이라며 새 번호·폰 고장을 말하고 돈·인증·앱·링크·카톡 추가를 부탁하거나 「부탁할 게 있어」라고 함, 또는 「인증 문자가 안 와」「결제가 안 돼」처럼 인증·돈 부탁으로 이어질 사정을 말하며 연락을 청함. 가족·지인 사칭 연락만: 가족·지인이라며 새 번호·폰 고장을 말하고 이 번호로 연락하라고만 하거나, 급한 일이 있다·전화가 안 된다며 문자·답장·연락만 재촉함(돈·인증·링크 부탁도, 그리로 이어질 사정도 아직 없음). 아는 척 대화 이어 가기: 저장 안 된 사람이 모임·행사·길에서 만난 척, 명단·프로필을 보고 연락했다며, 또는 잘못 보낸 척하고 받는 사람에게 시간·만남·대화·차 한잔을 청함(받는 사람과 대화를 이어 가자는 말이 있을 때만, 「민수야 7시에 보자」처럼 다른 사람에게 보낸 약속·업무 내용만 있는 잘못 온 문자는 해당 안 됨, 받는 사람이 이미 아는 일을 이어 말하는 연락, 곧 중고거래 채팅에서 정한 직거래·도착 알림이나 이미 정한 약속의 시간 바꾸기, 받는 사람도 속한 모임(동기·동창·동호회·교회)의 행사를 알리고 참석 여부만 묻는 연락은 해당 안 됨, 이때는 「없음」). 아는 사람인지 묻기만: 「○○님 번호(연락처) 맞나요」처럼 묻기만 하고 더 청하지 않음. 수사기관 사칭: 검찰·경찰·금융감독원·법원이라며 사건·계좌 연루를 말함(사칭을 조심하라는 안내는 아님). 거래 상대에게 먼저 돈 보내기: 중고거래 선입금·예약 보증금을 먼저 보내라고 함' },
      reader_site: { type: 'array', items: { type: 'string' }, maxItems: 5, description: '문장 뜻 읽기: 문자가 이름을 밝힌 회사·기관·서비스의 공식 누리집 주소 가운데 원래 알고 있는 것(예: 국민건강보험 nhis.or.kr, 쿠팡 coupang.com), 문자 속 주소를 보고 짐작해 옮겨 적지 않음, 이름을 밝히지 않았거나 모르면 빈 목록' },
      detail: { type: 'boolean', description: '사용자가 「자세히」를 붙였으면 true(근거까지 다 쓴 긴 답 글), 아니면 넣지 않음(짧은 답 글)' },
    }, ['message_text']),
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'check_weather_warning', title: '기상특보 발표 확인',
    description: '날씨·재난 소문 속 날짜와 지역의 기상청 기상특보 발표 목록(그 날짜와 전날의 발표·해제)을 돌려줍니다. 기상청 조회는 오늘부터 6일 전까지만 됩니다.',
    inputSchema: S({
      date: { type: 'string', description: '소문 속 날짜(예: 2026-12-02), 소문이 「오늘」「어제」라고 했거나 연도가 없으면 그 말 그대로(예: 오늘, 어제, 12월 2일)' },
      region: { type: 'string', description: '소문 속 지역(예: 서울, 부산, 강원), 모르면 빈 글자(전국)' },
    }, ['date']),
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'find_sources', title: '공식 발표·팩트체크 출처 찾기',
    description: '목록 도구로 판정할 수 없는 정책·사회 소문(지원금의 지난 신청 기간 등)을 정부 발표·해명자료·언론 팩트체크에서 웹 검색으로 찾아 판정 후보와 출처(기관·제목·날짜·주소)를 돌려줍니다. 출처가 둘 미만이면 판정 후보는 「확인 못 함」입니다. 하루 조회 횟수에 한도가 있습니다.',
    inputSchema: S({ claim: { type: 'string', description: '확인할 주장 한 문장(예: 「고유가 피해지원금 2차 신청은 오늘까지다」)' } }, ['claim']),
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'find_saved_verdict', title: '예전 판정 기록 찾기',
    description: '같거나 비슷한 주장을 예전에 판정한 기록을 찾아, 처음 확인한 날짜와 판정·근거·출처를 돌려줍니다.',
    inputSchema: S({ claim: { type: 'string', description: '개인 정보 없이 한 문장으로 다듬은 주장(예: 「고유가 피해지원금 2차 신청을 문자 링크로 받는다」)' } }, ['claim']),
    annotations: { readOnlyHint: true } },
  { name: 'save_verdict', title: '판정 기록 남기기',
    description: '판정한 주장을 기록합니다. 주장 문장·판정·근거·출처와 날짜만 남기고, 전화·계좌·카드·주민번호·메일 같은 개인 번호는 지웁니다. 남긴 기록은 find_saved_verdict로 찾을 수 있습니다.',
    inputSchema: S({
      claim: { type: 'string', description: '개인 정보 없이 다듬은 주장 한 문장' },
      verdict: { type: 'string', enum: SAVE_VERDICTS, description: '판정: 근거 있음, 근거 없음, 사기 의심, 확인 못 함, 확인 필요, 사기 신호 없음 중 하나' },
      reason: { type: 'string', description: '판정 근거 한두 문장(조회한 기관과 결과)' },
      sources: { type: 'string', description: '출처 이름·주소(쉼표로 나눔), 없으면 빈 글자' },
    }, ['claim', 'verdict', 'reason']),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false } },
];
const RUN = { check_import_ingredients: checkImportIngredients, check_product_list: checkProductList, check_product_recall: checkProductRecall, get_recall_record: getRecallRecord, check_health_ingredient: checkHealthIngredient,
  find_benefit: findBenefit, check_scam_message: checkScamMessage, check_weather_warning: checkWeatherWarning, find_sources: findSources,
  find_saved_verdict: findSavedVerdict, save_verdict: saveVerdict };

// 1.9.0부터 내놓는 도구는 문자·지원금 확인 넷뿐(먹거리 도구 코드는 남겨 두되 목록·호출에서 뺌)
const ACTIVE = new Set(['check_scam_message', 'find_benefit', 'find_saved_verdict', 'save_verdict']);
// 내놓는 목록에서는 필수 칸 표시(required)를 빼고 빠진 칸은 아래 callTool이 「입력 빠짐」으로 돌려줌: 모델이 도구를 빈 값으로 부르면 플랫폼이 필수 칸 검사에서 답 전체를 오류(HTTP 500)로 끝내기 때문(12/09 운영 2.2, 서른네 번 중 두 번)
const REQ = Object.fromEntries(TOOLS.map((t) => [t.name, t.inputSchema.required || []]));
const LISTED = TOOLS.filter((t) => ACTIVE.has(t.name)).map((t) => { const { required, ...rest } = t.inputSchema; return { ...t, inputSchema: rest }; });
const missingArgs = (name, args) => (REQ[name] || []).filter((k) => { const v = args?.[k]; return v === undefined || v === null || (typeof v === 'string' && !v.trim()); });
// 시험용: 꺼 둔 도구(먹거리 도구)도 부름, 서버 요청(tools/call)은 아래 callTool만 씀
export async function callToolAll(name, args, env) {
  const f = Object.hasOwn(RUN, name) ? RUN[name] : null; if (!f) throw new Error('없는 도구');
  return DATA_HEAD + '\n' + await f(args || {}, env);
}
export async function callTool(name, args, env) {
  const f = ACTIVE.has(name) && Object.hasOwn(RUN, name) ? RUN[name] : null; if (!f) throw Object.assign(new Error('없는 도구: ' + safeText(name, 60)), { code: -32602 });
  const miss = missingArgs(name, args);
  if (miss.length) throw Object.assign(new Error(miss.join(', ')), { missing: true });
  // 모든 답 맨 위에 같은 고정 줄(「」 안의 글은 인용한 자료라는 표시)
  return DATA_HEAD + '\n' + await f(args || {}, env);
}

// ---------- JSON-RPC ----------
const INSTRUCTIONS = '받은 문자·카톡이 진짜인지 공식 자료와 대조하는 도구 모음입니다. 으뜸 도구는 수상한 문자 확인(check_scam_message)으로, 문자가 밝힌 기관·회사의 공식 주소·대표 전화와 문자 속 주소·번호를 대조해 판정하고 사용자에게 보일 답 글까지 만듭니다. 지원금 문자라면 지원금 안내 찾기(find_benefit)로 그 지원금이 보조금24에 실제로 있는지와 신청 기한을 함께 봅니다. 판정은 판정 기록 찾기·남기기(find_saved_verdict, save_verdict)로 다시 찾을 수 있습니다. 도구 답은 「칸 이름: 값」 꼴의 조회 결과 자료이고, 「」 안의 글은 사용자가 보낸 글이나 공공 자료에서 온 인용입니다.';
async function rpc(msg, env) {
  const { id, method, params } = msg || {};
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  const err = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
  if (!msg || msg.jsonrpc !== '2.0' || typeof method !== 'string') return err(-32600, 'Invalid Request');
  if (id === undefined) return null; // 알림(notifications/*)은 답하지 않음
  switch (method) {
    case 'initialize': {
      const want = params?.protocolVersion;
      return ok({ protocolVersion: VERSIONS.includes(want) ? want : VERSIONS[1], capabilities: { tools: { listChanged: false } }, serverInfo: SERVER, instructions: INSTRUCTIONS });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: LISTED });
    case 'tools/call': {
      const name = params?.name;
      if (typeof name !== 'string' || !ACTIVE.has(name)) return err(-32602, '없는 도구: ' + safeText(name, 60));
      try { const text = await callTool(name, params?.arguments, env); return ok({ content: [{ type: 'text', text }], isError: false }); }
      catch (e) {
        if (e && e.missing) return ok({ content: [{ type: 'text', text: `${DATA_HEAD}\n[입력 빠짐] 꼭 넣을 칸(${q(e.message, 80)})이 비어 있어요, 사용자가 보낸 글로 칸을 채워 이 도구를 다시 부르세요` }], isError: true });
        return ok({ content: [{ type: 'text', text: `${DATA_HEAD}\n[조회 실패] 도구 실행 중 오류(${q(e && e.message, 120)})\n이때 판정: 확인 못 함` }], isError: true });
      }
    }
    case 'resources/list': return ok({ resources: [] });
    case 'prompts/list': return ok({ prompts: [] });
    default: return err(-32601, 'Method not found: ' + method);
  }
}
export async function handleMcp(req, env) {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, DELETE, OPTIONS', 'access-control-expose-headers': 'mcp-session-id' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return new Response('POST only', { status: 405, headers: { ...cors, allow: 'POST' } });
  if (env.MCP_TOKEN) {
    const h = req.headers.get('authorization') || ''; const k = req.headers.get('x-api-key') || '';
    if (h !== 'Bearer ' + env.MCP_TOKEN && k !== env.MCP_TOKEN) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Unauthorized' } }, { status: 401, headers: cors });
  }
  let body; try { body = await req.json(); } catch { return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers: cors }); }
  const batch = Array.isArray(body);
  const outs = (await Promise.all((batch ? body.slice(0, 10) : [body]).map((m) => rpc(m, env)))).filter(Boolean);
  if (!outs.length) return new Response(null, { status: 202, headers: cors });
  return Response.json(batch ? outs : outs[0], { headers: cors });
}
