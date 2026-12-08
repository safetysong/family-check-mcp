// 성분표 대조: 성분표 글을 식약처 해외직구 위해식품(국내 반입 차단) 기록의 「차단 사유 성분」 칸과 글자로 견줌
// 판정은 모델이 아니라 이 코드가 함(같은 성분표면 언제나 같은 답), 제품 수와 기록 예는 자료에서 셈
// 「이 성분을 사유로 막힌 제품이 있다」와 「이 제품이 차단 목록에 있다」는 다른 말이라 답에서 꼭 나눠 적음
import JIK from '../data/jik.json' with { type: 'json' };
import META from '../data/meta.json' with { type: 'json' };

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 글자 수가 안 바뀌게 다듬음(찾은 자리로 원문을 잘라 보여 주려고)
const clean = (s) => String(s || '').normalize('NFKC').replace(/[‐-―−]/g, '-').replace(/[’‘`´]/g, "'");
// 영어 낱말은 앞뒤가 글자·숫자가 아닐 때만(「senna」가 다른 낱말 속에서 걸리지 않게), 띄어쓰기·붙임표는 있어도 없어도, 끝의 s는 있어도 없어도
function termRx(t) {
  if (t instanceof RegExp) return t.source;
  if (/[a-z]/.test(t) && !/[가-힣]/.test(t)) return `(?<![a-z0-9])${t.split(/[\s-]+/).map(esc).join('[\\s-]*')}s?(?![a-z0-9])`;
  return esc(t).replace(/ /g, '\\s*');
}
const groupRx = (terms) => new RegExp(terms.map(termRx).join('|'), 'g');

// 손으로 묶은 성분(같은 성분의 영어·학명·한글 이름을 한 줄로), [한글 이름, 영어 이름, 찾는 말들, 참고]
const MED = '국내에서는 의약품 성분이에요';
const CUR = [
  ['발기부전 치료제 성분(실데나필·타다라필 등과 유사물질)', 'Sildenafil, Tadalafil', [/(?<![a-z0-9])[a-z-]{0,40}(?:sildenafil|tadalafil|vardenafil|denafil)(?![a-z])/, /[가-힣a-z-]{0,30}(?:실데나필|타다라필|바데나필|데나필)/], MED],
  ['시부트라민과 유사물질', 'Sibutramine', [/(?<![a-z0-9])[a-z-]{0,40}sibutramine(?![a-z])/, /[가-힣a-z-]{0,30}시부트라민/], MED],
  ['요힘빈·요힘베', 'Yohimbine', ['yohimbine', 'yohimbe', 'yohimbin', 'yohimbein', 'rauwolscine', 'pausinystalia', 'corynanthe yohimbe', '요힘빈', '요힘베', '요힘바', 'ヨヒンベ', 'ヨヒンビン'], MED],
  ['인도사목(라우볼피아)', 'Rauwolfia', ['rauwolfia', 'indian snake root', '인도사목', '라우볼피아']],
  ['L-시트룰린', 'L-Citrulline', ['citrulline', 'citruline', '시트룰린', 'シトルリン']],
  ['이카린·음양곽(삼지구엽초)', 'Icariin, Epimedium, Horny Goat Weed', ['icarine', 'icariin', 'icaritin', 'epimedium', 'horny goat weed', '음양곽', '삼지구엽초', '이카린', '이카리인', 'イカリソウ', 'インヨウカク', '淫羊藿', 'イカリイン']],
  ['센나·센노사이드', 'Senna, Sennoside', ['sennoside', 'senna', 'cassia angustifolia', 'cassia acutifolia', 'cassia senna', '센나', '센노사이드', '센노시드', 'センナ', 'センノシド']],
  ['멜라토닌', 'Melatonin', ['melatonin', '멜라토닌', 'メラトニン'], MED],
  ['바코파', 'Bacopa', ['bacopa', 'brahmi', '바코파', '브라미', 'バコパ']],
  ['5-HTP(그리포니아)', '5-Hydroxytryptophan', [/(?<![a-z0-9])5[\s-]*htp(?![a-z0-9])/, /5[\s-]*hydroxy[\s-]*tryptophan/, 'griffonia', '그리포니아', /5[\s-]*(?:하이|히)드록시\s*트립토판/, /5[\s-]*ヒドロキシトリプトファン/, 'グリフォニア']],
  ['은(콜로이드 은)', 'Colloidal Silver', [/(?:colloidal|ionic|nano|purified|pure|elemental|bioactive)[ \t]+silver/, /(?<![a-z])silver[ \t]*(?:hydrosol|\d+[ \t]*ppm)/, /콜로이[드달]\s*(?:은|실버)/, /(?:은|실버)\s*콜로이드/]],
  ['무이라 푸아마', 'Muira Puama', ['muira puama', 'muira puma', 'ptychopetalum', '무이라 푸아마', 'ムイラプアマ']],
  ['시네프린', 'Synephrine', ['synephrine', 'synepherine', 'methylsynephrine', 'oxilofrine', '시네프린', 'シネフリン']],
  ['블랙 코호시(승마)', 'Black Cohosh', ['black cohosh', 'cimicifuga', 'actaea racemosa', '블랙 코호시', '블랙 코호쉬', 'ブラックコホシュ', /승마\s*(?:추출|뿌리)/]],
  ['짐네마', 'Gymnema', ['gymnema', '짐네마', '김네마', 'ギムネマ']],
  ['테오브로민', 'Theobromine', ['theobromine', '테오브로민', 'テオブロミン']],
  ['카스카라 사그라다', 'Cascara Sagrada', [/(?<![a-z])cascara(?![a-z])(?!\s*\(?\s*(?:coffee|cherry|tea))/, 'cascaroside', 'rhamnus purshiana', 'frangula purshiana', 'カスカラサグラダ', /카스카라(?!\s*(?:커피|티|차))/]],
  ['L-도파·무쿠나(벨벳빈)', 'L-Dopa, Mucuna', [/(?<![a-z0-9])l[\s-]*dopa(?![a-z])/, 'levodopa', 'mucuna', 'velvet bean', '무쿠나', /엘\s*-?\s*도파/, '레보도파', '벨벳 빈', 'ムクナ', 'レボドパ']],
  ['에키네시아', 'Echinacea', ['echinacea', '에키네시아', '에키나시아', '에키나세아', 'エキナセア']],
  ['디인돌릴메탄(DIM)', 'Diindolylmethane', ['diindolylmethane', 'diindolymethane', '디인돌릴메탄'], '', /(?<![A-Za-z0-9])DIM(?![A-Za-z0-9])/],
  ['DHEA', 'Dehydroepiandrosterone', ['dhea', 'dehydroepiandrosterone', /디(?:하이|히)드로에피안드로스테론/, 'デヒドロエピアンドロステロン'], MED],
  ['카투아바', 'Catuaba', ['catuaba', 'erythroxylum catuaba', 'trichilia catigua', '카투아바', 'カツアバ']],
  ['부쿠 잎', 'Buchu', ['buchu', 'agathosma', 'barosma', '부쿠']],
  ['파라아미노벤조산(PABA)', 'PABA', ['paba', /p(?:ara)?[\s-]*aminobenzoic/, '파라아미노벤조산']],
  ['후박(매그놀리아)', 'Magnolia', [/(?<![a-z])magnolia(?![a-z])(?!\s*(?:berry|berries|vine))/, /후박(?!나무\s*(?:숲|길))/, '매그놀리아', 'マグノリア', 'コウボク', '厚朴']],
  ['구굴', 'Guggul', ['guggul', 'guggulsterone', 'commiphora wightii', 'commiphora mukul', '구굴']],
  ['골든씰', 'Goldenseal', ['goldenseal', 'golden seal', 'hydrastis', 'hydrastine', '골든 씰', '골든 실', 'ゴールデンシール']],
  ['슬리퍼리 엘름', 'Slippery Elm', ['slippery elm', 'ulmus rubra', 'ulmus fulva', '슬리퍼리 엘름']],
  ['N-아세틸시스테인(NAC)', 'N-Acetyl-Cysteine', [/n[\s-]*acetyl[\s-]*(?:l[\s-]*)?cysteine/, 'acetylcysteine', 'nac', /아세틸\s*-?\s*(?:l\s*-?\s*)?시스테인/], MED],
  ['빈포세틴', 'Vinpocetine', ['vinpocetine', 'vinpocetin', 'lesser periwinkle', 'vinca minor', '빈포세틴', 'ビンポセチン']],
  ['피지움', 'Pygeum', ['pygeum', 'prunus africana', '피지움', '파이지움']],
  ['안드로그라피스', 'Andrographis', ['andrographis', 'kalmegh', '안드로그라피스', '천심련']],
  ['찬카 피에드라', 'Chanca Piedra', ['chanca piedra', 'phyllanthus niruri', 'phyllanthus amarus', '찬카 피에드라']],
  ['대마 성분(CBD·THC 등)', 'Cannabinoids', ['cbd', 'cbn', 'cbg', 'cbda', 'cbga', 'thc', 'thca', 'hhc', 'hhcp', /(?<![a-z])cannabi[a-z]{0,12}(?![a-z])(?![ \t]+(?:sativa[ \t]+)?(?:l\.?[ \t]+)?\(?seed)/, /tetrahydrocannabi[a-z]{0,8}/, /hexahydrocannabi[a-z]{0,8}/, /(?<![a-z])hemp(?![a-z])(?![\s-]*(?:seeds?|hearts?|protein))/, '칸나비디올', '칸나비놀', /대마(?!도|\s*(?:씨|종자))/, /헴프(?!\s*(?:씨|시드|프로틴|단백))/], '국내에서는 마약류(대마)로 다루는 성분이에요'],
  ['시티콜린', 'Citicoline', ['citicoline', 'cdp choline', 'cognizin', '시티콜린'], MED],
  ['캣츠클로', "Cat's Claw", ["cat's claw", 'cats claw', 'uncaria tomentosa', '캣츠클로', '캐츠클로']],
  ['리튬', 'Lithium', ['lithium', /리튬(?!\s*(?:배터리|전지|이온))/]],
  ['실라짓', 'Shilajit', ['shilajit', '실라짓', '시라짓', '쉴라짓']],
  ['디놀(DMAE)', 'Deanol', ['deanol', 'dmae', 'dimethylaminoethanol', '디메틸아미노에탄올']],
  ['흰버드나무 껍질(화이트 윌로우)', 'White Willow', ['white willow', 'willow bark', 'salix alba', '화이트 윌로우', '흰버드나무']],
  ['아그마틴', 'Agmatine', ['agmatine', '아그마틴']],
  ['활성탄(숯)', 'Activated Charcoal', [/(?<![a-z])charcoal(?![a-z])(?!\s*-?\s*(?:grill|filter|roast|smok|flavo|broil))/, '활성탄', '活性炭', /(?:활성|식용)\s*차콜|차콜\s*(?:분말|가루|파우더)/]],
  ['대황', 'Rhubarb', [/rhubarb\s*(?:root|rhizome)/, /(?:turkey|chinese)\s*rhubarb/, 'rheum palmatum', 'rheum officinale', 'da huang', /대황(?!금)/, '大黃', '大黄', 'ダイオウ']],
  ['페닐에틸아민(PEA)', 'Phenylethylamine', [/(?:2|b|beta|β)?[\s-]*phen(?:yl)?eth(?:yl)?amine/, 'bmpea', /(?:beta|β)[\s-]*pea(?![a-z])/, '페닐에틸아민']],
  ['마로니에(호스 체스트넛)', 'Horse Chestnut', ['horse chestnut', 'aesculus', '호스 체스트넛', '마로니에']],
  ['황백', 'Phellodendron', ['phellodendron', 'amur cork', /황백(?!색)/, 'キハダ', 'オウバク', '黄柏']],
  ['푸에라리아 미리피카', 'Pueraria Mirifica', ['pueraria mirifica', '푸에라리아 미리피카']],
  ['카바', 'Kava', ['kava', 'kavain', 'kavalactone', 'piper methysticum', /카바(?=\s*(?:카바|추출|뿌리|락톤))/, 'カバカバ']],
  ['크라톰(미트라지닌)', 'Kratom', ['kratom', 'mitragynine', 'mitragyna', /7[\s-]*hydroxy[\s-]*mitragynine/, '크라톰', '미트라지닌'], '국내에서는 마약류로 다루는 성분이에요'],
  ['후디아', 'Hoodia', ['hoodia', '후디아', 'フーディア']],
  ['DMAA 계열 각성 성분', 'DMAA', ['dmaa', 'dmba', /dimethyl[\s-]*amylamine/, 'methylhexanamine', 'methylhexaneamine', 'octodrine', '디메틸아밀아민', '옥토드린']],
  ['연교', 'Forsythia', ['forsythia', /연교(?!차|배)/]],
  ['부테아 수페르바', 'Butea Superba', ['butea superba', /부테아\s*수(?:페|퍼)르?바/]],
  ['아르주나', 'Terminalia Arjuna', ['arjuna', '아르주나']],
  ['후코잔틴', 'Fucoxanthin', ['fucoxanthin', '후코잔틴', '푸코잔틴', '후코크산틴']],
  ['메셈브린(카나)', 'Mesembrine', ['mesembrine', 'sceletium', 'kanna', '메셈브린']],
  ['육종용', 'Cistanche', ['cistanche', 'cistanchis', '육종용', 'ニクジュヨウ']],
  ['양귀비 씨', 'Poppy Seed', ['poppy seed', 'papaver', '파피씨드', '파피시드', '양귀비']],
  ['게르마늄', 'Germanium', ['germanium', '게르마늄']],
  ['갈매나무 껍질(벅손)', 'Buckthorn', [/(?<!sea[\s-])(?<![a-z])buckthorn/, 'rhamnus frangula', 'frangula alnus']],
  ['페놀프탈레인', 'Phenolphthalein', ['phenolphthalein', 'phenolphthaleine', '페놀프탈레인'], MED],
  ['근육 강화 약물(SARM·스테로이드류)', 'SARMs, Anabolic Steroids', ['ostarine', /mk[\s-]*2866/, 'cardarine', /gw[\s-]*(?:50)?1516/, 'ligandrol', /lgd[\s-]*4033/, /rad[\s-]*140/, 'testolone', /mk[\s-]*677/, 'nutrabol', 'ibutamoren', /yk[\s-]*11/, 'myostine', 'andarine', /sr[\s-]*9009/, 'stenabolic', /testosterone\s+(?:17[\s-]*)?(?:propionate|decanoate|enanthate|cypionate|undecanoate|phenylpropionate|isocaproate)/, 'boldenone', 'boldione', 'nandrolone', 'stanozolol', 'methandrostenolone', 'methandienone', 'trenbolone', /(?<![a-z0-9])[a-z0-9-]{0,20}androstenedione/, 'epiandrosterone'], MED],
];
// 약 성분(성분표에 적혀 있을 일은 드물지만 적혀 있으면 바로 걸리게), [영어, 한글]
const DRUGS = [['diclofenac', '디클로페낙'], ['dexamethasone', '덱사메타손'], ['fluoxetine', '플루옥세틴'], ['acetaminophen', '아세트아미노펜'], ['furosemide', '푸로세미드'],
  ['orlistat', '오르리스타트'], ['codeine', '코데인'], ['morphine', '모르핀'], ['lidocaine', '리도카인'], ['chlorpheniramine', '클로르페니라민'], ['methocarbamol', '메토카르바몰'],
  ['piroxicam', '피록시캄'], ['ephedrine', '에페드린'], ['theophylline', '테오필린'], ['tianeptine', '티아넵틴'], ['phenibut', '페니부트'], ['dapoxetine', '다폭세틴'],
  ['chloramphenicol', '클로람페니콜'], ['noopept', '누펩트'], ['galantamine', '갈란타민'], ['psilocyn', '실로신']];
for (const [en, ko] of DRUGS) CUR.push([ko, en[0].toUpperCase() + en.slice(1), [en, ko], MED]);

// 자료의 사유 칸에 있어도 성분 대조에는 안 쓰는 말: 소 유래(따로 규칙), 곤약(컵 젤리 모양이 사유), 오염·검출 같은 사유 글, 쪼개다 남은 조각
const SKIP = /오염|검출|초과|가능성|용액|곤약|konjac|우피|유피|collagen|gelatin|bovine|^powder$|^pea$|^\d|^s4$|^rhubarb$|^testosterone$|^poppy$|buckthorn|^silver$/;
const BOVINE = /(?:bovine|beef|cow)[\s-]*(?:hide[\s-]*)?(?:collagen|gelatine?)|(?:collagen|gelatine?)[^,;\n]{0,40}?(?<![a-z])(?:bovine|beef|cow)(?![a-z])|(?:bovine|beef)[\s-]*hide|우피|소\s*(?:가죽|유래)|(?:콜라겐|젤라틴)\s*\(\s*소|소\s*(?:콜라겐|젤라틴)/g;
const BOVINE_G = /우피|유피|bovine|beef/i;
const COCOA = /cocoa|cacao|chocolate|코코아|카카오|초콜릿/;
// 「melatonin-free」「no yohimbe」「멜라토닌 무첨가」처럼 없다고 적은 것은 뺌
const NOT_BEFORE = /(?:\bno|free of|free from|without|not contain(?:s|ing)?|does not contain)[ \t]*:?[ \t]*$/;
// 「Contains no melatonin, yohimbe or senna」처럼 없다고 적은 줄에 이름이 여럿 이어진 것(사이에 함량 숫자가 없을 때만)
const NOT_LIST = /(?:\bno|free of|free from|without|not contain(?:s|ing)?|does not contain)[ \t]+[^.;:\n\d]{0,80}$/;
// 성분이 아니라 효능 글에 나온 이름(「supports healthy testosterone levels」「natural source of melatonin」)도 뺌
const CLAIM_BEFORE = /(?:supports|promotes|boosts|maintains|(?:support|promote|boost|maintain)[ \t]+(?:healthy|natural|normal|your|the)|naturally occurring|natural source of|production of|levels of|alternative to)[ \t]+(?:[a-z'-]+[ \t]+){0,4}$/;
const CLAIM_AFTER = /^[ \t]*(?:production|levels?|synthesis|booster|alternative|rhythm|cycle|release|secretion)/;
// 바로 뒤에 함량이 붙어 있으면 효능 글이 아니라 성분 줄
const DOSE_AFTER = /^[^,;\n]{0,25}?\d+(?:[.,]\d+)?[ \t]*(?:mg|mcg|µg|μg|g|iu|밀리그램)(?![a-z])/;
const NOT_AFTER = /^[ \t]*-?[ \t]*(?:free\b(?![ \t-]*form)|무첨가|불검출|없음|미함유|프리)/;

// 사유 칸을 맨 바깥 쉼표로 쪼갬(괄호 안 쉼표는 다른 이름이라 안 쪼갬)
function parts(g) {
  const out = []; let d = 0, cur = '';
  for (const ch of g) {
    if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d = Math.max(0, d - 1);
    if ((ch === ',' || ch === ';') && d === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

let BOOK = null;
function book() {
  if (BOOK) return BOOK;
  const rows = JIK.map((x) => ({ x, raw: clean(x.g), g: clean(x.g).toLowerCase() })).filter((r) => r.g);
  // cs: 대문자로 적힌 줄임말만 찾는 말(「DIM」은 걸고 「Dim sum」은 안 걸게), 원문 그대로에서 찾음
  const groups = CUR.map(([ko, en, terms, note, cs]) => ({ ko, en, rx: groupRx(terms), cs: cs || null, note: note || '', n: 0, ex: [] }));
  // 손으로 묶지 않은 나머지: 사유 칸의 앞 이름 그대로(3건 이상, 영어는 6자 이상), 같은 글자로만 찾음
  const tail = new Map();
  for (const { g } of rows) for (const p of parts(g)) {
    const k = p.replace(/\s*[(\[].*$/, '').trim();
    if (!k || SKIP.test(k)) continue;
    if (/[가-힣]/.test(k) ? k.length < 3 : k.length < 6) continue;
    tail.set(k, (tail.get(k) || 0) + 1);
  }
  for (const [k, n] of tail) {
    if (n < 3) continue;
    if (groups.some((G) => { G.rx.lastIndex = 0; return G.rx.test(k) || (G.cs && G.cs.test(k.toUpperCase())); })) continue;
    groups.push({ ko: '', en: k, rx: groupRx([k]), note: '', n: 0, ex: [], auto: true });
  }
  const bov = { n: 0, ex: [], by: new Map() };
  const put = (G, x) => { G.n++; G.ex.push(x); };
  for (const { x, g, raw } of rows) {
    for (const G of groups) { G.rx.lastIndex = 0; if (G.rx.test(g) || (G.cs && G.cs.test(raw))) put(G, x); }
    if (BOVINE_G.test(g)) { put(bov, x); bov.by.set(x.c || '나라 모름', (bov.by.get(x.c || '나라 모름') || 0) + 1); }
  }
  // 기록 예는 가장 최근 것부터, 이름이 다른 것으로 둘
  const pick2 = (L) => { const o = [], seen = new Set(); for (const x of L.sort((a, b) => String(b.d).localeCompare(String(a.d)))) { if (seen.has(x.n)) continue; seen.add(x.n); o.push(x); if (o.length === 2) break; } return o; };
  for (const G of groups) G.ex = pick2(G.ex);
  bov.ex = pick2(bov.ex);
  bov.top = [...bov.by].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, n]) => `${c} ${n}건`).join(', ');
  BOOK = { groups: groups.filter((G) => G.n > 0), bov, rows: rows.length };
  return BOOK;
}

const kd = (s) => { const d = String(s || '').replace(/[^0-9]/g, ''); return d.length >= 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : String(s || ''); };
const exLine = (L) => L.map((x) => `${x.id} 「${String(x.n).slice(0, 50)}」(${x.m || '만든 곳 모름'}, ${x.c || '나라 모름'}, ${kd(x.d)} 등록)`).join(' · ');
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

// 찾은 자리가 든 성분 한 덩이(맨 바깥 쉼표·줄바꿈·「: 」 사이, 괄호 안 쉼표는 안 나눔)를 원문에서 잘라 옴
function around(src, i, j) {
  let a = 0, d = 0;
  for (let k = 0; k < src.length; k++) {
    const ch = src[k];
    if (ch === '\n') { d = 0; if (k < i) a = k + 1; else if (k >= j) return src.slice(a, k).replace(/\s+/g, ' ').trim(); continue; }
    if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d = Math.max(0, d - 1);
    const sep = d === 0 && (ch === ',' || ch === ';' || (ch === ':' && src[k + 1] === ' '));
    if (!sep) continue;
    if (k < i) a = k + 1; else if (k >= j) return src.slice(a, k).replace(/\s+/g, ' ').trim();
  }
  return src.slice(a).replace(/\s+/g, ' ').trim();
}

export function checkImportIngredients(a) {
  const src = clean([a.label_text].concat(a.ingredients || []).filter(Boolean).join('\n')).slice(0, 8000);
  const name = cut(a.product_name, 80);
  if (src.replace(/\s/g, '').length < 3)
    return '[결과: 성분표 없음] 성분표 글이 없어요. 포장 뒷면이나 판매 화면의 성분표(Supplement Facts, Ingredients, 원재료명)를 글로 옮겨 label_text에 넣어 주세요. 영어·한글 그대로 넣어도 돼요.';
  const t = src.toLowerCase();
  const same = t.length === src.length;
  const B = book();
  const hits = [], soft = [];
  for (const G of B.groups) {
    G.rx.lastIndex = 0; let m, found = null;
    while ((m = G.rx.exec(t))) {
      if (!m[0]) { G.rx.lastIndex++; continue; }
      const i = m.index, j = i + m[0].length;
      const pre = t.slice(Math.max(0, i - 100), i), post = t.slice(j, j + 40);
      if (NOT_BEFORE.test(pre) || NOT_AFTER.test(post) || NOT_LIST.test(pre)) continue;
      if ((CLAIM_BEFORE.test(pre) || CLAIM_AFTER.test(post)) && !DOSE_AFTER.test(post)) continue;
      found = { i, j }; break;
    }
    if (!found && G.cs && same) { const c = G.cs.exec(src); if (c) found = { i: c.index, j: c.index + c[0].length }; }
    if (!found) continue;
    const txt = same ? src : t, word = txt.slice(found.i, found.j);
    let piece = cut(around(txt, found.i, found.j), 90);
    if (!piece.includes(word)) piece = (found.i > 30 ? '…' : '') + txt.slice(Math.max(0, found.i - 30), found.j + 30).replace(/\s+/g, ' ').trim() + '…';
    const h = { G, piece };
    // 코코아·카카오에 원래 든 테오브로민은 따로 넣은 것인지 성분표로는 알 수 없음
    if (G.en === 'Theobromine' && COCOA.test(t)) soft.push({ ...h, why: '코코아·카카오에 원래 들어 있는 성분이에요, 따로 넣은 테오브로민인지는 성분표로 알 수 없어요' });
    else hits.push(h);
  }
  hits.sort((p, q) => q.G.n - p.G.n);
  BOVINE.lastIndex = 0; const bm = BOVINE.exec(t);
  if (bm) soft.push({ G: { ko: '소 유래 콜라겐·젤라틴', en: 'Bovine collagen, gelatin', n: B.bov.n, ex: B.bov.ex, note: '' }, piece: cut(around(same ? src : t, bm.index, bm.index + bm[0].length), 90),
    why: `「우피(소가죽) 유래 원료 사용」을 사유로 막힌 제품이 있어요(기록의 만든 나라: ${B.bov.top}), 소의 어느 부위에서 왔는지와 만든 나라를 판매처에 확인하세요` });
  const items = src.split(/[,;\n]+/).map((s) => s.trim()).filter((s) => s.length >= 2).length;
  const base = `대조 범위: 식약처 해외직구 위해식품(국내 반입 차단) 기록 ${JIK.length.toLocaleString('en-US')}건의 「차단 사유 성분」 칸(${META.made} 기준, 성분 갈래 ${B.groups.length}개), 성분표에서 읽은 항목 약 ${items}개, 글자 대조라 같은 성분표면 언제나 같은 결과`;
  const nm = (G) => (G.ko ? `${G.ko}(${G.en})` : G.en);
  const one = (h, i) => `${i + 1}) ${nm(h.G)} | 성분표 표기 「${h.piece}」 | 이 성분을 사유로 식약처가 국내 반입을 막은 직구 제품 기록 ${h.G.n.toLocaleString('en-US')}건${h.G.note ? ' | 참고: ' + h.G.note : ''}\n   최근 기록: ${exLine(h.G.ex)}`;
  const softTxt = soft.length ? `\n[확인 필요 ${soft.length}개] 아래는 「차단 사유 성분 있음」으로 세지 말고 따로 알려 주세요.\n` + soft.map((h, i) => `${i + 1}) ${nm(h.G)} | 성분표 표기 「${h.piece}」 | ${h.why}${h.G.n ? ` | 같은 사유로 막힌 기록 ${h.G.n.toLocaleString('en-US')}건` : ''}`).join('\n') : '';
  const also = `\n함께 할 일: 성분표에 안 적고 몰래 넣은 약 성분은 이 대조로 못 찾아요. 제품 이름${name ? `(「${name}」)` : ''}을 알면 check_product_recall로 제품 자체가 차단·회수 목록에 있는지도 확인하세요.`;
  if (!hits.length)
    return `${base}\n[결과: 차단 사유 성분 못 찾음] 성분표에서 차단 사유 성분과 같은 이름을 못 찾았어요.${softTxt}\n판정 규칙: 첫 줄은 「【판정】 차단 사유 성분 못 찾음(안전하다는 뜻은 아니에요)」로 쓰세요. 「안전해요」「사도 돼요」라고 말하지 마세요. 이 대조는 지금까지 차단된 제품의 사유 성분만 보는 것이라, 목록에 없는 새 성분이나 함량 문제는 알 수 없다고 한 줄 붙이세요.${also}\n출처: 식약처 식품안전나라 해외직구 위해식품 목록`;
  const top = hits[0], ex = top.G.ex[0];
  return `${base}\n[결과: 차단 사유 성분 ${hits.length}개] 성분표에 식약처가 해외직구 제품의 반입을 막을 때 사유로 든 성분이 있어요. 아래 줄을 숫자와 기록번호까지 그대로 전하세요.\n` +
    hits.map(one).join('\n') + softTxt +
    `\n판정 규칙: 첫 줄은 「【판정】 차단 사유 성분 ${hits.length}개 있음, 사기 전이면 사지 않는 쪽을 권해요」로 쓰세요. 뜻을 꼭 나눠 말하세요: 「이 제품이 차단 목록에 올랐다」가 아니라 「같은 성분 때문에 반입이 막힌 제품 기록이 ○건 있다」예요. 제품 자체가 목록에 있는지는 check_product_recall 결과로만 말하세요.` +
    `\n할 일: 사기 전이면 사지 않기, 이미 주문했으면 통관에서 폐기·반송될 수 있으니 판매처에 주문 취소·환불을 문의하기, 이미 받았으면 드시기 전에 의사·약사에게 성분표를 보여 주고 물어보기` +
    `\n보낼 말(판매처·구매대행에 보내는 초안, 환불을 보장하는 글은 아니에요): 「주문한 ${name ? `「${name}」` : '(제품 이름)'}의 성분표에 있는 「${nm(top.G)}」 성분이 식약처 해외직구 반입 차단 사유 성분이라(같은 사유로 차단된 기록 ${top.G.n.toLocaleString('en-US')}건${ex ? ', 예: 기록번호 ' + ex.id : ''}) 통관이 안 될 수 있어 주문 취소·환불을 문의합니다.」` +
    also + `\n출처: 식약처 식품안전나라 해외직구 위해식품 목록(위 기록번호)`;
}

// 시험·점검용: 성분 갈래 수와 위쪽 갈래
export function ingredBook() { const B = book(); return { groups: B.groups.length, rows: B.rows, top: B.groups.slice().sort((a, b) => b.n - a.n).slice(0, 12).map((G) => [G.ko || G.en, G.n]), bovine: B.bov.n }; }
