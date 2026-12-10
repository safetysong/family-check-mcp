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
    // 「cjlogistics . com . cn」처럼 점 앞뒤를 띄운 꼴(이어진 점도 모두 풂)
    .replace(/([a-z0-9-])(?:\s+\.\s*|\s*\.\s+)(?=[a-z]{2,12}(?![a-z0-9-]*[.\/]?[a-z0-9]))/gi, '$1.')
    .toLowerCase();
}

// 문자 속 주소(호스트)만 뽑음
// 낱말(빈칸으로 나뉜 덩어리)마다 주소 머리만 봄: 경로·물음 뒤 조각(「/index.do」 「?u=a.com」)은 주소가 아님,
// 「https://공식주소@가짜주소/…」는 @ 뒤가 실제로 가는 곳, 전자우편(「이름@기관주소」)은 주소로 세지 않음
export const HOST_LIMIT = 30;
const FILE_EXT = new Set('pdf jpg jpeg png gif bmp webp heic hwp hwpx doc docx xls xlsx ppt pptx zip rar 7z txt csv mp4 mp3 mov avi wav'.split(' '));
const KNOWN_TLD = new Set(('kr 한국 com net org biz info xyz top site shop store link click me io cc ly gl do gd co to app vip online club live pro icu cn sbs cfd bond cyou fun win buzz work life space tech website today world cloud page dev asia tk ml ga cf gq ru hk jp vn us tw ph bz so ws id ad cam mobi one services support help center rest bar lol mom pw su uk de fr in sg my th au ca eu ai tv fm im ms la cx gg st ink news blog').trim().split(' '));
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
    if (!loose && !KNOWN_TLD.has(tld)) return;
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
  const t2 = t.replace(/(수신\s*거부|무료\s*거부|수신\s*차단|거부\s*번호)\s*[:：]?\s*(?:080|1[5-9]\d{2})[-.\s]?\d{3,4}[-.\s]?\d{0,4}/g, ' ');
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
const EXTRA_URL = { 카카오뱅크: ['kakaobank.com'], 삼성카드: ['samsungcard.com'], 하나은행: ['kebhana.com'], 기업은행: ['ibk.co.kr'], 케이뱅크: ['kbanknow.com'], 현대카드: ['hyundaicard.com'], 국민카드: ['kbcard.com'], 국민은행: ['kbstar.com'] };
// 고객센터 번호(12/09 각 회사 누리집에서 확인), 금융위원회 자료에는 본점 번호만 있음
const EXTRA_TEL = {
  국민은행: ['1588-9999', '1599-9999', '1644-9999'], 신한은행: ['1599-8000', '1577-8000', '1544-8000'], 우리은행: ['1588-5000', '1599-5000', '1533-5000'],
  하나은행: ['1588-1111', '1599-1111'], 농협은행: ['1661-3000', '1522-3000', '1644-4000'], 기업은행: ['1588-2588', '1566-2566'], 카카오뱅크: ['1599-3333'], 케이뱅크: ['1522-1000'],
  부산은행: ['1588-6200', '1544-6200'], 아이엠뱅크: ['1566-5050', '1588-5050'], 대구은행: ['1566-5050', '1588-5050'], 경남은행: ['1600-8585', '1588-8585'], 광주은행: ['1588-3388', '1600-4000'],
  전북은행: ['1588-4477'], 제주은행: ['1588-0079'], 수협은행: ['1588-1515', '1644-1515'], 씨티은행: ['1588-7000', '1566-1000'],
  한화생명: ['1588-6363'], 신한카드: ['1544-7000', '1544-7200'], 삼성카드: ['1588-8700', '1588-8900'], 현대카드: ['1577-6000', '1577-6200'], 국민카드: ['1588-1688', '1588-1788'], 롯데카드: ['1588-8100', '1588-8300'],
  우리카드: ['1588-9955', '1599-9955'], 하나카드: ['1800-1111', '1599-1133', '1800-2000'], 비씨카드: ['1588-4000', '1566-4000'], 농협카드: ['1644-4000'],
};
// 「banking.nonghyup.com」 같은 아래 주소는 회사 바탕 주소(nonghyup.com)로 넓혀 봄
const baseDom = (d) => { const p = d.split('.'); return p.length > 2 && !/^(co|or|go|ac|ne|re|pe)$/.test(p[p.length - 2]) ? p.slice(-2).join('.') : p.length > 3 ? p.slice(-3).join('.') : d; };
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
  const hit = pool.find(([w]) => norm(w).length >= 2 && t2.includes(norm(w)));
  return hit ? hit[1] : null;
}

// 문자 갈래(앞에 있는 것이 먼저)
// 투자 권유 낱말(코인노래방·코인 세탁 같은 생활 말은 뺌)
export const INVEST = /(리딩방|고수익|수익률|원금 ?보장|수익 ?\d+ ?배|\d+ ?배 ?(수익|불려|벌)|코인(?! ?(노래|세탁|빨래|락커|로커|주차|정산))|주식 ?(정보|추천|종목)|상한가|급등 ?(예상 ?|임박 ?)?(주|종목)|수익 ?인증|종목 ?(\d+ ?개 ?)?(를 ?|을 ?)?(무료 ?)?(로 ?)?(공개|추천)|VIP ?(방|리딩|종목)|부업|재택 ?알바|투자 ?(정보|기회)|수익 ?(공유|나눔) ?방|종목[^\n]{0,8}공개|체험 ?금|투자 ?하면[^\n]{0,15}수익)/;
export const KINDS = [
  ['가족·지인 사칭', /((엄마|아빠|어머니|아버지|딸|아들|이모|삼촌|고모|나야|저예요).{0,30}(폰|휴대폰|핸드폰|액정|번호|유심).{0,15}(깨|고장|바꿨|바뀌|잃어|분실|수리|정지)|(엄마|아빠|어머니|아버지|딸|아들|이모|삼촌|고모|나야|저예요|새 ?번호|번호 ?(바꿨|바뀌))[^\n]{0,40}이 번호로 (연락|문자|카톡)|대신 (결제|송금|입금))/],
  ['택배·배송', /(택배|배송|운송장|송장|주소지|주소 ?(불일치|오류|확인|불명)|부재|반송|보관 ?중|물품|도착 예정)/],
  ['과태료·통행료', /(과태료|범칙금|교통 ?(법규 ?)?위반|신호 ?위반|속도 ?위반|주정차|통행료|하이패스)/],
  ['지원금·환급', /(지원금|보조금|바우처|장려금|소비 ?쿠폰|민생|환급금?|재난 ?지원|국민 ?지원|생활 ?안정)/],
  ['요금·미납', /(전기 ?요금|가스 ?요금|수도 ?요금|통신 ?요금|주차 ?요금|관리비|단전|단수|요금[^\n]{0,10}(미납|연체|체납)|미납 ?요금|(비용|수강료|학원비|회비|관리비)[^\n]{0,10}(미납|연체|체납|실패))/],
  ['중고거래', /(당근|번개장터|중고나라|중고 ?거래|안전 ?(결제|거래) ?(요청|링크|확인))/],
  ['대출 권유', /(급전|무서류|서류 ?없이 ?(당일|대출|입금)|대환 ?대출|저금리 ?(대출|전환)|대출 ?(승인|가능|한도|상담|안내|신청|진행)|한도 ?(조회|상향)|정부 ?지원 ?대출|햇살론|신용 ?(등급|점수) ?(상향|올려))/],
  ['카드·결제 승인', /(승인|결제|해외 ?(사용|결제)|카드 ?(발급|배송|도용)|본인 ?아닐 ?경우|명의 ?도용)/],
  ['건강보험·검진', /(건강 ?검진|건강 ?보험|검진 ?(결과|안내|대상)|국민연금)/],
  ['수사기관·법원', /(검찰|경찰|수사관|사건 ?번호|출석|법원|소환|금융감독원 ?직원|명의가 ?도용)/],
  ['경조사 초대', /(청\s*첩\s*장|모\s*바\s*일\s*(초\s*대\s*장|청\s*첩)|부\s*고|訃|부\s*의\s*금|별\s*세|돌\s*잔\s*치|결\s*혼\s*식|장\s*례\s*식\s*장|[모부]\s*친\s*상|빈\s*소\s*(안내|는|:)|발\s*인)/],
  ['투자·부업', INVEST],
];
export const kindOf = (text) => (KINDS.find(([, re]) => re.test(String(text || ''))) || [''])[0];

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

// 주소 하나 판정
function judgeHost(h, org) {
  // 누구나 만들 수 있는 페이지(오픈채팅·블로그·설문 등): 밝힌 기관의 주소 밖이면 공식 주소가 아님, 아니면 누가 만들었는지 알 수 없음(확인 필요 거리)
  if (isUserPage(h)) {
    if (org && !org.주소.some((d) => under(h, d))) return { 등급: '다름', 글: `누구나 만들 수 있는 페이지 주소(오픈채팅·블로그·설문 등)라 ${org.이름} 공식 주소가 아님` };
    return { 등급: '모름', 누구나: true, 글: `누구나 만들 수 있는 페이지 주소(오픈채팅·블로그·설문 등)라 주소만으로 누가 만들었는지 알 수 없음` };
  }
  if (/[^\x00-\x7f가-힣]/.test(h)) return { 등급: '흉내', 글: `영어 글자와 똑같이 생긴 다른 나라 글자가 섞인 주소(진짜 주소처럼 보이게 꾸민 꼴)` };
  if (SHORT_HOSTS.some((s) => under(h, s))) return { 등급: '숨김', 글: `주소를 줄인 짧은 주소라 실제로 어디로 가는지 문자만으로 알 수 없음` };
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)) return { 등급: '다름', 글: `이름 없이 숫자로 된 주소, 기관·회사는 이런 주소를 쓰지 않음` };
  const owner = ORGS.find((o) => o.주소.some((d) => under(h, d)));
  if (org && !org.주소.length) return owner && owner !== org ? { 등급: '다름', 글: `${org.이름} 공식 주소가 아님(${owner.이름} 주소)` } : { 등급: '모름', 글: `${org.이름} 공식 주소가 목록에 없어 대조 못 함` };
  // 앞에 기관 주소 모양(「seoul.go.kr.」 「naver.com.」)을 붙이고 실제로는 다른 주소로 가는 꼴
  const fm = h.match(/^(.*?\.(?:(?:go|or|co|ac|ne|re|hs|es|ms)\.kr|gov\.kr|kr|com|net|org))\.(?=[a-z0-9-]+\.[a-z])/);
  const front = fm ? { 등급: '흉내', 글: `앞에 ${fm[1]} 모양을 붙였지만 실제 주소는 ${baseDom(h)}` } : null;
  if (org) {
    if (org.주소.some((d) => under(h, d))) return { 등급: '같음', 글: `${org.이름} 공식 주소(${org.주소.join(', ')})와 같음` };
    const stems = org.주소.map((d) => d.split('.')[0]).filter((s) => s.length >= 4);
    if (stems.some((s) => h.replace(/[-.]/g, '').includes(s))) return { 등급: '흉내', 글: `${org.이름} 공식 주소(${org.주소.join(', ')})를 흉내 낸 다른 주소` };
    if (front) return front;
    if (/(?:^|\.)go\.kr$|^(?:.+\.)?gov\.kr$/.test(h)) return { 등급: '모름', 정부: true, 글: `정부 주소(go.kr·gov.kr)지만 ${org.이름} 공식 주소는 아님(${owner ? owner.이름 + ' 주소' : '어느 기관 주소인지 확인 못 함'})` };
    return { 등급: '다름', 글: `${org.이름} 공식 주소(${org.주소.join(', ')})가 아님${owner ? `(${owner.이름} 주소)` : ''}` };
  }
  if (owner) return { 등급: '같음', 글: `${owner.이름} 공식 주소와 같음(문자가 밝힌 기관은 못 찾음)` };
  for (const o of ORGS) { const stems = o.주소.map((d) => d.split('.')[0]).filter((s) => s.length >= 5); if (stems.some((s) => h.replace(/[-.]/g, '').includes(s))) return { 등급: '흉내', 글: `${o.이름} 공식 주소(${o.주소.join(', ')})를 흉내 낸 다른 주소` }; }
  if (front) return front;
  if (/\.go\.kr$/.test(h)) return { 등급: '모름', 정부: true, 글: `정부 기관 끝말(go.kr) 주소지만 공식 목록에 없어 어느 기관인지 확인 못 함` };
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
  // 「진짜주소%2F…@가짜주소」: @ 앞 글은 꾸밈이고 실제로는 @ 뒤 주소로 감
  const hostRows = hosts.map((h) => { const j = judgeHost(h, org); return atSet.has(h) && j.등급 !== '같음' ? { h, 등급: '흉내', 글: `@ 앞에 다른 주소 모양을 꾸며 넣었지만 실제로 가는 곳은 @ 뒤 ${h}` } : { h, ...j }; });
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
      else if (known && known !== org) { 글 = `${org.이름} 대표 전화가 아님(${known.이름} 번호)`; 등급 = '다름'; }
      // 금융위원회 자료의 번호는 본점 번호라 고객센터 번호와 다를 수 있음
      // 공식 번호가 목록에 없으면 대조할 수 없으니 「다름」으로 치지 않음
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
