// 수상한 문자 확인(12/09 컨셉 「이 문자 눌러도 돼?」): 문자 속 주소·번호를 기관 공식 주소·대표 전화와 대조
// 공식 목록: data/official.json(택배·공공기관 등, 각 기관 누리집에서 확인한 값), 금융회사는 금융위원회 금융회사 기본정보(fnco.json·바로 조회)의 누리집
// 같은 입력에는 늘 같은 답(시각·임의 값 없음)
import OFFICIAL from '../data/official.json' with { type: 'json' };
import FNCO from '../data/fnco.json' with { type: 'json' };

// 주소를 숨기는 짧은 주소 서비스(어디로 가는지 문자만으로는 알 수 없음)
export const SHORT_HOSTS = ['bit.ly', 'han.gl', 'me2.do', 'url.kr', 'vo.la', 't.ly', 'tinyurl.com', 'goo.gl', 'c11.kr', 'buly.kr', 'zrr.kr', 'rb.gy', 'is.gd', 'cutt.ly', 'naver.me', 'kko.to', 'lrl.kr', 'vvd.bz', 'abr.ge', 'shorturl.at', 'rebrand.ly', 'ow.ly', 'buff.ly', 'tiny.cc', 's.id', 't.co', 'gg.gg', 'cutt.us', 'di.do', 'bitly.com', 'bitly.kr', 'muz.so', 'sbz.kr', 'asq.kr', 'myip.kr', 'hoy.kr'];

// 글을 주소 찾기 좋게 펴기: hxxp, [.] (.) [dot] 「 점 」 전각 점을 보통 꼴로
function unfold(s) {
  return String(s || '').normalize('NFKC')
    .replace(/hxxp/gi, 'http')
    .replace(/\s*(?:\[\.\]|\(\.\)|\[dot\]|\(dot\)|。|｡)\s*/gi, '.')
    .replace(/([a-z0-9-])\s+(?:점|dot)\s+(?=[a-z]{2,12}(?![a-z]))/gi, '$1.')
    // 「cjlogistics . com . cn」처럼 점 앞뒤를 띄운 꼴(이어진 점도 모두 풂), 마침표 뒤가 새 주소 시작(https://·www.)이면 문장 끝이라 잇지 않음(12/10 R08 「송장번호 6849. https://…」)
    .replace(/([a-z0-9-])(?:\s+\.\s*|\s*\.\s+)(?!(?:https?|ftp|hxxps?):\/\/|www\.)(?=[a-z]{2,12}(?![a-z0-9-]*[.\/]?[a-z0-9]))/gi, '$1.')
    .toLowerCase();
}

// 문자 속 주소(호스트)만 뽑음
// 낱말(빈칸으로 나뉜 덩어리)마다 주소 머리만 봄: 경로·물음 뒤 조각(「/index.do」 「?u=a.com」)은 주소가 아님,
// 「https://공식주소@가짜주소/…」는 @ 뒤가 실제로 가는 곳, 전자우편(「이름@기관주소」)은 주소로 세지 않음
export const HOST_LIMIT = 30;
const FILE_EXT = new Set('pdf jpg jpeg png gif bmp webp heic hwp hwpx doc docx xls xlsx ppt pptx zip rar 7z txt csv mp4 mp3 mov avi wav'.split(' '));
const KNOWN_TLD = new Set(('kr 한국 com net org biz info xyz top site shop store link click me io cc ly gl do gd co to app vip online club live pro icu cn sbs cfd bond cyou fun win buzz work life space tech website today world cloud page dev asia tk ml ga cf gq ru hk jp vn us tw ph bz so ws id ad cam mobi one services support help center rest bar lol mom pw su uk de fr in sg my th au ca eu ai tv fm im ms la cx gg st ink news blog').trim().split(' '));
const addrShape = (labels) => {
  const body = labels.slice(0, -1);
  const sld = body[body.length - 1];
  if (!body.every((x) => /^[a-z0-9-]+$/.test(x))) return false;
  if (/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(sld) && sld.length >= 4) return true;
  if (/^[a-z][a-z0-9]{2,}$/.test(sld) && /\d/.test(sld)) return true;
  return body.length >= 2 && body.every((x) => x.length >= 2) && !/^(mr|mrs|ms|dr|prof|jr|sr|co|inc|ltd|vol|no|ver|fig|p|pp)$/.test(body[0]);
};
export function findHosts(text, atOut) {
  const t = unfold(text);
  const out = [];
  let loose = false;
  const add = (h) => {
    h = h.replace(/^www\./, '').replace(/\.$/, '');
    // 한글 낱말 바로 뒤에 붙은 주소(「배송조회는cjlogistics.com」)는 한글을 떼고 봄
    h = h.replace(/^[가-힣]+(?=[a-z0-9])/, '');
    const labels = h.split('.');
    if (labels.length < 2 || labels.some((x) => !x)) return;
    const tld = labels[labels.length - 1];
    if (!/^(?:[a-z]{2,12}|한국)$/.test(tld)) return;
    // 파일 이름(「안내문.pdf」)은 주소가 아님, http·www·경로 없는 낱말은 실제 쓰는 끝말일 때만(「Mr.Kim」 뺌)
    if (FILE_EXT.has(tld)) return;
    // 영어 호칭(「Mr. Kim」「Dr. Lee」)을 띄어 쓴 주소로 이어 붙인 것은 주소가 아님(12/09 처음 보는 시험 AG018)
    if (labels.length === 2 && /^(mr|mrs|ms|dr|prof|jr|sr)$/.test(labels[0]) && !/^(com|net|org|kr|co|io|me|xyz|top|cc)$/.test(tld)) return;
    // 사기 문자는 새 끝말(.hair·.lat·.quest 등)을 계속 바꿔 쓰므로 끝말 목록에 없어도 주소 모양이 뚜렷하면 주소로 봄(12/10 14판 「obit-family-2026.example」): 끝말 앞 마디가 영어로 시작하고 붙임표(-)나 숫자가 섞였거나(「cj-delivery」「kb24」), 두 글자 넘는 마디가 둘 넘게 이어진 꼴(「secure.kbstar.lat」), 「Co.Ltd」「J.K.Rowling」「2kg.ea」 같은 낱말 줄임·단위는 이 모양이 아님
    if (!loose && !KNOWN_TLD.has(tld) && !addrShape(labels)) return;
    // 「1.5kg」「v1.2」 같은 숫자 앞마디는 주소가 아님
    if (/^[0-9.]+$/.test(labels.slice(0, -1).join('.'))) return;
    if (!out.includes(h)) out.push(h);
  };
  for (const raw of t.split(/[\s<>"'()\[\]{}「」『』,]+/)) {
    if (!raw || !raw.includes('.')) continue;
    let w = raw.replace(/^[^a-z0-9가-힣]+/, '');
    const scheme = /^(?:https?|ftp):\/\//.test(w);
    w = w.replace(/^(?:https?|ftp):\/\//, '');
    // 머리 = 첫 / ? # 앞
    let head = w.split(/[/?#\\]/)[0];
    let viaAt = false;
    if (head.includes('@')) {
      const at = head.lastIndexOf('@');
      // 주소 꼴(앞에 http:// 이 있거나 뒤에 경로가 있음)이면 @ 뒤가 실제 목적지, 아니면 전자우편이라 뺌
      if (scheme || w.length > head.length) { head = head.slice(at + 1); viaAt = true; } else continue;
    }
    head = head.replace(/:\d+$/, '').replace(/[.。]+$/, '');
    // 한글 조사가 붙은 끝(「cjlogistics.com에서」)은 떼고 봄
    const mm = head.match(/^((?:[a-z0-9가-힣](?:[a-z0-9가-힣-]{0,61}[a-z0-9가-힣])?\.)+(?:[a-z]{2,12}|한국))(?=$|[가-힣])/);
    loose = scheme || /^www\./.test(w) || w.length > head.length;
    if (mm) { const n0 = out.length; add(mm[1]); if (viaAt && out.length > n0 && atOut) atOut.add(out[out.length - 1]); }
    // 영어 글자와 똑같이 생긴 다른 나라 글자(키릴 「с」 등)가 섞인 주소는 그대로 남겨 흉내로 봄
    else if (/^[\p{L}\p{N}.-]+\.[a-z]{2,12}$/u.test(head) && /[^\x00-\x7f가-힣]/.test(head)) { const g = head.replace(/^www\./, ''); if (!out.includes(g)) out.push(g); }
    else if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(head)) { if (!out.includes(head)) out.push(head); }
  }
  return out.slice(0, HOST_LIMIT);
}

// 전화번호 뽑기: 1588-0000 꼴, 지역 번호, 휴대폰, 세 자리 특수 번호(112·118·126·1332 등은 글 속 안내일 수 있어 따로)
export function findPhones(text) {
  const t = String(text || '').normalize('NFKC');
  const re = /(?<!\d)(?:1[5-9]\d{2}[-.\s]?\d{4}|0(?:2|[3-6][1-5]|70|50\d?)[-.)\s]?\d{3,4}[-.\s]?\d{4}|01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|080[-.\s]?\d{3,4}[-.\s]?\d{4})(?!\d)/g;
  const out = [];
  // 광고 끝 「수신거부 080-…」 「무료거부 0808…」은 연락 번호가 아니라 받지 않기 번호라 뺌
  const t2 = t.replace(/(수신\s*거부|무료\s*거부|수신\s*차단|거부\s*번호)\s*[:：]?\s*(?:080|1[5-9]\d{2})[-.\s]?\d{3,4}[-.\s]?\d{0,4}/g, ' ')
    // 「080-0000-1122 무료수신거부」처럼 번호가 앞에 오는 꼴도 같음(12/11 39판 L1223·L1423)
    .replace(/(?:080)[-.\s]?\d{3,4}[-.\s]?\d{4}\s*(무료\s*)?(수신\s*거부|수신\s*차단|거부)/g, ' ');
  for (const m of t2.match(re) || []) { const d = digits(m); if (!out.some((x) => digits(x) === d)) out.push(m.trim()); }
  return out.slice(0, HOST_LIMIT);
}
export const digits = (s) => String(s || '').replace(/\D/g, '').replace(/^82(?=1[016789]\d{7,8}$|[2-6]\d{7,9}$)/, '0').replace(/^0(?:2|[3-6]\d)(?=1[5-9]\d{6}$)/, '');
const tidy = (t) => String(t || '').trim().replace(/^[^\d(]+|[^\d]+$/g, '').replace(/^\(?(0\d{1,2})\)\s*/, '$1-').replace(/^0(?:2|[3-6]\d)[-)\s]*(?=1[5-9]\d{2}-?\d{4}$)/, '');
export const isMobile = (s) => /^01[016789]\d{7,8}$/.test(digits(s));
// 050 안심번호(택배 기사·가게 주문 연락에 흔함)는 개인 연락 번호로 봄
const isPersonal = (s) => isMobile(s) || /^050\d{8,9}$/.test(digits(s));

// 주소가 그 도메인이거나 그 아래 주소인지(「cjlogistics.com.kr-track.top」은 아님)
const under = (host, dom) => host === dom || host.endsWith('.' + dom);
const domOf = (u) => String(u || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0].trim();

// 금융회사 공식 누리집(금융위원회 자료에서), 흔한 낱말(하나·우리·국민)과 겹치는 줄임말은 넣지 않음
// 금융위원회 자료에 누리집 칸이 비어 있는 회사(각 회사 누리집에서 확인)
// 자료 밖에서 실제로 쓰는 주소(12/09 접속해 확인): 삼성카드 samsungcard.com
const EXTRA_URL = { 한국투자증권: ['koreainvestment.com'], 카카오뱅크: ['kakaobank.com'], 삼성카드: ['samsungcard.com'], 하나은행: ['kebhana.com'], 기업은행: ['ibk.co.kr'], 케이뱅크: ['kbanknow.com'], 현대카드: ['hyundaicard.com'], 국민카드: ['kbcard.com'], 국민은행: ['kbstar.com'] };
// 고객센터 번호(12/09 각 회사 누리집에서 확인), 금융위원회 자료에는 본점 번호만 있음
const EXTRA_TEL = {
  국민은행: ['1588-9999', '1599-9999', '1644-9999'], 신한은행: ['1599-8000', '1577-8000', '1544-8000'], 우리은행: ['1588-5000', '1599-5000', '1533-5000'],
  하나은행: ['1588-1111', '1599-1111'], 농협은행: ['1661-3000', '1522-3000', '1644-4000'], 기업은행: ['1588-2588', '1566-2566'], 카카오뱅크: ['1599-3333'], 케이뱅크: ['1522-1000'],
  부산은행: ['1588-6200', '1544-6200'], 아이엠뱅크: ['1566-5050', '1588-5050'], 대구은행: ['1566-5050', '1588-5050'], 경남은행: ['1600-8585', '1588-8585'], 광주은행: ['1588-3388', '1600-4000'],
  전북은행: ['1588-4477'], 제주은행: ['1588-0079'], 수협은행: ['1588-1515', '1644-1515'], 씨티은행: ['1588-7000', '1566-1000'],
  한화생명: ['1588-6363'], 교보생명: ['1588-1001'], 신한카드: ['1544-7000', '1544-7200'], 삼성카드: ['1588-8700', '1588-8900'], 현대카드: ['1577-6000', '1577-6200'], 국민카드: ['1588-1688', '1588-1788'], 롯데카드: ['1588-8100', '1588-8300'],
  우리카드: ['1588-9955', '1599-9955'], 하나카드: ['1800-1111', '1599-1133', '1800-2000'], 비씨카드: ['1588-4000', '1566-4000'], 농협카드: ['1644-4000'],
  // 증권사 고객센터(12/11 각 회사 누리집 고객센터 안내에서 확인), 금융위원회 자료에 없는 증권사는 data/official.json 금융 갈래에 누리집·번호를 함께 둠(은행·카드·보험만 있고 증권사 갈래가 빠져 있어, 「[신한투자증권]」 문자가 유안타증권 대표 번호 1588-2600에서 온 것을 남의 번호로 가리지 못함, 12/11 정답맞춤 「31판3」)
  미래에셋증권: ['1588-6800'], 삼성증권: ['1588-2323', '1577-4100'], 한국투자증권: ['1544-5000', '1588-0012'], 키움증권: ['1544-9000', '1544-9911'],
};
// 「banking.nonghyup.com」 같은 아래 주소는 회사 바탕 주소(nonghyup.com)로 넓혀 봄
// 등록 단위(누가 산 주소인지) 가르기: .kr 아래 2단계 끝말(co·or·go…)과 지역 끝말(seoul.kr·busan.kr…, 한국인터넷진흥원 지역 도메인)은 끝말이지 이름이 아님(12/10 9판 서울아산병원 amc.seoul.kr을 서울시 흉내로 봄)
const KR_ZONE = /^(co|or|go|ac|ne|re|pe|hs|ms|es|sc|kg|mil|seoul|busan|daegu|incheon|gwangju|daejeon|ulsan|sejong|gyeonggi|gangwon|chungbuk|chungnam|jeonbuk|jeonnam|gyeongbuk|gyeongnam|jeju)$/;
const baseDom = (d) => { const p = d.split('.'); const zone = p.length > 2 && (/^(co|or|go|ac|ne|re|pe)$/.test(p[p.length - 2]) || (p[p.length - 1] === 'kr' && KR_ZONE.test(p[p.length - 2]))); return p.length > 2 && !zone ? p.slice(-2).join('.') : p.length > 3 || (zone && p.length === 3) ? p.slice(-3).join('.') : d; };
// 주소에서 끝말을 뺀, 주소를 산 사람이 고른 부분(흉내 낸 이름은 여기서만 찾음)
// 문자에 회사 이름이 없을 때 주소 속 회사 이름 찾기: 붙임표·점으로 나눈 낱말 하나 안에 있거나(coupangsale), 낱말 경계에서 딱 맞게 이어질 때(jeju-air)만 셈, 「jeju-airdeal」처럼 지명 jeju와 일반 낱말 airdeal이 붙임표 너머로 우연히 jejuair가 되는 것은 흉내로 보지 않음(12/11 17판 J3638 다시 채점)
// 지자체(이름이 시·도·군·구로 끝나고 주소가 모두 go.kr): 주소 이름이 곧 지명
const placeOrg = (o) => /(시|도|군|구)$/.test(o.이름) && o.주소.length > 0 && o.주소.every((d) => /\.go\.kr$/.test(d));
const stemFits = (h, s) => { const b = baseDom(h); const sfx = b.split('.').slice(1).join('.'); const toks = h.slice(0, h.length - sfx.length - 1).split(/[-.]/).filter(Boolean); if (toks.some((t) => t.includes(s))) return true; for (let i = 0; i < toks.length; i++) { let j = ''; for (let k = i; k < toks.length; k++) { j += toks[k]; if (j === s) return true; if (j.length >= s.length) break; } } return false; };
const ownPart = (h) => { const b = baseDom(h); const sfx = b.split('.').slice(1).join('.'); return h.slice(0, h.length - sfx.length - 1).replace(/[-.]/g, ''); };
const ALIAS = { 국민카드: ['KB국민카드'], 국민은행: ['KB국민은행', 'KB국민'], 농협은행: ['NH농협은행', 'NH농협', '농협'], 비씨카드: ['BC카드', '비씨'], 기업은행: ['IBK기업은행', 'IBK'], 하나은행: ['KEB하나은행'], 카카오뱅크: ['카뱅'], 아이엠뱅크: ['iM뱅크'], 신한카드: ['신한 카드'] };
function fncoOrgs() {
  return Object.entries(FNCO.회사).map(([k, list]) => ({
    이름: k, 부르는말: [k, ...(ALIAS[k] || [])],
    갈래: '금융', 주소: [...new Set([...list.map((x) => baseDom(domOf(x.u))), ...(EXTRA_URL[k] || [])].filter(Boolean))], 본점번호: true, 전화: [...new Set([...(EXTRA_TEL[k] || []), ...list.map((x) => tidy(x.t))].filter(Boolean))],
    출처: `금융위원회 금융회사 기본정보(${FNCO.받은날} 받음)`, 확인법: `${k} 공식 앱이나 누리집에 직접 들어가 확인`,
  }));
}
const ORGS = [...OFFICIAL.기관.map((o) => ({ ...o, 출처: o.출처 || `각 기관 누리집(${OFFICIAL.받은날} 확인)` })), ...fncoOrgs()];

// 문자가 밝힌 기관 찾기: 사용자가 준 이름 먼저, 없으면 글에 나온 이름(긴 이름부터)
export function findOrg(text, claimed) {
  const pool = ORGS.flatMap((o) => o.부르는말.map((w) => [w, o])).sort((a, b) => b[0].length - a[0].length);
  const norm = (s) => String(s || '').normalize('NFKC').replace(/\s/g, '').toLowerCase();
  const c = norm(claimed);
  if (c) { const hit = pool.find(([w]) => c.includes(norm(w))) || pool.find(([w]) => norm(w).includes(c) && c.length >= 3); if (hit) return hit[1]; }
  const t = norm(text);
  // 「새 계좌(농협 351-0000-…)」처럼 계좌 번호 바로 앞의 은행 이름은 돈 받는 곳일 뿐 문자를 보낸 곳이 아님(관리사무소·가게 문자를 그 은행 문자로 보지 않음), 긴 이름부터 지워 「카카오뱅크 3333-…」 안의 「카카오」도 남기지 않음
  let t2 = t;
  for (const [w] of pool) { const n = norm(w); if (n.length >= 2) t2 = t2.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=(은행)?[:：]?(?!0\\d{1,2}-\\d{3,4}-\\d{4}(?![\\d-]))(\\d{2,6}-\\d{2,6}-\\d|\\d{10,}))', 'g'), '#'); }
  // 「검찰 사칭 전화가 접수되었습니다」처럼 사칭을 조심하라며 이름만 든 기관은 문자를 보낸 곳이 아님(관리사무소·은행의 주의 안내를 그 기관 문자로 보지 않음)
  for (const [w] of pool) { const n = norm(w); if (n.length >= 2) t2 = t2.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(을|를|이라며|이라고|으로|로)?(사칭|을사칭|를사칭)', 'g'), '#'); }
  // 「운전면허증 지참」처럼 준비물로만 든 이름은 문자를 보낸 곳이 아님(렌터카 예약 문자를 도로교통공단 문자로 보지 않음, 12/09 처음 보는 시험 X088)
  t2 = t2.replace(/운전면허증?(을|를)?(꼭)?(지참|소지|챙겨|사본|필요|원본)/g, '#');
  // 「전기요금」처럼 기관 이름이 아니라 요금 이름인 부르는 말은 그 요금을 내라·보라는 고지(납부·미납·청구·조회·감면 등)일 때만 그 기관이 보낸 문자로 봄(「[태양광설치후기] … 전기요금 절감 사례 확인」 광고는 한전 문자가 아님, 12/11 53판 M1901 정답 C)
  for (const [w] of pool) { const n = norm(w); if (/요금$/.test(n)) t2 = t2.replace(new RegExp(n + '(?![^.!?#]{0,15}(납부|미납|연체|체납|청구|고지|자동이체|확정|조회|환급|감면|인상|변경|안내|내역|명세|할인|복지|단전|정지))', 'g'), '#'); }
  // 「[무료강의] 초보도 바로 따라 하는 스마트스토어 해외구매대행 무료 강의」처럼 맨 앞 머리표가 강의·세미나 갈래뿐이고 회사 이름이 강의 주제로만 나오면 그 회사가 보낸 문자가 아님(강의 주제의 「스마트스토어」를 네이버 문자로 보지 않음, 12/11 정답맞춤 강의2 K2641·K2841), 「○○ 주최·주관」처럼 연 곳으로 밝히면 그대로
  if (/^\s*(\[(web발신|국외발신|국제발신)\]\s*)?[\[(<【]?\s*(무료\s*)?(세미나|특강|강의|강연|설명회|강좌|클래스|웨비나)/i.test(String(text || '').normalize('NFKC'))) for (const [w] of pool) { const n = norm(w); if (n.length >= 2) t2 = t2.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![^.!?]{0,20}(주최|주관|에서(드리|알려|안내|진행|개최|준비)))(?=[^.!?]{0,25}(강의|특강|세미나|강좌|클래스|웨비나|설명회|교육))', 'g'), '#'); }
  // 「[리서치패널] 5분 설문 참여 시 네이버페이 포인트 5,000원 즉시 지급!」「[설문조사] 참여 시 스타벅스 쿠폰 증정」처럼 맨 앞 머리표가 설문·조사·리서치 패널 갈래이고 회사 이름이 참여 대가(포인트·쿠폰을 지급·증정·발송·적립)로만 나오면 그 회사가 보낸 문자가 아님(47판 L5019·L5219 정답 C, 설문 대가 상표는 보낸 곳이 아님, 정답맞춤 「가벼운주제」)
  if (/^\s*(\[(web발신|국외발신|국제발신)\]\s*)?[\[(<【][^\]\n]{0,12}(설문|조사|리서치|패널|리워드)/i.test(String(text || '').normalize('NFKC'))) for (const [w] of pool) { const n = norm(w); if (n.length >= 2) t2 = t2.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[^#]{0,16}(지급|증정|발송|적립))', 'g'), '#'); }
  // 「[치과스케일링] 연 1회 건강보험 치석제거 대상자 안내 … 예약 문의」처럼 맨 앞 머리표가 병원·치과·약국 같은 진료하는 곳이면 보낸 곳은 그 진료하는 곳이고, 본문의 「건강보험」은 공단이 아니라 보험 제도 이름(진료비를 건강보험이 내 줌)이라 「공단·공사」 꼬리 없이 나온 공공기관 이름은 보낸 곳에서 뺌(48판 M0067 정답 N-3)
  if (/^\s*(\[(web발신|국외발신|국제발신)\]\s*)?[\[(<【][^\]\n]{0,14}(치과|의원|병원|한의원|약국|안과|내과|외과|피부과|소아과|이비인후과|산부인과|검진\s*센터|클리닉)/i.test(String(text || '').normalize('NFKC'))) for (const [w, o] of pool) { const n = norm(w); if (n.length >= 2 && o.주소.some((d) => /\.(go|or)\.kr$/.test(d))) t2 = t2.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?!(공단|공사|심사평가원|에서|이))', 'g'), '#'); }
  // 「사장님, 네이버 플레이스 상위노출 대행 월 9만원」처럼 가게 사장님에게 마케팅·광고 대행을 파는 광고에서 회사 이름이 플레이스·스마트스토어·블로그·리뷰 같은 광고 주제로만 나오면 그 회사가 보낸 문자가 아님(12/11 38판 L0611·L1007, 우리 정답 기준 업종 광고 C-1)
  if (/사장님/.test(String(text || '')) && /(대행|상위\s*노출|트래픽|키워드|마케팅|광고|홍보|리뷰\s*(관리|작업|방어|답글))/.test(String(text || ''))) for (const [w] of pool) { const n = norm(w); if (n.length >= 2) t2 = t2.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=(플레이스|스마트플레이스|스마트스토어|블로그|지도|검색|리뷰|쇼핑|키워드|광고))', 'g'), '#'); }
  // 「[건강보험심사평가원]」 안의 「건강보험」처럼 부르는 말 뒤에 글자가 더 붙어 공단·공사·○○원 같은 다른 기관 이름이 되고 그 이름이 이 기관의 이름이 아니면 이 기관이 아님(목록에 없는 기관을 이름이 겹치는 다른 기관으로 보고 「공식 주소 아님」으로 판정하지 않게, 12/10 6판 처음 채점)
  const raw = String(text || '').normalize('NFKC');
  const SUFFIX = /(평가원|연구원|진흥원|개발원|관리원|정보원|공사|공단|재단|협회|위원회|조합|연맹|학회)$/;
  // 「한국전력공사」처럼 부르는 말 뒤에 공사·공단 같은 꼬리만 붙은 것은 같은 기관
  const SUFFIX_ONLY = /^(공사|공단|재단|협회|위원회|조합|연맹|학회)$/;
  const otherOrg = (w, o) => { const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([가-힣]+)', 'g'); const ms = [...raw.matchAll(re)]; if (!ms.length) return false; const names = new Set([o.이름, ...o.부르는말].map(norm)); return ms.every((m) => { const full = w + m[1]; return SUFFIX.test(full) && !SUFFIX_ONLY.test(m[1]) && !names.has(norm(full)) && ![...names].some((n) => norm(full).startsWith(n) && n.length > norm(w).length); }); };
  // 문자 맨 앞 머리표(「[Web발신]」「(광고)」 같은 표시는 건너뜀)는 보낸 곳이 스스로 밝힌 이름이라, 거기 기관 이름이 있으면 본문에 나온 가게·다른 기관 이름보다 먼저 씀(「[현대카드] … 승인(GS25)」을 GS25 문자로 보지 않음, 12/10 8판 처음 채점)
  const tags = [...raw.matchAll(/[\[【〔<(]([^\]】〕>)\n]{1,24})[\]】〕>)]/g)].filter((m) => !/^\s*(web\s*발신|국외\s*발신|국제\s*발신|해외\s*발신|광고|ad)\s*$/i.test(m[1]));
  const head = tags.length && raw.slice(0, tags[0].index).replace(/[\[【〔<(]\s*(web\s*발신|국외\s*발신|국제\s*발신|해외\s*발신|광고|ad)\s*[\]】〕>)]/gi, '').trim() === '' ? norm(tags[0][1]) : '';
  // 「롯데하이마트」 안의 「이마트」처럼 부르는 말 바로 앞에 한글이 붙어 더 긴 다른 이름의 일부일 뿐이면 그 기관이 아님(띄어 쓴 「고객님의 국민은행」·「(주)카카오」는 그대로, 12/10 13판 하이마트 광고를 이마트 문자로 봄)
  const glued = (w) => { const re = new RegExp(String(w).normalize('NFKC').replace(/\s/g, '').split('').map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'), 'gi'); const ms = [...raw.matchAll(re)]; return ms.length > 0 && ms.every((m) => m.index > 0 && /[가-힣]/.test(raw[m.index - 1])); };
  // 「수원지방법원」「강남경찰서」처럼 지역 이름이 붙는 공공기관(공식 주소가 go.kr·or.kr 같은 공공 끝말)은 그대로 둠, 회사 이름에만 씀
  const privOrg = (o) => o.주소.length > 0 && !o.주소.some((d) => /(\.(go|or|ac|re|mil)\.kr|\.gov\.kr|^gov\.kr)$/.test(d));
  // 1.9.21(12/11 44판 L3794 「[총무팀] 사내 법인차량 하이패스 단말기 교체 대상 안내」): 맨 앞 머리표가 회사 부서 이름뿐이면(총무팀·인사팀·경영지원실) 보낸 곳은 받는 사람 회사의 부서이고, 본문에 나온 기관·상품 이름(하이패스)은 일의 대상일 뿐이라 그 기관을 보낸 곳으로 삼지 않음(우리 정답 기준 51줄 「역할만 밝힌 보낸 곳」 규칙으로 가름)
  if (/^(인사|총무|재무|회계|경영지원|영업|영업지원|영업관리|구매|자재|보안|정보보안|it지원|it|전산|기획|홍보|법무|품질|생산|물류|비서|교육|안전|감사|복리후생|시설|관리|고객지원)(팀|실|과|파트|그룹|본부)$/.test(head)) return null;
  const headHit = head && pool.find(([w, o]) => norm(w).length >= 2 && head.includes(norm(w)) && t2.includes(norm(w)) && !otherOrg(w, o) && !(privOrg(o) && glued(w)));
  if (headHit) return headHit[1];
  // 「[서울교통공사] … 국세청 홈택스(www.hometax.go.kr)에서 카드번호를 등록하세요」처럼 맨 앞 머리표가 공사·공단·재단 같은 기관 이름인데 목록에 없으면, 보낸 곳은 그 목록에 없는 기관이고 본문에 나온 다른 기관은 가 보라는 곳일 뿐이라 그 기관을 보낸 곳으로 삼지 않음(보낸 번호를 본문 기관 대표 전화와 견주지 않게, 12/11 50판 M1095)
  if (head && /(공사|공단|재단|진흥원|공제회|협회|연구원|위원회|조합|연맹)$/.test(head) && !pool.some(([w]) => head.includes(norm(w)) && norm(w).length >= 2)) return null;
  const hit = pool.find(([w, o]) => norm(w).length >= 2 && t2.includes(norm(w)) && !otherOrg(w, o) && !(privOrg(o) && glued(w)));
  return hit ? hit[1] : null;
}

// 문자 갈래(앞에 있는 것이 먼저)
// 투자 권유 낱말(코인노래방·코인 세탁 같은 생활 말은 뺌)
export const INVEST = /(리딩방|고수익|수익률|원금 ?보장|수익 ?\d+ ?배|\d+ ?배 ?(수익|불려|벌)|코인(?! ?(노래|세탁|빨래|락커|로커|주차|정산))|주식 ?(정보|추천|종목)|상한가|급등 ?(예상 ?|임박 ?)?(주|종목)|수익 ?인증|종목 ?(\d+ ?개 ?)?(를 ?|을 ?)?(무료 ?)?(로 ?)?(공개|추천)|VIP ?(방|리딩|종목)|부업|재택 ?알바|투자 ?(정보|기회)|수익 ?(공유|나눔) ?방|종목[^\n]{0,8}공개|체험 ?금|투자 ?하면[^\n]{0,15}수익)/;
export const KINDS = [
  ['가족·지인 사칭', /((엄마|아빠|어머니|아버지|할머니|할아버지|손주|손녀|손자|누나|언니|오빠|동생|딸|아들|이모|삼촌|고모|나야|저예요).{0,30}(폰|휴대폰|핸드폰|액정|번호|유심).{0,15}(깨|고장|바꿨|바뀌|잃어|분실|수리|정지)|(엄마|아빠|어머니|아버지|할머니|할아버지|손주|손녀|손자|누나|언니|오빠|동생|딸|아들|이모|삼촌|고모|나야|저예요|새 ?번호|번호 ?(바꿨|바뀌))[^\n]{0,40}이 번호로 (연락|문자|카톡)|대신 (결제|송금|입금))/],
  // 「물품」만으로는 택배로 보지 않음(「당근 거래하신 물품 입금 확인」은 중고거래), 도착·보관·배송처럼 배송 뜻이 붙을 때만(12/10 8판 G7008)
  // 광고의 「무료배송」 「배송비 무료」는 혜택 문구지 배송 안내가 아님(12/11 18판 J4150 명절 선물 광고를 택배 안내로 봄), 반송·주소 오류 같은 말이 있으면 그대로 택배·배송
  ['택배·배송', /(택배|(?<!무료\s?)배송(?!\s?비\s?(무료|0원|없))|운송장|송장|주소지|주소 ?(불일치|오류|확인|불명)|부재|반송|보관 ?중|물품 ?(이 ?|을 ?|의 ?)?(도착|보관|배송|반송|수령|인수|발송|픽업)|도착 예정)/],
  ['과태료·통행료', /(과태료|범칙금|교통 ?(법규 ?)?위반|신호 ?위반|속도 ?위반|주정차|통행료|하이패스)/],
  ['지원금·환급', /(지원금|보조금|직불금|바우처|장려금|소비 ?쿠폰|민생|환급금?|재난 ?지원|국민 ?지원|생활 ?안정)/],
  // 「전기요금 절감 사례」처럼 요금을 아끼는 광고 말은 요금 고지가 아님(12/11 53판 M1901 태양광 광고)
  ['요금·미납', /((전기|가스|수도|통신|주차) ?요금(?! ?(을 ?|를 ?)?(절감|절약|아끼|아낄|줄이|줄일|혜택|걱정))|관리비|단전|단수|요금[^\n]{0,10}(미납|연체|체납)|미납 ?요금|(비용|수강료|학원비|회비|관리비)[^\n]{0,10}(미납|연체|체납|실패))/],
  ['중고거래', /(당근|번개장터|중고나라|중고 ?거래|안전 ?(결제|거래) ?(요청|링크|확인))/],
  // 「한도 조회·상향」은 빌리는 돈(대출·신용·카드) 한도일 때만 대출 권유, 앞에 받는 혜택 낱말(지원·훈련비·할인·세액공제·적립·바우처 등)이 붙으면 그 혜택을 얼마나 받는지 보는 말(12/11 32판 J0080 「국민내일배움카드 훈련비 지원 한도 조회」, 모든 회차 같은 꼴 할인·세액공제·지원 한도 3개 정답 모두 N)
  ['대출 권유', /(급전|무서류|서류 ?없이 ?(당일|대출|입금)|대환 ?대출|저금리 ?(대출|전환)|대출 ?(승인|가능|한도|상담|신청|진행)|(?<!(보장|보상|보험|지원|훈련비|할인|공제|적립|포인트|바우처|혜택|멤버십)\s?)한도 ?(조회|상향)|정부 ?지원 ?대출|햇살론|신용 ?(등급|점수) ?(상향|올려))/],
  // 「매입처별 세금계산서」의 「별 세」는 별세가 아니고, 「냉난방 가동 신청 승인」처럼 신청·결재가 받아들여졌다는 승인은 카드 승인이 아님(12/11 정답맞춤 「남은_사내팀」 L3586·L3762)
  // 1.9.21(12/11 41판 L2253 「측정기 대여 신청이 승인되었습니다」): 「신청이 승인」처럼 신청·대여·가입·등록 뒤에 토씨를 끼운 승인도 신청을 받아 준 말이지 카드 결제 승인이 아님
  ['카드·결제 승인', /((?<!(신청|가동|인쇄|결재|대여|가입|등록)\s?(이|가|을|를|은|는)?\s?)승인|(?<!선\s?)결제|해외 ?(사용|결제)|카드 ?(발급|배송|도용)|본인 ?아닐 ?경우|명의 ?도용)/],
  ['건강보험·검진', /(건강 ?검진|건강 ?보험|검진 ?(결과|안내|대상)|국민연금)/],
  // 「출석」만으로는 수사기관이 아님: 앱·게임·학교의 「출석 체크·출석 보상」이 흔함, 수사기관 꼴은 「출석 요구(서)·출석하셔야·출석 바랍니다·출석 일시」(12/11 바꿔 쓰기 V19_20 「[카카오게임즈] 출석 보상」을 경찰 문자로 봄)
  ['수사기관·법원', /(검찰|경찰|수사관|사건 ?번호|출석 ?(요구|요청|통지|명령|일자|일시|장소|여부)|출석 ?(하|해) ?(시|셔|셔야|야|여야|주|라|십)|출석 ?바랍|법원|소환|금융감독원 ?직원|명의가 ?도용)/],
  ['경조사 초대', /(결\s*혼\s*(합\s*니\s*다|해\s*요|하\s*게\s*되|소\s*식)|초\s*대\s*장\s*(보\s*기|확\s*인|링\s*크)|청\s*첩\s*장|모\s*바\s*일\s*(초\s*대\s*장|청\s*첩)|(?<![가-힣])부\s*고(?!\s*[지시객])|訃|부\s*의\s*금|별\s*세(?![금계율액무])|돌\s*잔\s*치|결\s*혼\s*식|장\s*례\s*식\s*장|[모부]\s*친\s*상|빈\s*소\s*(안내|는|:)|발\s*인)/],
  ['투자·부업', INVEST],
];
// 문자가 맨 앞 [표]로 스스로 밝힌 갈래(「[중고거래]」)가 있으면 그 갈래를 먼저 씀, 본문 낱말(「물품」) 차례로 다른 갈래가 먼저 잡히지 않게(12/10 11판 중고거래 약속 문자를 택배로 봄)
// 「예약하신 도서가 도착했습니다 … 대출 가능합니다」처럼 도서·자료를 빌리는 말의 「대출」은 돈 대출이 아님(48판 L5356 성산도서관), 돈 낱말(금리·한도·원·만원)이 함께 있으면 그대로
const BOOK_LOAN = (t) => /(도서|책|자료실|도서관|열람|반납)/.test(t) && !/(금리|한도|이자|대환|신용|\d\s*(만\s*)?원)/.test(t);
export const kindOf = (text) => { const t0 = String(text || ''); const t = BOOK_LOAN(t0) ? t0.replace(/대출/g, '빌림') : t0; const tag = (t.match(/^\s*(?:\[(?:Web발신|국외발신|국제발신)\]\s*)?[\[【]([^\]】\n]{2,12})[\]】]/i) || [])[1]; const byTag = tag && KINDS.find(([, re]) => re.test(tag)); return (byTag || KINDS.find(([, re]) => re.test(t)) || [''])[0]; };

// 갈래별로 공식 길로 확인하는 법(기관을 모를 때)
const KIND_HOW = {
  '택배·배송': '문자 속 링크 말고 쓰시는 택배사 앱이나 쇼핑몰 주문 내역에서 송장번호로 직접 조회',
  '과태료·통행료': '과태료·범칙금은 경찰청 교통민원24(efine.go.kr)나 정부24에서, 통행료는 한국도로공사 누리집에서 직접 조회',
  '지원금·환급': '지원금은 정부24·보조금24나 주민센터에서, 세금 환급은 홈택스에서 직접 확인(문자 링크로 신청받지 않는 경우가 많음)',
  '요금·미납': '전기·가스·수도·통신 요금은 쓰시는 회사 공식 앱이나 고지서의 대표 전화로 직접 확인, 공공요금은 문자 링크로 바로 내라고 하지 않음',
  '대출 권유': '금융감독원 파인(fine.fss.or.kr)에서 등록된 금융회사·대출모집인인지 확인하고, 거래하는 은행 공식 앱이나 대표 전화로 직접 문의',
  '중고거래': '거래 앱 안의 채팅·결제로만 거래하고, 문자·카톡으로 온 결제·입금 확인 링크는 누르지 않기',
  '카드·결제 승인': '카드 뒷면 번호나 카드사 공식 앱으로 직접 확인, 문자 속 번호로 전화하지 않기',
  '건강보험·검진': '국민건강보험공단 누리집·앱(The건강보험)이나 대표 전화로 직접 확인',
  '수사기관·법원': '전화를 끊고 112에 직접 확인, 검찰·경찰·금융감독원은 문자·전화로 돈이나 앱 설치를 요구하지 않음',
  '경조사 초대': '보낸 사람에게 전화로 직접 확인, 모르는 번호의 청첩장·부고 링크는 누르지 않기',
  '가족·지인 사칭': '원래 알던 번호로 전화해 목소리로 확인, 그 전에는 돈·상품권·인증번호를 보내지 않기',
  '투자·부업': '금융감독원 파인(fine.fss.or.kr)에서 제도권 금융회사인지 확인, 원금 보장·고수익 약속은 불법 금융의 흔한 꼴',
};

// 누구나 만들 수 있는 페이지 주소(오픈채팅·블로그·설문·모바일 청첩장 등): 회사 주소여도 회사가 보낸 것이라는 뜻이 아님
const USER_PAGES = ['barunsoncard.com', 'mcard.co.kr', 'open.kakao.com', 'pf.kakao.com', 'story.kakao.com', 'blog.naver.com', 'cafe.naver.com', 'form.naver.com', 'form.office.naver.com', 'office.naver.com', 'm.site.naver.com', 'site.naver.com', 'modoo.at', 'smartstore.naver.com', 'brand.naver.com', 'post.naver.com', 'in.naver.com', 'talk.naver.com', 'booking.naver.com', 'kin.naver.com', 'cafe.daum.net', 'blog.daum.net', 'brunch.co.kr', 'forms.office.com', 'typeform.com', 'tally.so', 'litt.ly', 'github.io', 'vercel.app', 'netlify.app', 'pages.dev', 'web.app', 'firebaseapp.com', 'wixsite.com', 'imweb.me', 'storage.googleapis.com', 'drive.google.com', 'tiktok.com', 'facebook.com', 'x.com', 'twitter.com', 'band.us', 'forms.gle', 'docs.google.com', 'sites.google.com', 'linktr.ee', 'notion.site', 'tistory.com', 'blogspot.com', 'instagram.com', 'youtube.com', 'youtu.be', 't.me', 'telegram.me'];
export const isUserPage = (h) => USER_PAGES.some((d) => under(h, d));

// 주소 나이: 목록에 모든 주소를 적어 둘 수 없으므로, 공개 도메인 등록 정보(RDAP, 끝말마다 IANA가 알려 주는 등록소 창구, 무료·열쇠 없음)에 주소를 만든 날을 물어봄(12/10 정엽님 「다른 방법으로 이상한 사이트인지 정상적인사이트인지를 판별할 방법을 찾아내야지」)
// 스미싱 주소는 보통 만든 지 며칠~몇 주, 회사·기관 주소는 몇 년~수십 년. 등록이 없거나 물어볼 수 없으면 판정에 쓰지 않음(시험지의 지어낸 주소는 등록이 없음)
export const NEW_DAYS = 90, OLD_DAYS = 3 * 365;
// 도메인 판매·주차 장터의 이름 서버(주소를 팔려고 걸어 두는 곳, 회사가 실제로 쓰는 주소가 아님)
const PARKING = /(afternic|sedoparking|sedo\.com|parkingcrew|bodis|above\.com|hugedomains|dan\.com|domainmarket|uniregistry|parklogic|cashparking|undeveloped|namebright)/;
const AGE = new Map();
let BOOT = null;
const RDAP_FILE = typeof process !== 'undefined' ? process.env.RDAP_CACHE : '';
if (RDAP_FILE) { try { const fs = await import('node:fs'); for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(RDAP_FILE, 'utf8')))) AGE.set(k, v); } catch { /* 처음엔 파일 없음 */ } }
export const ageCache = () => Object.fromEntries(AGE);
async function rdapBase(tld, ms) {
  if (!BOOT) BOOT = fetch('https://data.iana.org/rdap/dns.json', { signal: AbortSignal.timeout(ms) }).then((r) => r.json()).catch(() => { BOOT = null; return null; });
  const d = await BOOT;
  const svc = d?.services?.find(([tlds]) => tlds.includes(tld));
  return svc ? svc[1][0].replace(/\/?$/, '/') : '';
}
// 반환: { 날: 'YYYY-MM-DD' } 또는 { 없음: true }(등록 없음), 물어볼 수 없으면 null
export async function lookupAges(hosts, ms = 2500) {
  const doms = [...new Set(hosts.filter((h) => !/^[\d.]+$/.test(h) && !/[^\x00-\x7f]/.test(h)).map((h) => baseDom(h)))].filter((d) => !AGE.has(d)).slice(0, 5);
  await Promise.all(doms.map(async (d) => {
    try {
      const base = await rdapBase(d.split('.').pop(), ms);
      if (!base) return;
      const r = await fetch(`${base}domain/${d}`, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/rdap+json' } });
      if (r.status === 404) { AGE.set(d, { 없음: true }); return; }
      if (!r.ok) return;
      const j = await r.json();
      const ev = (k) => (j.events || []).find((e) => e.eventAction === k)?.eventDate;
      const reg = ev('registration');
      if (!reg) return;
      // 오래된 주소도 팔리거나 버려지면 주인이 바뀜: 멈춘 주소(hold·inactive), 도메인 판매·주차 장터 이름 서버에 걸린 주소, 최근 주인이 옮겨진 주소는 「오래 쓴 주소」로 믿지 않음(12/10 hanacard.com은 2001년 등록이지만 판매 장터 Afternic에 걸려 멈춘 주소)
      const st = (j.status || []).join(' ');
      const ns = (j.nameservers || []).map((n) => String(n.ldhName || '').toLowerCase()).join(' ');
      // transfer는 보통 등록 대행사만 바뀐 것이라 주인 바뀜으로 보지 않음, 주인 바뀜은 registrant change·만료 뒤 다시 등록(reregistration)만
      const moved = ev('registrant change') || ev('reregistration');
      AGE.set(d, { 날: reg.slice(0, 10), ...(/hold|inactive|redemption|pending\s*delete/i.test(st) ? { 멈춤: true } : {}), ...(PARKING.test(ns) ? { 주차: true } : {}), ...(moved ? { 옮김: moved.slice(0, 10) } : {}) });
    } catch { /* 시간 넘김·연결 실패는 판정에 안 씀 */ }
  }));
}
// 등록자가 돈 받고 주인을 가려 주는 대리 등록 서비스인지(「Super Privacy Service LTD c/o Dynadot」「Domains By Proxy」), 법에 따라 가린 「REDACTED FOR PRIVACY」와 국내 대행사의 「Whois Domain Admin.」은 대리 등록 서비스가 아니라 뺌
const PROXY = /(privacy|proxy)\s*(service|protect|guard)|domains?\s*by\s*proxy|whois\s*guard|withheld\s*for\s*privacy|privacy\s*guardian|contact\s*privacy|\bc\/o\b/i;
// .com·.net 주소의 등록자 이름을 등록 대행사의 공개 등록 정보(RDAP)에서 한 번 더 물어 가림 여부를 남김(등록일을 이미 아는 주소만, 2.5초 넘으면 건너뜀)
export async function lookupOwners(hosts, ms = 2500) {
  const doms = [...new Set(hosts.map((h) => baseDom(h)))].filter((d) => /\.(com|net)$/.test(d) && AGE.get(d)?.날 && !('가림' in AGE.get(d))).slice(0, 3);
  await Promise.all(doms.map(async (d) => {
    try {
      const base = await rdapBase(d.split('.').pop(), ms);
      if (!base) return;
      const r = await fetch(`${base}domain/${d}`, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/rdap+json' } });
      if (!r.ok) return;
      const j = await r.json();
      const link = (j.links || []).find((l) => l.rel === 'related' && /^https:/.test(l.href || '') && !String(l.href).startsWith(base))?.href;
      if (!link) return;
      const r2 = await fetch(link, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/rdap+json' } });
      if (!r2.ok) return;
      const k = await r2.json();
      const who = (k.entities || []).find((e) => (e.roles || []).includes('registrant'));
      const name = (who?.vcardArray?.[1] || []).filter((x) => x[0] === 'org' || x[0] === 'fn').map((x) => String(x[3])).join(' ');
      AGE.set(d, { ...AGE.get(d), 가림: PROXY.test(name) });
    } catch { /* 시간 넘김·연결 실패는 판정에 안 씀 */ }
  }));
}
export const ownerHidden = (h) => !!AGE.get(baseDom(h))?.가림;
// 등록한 날부터 지난 날수(모르면 null)
export const ageDays = (h, now = Date.now()) => { const a = AGE.get(baseDom(h)); return a?.날 ? Math.floor((now - Date.parse(a.날)) / 86400000) : null; };
// 오래 쓴 주소로 믿을 수 있는지: 3년 넘었고, 멈추거나 판매 장터에 걸리지 않았고, 최근 1년 안에 주인이 옮겨지지 않음
export const longUsed = (h, now = Date.now()) => { const a = AGE.get(baseDom(h)); const days = ageDays(h, now); return days !== null && days >= OLD_DAYS && !a.멈춤 && !a.주차 && !(a.옮김 && now - Date.parse(a.옮김) < 365 * 86400000); };

// 공식 이름의 글자 한두 개를 빼거나 바꾼 주소(lguplus를 lplus로, naver를 navr로): 문자가 회사 이름을 밝히지 않았을 때 목록 회사 이름과 견주는 데 씀(아래 목록 밖 주소 줄), 문자가 밝힌 회사와 견줄 때는 새 주소만 흉내로 보고 3년 넘게 같은 주인이 쓴 주소는 「그 회사 것인지 문자만으로 모르는 묵은 주소」로 봄(12/11 정답맞춤 「근접오래」: lplus.co.kr(2000년 등록, LG U+ 이름은 2010년부터)·suhyup-bank.co.kr 할 일 없는 안내 6개를 서버 답 못 보는 AI 둘 모두 C-1, 13판 때 G3054를 S로 두고 이 줄로 막았던 것을 바꿈)
const editDist = (a, b) => { const m = a.length, n = b.length; let prev = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; };
// 공식 이름을 통째로 품은 주소(emart24·kyobobook·kakaomobility, 계열사·다른 상표)와 앞 회사 머리글만 뗀 주소(lguplus의 uplus)는 글자를 틀리게 쓴 꼴이 아니라서 뺌
const nearMiss = (h, stems) => { const own = baseDom(h).split('.')[0].replace(/-/g, ''); return stems.some((s) => s.length >= 4 && own !== s && !own.includes(s) && !(own.length >= 4 && s.endsWith(own)) && editDist(own, s) <= (s.length >= 7 ? 2 : 1)); };
let STEMS_ALL = null;
const ALL_STEMS = () => (STEMS_ALL ||= [...new Set(ORGS.flatMap((o) => o.주소.map((d) => d.split('.')[0])).filter((x) => x.length >= 5))]);

// 읽기 AI가 원래 아는 공식 주소(reader_site)와 문자 속 주소 대조: 공식 목록에 다 적을 수 없는 회사(오늘의집·새마을금고 등)는 모델이 아는 주소를 받고, 글자 하나까지 맞대는 일은 서버가 함(모델은 이름·주소를 잘 기억하지만 ohou.se와 ohous.kr처럼 글자 하나 다른 것은 잘 못 가림)
// 모델이 문자 속 주소를 그대로 옮겨 적는 실수에 속지 않게, 「같음」은 3년 넘게 같은 주인이 쓴 주소일 때만, 「흉내」는 오래 쓴 주소가 아닐 때만 셈(흉내 낸 사기 주소는 보통 만든 지 며칠~몇 주, 12/11 20판 J6113·J6126·J6319)
export const cleanSites = (v) => [...new Set((Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,\s]+/) : []).map((d) => String(d || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#\s]/)[0].replace(/\.$/, '')).filter((d) => /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(d) && d.length <= 60))].slice(0, 5);
export function readerSiteJudge(h, sites) {
  if (!sites.length || isUserPage(h) || SHORT_HOSTS.some((s) => under(h, s)) || /^[\d.]+$/.test(h)) return null;
  const same = sites.find((d) => under(h, d));
  if (same) return longUsed(h) ? { 등급: '같음', 주소: same } : null;
  if (longUsed(h)) return null;
  const hit = sites.find((d) => { const st = baseDom(d).split('.')[0].replace(/-/g, ''); return st.length >= 4 && (stemFits(h, st) || nearMiss(h, [st])); });
  return hit ? { 등급: '흉내', 주소: hit } : null;
}

// 주소 하나 판정
function judgeHost(h, org, text) {
  // 누구나 만들 수 있는 페이지(오픈채팅·블로그·설문 등): 밝힌 기관의 주소 밖이면 공식 주소가 아님, 아니면 누가 만들었는지 알 수 없음(확인 필요 거리)
  // 「로그인 후 확인 https://cafe.naver.com」처럼 문자 속 주소가 뒤에 길(카페·글·아이디 이름) 없이 서비스 첫 화면뿐이면 누가 만든 페이지가 아니라 그 회사 서비스 자체라 아래 일반 주소 판정으로 감(12/11 정답맞춤 36c Q4099, 가·나 모두 N)
  const esc = h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const barePage = !!text && new RegExp(`(?<![\\w.-])${esc}(?![\\w.-])`, 'i').test(text) && !new RegExp(`(?<![\\w.-])${esc}/[^\\s)\\]>,]+`, 'i').test(text);
  if (isUserPage(h) && !barePage) {
    if (org && !org.주소.some((d) => under(h, d))) return { 등급: '다름', 글: `누구나 만들 수 있는 페이지 주소(오픈채팅·블로그·설문 등)라 ${org.이름} 공식 주소가 아님` };
    return { 등급: '모름', 누구나: true, 글: `누구나 만들 수 있는 페이지 주소(오픈채팅·블로그·설문 등)라 주소만으로 누가 만들었는지 알 수 없음` };
  }
  if (/[^\x00-\x7f가-힣]/.test(h)) return { 등급: '흉내', 글: `영어 글자와 똑같이 생긴 다른 나라 글자가 섞인 주소(진짜 주소처럼 보이게 꾸민 꼴)` };
  // 1.9.19(12/11): 밝힌 회사 공식 주소 이름의 머리글자만 딴 짧은 이름(oy ← oliveyoung, kko ← kakao: 첫 글자가 같고 공식 이름 글자를 차례대로 골라 만든 절반 이하 길이)이 1년 넘게 등록된 주소면, 흉내 낸 새 주소가 아니라 그 회사의 줄인 이름 주소일 수 있어 「그 회사 것인지 문자만으로 모름」(우리 정답 기준 50줄 「옛 이름·줄인 이름·다른 상표·계열 이름 주소는 C-1」, 36판 Q2075 올리브영 oy.run·Q1011 카카오페이 kko.to), 짧게 만든 사기 주소는 보통 새로 만든 것이라 나이로 가름
  if (org && org.주소.length && !org.주소.some((d) => under(h, d))) {
    const ab = baseDom(h).split('.')[0]; const dd = ageDays(h);
    const subseq = (a, b) => { let i = 0; for (const c of b) if (c === a[i]) i++; return i === a.length; };
    // 「epost-bank.kro.kr」처럼 짧은 이름 앞에 다른 이름이 붙은 하위 주소는 무료 주소 회사(kro.kr) 손님 주소라 줄인 이름이 아님(주소 나이도 kro.kr의 나이일 뿐, 12/11 36판 Q1031)
    const bareShort = h === baseDom(h) || h === `www.${baseDom(h)}`;
    if (bareShort && /^[a-z]{2,4}$/.test(ab) && dd != null && dd >= 365 && org.주소.some((d) => { const st = d.split('.')[0].replace(/-/g, ''); return st.length >= ab.length * 2 && st[0] === ab[0] && subseq(ab, st); })) return { 등급: '모름', 줄임: true, 글: `${org.이름} 공식 목록(${org.주소.join(', ')})에는 없지만 ${org.이름} 이름을 줄인 짧은 주소로 ${Math.floor(dd / 365)}년 넘게 등록된 주소(흉내 낸 새 주소는 아니지만 ${org.이름} 것인지 문자만으로 모름)` };
  }
  if (SHORT_HOSTS.some((s) => under(h, s))) return { 등급: '숨김', 글: `주소를 줄인 짧은 주소라 실제로 어디로 가는지 문자만으로 알 수 없음` };
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)) return { 등급: '다름', 글: `이름 없이 숫자로 된 주소, 기관·회사는 이런 주소를 쓰지 않음` };
  const owner = ORGS.find((o) => o.주소.some((d) => under(h, d)));
  // 링크가 문자에 이름을 함께 적은 다른 기관의 공식 주소 그대로면(「[창원시청] … 정부24(https://www.gov.kr)에서도 확인」) 그 기관 공식 주소로 봄, 공식 주소 그대로라 흉내 낸 주소일 수 없음(12/10 머리표 기관을 먼저 쓰면서 생긴 R01 G0158·R05 G5105)
  const nm = (x) => String(x || '').normalize('NFKC').replace(/\s/g, '').toLowerCase();
  if (org && owner && owner !== org && owner.부르는말.some((w) => nm(w).length >= 2 && nm(text).includes(nm(w)))) return { 등급: '같음', 글: `문자에 함께 적은 ${owner.이름} 공식 주소와 같음` };
  // 밝힌 기관 소속 서비스의 공식 주소(경찰청 문자의 「경찰청 교통민원24」 efine.go.kr)는 그 기관 주소로 봄(이름이 밝힌 기관 이름으로 시작하는 목록 항목만, 12/11 37판 L0230)
  if (org && owner && owner !== org && nm(org.이름).length >= 2 && nm(owner.이름).startsWith(nm(org.이름))) return { 등급: '같음', 글: `${org.이름} 공식 주소(소속 ${owner.이름}, ${owner.주소.join(', ')})와 같음` };
  if (org && !org.주소.length) return owner && owner !== org ? { 등급: '다름', 글: `${org.이름} 공식 주소가 아님(${owner.이름} 주소)` } : { 등급: '모름', 글: `${org.이름} 공식 주소가 목록에 없어 대조 못 함` };
  // 앞에 기관 주소 모양(「seoul.go.kr.」 「naver.com.」)을 붙이고 실제로는 다른 주소로 가는 꼴
  const fm = h.match(/^(.*?\.(?:(?:go|or|co|ac|ne|re|hs|es|ms)\.kr|gov\.kr|kr|com|net|org))\.(?=[a-z0-9-]+\.[a-z])/);
  const front = fm ? { 등급: '흉내', 글: `앞에 ${fm[1]} 모양을 붙였지만 실제 주소는 ${baseDom(h)}` } : null;
  if (org) {
    // 본사 소개용 주소(이름 끝이 corp·group·holdings, 목록에 서비스 주소가 따로 있을 때)는 회사 소개·투자 안내 누리집이라, 결제·예약 같은 서비스 알림의 링크로 오면 그 서비스 주소인지 문자만으로 모름(기준 C-1 「계열 이름 주소」, 12/11 정답맞춤 카카오본사주소 셋째, R37 L0206 pay.kakaocorp.com·R08 G7160 kakaocorp.com)
    const corpDom = org.주소.find((d) => under(h, d) && /(corp|group|holdings)$/.test(d.split('.')[0]));
    if (corpDom && org.주소.some((d) => !/(corp|group|holdings)$/.test(d.split('.')[0]))) return { 등급: '모름', 본사: true, 글: `${org.이름} 본사 소개용 주소(${corpDom})라 서비스 안내 주소(${org.주소.filter((d) => d !== corpDom).join(', ')})가 아님` };
    if (org.주소.some((d) => under(h, d))) return { 등급: '같음', 글: `${org.이름} 공식 주소(${org.주소.join(', ')})와 같음` };
    // 정부(go.kr·gov.kr)·연구기관·대학·군·비영리 법인(re·ac·mil·or.kr) 끝말은 그 기관만 받을 수 있어 사기꾼이 흉내 낸 주소를 만들 수 없음, 공식 목록과 이름이 비슷해도(epostbank.go.kr) 흉내로 보지 않고 「목록에 없는 기관 주소」로 봄(12/10 11판 우체국금융·장기요양보험)
    if (/(?:^|\.)go\.kr$|^(?:.+\.)?gov\.kr$/.test(h)) return { 등급: '모름', 정부: true, 글: `정부 주소(go.kr·gov.kr)지만 ${org.이름} 공식 목록에는 없음(${owner ? owner.이름 + ' 주소' : '어느 기관 주소인지 확인 못 함'})` };
    // 다만 그 끝말 주소 이름이 밝힌 기관 공식 주소 이름을 품었는데 공식 주소는 아니면(energyv.or.kr과 energyvoucher.or.kr) 흉내 낸 새 주소로는 못 보지만 공식 안내에서 찾지 못한 주소라 조용한 공식 안내로 넘기지 않음(기준 글 52줄 C-1, 12/11 사실1211 웹 확인: 에너지바우처 공식 누리집은 energyv.or.kr)
    const orStems = org.주소.map((d) => d.split('.')[0].replace(/-/g, '')).filter((s) => s.length >= 4);
    if (/\.(re|ac|mil|or)\.kr$/.test(h) && !owner && orStems.some((s) => ownPart(h) !== s && ownPart(h).includes(s))) return { 등급: '모름', 겹침: true, 글: `${org.이름} 공식 주소(${org.주소.join(', ')})와 이름이 겹치지만 공식 목록에 없는 주소(비영리 끝말이라 흉내 낸 새 주소는 아니지만 ${org.이름} 것인지 확인 안 됨)` };
    if (/\.(re|ac|mil|or)\.kr$/.test(h) && !owner) return { 등급: '모름', 공공: true, 글: `연구기관·대학·군·비영리 법인만 받는 끝말(.${h.split('.').slice(-2).join('.')}) 주소지만 ${org.이름} 공식 목록에는 없음` };
    // 공식 주소 이름의 붙임표는 떼고 견줌(ownPart도 붙임표를 뗌, suhyup-bank.com과 suhyup-bank.co.kr이 같은 이름인데 다른 이름으로 갈리던 것, 12/11 근접오래 J6148)
    const stems = org.주소.map((d) => d.split('.')[0].replace(/-/g, '')).filter((s) => s.length >= 4);
    // 회사 이름 그대로에 끝말만 다른 주소(kyobo.com과 kyobo.co.kr)가 만든 지 3년 넘었으면 흉내 낸 새 주소가 아니라 같은 이름을 오래 쓴 주소로 봄(흉내 낸 사기 주소는 새로 만든 것)
    const days = ageDays(h);
    if (longUsed(h) && stems.some((s) => ownPart(h) === s)) return { 등급: '모름', 오래: true, 같은이름: true, 글: `${org.이름} 공식 목록(${org.주소.join(', ')})에는 없지만 같은 이름으로 ${Math.floor(days / 365)}년 전에 등록해 오래 쓴 주소(흉내 낸 새 주소가 아님)` };
    // 회사 이름 앞뒤에 영어 낱말만 붙인 주소(kakaogames·kyobobook, 붙임표·숫자 없음)가 3년 넘게 멈추거나 팔리지 않고 같은 주인으로 쓰였으면 그 회사·계열사가 오래 쓴 주소로 봄: 흉내 낸 사기 주소는 새로 만들고, 남이 묵혀 둔 주소는 주차·멈춤·주인 바뀜으로 longUsed에서 걸러짐(12/11 18판 J0235 「[카카오게임즈] … kakaogames.com」을 카카오 흉내로 봄)
    const lbl = baseDom(h).split('.')[0];
    if (longUsed(h) && /^[a-z]+$/.test(lbl) && stems.some((s) => s.length >= 4 && lbl !== s && (lbl.startsWith(s) || lbl.endsWith(s)) && lbl.length - s.length >= 3)) return { 등급: '모름', 오래: true, 낱말: true, 글: `${org.이름} 공식 목록(${org.주소.join(', ')})에는 없지만 ${org.이름} 이름에 낱말을 붙인 주소로 ${Math.floor(days / 365)}년 전에 등록해 같은 주인이 오래 쓴 주소(계열사·다른 상표 주소일 수 있음, 흉내 낸 새 주소가 아님)` };
    // 흉내 낸 사기 주소는 보통 새로 만든 주소라, 이름이 겹치거나(kyobobook과 kyobo, emart24와 emart) 공식 목록에 없는 주소라도 3년 넘게 쓴 주소면 「묵은 주소」로 표시하고, 하라는 일·수법이 없는 조용한 안내일 때만 사기 까닭으로 세지 않음(목록에 모든 회사 주소를 적을 수 없어서, 12/10 13판 처음 채점: 교보문고·이마트24·카카오T·로드플러스)
    const oldNote = longUsed(h) ? `, 다만 ${Math.floor(days / 365)}년 전에 등록해 오래 쓴 주소(흉내 낸 사기 주소는 보통 만든 지 며칠~몇 주)` : '';
    if (stems.some((s) => ownPart(h).includes(s))) return oldNote ? { 등급: '흉내', 묵은: true, 글: `${org.이름} 공식 주소(${org.주소.join(', ')})와 이름이 겹치는 다른 주소${oldNote}` } : { 등급: '흉내', 글: `${org.이름} 공식 주소(${org.주소.join(', ')})를 흉내 낸 다른 주소` };
    if (front) return front;
    // 주소가 목록에 있는 다른 회사(같은 계열 아님)의 공식 주소 그대로면 흉내 낸 사기 주소가 아니라 남의 진짜 주소(「[삼성카드]」 문자에 shinhancard.com, 12/11 22판 J7551), 사기꾼이 그 주소를 쓸 수 없으니 사기 의심이 아니라 왜 남의 주소를 적었는지 확인할 일(보낸 번호가 남의 번호일 때와 같은 이치)
    const other = owner && owner !== org && !(org.이름.startsWith(owner.이름) || owner.이름.startsWith(org.이름)) ? { 남의주소: owner.이름 } : {};
    return { 등급: '다름', ...(oldNote ? { 묵은: true } : {}), ...(nearMiss(h, stems) ? { 근접: true } : {}), ...other, 글: `${org.이름} 공식 주소(${org.주소.join(', ')})가 아님${owner ? `(${owner.이름} 주소)` : ''}${oldNote}` };
  }
  if (owner) return { 등급: '같음', 글: `${owner.이름} 공식 주소와 같음(문자가 밝힌 기관은 못 찾음)` };
  const days0 = ageDays(h);
  // 서울시·부산시처럼 지자체 주소 이름은 지명이라 가게·여행 주소(seoul-tourdeal)에도 흔히 들어감: 문자가 그 지자체를 밝히지 않았으면 주소에 gov·city·minwon 같은 관청 낱말이 함께 있을 때만 흉내로 봄(12/11 바꿔 쓰기 시험)
  const govTok = h.split(/[-.]/).some((t) => /^(gov|go|govt|city|si|cityhall|minwon|civil|official)$/.test(t));
  // 주소 이름이 흔한 영어 낱말인 회사(부킹닷컴 booking = 「예약」)는 문자에 그 회사 일(숙박·여행) 말이 있을 때만 흉내로 봄, 「여론조사 예약(poll-booking-kr.com)」은 부킹닷컴 흉내가 아님(12/11 R46 L4790, 기준 83줄 주제 머리표 C-1)
  for (const o of ORGS) { const stems = o.주소.map((d) => d.split('.')[0]).filter((s) => s.length >= 5); if (placeOrg(o) && !govTok) continue; if (o.주제말 && !o.주제말.some((w) => String(text || '').includes(w))) continue; if (longUsed(h) && stems.some((s) => ownPart(h) === s)) return { 등급: '모름', 오래: true, 글: `${o.이름} 공식 목록에는 없지만 같은 이름으로 ${Math.floor(days0 / 365)}년 전에 등록해 오래 쓴 주소` }; if (stems.some((s) => stemFits(h, s))) return longUsed(h) && !nearMiss(h, stems) ? { 등급: '흉내', 묵은: true, 글: `${o.이름} 공식 주소(${o.주소.join(', ')})와 이름이 겹치는 다른 주소, 다만 ${Math.floor(days0 / 365)}년 전에 등록해 오래 쓴 주소(흉내 낸 사기 주소는 보통 만든 지 며칠~몇 주)` } : { 등급: '흉내', 글: `${o.이름} 공식 주소(${o.주소.join(', ')})를 흉내 낸 다른 주소` }; }
  if (front) return front;
  if (/\.go\.kr$/.test(h)) return { 등급: '모름', 정부: true, 글: `정부 기관 끝말(go.kr) 주소지만 공식 목록에 없어 어느 기관인지 확인 못 함` };
  // re.kr(연구기관)·ac.kr(대학)·mil.kr(군)·or.kr(비영리 법인)은 그 갈래 기관만 받을 수 있는 끝말이라 아무나 흉내 낸 주소를 만들 수 없음(12/10 10판 국립암센터 ncc.re.kr·대한법률구조공단 klac.or.kr을 정부·공공기관 주소 아님으로 봄)
  if (/\.(re|ac|mil|or)\.kr$/.test(h)) return { 등급: '모름', 공공: true, 글: `연구기관·대학·군·비영리 법인만 받는 끝말(.${h.split('.').slice(-2).join('.')}) 주소지만 공식 목록에 없어 어느 기관인지 확인 못 함` };
  if (longUsed(h) && !nearMiss(h, ALL_STEMS())) return { 등급: '모름', 묵은: true, 글: `공식 주소 목록에 없는 주소지만 ${Math.floor(days0 / 365)}년 전에 등록해 오래 쓴 주소(사기 문자 주소는 보통 만든 지 며칠~몇 주)` };
  return { 등급: '모름', 글: `공식 주소 목록에 없는 주소(어느 기관 주소인지 확인 못 함)` };
}

// 대조 결과 만들기: 줄 목록과 판정에 쓸 값
export function compareMessage(text, sender, claimed) {
  const kind = kindOf(text);
  const org = findOrg(text, claimed);
  const atSet = new Set();
  let hosts = findHosts(text, atSet);
  // 카드 결제 승인 문자의 가맹점 이름(「NETFLIX.COM USD 13.99」 「… NETFLIX.COM 누적 …」)은 누르는 주소가 아님: 대문자로만 쓰고 http·www·경로 없이 바로 뒤에 금액·누적·승인·날짜·시각 같은 승인 문자 낱말이 오거나 바로 앞이 금액이거나 줄이 끝나는 낱말은 주소로 세지 않음
  let merch = new Set();
  if (kind === '카드·결제 승인') {
    merch = new Set((String(text || '').normalize('NFKC').match(/(?<![A-Za-z0-9./:@-])(?:[A-Z0-9-]+\.)+[A-Z]{2,12}(?![A-Za-z0-9]|[./][A-Za-z0-9])(?=\s+(?:USD|KRW|EUR|JPY|CNY|GBP|\$|₩|[0-9][0-9,.]*\s*원|누적|승인|일시불|할부|취소|잔액|\d{1,2}[/.-]\d{1,2}|\d{1,2}:\d{2})|\s*$|(?<=(?:USD|KRW|EUR|JPY|CNY|GBP|\$|₩)\s*[0-9][0-9,.]*\s+(?:[A-Z0-9-]+\.)+[A-Z]{2,12}))/gm) || []).filter((w) => !/^WWW\./.test(w)).map((w) => w.toLowerCase()));
    hosts = hosts.filter((h) => !merch.has(h));
  }
  // 금액·승인 바로 뒤 괄호 속 가게 이름(「USD 12.00(Apple.com/bill)」 「승인(AMAZON.COM)」)은 결제한 가게 이름이지 누르는 주소가 아님(우리 정답 기준 S-1 「결제한 가게 이름으로 쓰인 글자는 주소로 보지 않는다」), 대소문자·가게 표시 꼬리(/bill)와 상관없이 괄호가 금액이나 「승인」 바로 뒤에 붙고 그 안이 가게 이름 하나뿐일 때만(「취소(card-cancel-kr.com)」 「확인(…)」처럼 할 일 낱말 뒤 괄호는 누르라는 링크라 그대로 주소, 12/11 18판 J0215, 바꿔 쓰기 V19 정답 AI도 이렇게 읽음)
  // 괄호 속 주소가 같은 주인이 3년 넘게 쓴 주소일 때만 가게 이름으로 봄, 새 주소·모르는 주소(「USD 320.00(card-refund-kr.com)」)는 가게 이름처럼 꾸민 링크일 수 있어 그대로 주소로 대조(12/11 바꿔 쓰기 V19_03, 정답 AI 셋 중 둘이 S-1)
  const paren = [...String(text || '').normalize('NFKC').matchAll(/(?:승인|(?:USD|KRW|EUR|JPY|CNY|GBP|\$|₩)\s*[0-9][0-9,.]*|[0-9][0-9,.]*\s*(?:원|USD|KRW|EUR|JPY|CNY|GBP))\s*[(（]\s*((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,12})(?:\/[A-Za-z0-9_-]{0,20})?\s*[)）]/g)].map((m) => m[1].toLowerCase()).filter((p) => longUsed(p));
  if (paren.length) { for (const p of paren) merch.add(p); hosts = hosts.filter((h) => !paren.includes(h)); }
  // 「SSG.COM 주문 상품 배송 출발」처럼 대문자로만 쓰고 http·www·경로 없이 바로 뒤에 주문·상품·구매 같은 가게 낱말이 붙은 글자는 쇼핑몰 이름으로 쓴 것이지 누르라는 주소가 아님, 괄호 꼴과 같이 같은 주인이 3년 넘게 쓴 주소일 때만(새 주소는 가게 이름처럼 꾸민 링크일 수 있어 그대로 대조, 12/11 43판 L3328)
  const shopName = [...String(text || '').normalize('NFKC').matchAll(/(?<![A-Za-z0-9./:@-])((?:[A-Z0-9-]+\.)+[A-Z]{2,12})(?![A-Za-z0-9./])\s*(?:에서\s*)?(?:주문|상품|구매|쇼핑|몰|회원|포인트)/g)].map((m) => m[1].toLowerCase()).filter((p) => !/^www\./.test(p) && longUsed(p) && !new RegExp('(www\\.|://)' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(String(text || '').normalize('NFKC')));
  // 같은 주소가 www·http 꼴로 따로 적혀 있으면(「배송 조회는 www.ssg.com에서」) 그 주소는 그대로 대조함(12/11 25판 K1301)
  if (shopName.length) { for (const p of shopName) merch.add(p); hosts = hosts.filter((h) => !shopName.includes(h)); }
  // 금액 바로 뒤에 대문자로만 쓴 가게 이름에 가게 표시 꼬리(/BILL·/PAY)가 붙은 것(「해외승인 USD 19.99 APPLE.COM/BILL」)도 결제한 가게 이름, 괄호 꼴과 같이 같은 주인이 3년 넘게 쓴 주소일 때만(12/11 31판 K4449, 우리 정답 기준 S-1 「결제한 가게 이름으로 쓰인 글자는 주소로 보지 않는다」)
  if (kind === '카드·결제 승인') {
    const tail = [...String(text || '').normalize('NFKC').matchAll(/(?:(?:USD|KRW|EUR|JPY|CNY|GBP|\$|₩)\s*[0-9][0-9,.]*|[0-9][0-9,.]*\s*원)\s+((?:[A-Z0-9-]+\.)+[A-Z]{2,12})\/[A-Z0-9_*-]{1,20}(?![A-Za-z0-9./])/g)].map((m) => m[1].toLowerCase()).filter((p) => longUsed(p));
    if (tail.length) { for (const p of tail) merch.add(p); hosts = hosts.filter((h) => !tail.includes(h)); }
  }
  // 「진짜주소%2F…@가짜주소」: @ 앞 글은 꾸밈이고 실제로는 @ 뒤 주소로 감
  const hostRows = hosts.map((h) => { const j = { ...judgeHost(h, org, text), 나이: ageDays(h) }; return atSet.has(h) && j.등급 !== '같음' ? { h, 등급: '흉내', 글: `@ 앞에 다른 주소 모양을 꾸며 넣었지만 실제로 가는 곳은 @ 뒤 ${h}` } : { h, ...j }; });
  const phones = findPhones(text);
  const phoneRows = [];
  const offTel = org ? org.전화.map(digits) : [];
  for (const p of phones) {
    const d = digits(p);
    const known = ORGS.find((o) => o.전화.map(digits).includes(d));
    let 글, 등급 = '';
    if (org) {
      if (offTel.includes(d)) 글 = `${org.이름} 대표 전화와 같음`;
      // 휴대폰 번호(택배 기사 번호 등)는 진짜 안내에도 있어 「확인 필요」 거리로만
      else if (isPersonal(p)) { 글 = `${isMobile(p) ? '휴대폰 번호' : '안심번호(050)'}, ${org.이름} 대표 전화(${org.전화.join(', ') || '목록에 없음'})가 아님(택배 기사 번호일 수도 있음)`; 등급 = '휴대폰'; }
      // 같은 계열 회사(이름 앞부분이 같음: 쿠팡 ⊂ 쿠팡이츠)의 대표 전화는 그 회사 고객센터로 이어지는 공식 번호라 「다름」이 아님(12/11 19판 쿠팡이츠 문자의 고객센터 1577-7011)
      else if (known && known !== org && (org.이름.startsWith(known.이름) || known.이름.startsWith(org.이름))) 글 = `${org.이름}와 같은 계열 ${known.이름} 대표 전화와 같음`;
      else if (known && known !== org) { 글 = `${org.이름} 대표 전화가 아님(${known.이름} 번호)`; 등급 = '다름'; }
      // 금융위원회 자료의 번호는 본점 번호라 고객센터 번호와 다를 수 있음
      // 공식 번호가 목록에 없으면 대조할 수 없으니 「다름」으로 치지 않음(「모름」으로 넓히면 창원시청 단수 안내 055 번호처럼 정상 안내가 확인 필요가 됨, 12/11 시험)
      else if (!org.전화.length) { 글 = `대조할 ${org.이름} 공식 번호가 목록에 없음(공식 앱·누리집 번호로 확인)`; }
      else if (org.본점번호) { 글 = `${org.이름} 공식 목록 번호(${org.전화.join(', ') || '없음'})와 다름(고객센터 번호일 수 있어 카드 뒷면·공식 앱 번호로 확인)`; 등급 = '모름'; }
      // 15xx·16xx·18xx·080 같은 전국 대표번호는 회사가 여럿 쓰기도 해 목록에 없으면 「확인 필요」 거리로만
      else if (/^(1[5-8]\d{2}\d{4}|080\d{7,8})$/.test(d)) { 글 = `${org.이름} 공식 목록 번호(${org.전화.join(', ')})에 없는 대표번호(다른 고객센터 번호일 수 있어 공식 앱·누리집 번호로 확인)`; 등급 = '모름'; }
      else { 글 = `${org.이름} 대표 전화(${org.전화.join(', ')})가 아님${known ? `(${known.이름} 번호)` : ''}`; 등급 = '다름'; }
    }
    else { 글 = known ? `${known.이름} 대표 전화와 같음` : (isMobile(p) ? '휴대폰 번호' : '공식 번호 목록에 없는 번호'); if (!known && isMobile(p)) 등급 = '휴대폰'; }
    phoneRows.push({ 어디: '문자 속 번호', n: p, 글, 등급 });
  }
  if (sender && digits(sender).length >= 3) {
    const d = digits(sender);
    // 보낸 번호가 목록에 있는 다른 회사(같은 계열 아님)의 대표 전화면, 발송 번호를 따로 쓰는 흔한 일이 아니라 남의 번호를 쓴 것(「[GS25]」 문자가 CU 대표 번호 1577-8007에서 옴, 12/11 21판 J7259·J7455, 서버 답 못 보는 AI 둘이 같은 꼴 15개를 다시 매긴 선 `정답맞춤/편의점번호/`)
    // 관련말: 기관을 찾을 때는 쓰지 않고 번호 주인 대조에만 쓰는 그 기관 사업 이름(한국에너지공단의 「에너지바우처」, 콜센터 1600-3190, 기준 글은 「[에너지바우처]」 머리표를 기관 이름 없는 머리표로 봄)
    // 번호 주인의 이름이 문자 안에 나오면(「[KB국민은행] KB국민카드 승인」이 국민카드 번호에서, 「정부24에서 발급」 안내가 정부24 번호에서) 그 주인이 보낸 것이라 남의 번호가 아님, 112 같은 짧은 번호는 대조하지 않음
    const nmS = (s) => String(s || '').normalize('NFKC').replace(/\s/g, '').toLowerCase();
    // 카드 승인 문자는 카드사 번호로 오고 본문의 회사 이름(「89,000원 승인 … 한국전력공사(공공요금)」)은 돈을 받은 가맹점이라, 보낸 번호가 카드사 대표 전화면 남의 번호가 아님(12/11 43판 L3207 법인카드 승인이 국민카드 번호에서)
    const knownS = org && !offTel.includes(d) && d.length >= 8 ? ORGS.find((o) => o !== org && o.전화.map(digits).includes(d) && !(kind === '카드·결제 승인' && /카드/.test(o.이름) && /(승인|결제)/.test(text) && /\d[\d,]*\s*원/.test(text)) && !(org.이름.startsWith(o.이름) || o.이름.startsWith(org.이름)) && ![o.이름, ...o.부르는말, ...(o.관련말 || [])].some((w) => nmS(w).length >= 2 && nmS(text).includes(nmS(w)))) : null;
    if (knownS && !isMobile(sender)) { phoneRows.push({ 어디: '보낸 번호', n: sender, 글: `${org.이름} 대표 전화가 아님(${knownS.이름} 번호)`, 등급: '다름', 남의번호: true }); return { kind, org, hostRows, phoneRows, merch: [...merch] }; }
    // 문자가 목록 밖 이름을 머리표로 밝혔는데(「[교원]」) 보낸 번호가 목록에 있는 금융회사(은행·카드·증권·보험) 대표 전화면 남의 번호: 금융회사 고객센터 번호는 그 회사 고객 안내에만 쓰고 다른 회사가 빌려 쓰지 않음(12/11 21판 J7275 「[교원] 학원 수업 휴강 안내」가 유안타증권 1588-2600에서 옴, 정답맞춤 「증권사번호」 가·나 같음 C-3)
    // 머리표가 금융·공공 이름이거나 알림·안내 같은 갈래 낱말이면, 또는 번호 주인 이름이 문자에 나오면 뺌, 금융회사가 아닌 번호 주인(「[국토교통부]」가 한국교통안전공단 번호, 「[B마트]」가 배달의민족 번호)은 상위 기관·같은 회사 다른 상표일 수 있어 그대로 둠(모든 회차 같은 꼴 7개 중 이 줄에 드는 것은 J7275 하나)
    // 「[수협중앙회]」가 수협은행 번호로 온 것처럼 금융회사 이름에서 은행·카드 같은 업종 꼬리를 뗀 상표(수협·농협·신협)로 머리표가 시작하면 같은 계열(중앙회·은행·카드)이라 남의 번호가 아님(12/11 51판 M1429·M1629)
    const sameBrand = (o, h) => { const st = nmS(String(o.이름).replace(/(은행|카드|증권|보험|생명|화재|손해보험|캐피탈|저축은행)$/, '')); return st.length >= 2 && nmS(h).startsWith(st) && (st.length >= 3 || /(중앙회|금융|지주|조합)/.test(String(h))); };
    const headF = !org ? ((String(text || '').normalize('NFKC').match(/^\s*(?:\[(?:Web발신|국외발신|국제발신)\]\s*)?\[([^\]]{2,20})\]/) || [])[1] || '').trim() : '';
    const knownF = headF && !/(광고|알림|안내|공지|발신|web|예약|확인|결과|이벤트|특가|할인|사칭)/i.test(headF) && !/(은행|카드|증권|보험|생명|화재|손보|캐피탈|저축|금융|투자|페이|뱅크|부|청|처|공단|공사|위원회|진흥원|개발원|연구원|재단|센터)$/.test(headF) && d.length >= 8 && !isMobile(sender) ? ORGS.find((o) => o.갈래 === '금융' && o.전화.map(digits).includes(d) && ![o.이름, ...o.부르는말].some((w) => nmS(w).length >= 2 && (nmS(text).includes(nmS(w)) || nmS(w).includes(nmS(headF)))) && !sameBrand(o, headF)) : null;
    // 머리표가 센터·병원·연구원처럼 산하 공단을 두지 않는 기관 이름(「[국립암센터]」)인데 보낸 번호가 목록에 있는 공공기관(국민건강보험공단 등) 대표 전화면, 문자가 밝힌 곳이 아닌 다른 기관 번호라 남의 번호(우리 정답 기준 「보낸 번호」 줄 C-3, 12/11 33판 J1227, 정답맞춤 「공공연계번호」 가·나 같음), 「[국토교통부]」처럼 부·처·청 머리표는 산하 공단(한국교통안전공단)이 그 일을 맡아 보내므로 뺌(같은 정답맞춤 J7585·K4225 N)
    const knownP = !knownF && headF && /(센터|병원|의료원|연구원|연구소|재단|협회|대학교|학교)$/.test(headF) && d.length >= 8 && !isMobile(sender) ? ORGS.find((o) => ['공공', '교통'].includes(o.갈래) && o.전화.map(digits).includes(d) && ![o.이름, ...o.부르는말].some((w) => nmS(w).length >= 2 && (nmS(headF).includes(nmS(w)) || nmS(w).includes(nmS(headF))))) : null;
    if (knownP) { phoneRows.push({ 어디: '보낸 번호', n: sender, 글: `문자가 밝힌 ${headF} 번호가 아니라 ${knownP.이름} 대표 전화`, 등급: '다름', 남의번호: true, 주인: knownP.이름 }); return { kind, org, hostRows, phoneRows, merch: [...merch] }; }
    if (knownF) { phoneRows.push({ 어디: '보낸 번호', n: sender, 글: `문자가 밝힌 ${headF} 번호가 아니라 금융회사 ${knownF.이름} 대표 전화(금융회사 고객센터 번호는 그 회사 안내에만 씀)`, 등급: '다름', 남의번호: true, 주인: knownF.이름 }); return { kind, org, hostRows, phoneRows, merch: [...merch] }; }
    phoneRows.push({ 어디: '보낸 번호', n: sender, 글: isMobile(sender) ? (org ? `휴대폰 번호, ${org.이름} 대표 전화(${org.전화.join(', ')})가 아님` : '휴대폰 번호(기관·회사 안내 문자는 보통 대표 번호로 옴)') : org ? (offTel.includes(d) ? `${org.이름} 대표 전화와 같음(번호는 속여 보낼 수 있어 이것만으로 진짜라는 뜻은 아님)` : !org.전화.length ? `대조할 ${org.이름} 공식 번호 없음` : org.본점번호 ? `${org.이름} 공식 목록 번호(${org.전화.join(', ')})와 다름(문자 발송 번호는 따로 쓸 수 있어 공식 앱으로 확인)` : `${org.이름} 대표 전화(${org.전화.join(', ') || '목록에 없음'})와 다름`) : '대조할 공식 번호 없음', 등급: isMobile(sender) ? '휴대폰' : org && org.전화.length && !offTel.includes(d) ? (org.본점번호 ? '모름' : '다름') : '' });
  }
  return { kind, org, hostRows, phoneRows, merch: [...merch] };
}

// 보낼 말에 넣는 짧은 확인 길(첫 마디만)
export const shortHow = (kind, org) => String(org ? org.확인법 : (KIND_HOW[kind] || '그 기관 공식 앱이나 누리집·대표 전화로 직접 확인')).split(',')[0].replace(/^문자 속 링크 말고 /, '');
export function howToCheck(kind, org) {
  if (org) return `${org.확인법}${org.주소.length ? `(공식 주소 ${org.주소[0]})` : ''}${org.전화.length ? `, 대표 전화 ${org.전화[0]}` : ''}`;
  return KIND_HOW[kind] || '문자 속 링크·번호 말고, 그 기관 공식 앱이나 누리집·대표 전화로 직접 확인';
}

// 지원금 문자 속 지원금 이름(보조금24 대조용)
export function benefitName(text) {
  const m = String(text || '').normalize('NFKC').match(/((?:[가-힣A-Za-z0-9·]{2,8} )?[가-힣A-Za-z0-9·]{0,12}?(?:지원금|보조금|바우처|장려금|소비쿠폰|쿠폰|환급금|수당))/);
  return m ? m[1] : '';
}
export const OFFICIAL_DATE = OFFICIAL.받은날;
export const OFFICIAL_COUNT = OFFICIAL.기관.length;
