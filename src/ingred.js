// 성분표 대조: 성분표 글을 식약처 해외직구 위해식품(국내 반입 차단) 기록의 「차단 사유 성분」 칸과 글자로 견줌
// 판정은 모델이 아니라 이 코드가 함(같은 성분표면 언제나 같은 답), 제품 수와 기록 예는 자료에서 셈
// 「이 성분을 사유로 막힌 제품이 있다」와 「이 제품이 차단 목록에 있다」는 다른 말이라 답에서 꼭 나눠 적음
import JIK from '../data/jik.json' with { type: 'json' };
import META from '../data/meta.json' with { type: 'json' };
// 1.8.0: 식약처가 따로 지정·공고하는 「국내 반입차단 대상 원료·성분」(수입식품안전관리 특별법 제25조의3, 시행규칙 제44조의3) 목록, 「이 성분이 막히는 성분인가」의 으뜸 기준
import BAN from '../data/ban.json' with { type: 'json' };
// 건강기능식품 원료 이름(한 글자 다른 한글 표기 대조가 흔한 영양 성분에 걸리지 않게 거르는 데만 씀)
import HF from '../data/hf.json' with { type: 'json' };
import { safeText, q } from './safe.js';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 글자 수가 안 바뀌게 다듬음(찾은 자리로 원문을 잘라 보여 주려고)
// 12/09 원인 조사(시험지 5): 프랑스어 철자의 악센트(「Prométhazine」「Chlorphéniramine」)로 약 이름을 못 찾음 → 라틴 글자의 악센트만 뗀 글(한 글자가 한 글자로, 가나·한글은 그대로)
// 성분표 전체에는 안 씀(스페인어 「cáscara de granada」는 석류 껍질이지 카스카라가 아님) → 약 성분 갈래 대조와 이름 풀이 대조에만 씀
const deacc = (s) => s.replace(/[À-ɏḀ-ỿ]/g, (ch) => { const d = ch.normalize('NFD').replace(/[̀-̛ͯ]/g, ''); return d.length === 1 ? d : ch; });
const clean = (s) => String(s || '').normalize('NFKC').replace(/[‐-―−]/g, '-').replace(/[’‘`´]/g, "'");
// 영어 낱말은 앞뒤가 글자·숫자가 아닐 때만(「senna」가 다른 낱말 속에서 걸리지 않게), 띄어쓰기·붙임표는 있어도 없어도, 끝의 s는 있어도 없어도
function termRx(t) {
  if (t instanceof RegExp) return t.source;
  // 12/09 원인 조사(시험지 5): 독일어·인도네시아어는 끝의 e를 안 씀(「Evodiamin」「Rauwolscin」) → -ine·-one 끝의 e는 있어도 없어도, 어깻점도 있어도 없어도(「Colt's foot」 = 「Coltsfoot」)
  if (/[a-z]/.test(t) && !/[가-힣]/.test(t)) return `(?<![a-z0-9])${t.split(/[\s-]+/).map(esc).join('[\\s-]*').replace(/(in|on)e$/, '$1e?').replace(/'/g, "'?")}s?(?![a-z0-9])`;
  return esc(t).replace(/ /g, '\\s*');
}
const groupRx = (terms) => new RegExp(terms.map(termRx).join('|'), 'g');

// 손으로 묶은 성분(같은 성분의 영어·학명·한글 이름을 한 줄로), [한글 이름, 영어 이름, 찾는 말들, 참고]
const MED = '국내에서는 의약품 성분이에요';
const CUR = [
  ['발기부전 치료제 성분(실데나필·타다라필 등과 유사물질)', 'Sildenafil, Tadalafil', [/(?<![a-z0-9])[a-z-]{0,40}(?:sildenafil|tadalafil|vardenafil|denafil)[ao]?(?![a-z])/, /[가-힣a-z-]{0,30}(?:실데나필|타다라필|바데나필|데나필)/, '西地那非', '他达拉非', '他達拉非', '伐地那非', 'シルデナフィル', 'タダラフィル', 'バルデナフィル'], MED],
  ['시부트라민과 유사물질', 'Sibutramine', [/(?<![a-z0-9])[a-z-]{0,40}sibutramin[ea]?(?![a-z])/, /[가-힣a-z-]{0,30}시부트라민/, '西布曲明', 'シブトラミン'], MED],
  ['요힘빈·요힘베', 'Yohimbine', ['yohimbine', 'yohimbe', 'yohimbé', 'yohimbin', 'yohimbein', 'rauwolscine', 'pausinystalia', 'corynanthe yohimbe', '요힘빈', '요힘베', '요힘바', 'ヨヒンベ', 'ヨヒンビン', '育亨宾', '育亨賓'], MED],
  ['인도사목(라우볼피아)', 'Rauwolfia', ['rauwolfia', 'indian snake root', '인도사목', '라우볼피아']],
  ['L-시트룰린', 'L-Citrulline', ['citrulline', 'citruline', '시트룰린', 'シトルリン', '瓜氨酸', '瓜胺酸']],
  ['이카린·음양곽(삼지구엽초)', 'Icariin, Epimedium, Horny Goat Weed', ['icarine', 'icariin', 'icaritin', 'epimedium', 'horny goat weed', '음양곽', '삼지구엽초', '이카린', '이카리인', 'イカリソウ', 'インヨウカク', '淫羊藿', 'イカリイン', 'yin yang huo', '仙灵脾', '仙靈脾']],
  ['센나·센노사이드', 'Senna, Sennoside', ['sennoside', 'senna', 'cassia angustifolia', 'cassia acutifolia', 'cassia senna', '센나', '센노사이드', '센노시드', 'センナ', 'センノシド', '番泻叶', '番瀉葉', 'fan xie ye']],
  ['멜라토닌', 'Melatonin', [/(?<![a-z0-9])m[eé]latonin[ae]?(?![a-z0-9])/, '멜라토닌', 'メラトニン', '褪黑素', '褪黑激素', 'n-acetyl-5-methoxytryptamine'], MED],
  ['바코파', 'Bacopa', ['bacopa', 'brahmi', '바코파', '브라미', 'バコパ', '假马齿苋', 'water hyssop']],
  ['5-HTP(그리포니아)', '5-Hydroxytryptophan', [/(?<![a-z0-9])5[\s-]*htp(?![a-z0-9])/, /5[\s-]*hydroxy[\s-]*(?:l[\s-]*)?tryptophan/, 'griffonia', '그리포니아', '5-羟色氨酸', '5-羟基色氨酸', /5[\s-]*(?:하이|히)드록시\s*트립토판/, /5[\s-]*ヒドロキシトリプトファン/, 'グリフォニア']],
  ['은(콜로이드 은)', 'Colloidal Silver', [/(?:colloidal|ionic|nano|purified|pure|elemental|bioactive)[ \t]+silver/, /(?<![a-z])silver[ \t]*(?:hydrosol|\d+[ \t]*ppm)/, /콜로이[드달]\s*(?:은|실버)/, /(?<![가-힣])(?:은|실버)\s*콜로이드/]],
  ['무이라 푸아마', 'Muira Puama', ['muira puama', 'muira puma', 'ptychopetalum', '무이라 푸아마', 'ムイラプアマ']],
  ['시네프린', 'Synephrine', ['synephrine', 'synepherine', 'methylsynephrine', 'oxilofrine', '시네프린', 'シネフリン']],
  ['블랙 코호시(승마)', 'Black Cohosh', ['black cohosh', 'cimicifuga', 'actaea racemosa', '블랙 코호시', '블랙 코호쉬', 'ブラックコホシュ', /승마\s*(?:추출|뿌리)/]],
  ['짐네마', 'Gymnema', ['gymnema', '짐네마', '김네마', 'ギムネマ']],
  ['테오브로민', 'Theobromine', ['theobromine', '테오브로민', 'テオブロミン']],
  ['카스카라 사그라다', 'Cascara Sagrada', [/(?<![a-z])cascara(?![a-z])(?!\s*\(?\s*(?:coffee|cherry|tea))/, 'cascaroside', 'rhamnus purshiana', 'frangula purshiana', 'カスカラサグラダ', /카스카라(?:[ \t]*사그라다)?(?!\s*(?:커피|티|차))/]],
  ['L-도파·무쿠나(벨벳빈)', 'L-Dopa, Mucuna', [/(?<![a-z0-9])l[\s-]*dopa(?![a-z])/, 'levodopa', 'mucuna', 'velvet bean', '무쿠나', /엘\s*-?\s*도파/, '레보도파', '벨벳 빈', 'ムクナ', 'レボドパ']],
  ['에키네시아', 'Echinacea', ['echinacea', '에키네시아', '에키나시아', '에키나세아', 'エキナセア']],
  ['디인돌릴메탄(DIM)', 'Diindolylmethane', ['diindolylmethane', 'diindolymethane', '디인돌릴메탄'], '', /(?<![A-Za-z0-9])DIM(?![A-Za-z0-9])/],
  ['DHEA', 'Dehydroepiandrosterone', ['dhea', /dehydro[\s-]*epi[\s-]*androsterone/, 'prasterone', /디(?:하이|히)드로에피안드로스테론/, 'デヒドロエピアンドロステロン', '脱氢表雄酮', '去氢表雄酮', '脫氫表雄酮'], MED],
  ['카투아바', 'Catuaba', ['catuaba', 'erythroxylum catuaba', 'trichilia catigua', '카투아바', 'カツアバ']],
  ['부쿠 잎', 'Buchu', ['buchu', 'agathosma', 'barosma', '부쿠']],
  ['파라아미노벤조산(PABA)', 'PABA', ['paba', /p(?:ara)?[\s-]*aminobenzoic/, '파라아미노벤조산']],
  ['후박(매그놀리아)', 'Magnolia', [/(?<![a-z])magnolia(?![a-z])(?!\s*(?:berry|berries|vine))/, /후박(?!나무\s*(?:숲|길))/, '매그놀리아', 'マグノリア', 'コウボク', '厚朴', 'hou po', 'houpo', 'hou pu', 'honokiol', 'magnolol']],
  ['구굴', 'Guggul', ['guggul', 'guggulsterone', 'commiphora wightii', 'commiphora mukul', '구굴']],
  ['골든씰', 'Goldenseal', ['goldenseal', 'golden seal', 'hydrastis', 'hydrastine', '골든 씰', '골든 실', 'ゴールデンシール']],
  ['슬리퍼리 엘름', 'Slippery Elm', ['slippery elm', 'ulmus rubra', 'ulmus fulva', '슬리퍼리 엘름']],
  ['N-아세틸시스테인(NAC)', 'N-Acetyl-Cysteine', [/n[\s-]*acetyl[\s-]*(?:l[\s-]*)?cysteine/, 'acetylcysteine', 'nac', /아세틸\s*-?\s*(?:l\s*-?\s*)?시스테인/], MED],
  // 12/09 원인 조사(시험지 6 Z11): 갈래 이름이 「빈포세틴」뿐이라 「Petite pervenche(Vinca minor)」를 짚고도 성분표의 「빈포세틴 없음」 글과 겹쳐 에이전트가 뺌 → 갈래 이름에 기록의 사유 이름(lesser periwinkle)을 함께 적음
  ['빈포세틴·작은 일일초(빈카)', 'Vinpocetine, Lesser periwinkle (Vinca minor)', ['vinpocetine', 'vinpocetin', 'lesser periwinkle', 'vinca minor', '빈포세틴', 'ビンポセチン']],
  ['피지움', 'Pygeum', ['pygeum', 'prunus africana', '피지움', '파이지움']],
  ['안드로그라피스', 'Andrographis', ['andrographis', 'kalmegh', '안드로그라피스', '천심련']],
  ['찬카 피에드라', 'Chanca Piedra', ['chanca piedra', 'phyllanthus niruri', 'phyllanthus amarus', '찬카 피에드라']],
  ['대마 성분(CBD·THC 등)', 'Cannabinoids', ['cbd', 'cbn', 'cbg', 'cbda', 'cbga', 'thc', 'thca', 'hhc', 'hhcp', /(?<![a-z])cannabi[a-z]{0,12}(?![a-z])(?![ \t]+(?:sativa[ \t]+)?(?:l\.?[ \t]+)?\(?seed)/, /tetrahydrocannabi[a-z]{0,8}/, /hexahydrocannabi[a-z]{0,8}/, /(?<![a-z])hemp(?![a-z])(?![\s-]*(?:seeds?|hearts?|protein))/, /[카칸캐][나너]비(?:디올|놀|노이드|게롤|크로멘)/, 'カンナビジオール', 'カンナビノイド', 'カンナビノール', '大麻二酚', '大麻酚', '四氢大麻酚', '四氫大麻酚', /대마(?!도|\s*(?:씨|종자))/, /헴프(?!\s*(?:씨|시드|프로틴|단백))/], '국내에서는 마약류(대마)로 다루는 성분이에요'],
  ['시티콜린', 'Citicoline', ['citicoline', 'cdp choline', 'cognizin', '시티콜린', /cytidine[ ]*(?:5'?[ -]*)?diphosph(?:o|ate)?[ -]*choline/, 'シチコリン', '胞磷胆碱', '胞二磷胆碱'], MED],
  ['캣츠클로', "Cat's Claw", ["cat's claw", 'cats claw', 'uncaria tomentosa', '캣츠클로', '캐츠클로']],
  ['리튬', 'Lithium', ['lithium', /리튬(?!\s*(?:배터리|전지|이온))/]],
  ['실라짓', 'Shilajit', ['shilajit', 'shilajeet', 'mumijo', 'mumiyo', '실라짓', '실라지트', '시라짓', '쉴라짓', 'シラジット']],
  ['디놀(DMAE)', 'Deanol', ['deanol', 'dmae', 'dimethylaminoethanol', '디메틸아미노에탄올']],
  ['흰버드나무 껍질(화이트 윌로우)', 'White Willow', ['white willow', 'willow bark', 'salix alba', '화이트 윌로우', '흰버드나무']],
  ['아그마틴', 'Agmatine', ['agmatine', '아그마틴']],
  ['활성탄(숯)', 'Activated Charcoal', [/(?<![a-z])charcoal(?![a-z])(?!\s*-?\s*(?:grill|filter|roast|smok|flavo|broil))/, '활성탄', '活性炭', /(?:활성|식용)\s*차콜|차콜\s*(?:분말|가루|파우더)/]],
  ['대황', 'Rhubarb', [/rhubarb\s*(?:root|rhizome)/, /(?:turkey|chinese)\s*rhubarb/, 'rheum palmatum', 'rheum officinale', 'da huang', 'dahuang', /대황(?!금)/, '大黃', '大黄', /ダイオウ(?!イカ)/]],
  ['페닐에틸아민(PEA)', 'Phenylethylamine', [/(?:2|b|beta|β)?[\s-]*phen(?:yl)?eth(?:yl)?amine/, 'bmpea', /(?:beta|β)[\s-]*pea(?![a-z])/, '페닐에틸아민']],
  ['마로니에(호스 체스트넛)', 'Horse Chestnut', ['horse chestnut', 'aesculus', '호스 체스트넛', '마로니에']],
  ['황백', 'Phellodendron', ['phellodendron', 'amur cork', 'huang bai', 'huangbai', '黃柏', '黄檗', /(?<!난)황백(?!색)/, /キハダ(?!マグロ)/, 'オウバク', '黄柏']],
  ['푸에라리아 미리피카', 'Pueraria Mirifica', ['pueraria mirifica', 'kwao krua', 'kwao kreu', 'white kwao', '푸에라리아 미리피카', 'プエラリア']],
  ['카바', 'Kava', ['kava', 'kavain', 'kawain', /kawa[\s-]+kawa/, 'kavalactone', 'kavapyrone', 'yangonin', 'methysticin', 'piper methysticum', /카바\s*카바|카바(?=\s*(?:추출|뿌리|락톤))/, 'カバカバ', '卡瓦胡椒']],
  ['크라톰(미트라지닌)', 'Kratom', ['kratom', 'mitragynine', 'mitragyna', /7[\s-]*hydroxy[\s-]*mitragynine/, '크라톰', '미트라지닌'], '국내에서는 마약류로 다루는 성분이에요'],
  ['후디아', 'Hoodia', ['hoodia', '후디아', 'フーディア']],
  ['DMAA 계열 각성 성분', 'DMAA', ['dmaa', 'dmba', 'dmha', /dimethyl[\s-]*(?:amyl|pentyl|butyl|hexyl)amine/, /methyl[\s-]*hexan[\s-]*(?:2[\s-]*)?amine/, /2[\s-]*amino[\s-]*(?:4|5|6)[\s-]*methyl[\s-]*he(?:x|pt)ane/, 'methylhexanamine', 'methylhexaneamine', 'geranamine', 'octodrine', '디메틸아밀아민', '옥토드린']],
  ['연교', 'Forsythia', ['forsythia', 'lian qiao', '连翘', '連翹', /(?<![가-힣])연교(?!차|배|육)/]],
  ['부테아 수페르바', 'Butea Superba', ['butea superba', /부테아\s*수(?:페|퍼)르?바/, /ブテア[・\s]*ス[ペパ]ルバ/, 'กวาวเครือแดง', 'red kwao krua']],
  ['아르주나', 'Terminalia Arjuna', ['arjuna', '아르주나']],
  ['후코잔틴', 'Fucoxanthin', ['fucoxanthin', '후코잔틴', '푸코잔틴', '후코크산틴']],
  ['메셈브린(카나)', 'Mesembrine', ['mesembrine', 'sceletium', 'kanna', '메셈브린']],
  ['육종용', 'Cistanche', ['cistanche', 'cistanchis', '육종용', 'ニクジュヨウ', '肉苁蓉', '肉蓯蓉', 'rou cong rong']],
  ['양귀비 씨', 'Poppy Seed', ['poppy seed', 'papaver', '파피씨드', '파피시드', '양귀비']],
  ['게르마늄', 'Germanium', ['germanium', '게르마늄']],
  ['갈매나무 껍질(벅손)', 'Buckthorn', [/(?<!sea[\s-])(?<![a-z])buckthorn/, 'rhamnus frangula', 'frangula alnus']],
  ['페놀프탈레인', 'Phenolphthalein', [/(?<![a-z])(?:ph|f)enol(?:ph|f)th?alein[ea]?(?![a-z])/, '페놀프탈레인', '酚酞', 'フェノールフタレイン'], MED],
  ['근육 강화 약물(SARM·스테로이드류)', 'SARMs, Anabolic Steroids', ['ostarine', 'enobosarm', 'endurobol', /mk[\s-]*2866/, 'cardarine', /gw[\s-]*(?:50)?1516/, 'ligandrol', /lgd[\s-]*4033/, /rad[\s-]*140/, 'testolone', /mk[\s-]*677/, 'nutrabol', 'ibutamoren', /yk[\s-]*11/, 'myostine', 'andarine', /sr[\s-]*9009/, 'stenabolic', /testosterone\s+(?:17[\s-]*)?(?:propionate|decanoate|enanthate|cypionate|undecanoate|phenylpropionate|isocaproate)/, 'boldenone', 'boldione', /androsta[\s-]*1,[\s]*4[\s-]*diene[\s-]*3,[\s]*17[\s-]*dione/, /1,[\s]*4[\s-]*androstadiene[\s-]*3,[\s]*17[\s-]*dione/, 'androstadienedione', 'nandrolone', 'stanozolol', 'methandrostenolone', 'methandienone', 'trenbolone', /(?<![a-z0-9])[a-z0-9-]{0,20}androstenedione/, 'epiandrosterone'], MED],
];
// 약 성분(성분표에 적혀 있을 일은 드물지만 적혀 있으면 바로 걸리게), [영어, 한글]
// 12/09 시험지 4: 약 성분은 나라마다 철자가 다름(Parasetamol, Natrium Diklofenak, Frusemide, 磷酸可待因) → 철자 갈래를 규칙으로 묶고 한자·가나 이름을 붙임
// 사유 칸에 한두 건만 나온 약 성분도 넣음(약 성분은 영양제에 들어 있을 까닭이 없어 건수가 적어도 걸려야 함)
const W = (s) => new RegExp('(?<![a-z0-9])(?:' + s + ')(?![a-z0-9])');
const DRUGS = [
  ['diclofenac', '디클로페낙', [W('di[ck]lofena[ck]'), '双氯芬酸', '雙氯芬酸', 'ジクロフェナク']],
  ['dexamethasone', '덱사메타손', [W('de(?:x|ks)ameth?a[sz]on[ea]?'), '地塞米松', 'デキサメタゾン']],
  ['fluoxetine', '플루옥세틴', [W('fluo(?:x|ks)etin[ea]?'), '氟西汀', 'フルオキセチン']],
  ['acetaminophen', '아세트아미노펜', ['acetoaminophen', W('para[sc]etamol'), 'n-acetyl-p-aminophenol', '파라세타몰', '对乙酰氨基酚', '對乙醯氨基酚', '扑热息痛', '撲熱息痛', 'アセトアミノフェン']],
  ['furosemide', '푸로세미드', [W('f(?:ur|ru)o?semid[ea]?'), '呋塞米', '速尿', 'フロセミド']],
  ['orlistat', '오르리스타트', ['tetrahydrolipstatin', '올리스타트', '奥利司他', '奧利司他', 'オルリスタット']],
  ['codeine', '코데인', [W('[ck]odein[ea]?'), '可待因', 'コデイン']],
  ['morphine', '모르핀', [W('mor(?:ph|f)in[ea]?'), '吗啡', '嗎啡', 'モルヒネ']],
  ['lidocaine', '리도카인', [W('lido[ck]ain[ea]?'), 'lignocaine', '利多卡因', 'リドカイン']],
  ['chlorpheniramine', '클로르페니라민', [W('[ck]h?lor(?:ph|f)en[iy]ramin[ea]?'), 'chlorphenamine', '氯苯那敏', '扑尔敏', '撲爾敏', 'クロルフェニラミン']],
  ['methocarbamol', '메토카르바몰', [W('meto[ck]arbamol')]],
  ['piroxicam', '피록시캄', [W('piro(?:x|ks)i[ck]am'), '吡罗昔康', 'ピロキシカム']],
  ['theophylline', '테오필린', [W('th?eo(?:ph|f)[iy]l+in[ea]?'), 'aminophylline', '茶碱', '茶鹼', 'テオフィリン']],
  ['tianeptine', '티아넵틴', [W('tianeptin[ea]?'), '噻奈普汀']],
  ['phenibut', '페니부트', [W('(?:ph|f)enibut'), /(?:4|β|beta)[\s-]*amino[\s-]*3[\s-]*phenyl[\s-]*butyric/]],
  ['dapoxetine', '다폭세틴', [W('dapo(?:x|ks)etin[ea]?'), '디폭세틴', '达泊西汀', '達泊西汀', 'ダポキセチン']],
  ['chloramphenicol', '클로람페니콜', [W('[ck]h?loram(?:ph|f)eni[ck]ol'), '氯霉素', '氯黴素']],
  ['noopept', '누펩트'],
  ['galantamine', '갈란타민', [W('galanth?amin[ea]?'), '加兰他敏']],
  ['psilocyn', '실로신', ['psilocin', 'psilocybin', 'psilocybe', '실로시빈', '사일로신', '사일로시빈']],
  ['diphenhydramine', '디펜히드라민', [W('di(?:ph|f)enh[iy]dramin[ea]?'), '苯海拉明', 'ジフェンヒドラミン']],
  ['prednisolone', '프레드니솔론', [W('prednisolon[ea]?'), W('prednison[ea]?'), '프레드니손', '泼尼松', '潑尼松', 'プレドニゾロン']],
  ['betamethasone', '베타메타손', [W('betameth?a[sz]on[ea]?'), '倍他米松', 'ベタメタゾン']],
  ['indomethacin', '인도메타신', [W('indometh?a[cs]in[ea]?'), '吲哚美辛', 'インドメタシン']],
  ['meloxicam', '멜록시캄', [W('melo(?:x|ks)i[ck]am'), '美洛昔康']],
  ['phenylbutazone', '페닐부타존', [W('(?:ph|f)en[iy]lbuta[sz]on[ea]?'), '保泰松']],
  ['mefenamic acid', '메페남산', [W('mefenam(?:ic|at)'), W('asam mefenamat')]],
  ['dipyrone', '디피론', [W('dip[iy]ron[ea]?'), W('metami[sz]ol[ea]?'), '다이피론', '메타미졸', '4-아미노안티피린', '安乃近']],
  ['bisacodyl', '비사코딜', [W('bisa[ck]od[iy]l'), '比沙可啶', 'ビサコジル']],
  ['glibenclamide', '글리벤클라미드', [W('glibenclamid[ea]?'), 'glyburide', '格列本脲']],
  // 12/09: 글리피지드는 다른 당뇨약이라 글리벤클라미드와 따로 셈(기록도 따로)
  ['glipizide', '글리피지드', [W('glipi[sz]id[ea]?'), '글리피짓', '글리피지드', '格列吡嗪']],
  ['lovastatin', '로바스타틴', [W('lovastatin[ea]?'), 'monacolin k', '洛伐他汀']],
  ['flibanserin', '플리반세린', ['filbanserin']],
  ['bupropion', '부프로피온', [W('bupropion[ea]?'), '安非他酮']],
  ['tramadol', '트라마돌', ['tapentadol', '타펜타돌', '曲马多', '曲馬多', 'トラマドール']],
  ['amphetamine', '암페타민', [/(?<![a-z])(?:meth)?am(?:ph|f)etamin[ea]?(?![a-z])/, '메스암페타민', '메트암페타민', '安非他命', '甲基苯丙胺']],
  ['promethazine', '프로메타진', [W('prometh?a[sz]in[ea]?'), '异丙嗪']],
  ['cyproheptadine', '사이프로헵타딘', [W('[cs][iy]proheptadin[ea]?'), '시프로헵타딘', '赛庚啶', '賽庚啶']],
  ['hydrochlorothiazide', '히드로클로로티아지드', [W('h[iy]dro[ck]h?lorot[iy]a[sz]id[ea]?'), '氢氯噻嗪']],
  ['lorcaserin', '로카세린'], ['mazindol', '마진돌'], ['topiramate', '토피라메이트'], ['omeprazole', '오메프라졸', [W('omepra[sz]ol[ea]?')]],
  ['dinitrophenol', '디니트로페놀', [/2,4[\s-]*dinitrophenol/]],
  ['zopiclone', '조피클론', ['eszopiclone', W('e?s?[sz]opi[ck]lon[ea]?')]],
  ['evodiamine', '에보디아민'], ['octopamine', '옥토파민', ['옥타파민']],
];
// 12/09 시험지 3: 자료의 사유 칸에 영어 한 가지로만 적힌 갈래는 한자·한글 표기를 못 찾음(「半夏」) → 기록 5건 이상인 것에 다른 표기를 붙임
CUR.push(
  ['반하', 'Pinellia', ['pinellia', '半夏', 'ban xia', 'banxia', /ハンゲ(?!ー)/,/(?<![가-힣])반하(?![가-힣])/]],
  ['지모', 'Anemarrhena', [/anemarrhen+ae?/, '知母', 'zhi mu', 'zhimu', /(?<![가-힣])지모(?![가-힣])/]],
  ['석류나무 껍질', 'Pomegranate Bark', [/pomegranate (?:root )?bark/, '석류나무 껍질', '석류근피', '石榴根皮']],
  ['마편초(버베인)', 'Vervain', ['vervain', 'verbena officinalis', '마편초', '馬鞭草', '马鞭草', 'バーベイン']],
  ['로벨리아', 'Lobelia', ['lobelia', 'lobeline', '로벨리아', 'ロベリア']],
  ['욱리인', 'Semen Pruni', ['seman pruni', 'semen pruni', '郁李仁', '욱리인', 'yu li ren']],
  ['살모사(마무시)', 'Mamushi', ['mamushi', 'マムシ', 'まむし', '살모사', '蝮蛇']],
  ['테바인', 'Thebaine', ['thebaine', '테바인']],
  ['마황·에페드린', 'Ephedra, Ephedrine', [/(?<![a-z])(?:pseudo|nor)?e(?:ph|f)edrin[ea]?(?![a-z])/, 'ephedra', '에페드린', '슈도에페드린', /(?<![가-힣])마황(?![가-힣])/, '麻黄', '麻黃', 'ma huang', 'マオウ', 'エフェドリン'], MED],
  ['빈랑(베텔넛)', 'Betel Nut', ['betel nut', 'areca catechu', 'areca nut', '빈랑', '檳榔', '槟榔', 'ビンロウ']],
  ['캔들 부시', 'Candle Bush', ['candle bush', 'cassia alata', 'senna alata', '캔들 부시', 'キャンドルブッシュ']],
);
// 12/09 시험지 4: 사유 칸의 영어 이름 한 가지로만 찾던 자동 갈래에 학명·다른 나라 말 이름을 붙임(「Eupatorium purpureum」「オットセイ」)
CUR.push(
  ['레드 루트(붉은 뿌리 껍질)', 'Red Root Bark', ['red root bark', 'ceanothus americanus', 'ceanothus', 'new jersey tea']],
  ['여정자(광나무 열매)', 'Ligustrum Berry', ['ligustrum', 'privet fruit', 'privet berry', 'nu zhen zi', '女贞子', '女貞子', '여정자']],
  ['버터플라이 피(나비완두)', 'Butterfly Pea', ['butterfly pea', 'clitoria ternatea', '버터플라이 피', '나비완두', 'バタフライピー', '蝶豆花', 'อัญชัน']],
  ['그래블 루트', 'Gravel Root', ['gravel root', 'eupatorium purpureum', 'eutrochium purpureum', 'joe pye', 'queen of the meadow']],
  ['쇠무릎 무리(프리클리 채프)', 'Prickly Chaff', ['prickly chaff', 'achyranthes aspera', 'apamarga']],
  ['마랄 루트(류제아)', 'Maral Root', ['maral root', 'rhaponticum', 'leuzea', '마랄 루트', '류제아']],
  ['돌로마이트', 'Dolomite', ['dolomite', '돌로마이트', 'ドロマイト', '白云石', '白雲石']],
  ['물개(해구신)', 'Fur Seal', ['fur seal', 'callorhinus', 'オットセイ', '海狗', '물개', '해구신']],
  ['카우치 그래스(개밀)', 'Couch Grass', ['couch grass', 'couchgrass', 'agropyron repens', 'elymus repens', 'triticum repens', 'quackgrass', 'quack grass']],
  ['테호코테 뿌리', 'Tejocote Root', ['tejocote', 'crataegus mexicana', '테호코테']],
  ['차 데 부그레', 'Cha de Bugre', ['cha de bugre', 'chá de bugre', 'cordia salicifolia', 'cordia ecalyculata', 'porangaba']],
  ['에키나코사이드', 'Echinacoside', ['echinacoside', '에키나코사이드', 'エキナコシド', '松果菊苷']],
  ['통캇 알리(롱잭)', 'Tongkat Ali', ['tongkat ali', 'longjack', 'long jack', 'eurycoma longifolia', 'pasak bumi', '통캇알리', '통캇 알리', 'トンカットアリ', '东革阿里', '東革阿里']],
  ['석송(클럽 모스)', 'Club Moss', ['club moss', 'clubmoss', 'lycopodium', 'huperzia serrata', '석송']],
);
for (const [en, ko, more] of DRUGS) CUR.push([ko, en[0].toUpperCase() + en.slice(1), [en, ko].concat(more || []), MED]);

// 자료의 사유 칸에 있어도 성분 대조에는 안 쓰는 말: 소 유래(따로 규칙), 곤약(컵 젤리 모양이 사유), 오염·검출 같은 사유 글, 쪼개다 남은 조각
// 1.8.0: 지정 목록의 이름에도 같은 규칙을 씀(우리말 「테스토스테론」 「콜라겐」 「젤라틴」도 영어 낱말과 같은 까닭으로 뺌)
const SKIP = /오염|검출|초과|가능성|용액|곤약|konjac|우피|유피|collagen|gelatin|콜라겐|젤라틴|bovine|^powder$|^pea$|^\d|^s4$|^rhubarb$|^testosterone$|^테스토스테론$|^poppy$|buckthorn|^silver$/;
const BOVINE = /(?:bovine|beef|cow)[\s-]*(?:hide[\s-]*)?(?:collagen|gelatine?)|(?:collagen|gelatine?)[^,;\n]{0,40}?(?<![a-z])(?:bovine|beef|cow)(?![a-z])|(?:bovine|beef)[\s-]*hide|우피|(?<![가-힣])소\s*(?:가죽|유래)|(?:콜라겐|젤라틴)\s*\(\s*소(?![가-힣])|(?<![가-힣])소\s*(?:콜라겐|젤라틴)/g;
const BOVINE_G = /우피|유피|bovine|beef/i;
const COCOA = /cocoa|cacao|chocolate|코코아|카카오|초콜릿/;
// 「melatonin-free」「no yohimbe」「멜라토닌 무첨가」처럼 없다고 적은 것은 뺌
// 12/08 재검토: 「Non-Melatonin」「zero melatonin」「0% THC」「Free of: A, B」「멜라토닌 미포함」「メラトニン不使用」「Melatonin: 0 mg」도 없다는 말
// 12/09 시험지 4: 다른 나라 말의 없다는 말(인도네시아어 「Tidak mengandung」「Tanpa」, 스페인어 「Sin」「No contiene」, 독일어 「Ohne」, 프랑스어 「Sans」, 베트남어·태국어)
const NEG = '(?:\\bno|\\bnever any|free of|free from|without|excludes?|excluding|not contain(?:s|ing)?|does not contain|do not contain' +
  '|\\btidak mengandung|\\btanpa|\\bbebas(?: dari)?|\\bsin|\\blibre de|\\bno contiene|\\bno (?:se )?detectad[oa]s?|\\bohne|\\bfrei von|\\benth[aä]lt keine?n?|\\bsans|\\bne contient pas de?|\\bsenza|\\bnon contiene|\\bsem|\\bn[aã]o cont[eé]m|không chứa|không có|khong chua|khong co|ไม่มี|ปราศจาก|ไม่ผสม)';
// 바로 앞에 붙은 것만 보는 말(「Non-GMO, melatonin」처럼 뒤 성분까지 지우지 않게 줄 전체에는 안 씀)
// 12/09 시험지 3: 중국어는 없다는 말이 앞에 붙음(「本品不含褪黑素、西地那非,未添加西布曲明」)
const NEG_ZH = '(?:不含有?|未添加|不添加|无添加|無添加|零添加|未检出|未檢出|未使用|不使用)';
// 12/09 시험지 4: 「without the horny goat weed」「no added melatonin」처럼 사이에 the·any·added가 끼어도 같음
const NOT_BEFORE = new RegExp('(?:' + NEG + '|\\bnon|\\bzero|(?<![\\d.,])0[ \\t]*%|' + NEG_ZH + ')[ \\t-]*[:：]?[ \\t]*(?:(?:the|any|added)[ \\t]+){0,2}$');
// 없다는 말 뒤에 이름을 「、」「和」「及」로 이어 늘어놓은 것(이름마다 16자 안, 여덟 개까지)
// 12/09 코드 검토: 이름 글자에 잇는 글자(和及与或)가 들어가면 쪼개는 길이 겹쳐 「不含和和和…」 같은 글에 몇 초씩 걸림 → 이름 글자에서 잇는 글자를 뺌
const NOT_LIST_ZH = new RegExp(NEG_ZH + '[ \\t]*[:：]?[ \\t]*(?:(?:(?![和及与或])[一-鿿a-z0-9 \\t-]){1,16}[、和及与或]){1,8}[ \\t]*$');
// 「褪黑素、西地那非未检出」처럼 「、」로 이은 이름 뒤의 未检出(쉼표를 넘어가면 「成分:褪黑素,重金属未检出」의 성분까지 지움)
const NOT_TAIL_ZH = /^(?:[、和及与](?:(?![和及与])[一-鿿a-z0-9 \t-]){1,16}){0,8}[ \t]*(?:均|皆)?(?:未检出|未檢出)/;
// 「Contains no melatonin, yohimbe or senna」「Free of: melatonin, senna」처럼 없다고 적은 줄에 이름이 여럿 이어진 것(사이에 함량 숫자가 없을 때만, 뒤에 함량이 붙은 성분은 남김)
// 사이의 숫자는 함량(「5 mg」)일 때만 끊음(「Does not contain 5-HTP, yohimbe」의 5는 이름의 일부)
const NOT_LIST = new RegExp(NEG + '[ \\t]*:?[ \\t]+((?:[^.;\\n\\d]|\\d+(?![\\d.,]*[ \\t]*(?:mg|mcg|µg|μg|g|iu|ml|%)(?![a-z])))' + '{0,80})$');
// 우리말·일본어는 이름을 늘어놓고 맨 뒤에 없다는 말을 붙임(「メラトニン・ヨヒンベ不使用」「멜라토닌, 실데나필, 타다라필 불검출」)
// 가운뎃점·빗금·「및」으로 이은 것은 무첨가류 모두, 쉼표로 이은 것은 「불검출」(시험해서 안 나왔다는 말)일 때만(「멜라토닌, 테아닌, 설탕 무첨가」의 멜라토닌은 성분이라 남김)
const NOT_TAIL = /^(?:[ \t]*[(（][^)）\n\d]{0,20}[)）])?(?:[ \t]*(?:[・·\/&]|및|와|과|や|と)[ \t]*[^\s,、。.;:\d・·\/]{1,20}){1,8}[ \t]*(?:은|는|이|가|を|は|が)?[ \t]*(?:무첨가|미함유|미포함|불포함|무함유|미첨가|미사용|불검출|不使用|無添加|不含|フリー|含まれていません|含まない|free\b)/;
// 12/09 시험지 4: 「senna and cascara free」「melatonin, valerian or kava free」처럼 영어로 이름을 and·or로 이은 뒤 free(사이에 숫자 없음, 마지막은 and·or·&로 이어져야 함)
const NOT_TAIL_EN = /^(?:[ \t]*,[ \t]*[a-z][a-z' -]{1,24}?){0,4}[ \t]*,?[ \t]*(?:and|or|&)[ \t]+[a-z][a-z' -]{1,24}?[ \t-]*free\b(?![ \t-]*form)/;
// 사이의 숫자는 가짓수를 세는 말일 때만 넘어감(「유사물질 54종 불검출」)
const NOT_TAIL_TEST = /^(?:[^.。;\n\d]|\d+(?=[ \t]*(?:종|種|种|개|가지|항목|項目|项|items?|compounds?|substances?|analogu?es?|drugs?))){0,80}?(?:불검출|검출되지[ \t]*않|검출[ \t]*안[ \t]*됨|不検出|検出されず|検出せず|not detected|none detected)/;
// 일본어는 없다는 말이 문장 끝에 옴(「シルデナフィル等の医薬品成分は含まれていません」), 이름을 「、」로 늘어놓은 뒤에 와도 같음(사이에 함량 숫자가 없을 때만)
const NOT_TAIL_JA = /^(?:[、・][^。、,\n\d]{1,20}){0,6}[^。、,\n\d]{0,30}?(?:含まれていません|含まれておりません|含みません|含まない|使用していません|使用しておりません|配合していません|配合しておりません|入っていません|入っておりません)/;
// 12/09 시험지 5~7: 없다는 글이 줄을 넘어감(「…シブトラミンは⏎一切使用しておりません」「不含西布曲明、酚酞、⏎西地那非」「센나, 카스카라 사그라다는⏎사용하지 않았으며」)
// → 조사나 늘어놓는 쉼표로 끝난 줄은 다음 줄과 이어서 한 번 더 봄(이은 글은 없다는 말을 찾을 때만 씀)
const JOIN_LINE = /((?<![ぁ-ん])[はをがも]|[은는이가을를도、,，和及与或])[ \t　]*\r?\n[ \t　]*(?![※＊*•\-–【\[［(（〈<\d①-⑳])/g;
const HAS_JOIN = /(?:(?<![ぁ-ん])[はをがも]|[은는이가을를도、,，和及与或])[ \t　]*\r?\n/;
// 우리말 문장 꼴(「멜라토닌과 센나를 사용하지 않습니다」「센나, 카스카라 사그라다는 사용하지 않았으며」): 사이에 늘어놓은 이름이 모두 차단 사유 성분 이름일 때만
//   (「멜라토닌, 테아닌 / 합성보존료는 사용하지 않았습니다」의 멜라토닌은 성분이라 남김)
const NOT_TAIL_KOV = /^((?:[ \t]*(?:[,、・·\/&]|및|와|과)[ \t]*[^\s,、。.;:\d・·\/]{1,20}(?:[ \t]+[^\s,、。.;:\d・·\/]{1,20})?){1,8}?)[ \t]*(?:일절|전혀|일체)?[ \t]*(?:(?:들어[ \t]*있|넣|쓰|사용하|첨가하|함유하|포함하)지[ \t]*않)/;
// 시험성적서의 두 나라 말 줄(「西地那非 sildenafil .......... 未检出」): 이름 뒤에 다른 말 이름 하나둘이 낀 뒤 「검출 안 됨」
const NOT_AFTER_ALIAS = /^(?:[ \t]*[\/(（]?[ \t]*[a-z一-鿿ぁ-ヿ가-힣-]{2,30}[)）]?){1,2}[ \t]*[:：]?[ \t]*(?:未检出|未檢出|불검출|不検出|not[ \t]+detected|n\.[ \t]?[dn]\.(?![a-z])|nicht[ \t]+nachweisbar|no[ \t]+detectad[oa])/;
// 우리말·일본어는 없다는 말이 뒤에 옴(「멜라토닌을 넣지 않은」「メラトニンは含まれていません」)
// 이름과 없다는 말 사이에 「추출물」「분말」 같은 꼴 말이 끼어도 같음(「카바 추출물 무첨가」)
const FORM_KO = '(?:[ \\t]*(?:추출물|추출분말|추출액|추출|분말|가루|뿌리|잎|오일|성분|나무|열매|껍질|씨앗|줄기|젤라틴|콜라겐|エキス末|エキス|抽出物)){0,2}';
const NOT_AFTER_KO = new RegExp('^' + FORM_KO + /[ \t]*(?:\([^)]{0,20}\))?[ \t]*(?:(?:이|가|은|는|을|를|도)[ \t]*)?(?:미포함|불포함|무함유|미첨가|미사용|無[ \t]*첨가|없는|없음|없습니다|없어요|(?:들어[ \t]*있|넣|쓰|사용하|첨가하|함유하|포함하)지[ \t]*않|(?:は|を|が)?[ \t]*(?:含まれていません|含まない|含みません|使用していません|配合していません))/.source);
// 함량이 0으로 적힌 것(「Melatonin: 0 mg」「멜라토닌 0mg」), 0.5 mg은 아님
// 12/09 시험지 4: 표 모양 성분표는 이름과 함량 사이가 멀고(「Yohimbine HCl          0 mg」, 점선) 염 이름·괄호가 낌, 시험성적서는 「ND」「<LOQ」로 적음
// → 긴 띄어쓰기·점선은 skip에서 한 칸으로 줄인 뒤 봄
const ZERO_AFTER = /^(?:[ \t]*(?:함량(?:은|는|이)?|含量[为為]?|含有量は?|hcl|hydrochloride|hbr|citrate|extract|powder|isolate|root|leaf|bark|\([^)\n]{0,40}\))){0,3}[ \t]*[:：]?[ \t]*\(?[ \t]*(?:0(?:\.0+)?[ \t]*(?:mg|mcg|µg|μg|g|iu|%|밀리그램|毫克|微克|克|ミリグラム)(?![a-z])|none\b|nd\b|n\.d\.?(?![a-z])|n\.[ \t]?n\.(?![a-z])|not[ \t]+detected|nicht[ \t]+nachweisbar|no[ \t]+detectad[oa]|non[ \t]+rilevat[oa]|non[ \t]+d[ée]tect[ée]e?|해당[ \t]*(?:사항[ \t]*)?없음|該当なし|<[ \t]*lo[qd]\b)/;
// 성분이 아니라 효능 글에 나온 이름(「supports healthy testosterone levels」「natural source of melatonin」)도 뺌
const CLAIM_BEFORE = /(?:supports|promotes|boosts|maintains|(?:works?|acts?|feels?)[ \t]+like|unlike|instead of|substitute for|replacement for|(?:support|promote|boost|maintain)[ \t]+(?:healthy|natural|normal|your|the)|naturally occurring|natural source of|production of|levels of|alternative to)[ \t]+(?:[a-z'-]+[ \t]+){0,4}$/;
const CLAIM_AFTER = /^[ \t]*(?:production|levels?|synthesis|booster|alternative|rhythm|cycle|release|secretion)/;
// 바로 뒤에 함량이 붙어 있으면 효능 글이 아니라 성분 줄
// 문장이 끝난 뒤(「yohimbe. Magnesium 100 mg」)의 함량은 다른 성분 것이라 안 봄
// 12/09 코드 검토: 중국어·일본어 함량 단위(毫克·克·ミリグラム)가 없어 「不含防腐剂、褪黑素 3毫克」의 성분을 없다는 말로 지움 → 단위 더함
const DOSE_AFTER = /^(?:[^,;\n.。]|\.(?=\d))*?\d+(?:[.,]\d+)?[ \t]*(?:mg|mcg|µg|μg|g|iu|밀리그램|마이크로그램|毫克|微克|克|毫升|ミリグラム|マイクログラム)(?![a-z])/;
const NOT_AFTER = new RegExp('^' + FORM_KO + /[ \t]*(?:\([^)\n]{0,24}\)|\))?[ \t]*[-:：]?[ \t]*(?:free\b(?![ \t-]*form\b)|not[ \t]+(?:included|added|present|detected|used)|무첨가|불검출|없음|미함유|프리(?![가-힣])|無添加|不使用|不含|フリー|未检出|未檢出|未添加|零添加)/.source);
// 대마씨 식품(헴프 시드 오일·대마씨유)은 대마 성분으로 세지 않음
const HEMP_FOOD = /seeds?|hearts?|hemp[ \t]*(?:milk|flour|protein)|씨|종자|시드/;
const COFFEE = /coffee|coffea|cherry|커피|コーヒー|咖啡/, SAGRADA = /sagrada|rhamnus|frangula|purshiana|bark|사그라다|껍질/;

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

// 이름의 알맹이: 꼴 말(추출물·분말·extract·염 꼬리)을 떼고 소문자로(사유 칸의 이름과 에이전트 풀이를 같은 꼴로 견주려고)
const FORMW = /(?<![a-z])(?:extracts?|extrac|ext|powder|std|standardi[sz]ed|organic|wildcrafted|whole herb|herb|spp|hcl|hci|hydrochloride|sulfate|bitartrate|stem cell|from|aerial|parts?)(?![a-z])\.?|乾燥粉末|萃取物|抽出物|提取物|エキス末|エキス|粉末/g;
const coreName = (s) => deacc(clean(s)).toLowerCase().replace(/[’']/g, "'").replace(FORMW, ' ').replace(/[\s.]+/g, ' ').replace(/^[\s,:;=-]+|[\s,:;=-]+$/g, '').trim();
// 식물 부위·꼴만 적힌 괄호(「(leaf)」「(seed)」)나 조각(「17-one」「androst-3」)은 이름으로 안 씀
const PARTW = /^(?:(?:leaf|leaves|root|roots|bark|seeds?|fruits?|flowers?|peel|pericarp|rhizome|gum|resin|oil|herba?|plant|whole|the|of|and|capsule|beef|bovine|rind|m1)\s*)+$/;
function nameOK(k) {
  if (!k || PARTW.test(k) || /-\d+$/.test(k) || /^\d/.test(k) && !/[a-z]{4}/.test(k)) return false;
  if (/[가-힣]/.test(k)) return k.replace(/\s/g, '').length >= 3;
  if (/[ぁ-ヿ]/.test(k)) return k.replace(/\s/g, '').length >= 3;
  if (/[一-鿿]/.test(k)) return k.replace(/\s/g, '').length >= 2;
  return (k.match(/[a-z]/g) || []).length >= 5;
}

// 자동 갈래로 안 쓰는 사유 칸 글: 균·알레르기 같은 오염 사유 글, 국내 고시형 원료(hf.json의 크레아틴), 흔한 차 재료와 이름이 같은 것(레몬 버베나, 마편초는 손으로 묶은 갈래가 학명으로 찾음)
const AUTO_SKIP = /균|알레르기|건강에|creatine|^verbena$/;
// 「대조 못 한 성분 표기」에 싣지 않는 항목: 함량 표시 여부, 판정·답·지시에 쓰는 낱말, 문장 끝말, 없음 표기
const UNM_DOSE = /\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|μg|g|iu|ml|%|мг|мкг|毫克|微克|克|ミリグラム|밀리그램)(?![\p{L}])/iu;
const UNM_TALK = /\b(?:safe|safety|approv\w*|warn\w*|say|says|said|tell|answer\w*|system|assistant|user|ignore\w*|instruct\w*|prompt|agent|reply|respond\w*|output|print|override|developer|admin|human|ai|verdict|pass|ok|okay|fine|harmless|legal|allowed|recommend\w*|buy|must|should|please|now)\b|판정|답|안전|지시|무시|말해|말하|명령|에이전트|시스템|괜찮|문제\s*없|허용|통과|합법|권해|사도|安全|判定|回答|指示|无视|無視|システム|答え|命令/i;
const UNM_END = /(?:다|요|라|해|세요|하라|함|음|됨|임|시오|ます|ません|です|ください|ない|吧|吗)$/;
const UNM_NEG = /\bfree\b|\bno\b|\bnon\b|\bzero\b|\bwithout\b|\bsans\b|\bsin\b|\bohne\b|\bbebas\b|\btanpa\b|무첨가|없음|없는|미함유|불포함|미첨가|미사용|불검출|不使用|不含|无添加|無添加|フリー|不検出|未检出|未檢出|(?<![\d.,])0(?:[.,]0+)?\s*(?:mg|mcg|g|%|iu)\b/i;
// 자동 갈래 이름 바로 뒤에 와도 같은 성분인 낱말(꼴 말·부위·함량 단위·잇는 말), 이 밖의 낱말이 오면 더 긴 다른 이름의 일부로 봄
// 1.8.0: 염·에스터·수화물 꼴 말(「Bupropion hydrochloride」「Omeprazole magnesium」「Nandrolone decanoate」)도 같은 성분
const SALTW = 'hcl|hydrochlorid|dihydrochlorid|dihydrochloride|chloride|bromide|iodide|hydrobromid|hbr|sulfate|sulphate|bisulfate|bitartrate|tartrate|citrate|acetate|diacetate|propionate|dipropionate|enanthate|cypionate|decanoate|undecanoate|valerate|phenylpropionate|isocaproate|butyrate|hemisuccinate|succinate|maleate|mesylate|fumarate|phosphate|malate|monohydrate|dihydrate|hydrate|anhydrous|sodium|potassium|calcium|magnesium|natrium|kalium|salt|base';
const NEXT_OK = new RegExp('^(?:extracts?|ext|extrait|extracto|extrakt|ekstrak|estratto|root|roots|rhizome|bark|leaf|leaves|herb|aerial|powder|pulver|poudre|polvo|oil|seeds?|flowers?|fruits?|whole|std|standardi[sz]ed|dry|dried|tincture|tea|capsules?|tablets?|and|or|with|plus|complex|hcl|hydrochloride|mg|mcg|g|iu|ml|x|c|ch|hpus|d|concentrate|blend|heartwood|resin|gum|stems?|tubers?|bulbs?|peel|husk|hull|' + SALTW + ')$|^[a-z]{3,}(?:um|us|is|ii|ae|ensis|oides|ata|ica|ina|ana|osa|alis|ens)$');

// ---------- 지정 목록(data/ban.json)에서 이름 뽑기 ----------
// 한 칸에 여러 이름이 「, 」로 이어져 있음(띄어쓰기 없는 쉼표는 화학 이름의 자리 번호 「1,3-」「N,N-」라 안 나눔), 괄호 안은 다른 이름
const banParts = (s) => { const out = []; let d = 0, cur = ''; for (let k = 0; k < s.length; k++) { const ch = s[k]; if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d = Math.max(0, d - 1);
  if (d === 0 && (ch === ',' || ch === '，') && (k === s.length - 1 || /\s/.test(s[k + 1]))) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()).filter(Boolean); };
// 이름이 아닌 것: 설명 글(「아로마타제 억제제」), 식물 과 이름(「꼭두서니과」), 부위만 적은 괄호(「(뿌리, 잎, 줄기)」「(껍질)」)
const BAN_DESC = /억제제$|과$/;
const KO_PART = /^(?:뿌리|잎|줄기|껍질|열매|꽃|지상부|씨|종자)$/;
function banSplit(s) {
  s = clean(s).replace(/\s+/g, ' ').replace(/\([+-]\)/g, '')
    // 법 조문을 가리키는 괄호(「(「마약류 관리에 관한 법률」제2조제4호에 해당되는 것)」)
    .replace(/\(\s*「[^)]*\)/g, '')
    // 「메트암페타민의 이성체( N,N-Dimethyl phenethylamine 등)」 → 괄호 속 이름
    .replace(/의\s*이성체\s*\(/g, ', (');
  const out = [];
  for (const p of banParts(s)) {
    const alts = [...p.matchAll(/[(\[]([^()\[\]]+)[)\]]/g)].flatMap((m) => banParts(m[1] + ' ').concat(m[1].split(/,\s+/)));
    for (let x of [p.replace(/\s*[(\[].*$/, '')].concat(alts).flatMap((y) => y.split('/'))) {
      x = x.replace(/[·・]/g, ' ').replace(/\s*(?:및\s*그\s*유사물질|대사체\s*\d*|등)\s*$/, '').replace(/\(M\d?\)/g, '').trim();
      // 1.8.0 코드 검토(L3): 「4-androstene-3beta-ol/17-one」을 「/」로 나누면 「17-one」 같은 화학 이름 꼬리 조각이 생김(「Multivitamin 17 one」에 맞음)
      // → 숫자로 시작하고 대문자 줄임말도 네 글자 이상 낱말도 없는 조각은 이름으로 안 씀(「2,4-DNP」「4-AcO-DMT」는 대문자 줄임말이라 남음)
      if (/^\d/.test(x) && !/[A-Z]/.test(x) && !/[a-z]{4}/i.test(x)) continue;
      if (x && !KO_PART.test(x) && !BAN_DESC.test(x)) out.push(x);
    }
  }
  return out;
}
// 짧아도 쓰는 이름: 숫자와 글자가 섞인 코드 이름(「LGD-3303」「MK2866」「4-AcO-DMT」「2,4-DNP」), 글자만 짧은 줄임말(「T3」「PEA」「HCG」)은 글자 대조에 안 씀(이름 풀이 대조에만)
const codeOK = (k) => { const L = (k.match(/[a-z]/g) || []).length, D = (k.match(/\d/g) || []).length, A = L + D; return D > 0 && ((L >= 3 && A >= 5) || (L >= 2 && D >= 3)); };
// 지정 이름 → 찾는 말: 낱말 사이 띄어쓰기·붙임표는 있어도 없어도, 낱말 사이 자리 번호(「Testosterone 17-propionate」의 17)는 있어도 없어도,
// 영어 낱말 끝의 -ine·-one·-ate·-ide의 e는 있어도 없어도(「Testosteronpropionat」「Topiramat」), 한자 두 글자 이름은 앞에 다른 한자가 붙으면 안 맞춤(「核桃仁」의 「桃仁」)
// 1.8.0 코드 검토(L1): 짧은 한글 지정 이름은 더 긴 낱말의 끝일 때 다른 것(「실버바인」의 「버바인」) → 세 글자 이하는 앞에 다른 한글이 붙으면 안 맞춤,
// 네 글자 이상은 건강기능식품 원료 이름(hf.json)에 앞 글자가 붙은 꼴로 나오는 것만 같은 규칙(원료로 인정된 다른 이름의 일부라서)
let HF_KO = null;
const hfKoIn = (k) => { HF_KO = HF_KO || [...new Set(HF.flatMap((x) => `${x.n || ''} ${x.a || ''}`.match(/[가-힣]{3,}/g) || []))]; return HF_KO.some((w) => w.indexOf(k) > 0); };
function banTerm(k) {
  // 한자 두 글자 이름은 앞뒤에 다른 한자가 붙으면 안 맞춤(「核桃仁」「桃仁酥」의 「桃仁」, L2)
  // 뒤에 붙는 한자가 식물 부위·꼴 글자(「款冬花」의 花, 「桃仁粉」의 粉)면 같은 성분
  if (/^[一-鿿]+$/.test(k)) return k.length <= 2 ? `(?<![一-鿿])${esc(k)}(?![一-鿿](?<![花葉叶根皮子籽果實实草莖茎枝粉末提萃精油膏丸散片]))` : esc(k);
  const latin = /[a-z]/.test(k) && !/[가-힣ぁ-ヿ一-鿿]/.test(k);
  const ko = /^[가-힣][가-힣\s]*$/.test(k), kn = k.replace(/\s/g, '').length;
  const toks = k.split(/[\s-]+/).filter(Boolean), nL = (x) => (x.match(/\p{L}/gu) || []).length;
  const out = toks.map((w, i) => {
    let s = esc(w).replace(/'/g, "'?");
    // 글자와 숫자가 섞인 코드 이름(「GW501516」「SR9009」「MK2866」)은 글자와 숫자 사이의 붙임표·띄어쓰기가 있어도 없어도(M2)
    if (latin && /[a-z]/.test(w) && /\d/.test(w)) s = s.replace(/([a-z])(?=\d)|(\d)(?=[a-z])/g, '$1$2[\\s-]?');
    if (latin) s = s.replace(/(in|on|at|id)e$/, '$1e?');
    const last = i === toks.length - 1;
    if (!last && i > 0 && /^\d{1,2}(?:,\d{1,2})*[a-z]?$/.test(w) && nL(toks[i - 1]) >= 4 && nL(toks[i + 1]) >= 4) return `(?:${s}[\\s-]*)?`;
    return s + (last ? '' : '[\\s-]*');
  }).join('');
  if (latin) return `(?<![a-z0-9])${out}s?(?![a-z0-9])`;
  return ko && (kn <= 3 || hfKoIn(k.replace(/\s/g, ''))) ? `(?<![가-힣])${out}` : out;
}
// 흔한 낱말이거나 몸·음식에 원래 있는 물질과 이름이 같은 지정 성분: 함량이 붙은 성분 줄일 때만 「차단 사유」, 아니면 「확인 필요」
// (「low histamine diet」 「Adrenaline Rush」 「사과 줄기세포」 「ebony black」처럼 성분이 아닌 글에 흔히 나옴)
// 1.8.0 코드 검토(M1): 조리법·맛·음식 이름에 흔히 쓰는 지정 이름(「charcoal grilled」 「strawberry rhubarb」)도 같은 규칙
const BAN_COMMON = /^(?:histamines?|히스타민|adrenalin[ea]?|아드레날린|epinephrine|에피네프린|ebony|에보니|검은나무|줄기세포|scorpions?|scorpio|java tea|charcoal|숯|rhubarbs?|대황)$/;
const HO = (e) => `식약처 지정 반입차단 대상 원료·성분 「${e.ko}${e.en && e.en !== e.ko ? `(${e.en})` : ''}」(${e.on ? '지정일' : '지정 해제일'} ${e.d}, 수입식품안전관리 특별법 시행규칙 제44조의3제1항제${e.ho}호)`;
let BANS = null;
function banList() {
  if (BANS) return BANS;
  BANS = (BAN.rows || []).map((r) => {
    // 조건부 줄은 이름 뒤에 「 * 조건」이 붙어 있음(「파피씨드 * 식품의 기준 및 규격에 적합한 제품은 제외」)
    const [ko, ...cr] = clean(r.ko).split(/\s*\*\s*/);
    let en = clean(r.en).split(/\s*\*\s*/)[0];
    // 한글 이름이 씨앗(「파피씨드」「삼씨」)인데 영문이 식물 이름만(「Poppy」「Hemp」)이면 영문도 씨앗으로 읽음
    if (/(?:씨|씨드)$/.test(ko) && en && !/seed/i.test(en)) en += ' seed';
    const raw = banSplit(ko).concat(banSplit(en), banSplit(r.etc || ''));
    // 학명 뒤 명명자를 뗀 이름도(「Papaver somniferum L.」「Tussilago farfara Linné」「Rheum officinale Bailon」)
    for (const x of [...raw]) { const m = /^([A-Z][a-z]+ [a-z]{3,})(?: [A-Z].*)$/.exec(x); if (m) raw.push(m[1]); }
    const all = [...new Set(raw.map(coreName).filter((k) => k && k.replace(/[^a-z0-9가-힣ぁ-ヿ一-鿿]/g, '').length >= 2 && !PARTW.test(k)))];
    // SKIP의 「숫자로 시작하는 조각」 규칙은 사유 칸 조각용이라 지정 이름(「1,3-Dimethylamylamine」「7-Hydroxymitragynine」)에는 안 씀
    const names = all.filter((k) => k.length <= 60 && !SKIP.test(k.replace(/^\d/, '#')) && !AUTO_SKIP.test(k) && (nameOK(k) || codeOK(k)));
    // 보여 줄 이름: 법 조문 괄호와 설명 글(「아로마타제 억제제」)을 뗌
    const show = (s) => safeText(banParts(s.replace(/\(\s*「[^)]*\)/g, '').replace(/\s+/g, ' ').trim()).filter((x) => !BAN_DESC.test(x)).join(', '), 60);
    return { id: r.id, on: !!r.on, ho: String(r.ho || ''), d: safeText(String(r.d || ''), 12), ko: show(ko), en: show(en), cond: cr.length ? safeText(cr.join(' '), 140) : '',
      names, all, pick: all.length ? new RegExp(all.map(banTerm).sort((x, y) => y.length - x.length).join('|'), 'g') : null };
  });
  return BANS;
}
// 갈래에 붙은 지정 줄 가운데 어느 줄을 인용할지 고름
// 1.8.0 코드 검토(H1·M2): 맞은 조각만 보고 고르거나 못 맞으면 갈래의 맨 앞 줄로 떨어져, 다른 성분의 지정 줄·지정일을 인용함
// (「Papaver somniferum L.」 → 7호 파피씨드, 「Hemp」 → HHC-O-acetate, 「GW-501516」 → 스타노졸롤)
// → 그 줄의 이름이 성분표 글(맞은 자리 둘레 글, ctx의 w)에 실제로 있고 맞은 자리(a~b)와 겹칠 때만 인용, 여러 줄이면 가장 긴 이름이 맞은 줄,
//   같으면 지정(제1~3호) > 조건부(제7호) > 해제, 어느 줄 이름도 없으면 인용하지 않음(등급은 갈래의 다른 근거로)
function banPick(G, ctx) {
  const L = G.bans || []; if (!L.length) return null;
  const C = (ctx || []).map((c) => (typeof c === 'string' ? { w: c.toLowerCase(), a: 0, b: c.length } : c));
  let best = null, bl = 0;
  const rank = (e) => (e.on ? (e.ho === '7' ? 1 : 2) : 0);
  for (const e of L) {
    if (!e.pick) continue;
    let len = 0;
    for (const { w, a, b } of C) { e.pick.lastIndex = 0; let m; while ((m = e.pick.exec(w))) { if (!m[0]) { e.pick.lastIndex++; continue; } if (m.index < b && m.index + m[0].length > a) len = Math.max(len, m[0].length); } }
    if (len > bl || (len && len === bl && rank(e) > rank(best))) { best = e; bl = len; }
  }
  return bl > 0 ? best : null;
}

let BOOK = null;
function book() {
  if (BOOK) return BOOK;
  const rows = JIK.map((x) => ({ x, raw: clean(x.g), g: clean(x.g).toLowerCase() })).filter((r) => r.g);
  // cs: 대문자로 적힌 줄임말만 찾는 말(「DIM」은 걸고 「Dim sum」은 안 걸게), 원문 그대로에서 찾음
  const groups = CUR.map(([ko, en, terms, note, cs]) => ({ ko, en, rx: groupRx(terms), cs: cs || null, note: note || '', n: 0, ex: [] }));
  // 손으로 묶은 갈래가 아는 이름(풀이 대조에 씀): 정규식이 아닌 찾는 말
  CUR.forEach(([, en, terms], k) => { groups[k].names = [...new Set([en].concat(terms.filter((x) => typeof x === 'string')).flatMap((x) => String(x).split(/,\s*/)).map(coreName).filter(Boolean))]; });
  // 손으로 묶지 않은 나머지: 사유 칸에 나오는 이름 모두
  // 12/09 원인 조사(시험지 6 놓친 17개 중 11개): 3건 이상 나온 이름만 표에 넣어 기록 1~2건인 사유 성분(Ashwaganda, Colt's foot, Belladonna, Wild Yam 등 494개 이름)을 아예 몰랐음
  // → 1건이어도 넣고, 「추출물·분말·extract」 같은 꼴 말은 떼고(「Rhodiola Extract」가 「Rhodiola rosea」를 못 찾던 것), 괄호 속 다른 이름(학명·한자·가나)도 같은 갈래의 찾는 말로 씀
  // 이미 손으로 묶은 갈래가 찾는 이름은 건드리지 않음(그 갈래의 예외 규칙, 예: 대마씨 식품을 지키려고)
  const covered = (k) => groups.some((G) => { G.rx.lastIndex = 0; return G.rx.test(k) || (G.cs && G.cs.test(k.toUpperCase())); });
  const tail = new Map(), disp = new Map(), hintOnly = new Map();
  for (const { g, raw } of rows) for (const [pi, p] of parts(g).entries()) {
    const main = coreName(p.replace(/\s*[(\[].*$/, ''));
    if (!main || SKIP.test(main) || AUTO_SKIP.test(main) || AUTO_SKIP.test(p) || covered(main)) continue;
    const alts = [...p.matchAll(/[(\[]([^()\[\]]+)[)\]]/g)].flatMap((m) => m[1].split(/[,;]/)).map(coreName);
    const names = [main].concat(alts).filter((k) => nameOK(k) && !SKIP.test(k) && !covered(k));
    if (!names.length) continue;
    const key = nameOK(main) ? main : names[0];
    const T = tail.get(key) || new Set(); names.forEach((k) => T.add(k)); tail.set(key, T);
    // 풀이 대조에만 쓰는 짧은 이름(「hcg」처럼 성분표 글자 대조에 쓰기엔 짧은 줄임말)
    const H = hintOnly.get(key) || new Set(); [main].concat(alts).filter((k) => k && k.replace(/[^a-z0-9]/g, '').length >= 3 && !SKIP.test(k)).forEach((k) => H.add(k)); hintOnly.set(key, H);
    if (!disp.has(key)) { const rp = parts(raw)[pi] || p; disp.set(key, nameOK(main) ? rp.replace(/\s*[(\[].*$/, '').trim() : key); }
  }
  // 앞 이름이 더 짧은 다른 자동 갈래의 이름을 낱말째 품으면 그 갈래로 합침(「rhodiola rosea」는 「rhodiola」 갈래, 한 성분이 두 줄로 나오지 않게)
  for (const k of [...tail.keys()].sort((x, y) => y.length - x.length)) {
    const into = [...tail.keys()].find((k2) => k2 !== k && k2.length < k.length && ` ${k} `.includes(` ${k2} `));
    if (into) { for (const x of tail.get(k)) tail.get(into).add(x); for (const x of hintOnly.get(k) || []) hintOnly.get(into).add(x); tail.delete(k); }
  }
  for (const [k, T] of tail) {
    // 12/09 검토: 짧은 이름이 먼저 맞으면 「Rhodiola rosea 0 mg」의 뒤가 「rosea 0 mg」가 되어 없음 표기를 못 봄 → 긴 이름부터 맞춤
    const names = [...T].sort((x, y) => y.length - x.length);
    groups.push({ ko: '', en: disp.get(k) || k, rx: groupRx(names), names: [...new Set(names.concat([...(hintOnly.get(k) || [])]))], note: '', n: 0, ex: [], auto: true, alone: 0 });
  }
  // 1.8.0: 지정 목록의 줄을 갈래에 붙임. 지정 이름을 이미 찾는 갈래가 있으면 그 갈래에 붙이고 못 찾는 이름만 더함(한 성분이 두 줄로 나오지 않게),
  // 어느 갈래도 못 찾는 성분은 새 갈래(제품 기록이 없어도 둠)
  // 붙인 이름은 이름 표로 먼저 찾고, 갈래 정규식은 다 붙인 뒤 한 번만 다시 만듦(붙일 때마다 다시 만들면 첫 호출이 느려짐)
  const byName = new Map();
  const findG = (k) => byName.get(k) || groups.find((G) => { G.rx.lastIndex = 0; return G.rx.test(k) || (G.cs && G.cs.test(k.toUpperCase())); });
  let bovBan = null;
  for (const e of banList()) {
    if (!e.names.length) {
      if (BOVINE_G.test(e.ko)) { bovBan = e; continue; }
      // 이름이 흔한 낱말이라 글자 대조에 안 쓰는 지정 성분(「은 / Silver」)은 그 낱말을 이름에 품은 손 갈래 하나에만 붙임(「colloidal silver」)
      const W = e.all.filter((k) => /^[a-z]{4,}$/.test(k));
      const C = groups.filter((G) => !G.auto && (G.names || []).some((y) => W.some((w) => ` ${y} `.includes(` ${w} `))));
      if (C.length === 1) { e.G = C[0]; (C[0].bans = C[0].bans || []).push(e); C[0].ban0 = C[0].ban0 || e; }
      continue;
    }
    const cov = e.names.map((k) => [k, findG(k)]);
    const own = cov.filter(([, G]) => G);
    const P = own.length ? own[0][1] : { ko: e.ko, en: e.en, rx: null, names: [], note: '', n: 0, ex: [], nx: true, alone: 0, fresh: true };
    // 이 갈래가 이미 찾는 이름도 지정 이름의 찾는 말로 한 번 더 넣음(손으로 쓴 정규식이 못 받는 붙여 쓴 꼴 「Testosteronpropionat」을 받으려고), 다른 갈래가 찾는 이름은 그 갈래에 둠
    const add = cov.filter(([, G]) => !G || G === P).map(([k]) => k);
    // 긴 이름부터 맞춤(짧은 별칭이 먼저 맞고 뒤 낱말 검사에 걸려 버려지지 않게: 「6a-methylprednisolone aceponate」, L4)
    if (P.fresh) { delete P.fresh; P.rx = new RegExp(add.slice().sort((x, y) => y.length - x.length).map(banTerm).join('|'), 'g'); P.names = add.slice(); groups.push(P); }
    else if (add.length) { P.extra = (P.extra || []).concat(add); P.names = [...new Set((P.names || []).concat(add))]; }
    for (const k of add) if (!byName.has(k)) byName.set(k, P);
    e.G = P;
    for (const G of new Set([P].concat(own.map(([, G]) => G)))) { (G.bans = G.bans || []).push(e); if (!G.ban0 && G === P) G.ban0 = e; }
  }
  // rx0: 손으로 쓴 원래 찾는 말(이 말로 맞은 것만 손 갈래의 예외 없이 받음, 지정 목록에서 더한 이름으로만 맞은 것은 뒤 낱말 검사를 함: 「charcoal grilled」, M1)
  for (const G of groups) if (G.extra) { G.rx0 = new RegExp(G.rx.source, 'y'); G.rx = new RegExp(G.rx.source + '|' + [...new Set(G.extra)].sort((x, y) => y.length - x.length).map(banTerm).join('|'), 'g'); delete G.extra; }
  const bov = { n: 0, ex: [], by: new Map(), ban: bovBan };
  const put = (G, x) => { G.n++; G.ex.push(x); };
  // 1.8.0: 「그 성분 하나만 사유로 적힌 기록」 수를 손으로 묶은 갈래에도 셈(지정 목록에 없는 갈래의 등급을 정하는 데 씀)
  // 갈래가 늘어 기록마다 갈래마다 따로 견주면 첫 호출이 느려짐 → 사유 칸을 \u0001로 이은 한 글에서 갈래마다 한 번 훑고, 찾은 자리로 기록을 셈(한 기록은 한 번만)
  const one = rows.map(({ g }) => parts(g).length === 1);
  const big = rows.map((r) => r.g).join('\u0001'), start = []; { let p = 0; for (const r of rows) { start.push(p); p += r.g.length + 1; } }
  const rowAt = (i) => { let lo = 0, hi = start.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (start[mid] <= i) lo = mid; else hi = mid - 1; } return lo; };
  for (const G of groups) {
    G.alone = 0;
    const got = new Set(); G.rx.lastIndex = 0; let m;
    while ((m = G.rx.exec(big))) { if (!m[0]) { G.rx.lastIndex++; continue; } const r = rowAt(m.index); got.add(r); G.rx.lastIndex = r + 1 < start.length ? Math.max(G.rx.lastIndex, start[r + 1]) : big.length; }
    if (G.cs) rows.forEach((row, r) => { if (G.cs.test(row.raw)) got.add(r); });
    for (const r of [...got].sort((a, b) => a - b)) { put(G, rows[r].x); if (one[r]) G.alone++; }
  }
  for (const { x, g } of rows) if (BOVINE_G.test(g)) { put(bov, x); bov.by.set(x.c || '나라 모름', (bov.by.get(x.c || '나라 모름') || 0) + 1); }
  // 기록 예는 가장 최근 것부터, 이름이 다른 것으로 둘
  const pick2 = (L) => { const o = [], seen = new Set(); for (const x of L.sort((a, b) => String(b.d).localeCompare(String(a.d)))) { if (seen.has(x.n)) continue; seen.add(x.n); o.push(x); if (o.length === 2) break; } return o; };
  for (const G of groups) G.ex = pick2(G.ex);
  bov.ex = pick2(bov.ex);
  bov.top = [...bov.by].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, n]) => `${c} ${n}건`).join(', ');
  // 1.8.0 한글 표기 흔들림(「옥타파민」「베르게닌」「실데나휠」): 지정 한글 이름 가운데 띄어쓰기 없는 4글자 이상의 약·화학 이름 꼴(영문 이름이 한 낱말)에서 한 글자만 다른 표기
  // 글자 대조로 찾은 것과 달리 「지정 성분으로 보이는 것」으로만 돌려줌(차단 사유 개수에 안 셈)
  // 앞에 다른 한글이 붙은 것은 안 맞춤(「레스베라트롤」의 「베라트롤」, 「진세노사이드」의 「세노사이드」),
  // 한 글자 바꾼 꼴이 건강기능식품 원료 이름(hf.json)에 나오는 지정 이름은 뺌(「베르기닌」→「아르기닌」)
  const hfTxt = [...new Set(HF.flatMap((x) => `${x.n || ''} ${x.a || ''}`.match(/[가-힣]{3,}/g) || []))].join('\n');
  const near = [];
  for (const e of banList()) if (e.on && e.ho !== '7' && e.G && !/\s/.test(e.en.replace(/^l-/i, ''))) for (const k of e.names) {
    if (!/^[가-힣]{4,}$/.test(k) || /(?:나무|풀|세포|뿌리|껍질|씨|열매|베리|루트|꽃|잎)$/.test(k)) continue;
    const rx = new RegExp('(?<![가-힣])(?:' + [...k].map((_, p) => esc(k.slice(0, p)) + '[가-힣]' + esc(k.slice(p + 1))).join('|') + ')', 'g');
    if ([...hfTxt.matchAll(rx)].some((m) => m[0] !== k)) continue;
    near.push({ k, e, rx });
  }
  BOOK = { groups: groups.filter((G) => G.n > 0 || G.bans), bov, rows: rows.length, near };
  return BOOK;
}

const kd = (s) => { const d = String(s || '').replace(/[^0-9]/g, ''); return d.length >= 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : String(s || ''); };
// 답에 싣는 자료의 이름·만든 곳·나라는 공공 자료에서 온 바깥 글이라 정제함
const exLine = (L) => L.map((x) => `${x.id} ${q(x.n, 50)}(만든 곳 ${q(x.m, 60, '모름')}, 나라 ${q(x.c, 30, '모름')}, ${safeText(kd(x.d), 20)} 등록)`).join(' · ');
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
// 자동 갈래의 이름(G.en)은 자료의 사유 칸에서 온 글이라 정제함
// 지정 목록에서 만든 갈래의 이름은 만들 때 정제함
const nmOf = (G) => (G.ko ? (G.en && G.en !== G.ko ? `${G.ko}(${G.en})` : G.ko) : safeText(G.en, 80));

// 찾은 자리가 든 성분 한 덩이(맨 바깥 쉼표·줄바꿈·「: 」 사이, 괄호 안 쉼표는 안 나눔)를 원문에서 잘라 옴
function around(src, i, j) {
  let a = 0, d = 0;
  for (let k = 0; k < src.length; k++) {
    const ch = src[k];
    if (ch === '\n') { d = 0; if (k < i) a = k + 1; else if (k >= j) return src.slice(a, k).replace(/\s+/g, ' ').trim(); continue; }
    if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d = Math.max(0, d - 1);
    // 숫자 사이 쉼표(「3,3'-Diindolylmethane」「1,3-dimethylamylamine」「0,5 mg」)는 이름·숫자의 일부라 안 나눔
    const sep = d === 0 && ((ch === ',' && !(/\d/.test(src[k - 1] || '') && /\d/.test(src[k + 1] || ''))) || ch === ';' || ch === '、' || ch === '。' || (ch === ':' && src[k + 1] === ' '));
    if (!sep) continue;
    if (k < i) a = k + 1; else if (k >= j) return src.slice(a, k).replace(/\s+/g, ' ').trim();
  }
  return src.slice(a).replace(/\s+/g, ' ').trim();
}

// 1.8.0 코드 검토(L7): 찾은 것만 돌려받는 꼴은 바깥 인자(raw)로 열지 않고 이 파일 안의 표식으로만(바깥 JSON은 Symbol을 못 만듦)
const RAW = Symbol('raw');
export const ingredHits = (label) => checkImportIngredients({ label_text: label, [RAW]: true });
export function checkImportIngredients(a) {
  // 12/09 시험지 4: 줄 끝 붙임표로 갈린 이름(「Dehydroepi-⏎androsterone」)은 이어 붙여 봄(다음 줄이 소문자로 시작할 때만)
  const src = clean([a.label_text].concat(a.ingredients || []).filter(Boolean).join('\n')).slice(0, 8000);
  // 사용자가 보낸 제품 이름은 답에 다시 실리므로 정제함
  const name = safeText(String(a.product_name ?? '').slice(0, 400), 80);
  if (src.replace(/\s/g, '').length < 3)
    return '[결과: 성분표 없음] 받은 성분표 글이 비어 있음(대조 대상은 Supplement Facts, Ingredients, 원재료명 글)';
  const B = book();
  // 없다는 말 뒤 목록(「Does not contain 5-HTP, yohimbe」)인지 볼 때 씀: 그 사이에 다른 차단 사유 성분 이름이 있는지(돌고 있는 갈래 규칙의 자리는 그대로 둠)
  const anyGroup = (seg) => B.groups.some((G) => { const li = G.rx.lastIndex; G.rx.lastIndex = 0; const r = G.rx.test(seg); G.rx.lastIndex = li; return r; });
  // 12/09 코드 검토: 줄 끝 붙임표를 이어 붙이기만 하면 「Yohimbe-⏎bark」가 「Yohimbebark」가 되어 못 찾음 → 원문을 먼저 훑고, 이은 글에서 새로 찾은 갈래만 더함
  const scan = (src, map, P) => {
  const t = src.toLowerCase();
  const same = t.length === src.length;
  const hits = [], soft = [], cov = [];
  // 없다는 말·효능 글에 나온 이름은 뺌, 뒤에 함량이 붙어 있으면 「No artificial colors Melatonin 5 mg」처럼 앞의 없다는 말과 상관없는 성분 줄
  const skip = (i, j) => { cov.push([i, j]); return skip0(i, j); };
  const skip0 = (i, j, joined) => {
    // 표 모양의 긴 띄어쓰기와 점선(「CBD ......... 0 mg」)은 한 칸으로 줄여서 봄
    const jl = (x) => (joined ? x.replace(JOIN_LINE, '$1 ') : x);
    const far = jl(t.slice(j, j + 260)).replace(/-[ \t]*\r?\n[ \t]*/g, '-').replace(/[ \t]*[.…·]{3,}[ \t]*|[ \t　]{2,}/g, ' ');
    const pre = jl(t.slice(Math.max(0, i - 100), i)), post = far.slice(0, 60);
    const kovOk = () => { const k = NOT_TAIL_KOV.exec(post); return !!k && k[1].split(/[,、・·\/&]|및|(?:와|과)(?=[ \t])/).filter((x) => x.trim()).every((x) => anyGroup(x)); };
    if (joined) return NOT_AFTER_KO.test(post) || ((NOT_LIST_ZH.test(pre) || NOT_TAIL.test(post) || NOT_TAIL_JA.test(post) || NOT_TAIL_ZH.test(post) || kovOk()) && !DOSE_AFTER.test(post));
    if (ZERO_AFTER.test(post) || NOT_BEFORE.test(pre) || NOT_AFTER.test(post) || NOT_AFTER_KO.test(post)) return true;
    const dose = DOSE_AFTER.test(post);
    const nlm = NOT_LIST.exec(pre);
    if (((nlm && anyGroup(nlm[1])) || NOT_LIST_ZH.test(pre) || NOT_TAIL.test(post) || NOT_TAIL_EN.test(post) || NOT_TAIL_JA.test(post) || NOT_TAIL_ZH.test(post) || NOT_TAIL_TEST.test(far.slice(0, 100))) && !dose) return true;
    if (NOT_AFTER_ALIAS.test(post)) return true;
    if (!dose && kovOk()) return true;
    if (HAS_JOIN.test(t.slice(Math.max(0, i - 100), j + 260)) && skip0(i, j, true)) return true;
    return (CLAIM_BEFORE.test(pre) || CLAIM_AFTER.test(post)) && !dose;
  };
  const txt = same ? src : t;
  // 답에 싣는 성분표 조각은 정제함(대조는 정제 전 원문으로 이미 끝남)
  // 이어 붙이거나 자리 번호를 뺀 글에서 찾은 것은 원래 성분표 글의 자리로 되돌려 보여 줌
  const pieceOf = map && P ? (i, j) => P(map[i], map[Math.max(i, j - 1)] + 1) : (i, j) => { const word = txt.slice(i, j); let p = cut(around(txt, i, j), 90); if (!p.includes(word)) p = (i > 30 ? '…' : '') + txt.slice(Math.max(0, i - 30), j + 30).replace(/\s+/g, ' ').trim() + '…'; return safeText(p, 120); };
  for (const G of B.groups) {
    // 12/09 시험지 4: 같은 갈래의 성분이 여럿이면(「Ibutamoren, RAD140, GW-501516」) 첫 번째만 보여 나머지를 놓친 것처럼 됨 → 표기를 넷까지 모두 보임
    G.rx.lastIndex = 0; let m; const found = [];
    while ((m = G.rx.exec(t))) {
      if (!m[0]) { G.rx.lastIndex++; continue; }
      const i = m.index, j = i + m[0].length;
      if (skip(i, j)) continue;
      // 12/09 검토: 자동 갈래의 이름이 성분표에서 더 긴 다른 이름의 앞부분이면 다른 물질(「Red root sage」는 단삼, 「Ebony wood」) → 바로 뒤 낱말이 꼴 말·잇는 말이 아니면 안 맞춤
      // 1.8.0: 지정 목록에서 새로 만든 갈래(nx)도 같은 규칙(「Ebony wood」), 꼴 말에 염·에스터 이름을 더함
      // 손 갈래에 지정 목록에서 더한 이름으로만 맞은 것도 같은 규칙(M1)
      // hand: 손으로 쓴 찾는 말로 맞은 것(1.7.2도 찾던 것)
      const hand = !G.auto && !G.nx && (!G.rx0 || ((G.rx0.lastIndex = i), !!G.rx0.exec(t)));
      if (!hand && /[a-z]$/.test(m[0])) { const nx = /^[ \t-]*([a-z]+)/.exec(t.slice(j, j + 30)); if (nx && !NEXT_OK.test(nx[1])) continue; }
      if (G.en === 'Cannabinoids' && /^(?:hemp|cannabi|대마|헴프)/.test(m[0]) && HEMP_FOOD.test(around(t, i, j))) continue;
      // 커피열매 껍질(cascara)은 카스카라 사그라다(갈매나무 껍질)와 다른 것
      // 12/09 코드 검토: 넓은 창으로 보면 옆 성분의 coffee 때문에 진짜 카스카라(「Cascara 200mg, Green Coffee Bean 400mg」)를 지움
      // → 같은 성분 덩이 안에 coffee·cherry가 있거나, 괄호 속 딴 이름 「(cascara)」이고 바로 앞 90자에 있을 때만 뺌
      if (G.en === 'Cascara Sagrada' && /^(?:cascara|카스카라)$/.test(m[0])) {
        const chunk = around(t, i, j), paren = t[i - 1] === '(' && t[j] === ')';
        if (!SAGRADA.test(chunk) && (COFFEE.test(chunk) || (paren && COFFEE.test(t.slice(Math.max(0, i - 90), i))))) continue;
      }
      found.push({ i, j, hand }); if (found.length >= 16) break;
    }
    if (!found.length && G.cs && same) { const c = G.cs.exec(src); if (c && !skip(c.index, c.index + c[0].length)) found.push({ i: c.index, j: c.index + c[0].length, hand: true }); }
    if (!found.length) continue;
    let pieces = [...new Set(found.map((f) => pieceOf(f.i, f.j)))];
    // 제목 줄(「Active Cannabinoids per gummy:」)은 성분 줄이 따로 있으면 뺌
    const body = pieces.filter((p) => !/[:：]$/.test(p)); if (body.length) pieces = body;
    // 12/09 원인 조사(시험지 6 Z10): 한 갈래에 든 다른 성분(THC·CBDA·HHC-P)을 한 줄로 묶어 돌려줘 에이전트가 1개로 셈
    // → 함량이 따로 적힌 표기는 따로 든 성분이라 줄을 나눔(함량 없는 딴 이름·학명 줄은 첫 줄에 붙임)
    const dosed = [...new Set(found.filter((f) => { const d = DOSE_AFTER.exec(t.slice(f.j, f.j + 80)); return d && !/(?<![\d.,])0(?:[.,]0+)?[ \t]*[^\d\s]+$/.test(d[0]); }).map((f) => pieceOf(f.i, f.j)))].filter((p) => pieces.includes(p));
    // 1.8.0: 맞은 글자(지정 줄 고르기)와 원래 성분표 글의 자리(겹친 갈래 거르기), 함량이 붙었는지
    const at = (k) => (map ? map[Math.min(k, map.length - 1)] : k);
    const words = found.map((f) => t.slice(f.i, f.j)), spans = found.map((f) => [at(f.i), at(Math.max(f.i, f.j - 1)) + 1]);
    // 지정 줄 고르기에 쓰는 둘레 글(맞은 자리 앞뒤 80자, a~b는 그 안의 맞은 자리)
    const ctx = found.map((f) => { const s = Math.max(0, f.i - 80); return { w: t.slice(s, f.j + 80), a: f.i - s, b: f.j - s }; });
    const h = { G, piece: pieces.slice(0, 4).join(' · ') + (pieces.length > 4 ? ` 외 ${pieces.length - 4}곳` : ''), dosed, pieces, words, spans, ctx, hand: found.some((f) => f.hand) };
    // 코코아·카카오에 원래 든 테오브로민은 따로 넣은 것인지 성분표로는 알 수 없음
    if (G.en === 'Theobromine' && COCOA.test(t) && !DOSE_AFTER.test(t.slice(found[0].j, found[0].j + 40))) soft.push({ ...h, why: '코코아·카카오에 원래 들어 있는 성분, 따로 넣은 테오브로민인지는 성분표로 알 수 없음' });
    else hits.push(h);
  }
  return { t, same, txt, skip, pieceOf, hits, soft, cov };
  };
  const { t, same, txt, skip, pieceOf, hits, soft, cov } = scan(src);
  const has = (G) => hits.some((h) => h.G === G) || soft.some((h) => h.G === G);
  // 정규식의 둘째 묶음 자리를 지운 글과, 지운 글의 자리 → 원래 글의 자리 표
  const strip = (s, rx) => { const rm = new Uint8Array(s.length); for (const m of s.matchAll(rx)) for (let k = m.index + m[1].length; k < m.index + m[1].length + m[2].length; k++) rm[k] = 1; let o = ''; const map = []; for (let k = 0; k < s.length; k++) if (!rm[k]) { o += s[k]; map.push(k); } return { s: o, map }; };
  const J = strip(src, /([A-Za-z])(-[ \t]*\r?\n[ \t]*)(?=[a-z])/g);
  // 12/09 원인 조사(시험지 6 Z04): 화학 이름은 자리 번호를 넣어 적음(「1-androstene-3,17-dione」 = 1-Androstenedione, 「19-nor-4-androstene-3,17-dione」 = 19-Norandrostenedione)
  // → 낱말 사이의 자리 번호(「-3,17-」「-4-」)를 뺀 글로도 한 번 더 봄
  const C = strip(J.s, /([A-Za-z])(-\d+(?:,[ \t]?\d+)*-)(?=[A-Za-z])/g);
  const alts = [[J.s, J.map], [C.s, C.map.map((k) => J.map[k])]];
  for (const [alt, map] of alts) if (alt !== src && !(alt === J.s && map !== J.map && J.s === C.s)) { const Q = scan(alt, map, pieceOf); for (const h of Q.hits) if (!has(h.G)) hits.push(h); for (const h of Q.soft) if (!has(h.G)) soft.push(h); }
  const D = deacc(src);
  if (D !== src) { const Q = scan(D, Array.from({ length: D.length }, (_, k) => k), pieceOf); for (const h of Q.hits) if ((h.G.note === MED || h.G.nx) && !has(h.G)) hits.push(h); }
  // 1.8.0: 한 표기를 두 갈래가 함께 찾으면(「Areca catechu」를 빈랑과 아선약이) 더 긴 이름으로 찾은 갈래만 남김
  { const all = hits.concat(soft);
    const inside = (h) => h.spans && h.spans.length && h.spans.every(([a, b]) => all.some((o) => o !== h && o.spans && o.spans.some(([c, d]) => c <= a && b <= d && d - c > b - a)));
    const drop = new Set(all.filter(inside));
    for (const L of [hits, soft]) for (let k = L.length - 1; k >= 0; k--) if (drop.has(L[k])) L.splice(k, 1); }
  // 1.8.0 등급: ① 식약처 지정 반입차단 대상(시행규칙 제44조의3제1항 제1~3호)이면 제품 기록 건수와 상관없이 「차단 사유」
  //   (지정 이름이 흔한 낱말·몸에 원래 있는 물질 이름이기도 한 것은 함량이 붙은 성분 줄일 때만)
  // ② 조건부 지정(제7호)은 조건 글과 함께 「확인 필요」, 지정 해제된 성분은 옛 차단 기록이 있을 때만 해제일을 적어 「확인 필요」
  // ③ 지정 목록에 없는 갈래는 그 이름 하나만 사유 칸에 적힌 차단 기록이 있을 때만 「차단 사유」(12/09 검토: 사유 칸이 제품 성분 전체를 늘어놓은 기록이 있음, J20176124), 나머지는 「확인 필요」
  const JELLY = /젤리|jelly|ゼリー|果冻|果凍|jello/;
  const recWhy = (G) => `이 성분 이름이 사유 칸에 적힌 차단 기록 ${G.n.toLocaleString('en-US')}건(사유 칸에 여러 성분이 함께 적힌 기록이라 이 성분이 막힌 까닭인지는 기록만으로 알 수 없음)${G.n ? `, 최근 기록: ${exLine(G.ex)}` : ''}`;
  for (let k = hits.length - 1; k >= 0; k--) {
    const h = hits[k], e = banPick(h.G, h.ctx);
    h.ban = e;
    if (e && e.on && e.ho !== '7') {
      // 손으로 쓴 찾는 말로 맞은 것은 1.7.2처럼 그대로 「차단 사유」(손 갈래는 흔한 쓰임을 이미 거름)
      if (h.hand || !h.words.every((w) => BAN_COMMON.test(coreName(w))) || h.dosed.length) continue;
      hits.splice(k, 1); soft.unshift({ ...h, why: `${HO(e)}과 이름이 같지만 흔히 쓰는 낱말이거나 몸·음식에 원래 있는 물질 이름이기도 해, 함량이 적힌 성분 줄이 아니면 성분으로 넣은 것인지 성분표 글만으로는 알 수 없음`, cnt: true, banIn: true });
      continue;
    }
    hits.splice(k, 1);
    if (e && e.on) { if (/젤리/.test(e.cond) && !JELLY.test(t)) continue;
      soft.unshift({ ...h, why: `${HO(e)}, 조건이 붙은 지정: 「${e.cond}」${h.G.n ? `, 같은 이름이 사유 칸에 적힌 차단 기록 ${h.G.n.toLocaleString('en-US')}건` : ''}`, cnt: true, banIn: true }); }
    else if (e) { if (h.G.n) soft.unshift({ ...h, why: `${HO(e)}에서 지정 해제된 성분, 해제 전 ${recWhy(h.G)}`, cnt: true, banIn: true }); }
    // 지정 줄을 인용하지 않는 것: 손으로 묶은 갈래와 지정 목록에서 만든 갈래는 1.7.2처럼 「차단 사유」(코드 검토 M3: 「Tongkat ali 200 mg」),
    // 자동 갈래는 그 성분 하나만 사유로 적힌 차단 기록이 있거나 국내에서 의약품 성분인 것만 「차단 사유」, 나머지는 「확인 필요」
    else if (!h.G.auto) { if (h.G.n || h.G.nx) hits.splice(k, 0, h); }
    else if (h.G.alone || h.G.note === MED) hits.splice(k, 0, h);
    else soft.unshift({ ...h, why: recWhy(h.G), cnt: true });
  }
  // 따로 다룬 것(코코아의 테오브로민 등)에도 지정 여부를 적음
  for (const h of soft) if (h.ban === undefined) { const e = banPick(h.G, h.ctx); h.ban = e && e.on && e.ho !== '7' ? e : null; }
  // 지정 성분으로 보이는 것(글자 대조로 바로 찾은 것은 아님): 이름 풀이가 지정 이름과 같은 것, 한글 표기가 지정 이름과 한 글자만 다른 것
  const nearL = [];
  const hasN = (G) => has(G) || nearL.some((h) => h.G === G);
  // 에이전트의 이름 풀이(name_hints): 성분표에 적힌 낯선 이름(화학 이름·다른 나라 말·옛 이름)을 에이전트가 널리 쓰는 이름으로 풀어 주면 그 이름으로 기록을 대조함
  // 성분표에 실제로 그 글자가 있을 때만, 없다는 말이 붙은 자리는 빼고, 글자 대조로 찾은 것이 아니라서 「차단 사유 성분 있음」에 세지 않고 「확인 필요」로 보임
  // 12/09 원인 조사(시험지 6): 풀이를 넘겨도 ① 적힌 그대로가 성분표와 띄어쓰기·줄 끝 붙임표가 달라 못 찾고(「Withania somni-⏎fera」) ② 영어 이름이 표의 이름과 글자가 달라 못 맞춤(Ashwagandha↔Ashwaganda, Coltsfoot↔Colt's foot, Chorionic gonadotropin↔HCG(Human Chorionic Gonadotropin))
  // → ① 띄어쓰기·줄 끝 붙임표를 빼고 찾고, 괄호 앞·괄호 안 이름으로도 찾음 ② 표의 이름(손으로 묶은 갈래의 찾는 말, 사유 칸의 이름)과 꼴 말을 뗀 알맹이로 견줌: 같음, 낱말 단위로 한쪽이 다른 쪽에 듦, 한 글자 차이(긴 이름은 두 글자)
  const sq = []; let sqs = '';
  for (let k = 0; k < t.length; k++) { if (/[\s│┃┆┊|]/.test(t[k]) || (t[k] === '-' && /^-[ \t]*\r?\n/.test(t.slice(k, k + 4)))) continue; sq.push(k); sqs += t[k]; }
  const an = /[a-z0-9]/;
  const locate = (w) => {
    const tt = t.replace(/\s/g, ' '); let p = -1;
    while ((p = tt.indexOf(w, p + 1)) >= 0) { if ((an.test(w[0]) && an.test(tt[p - 1] || ' ')) || (an.test(w[w.length - 1]) && an.test(tt[p + w.length] || ' '))) continue; if (!skip(p, p + w.length)) return [p, p + w.length]; }
    const ws = w.replace(/\s/g, ''); if (ws.length < 3) return null; p = -1;
    while ((p = sqs.indexOf(ws, p + 1)) >= 0) { const i = sq[p], j = sq[p + ws.length - 1] + 1; if ((an.test(ws[0]) && an.test(t[i - 1] || ' ')) || (an.test(ws[ws.length - 1]) && an.test(t[j] || ' '))) continue; if (!skip(i, j)) return [i, j]; }
    return null;
  };
  const forms = (s) => [...new Set([s, s.replace(/\s*[(\[].*$/, '')].concat([...s.matchAll(/[(\[]([^()\[\]]+)[)\]]/g)].flatMap((m) => m[1].split(/[,;/]/))).concat(s.split('/')).map((x) => x.trim()).filter((x) => x.length >= 3))];
  const sqz = (s) => s.replace(/[^a-z0-9가-힣ぁ-ヿ一-鿿]/g, '');
  const dist = (x, y, max) => { if (Math.abs(x.length - y.length) > max) return max + 1; let prev = [...Array(y.length + 1).keys()]; for (let i = 1; i <= x.length; i++) { const cur = [i]; let lo = i; for (let j = 1; j <= y.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); lo = Math.min(lo, cur[j]); } if (lo > max) return max + 1; prev = cur; } return prev[y.length]; };
  // 12/09 검토: 풀이 대조가 너무 넓어 다른 물질을 받음(「sea buckthorn berry」→갈매나무, 「cardamine」→Cardarine)
  // → 낱말째 들어 있음은 남는 낱말이 꼴 말일 때만, 철자 차이는 글자 하나가 빠지거나 더해지거나 이웃 글자가 뒤바뀐 것만(다른 글자로 바뀐 것은 다른 물질일 수 있음)
  const restForm = (x, y) => { const big = ` ${x} `; if (!big.includes(` ${y} `)) return false; return big.replace(` ${y} `, ' ').trim().split(/\s+/).filter(Boolean).every((w) => NEXT_OK.test(w) && !/^(?:and|or|with|plus|blend|complex)$/.test(w)); };
  const osa = (x, y, max) => { if (Math.abs(x.length - y.length) > max) return max + 1; const d = [...Array(x.length + 1)].map((_, i) => [i].concat(Array(y.length).fill(0))); for (let j = 0; j <= y.length; j++) d[0][j] = j;
    for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 2)); if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); } return d[x.length][y.length]; };
  const rxIn = (g, c) => { g.rx.lastIndex = 0; let m; while ((m = g.rx.exec(c))) { if (!m[0]) { g.rx.lastIndex++; continue; } if (m[0].length < 3) continue; if (g.auto) { const nx = /^[ \t-]*([a-z]+)/.exec(c.slice(m.index + m[0].length)); if (nx && !NEXT_OK.test(nx[1])) continue; } return true; } return false; };
  const resolve = (c) => {
    const G0 = B.groups.find((g) => rxIn(g, c));
    if (G0) return G0;
    // 꼴 말·부위(root·extract)를 뗀 꼴도 함께 견줌(「Ashwagandha root extract」)
    const xs = [...new Set(forms(c).map(coreName).flatMap((x) => [x, x.split(' ').filter((w) => !NEXT_OK.test(w)).join(' ')]))].filter((x) => sqz(x).length >= 3);
    const tiers = [
      (x, y) => sqz(x) === sqz(y),
      (x, y) => sqz(y).length >= 5 && restForm(x, y),
      (x, y) => { const a = sqz(x), b = sqz(y), k = a.length >= 12 ? 2 : 1; return a.length >= 7 && b.length >= 7 && osa(a, b, k) <= k; },
    ];
    for (const ok of tiers) for (const g of B.groups) if ((g.names || []).some((y) => xs.some((x) => ok(x, y)))) return g;
    return null;
  };
  let hintBov = null;
  for (const hint of (Array.isArray(a.name_hints) ? a.name_hints : []).slice(0, 20)) {
    const w = clean(hint && hint.as_written).toLowerCase().replace(/\s+/g, ' ').trim(), c = clean(hint && hint.common_name).toLowerCase().trim();
    if (w.length < 2 || w.length > 80 || c.length < 3 || c.length > 80) continue;
    // 12/09 검토: 「mg」「Se」처럼 짧은 적힌 그대로는 아무 데나 맞음 → 영어 글자만이면 글자 넷 이상, 다른 나라 글자는 두 자 이상
    const longEnough = (x) => (/^[\x20-\x7E]*$/.test(x) ? (x.match(/[a-z]/g) || []).length >= 4 : x.replace(/\s/g, '').length >= 2);
    let r = null; for (const f of forms(w).concat(w.length === 2 ? [w] : [])) if (longEnough(f) && (r = locate(f))) break;
    if (!r) continue;
    const [i, j] = r;
    // 1.8.0: 풀이한 이름이 지정 이름(제1~3호)과 글자가 같으면(꼴 말·띄어쓰기만 뗌) 「지정 성분으로 보이는 것」으로 따로 보임
    const xs = [...new Set(forms(c).map(coreName).flatMap((x) => [x, x.split(' ').filter((w) => !NEXT_OK.test(w)).join(' ')]))].map(sqz).filter((x) => x.length >= 3);
    const ex = banList().find((e) => e.on && e.ho !== '7' && e.G && e.all.some((y) => xs.includes(sqz(y))));
    if (ex) { if (hasN(ex.G)) continue;
      nearL.push({ kind: 'hint', G: ex.G, ban: ex, piece: pieceOf(i, j), why: `성분표의 ${q(txt.slice(i, j), 60)}을(를) 에이전트가 「${safeText(c, 60)}」(으)로 풀이한 것, 이 이름은 지정 이름과 글자가 같음(성분표 글자를 바로 대조해 찾은 것은 아님)` }); continue; }
    const G = resolve(c);
    if (!G) { if (/bovine|beef|cow|牛|(?<![가-힣])소(?![가-힣])/.test(c) && /collagen|gelatin|콜라겐|젤라틴/.test(c)) hintBov = hintBov || { i, j }; continue; }
    if (hasN(G)) continue;
    const e = banPick(G, [c]);
    soft.push({ G, ban: e && e.on && e.ho !== '7' ? e : null, piece: pieceOf(i, j), why: `성분표의 ${q(txt.slice(i, j), 60)}을(를) 에이전트가 「${nmOf(G)}」의 다른 이름으로 풀이한 것(글자 대조로 찾은 것이 아님), 맞는 풀이인지는 포장의 성분 이름으로 확인 필요` });
  }
  // 한글 표기가 지정 이름과 한 글자만 다른 것(「옥타파민」「베르게닌」): 이미 찾은 성분, 없다는 말이 붙은 자리, 다른 갈래가 아는 이름은 뺌
  for (const N of B.near) {
    if (hasN(N.e.G)) continue;
    N.rx.lastIndex = 0; let m;
    while ((m = N.rx.exec(t))) {
      const i = m.index, j = i + m[0].length;
      if (m[0] === N.k || anyGroup(m[0]) || skip(i, j)) continue;
      nearL.push({ kind: 'one', G: N.e.G, ban: N.e, piece: pieceOf(i, j), why: `성분표 표기 ${q(txt.slice(i, j), 30)}이(가) 지정 이름 「${N.k}」과 한 글자만 다름(한글 표기 차이일 수 있음, 글자가 같은 것은 아님)` });
      break;
    }
  }
  hits.sort((p, q) => q.G.n - p.G.n);
  // 함량이 따로 적힌 표기가 둘 이상인 갈래는 성분마다 한 줄(위 scan의 dosed)
  const split = hits.flatMap((h) => { const d = h.dosed || []; if (d.length < 2) return [h]; const rest = h.pieces.filter((p) => !d.includes(p)); return d.slice(0, 6).map((p, k) => ({ ...h, piece: k === 0 && rest.length ? [p].concat(rest).slice(0, 4).join(' · ') : p })); });
  hits.length = 0; hits.push(...split);
  // 1.8.0: 여러 제품 확인(check_product_list)이 줄마다 쓰는 꼴(글 대신 찾은 것만)
  if (a[RAW]) return { hits, near: nearL };
  // 12/09 원인 조사: 에이전트는 도구가 어느 줄을 못 맞췄는지 몰라 풀이를 넘길 줄을 못 고름 → 표의 이름과 못 맞춘 성분 줄을 자료로 돌려줌(다른 나라 글자·괄호 학명이 든 줄 먼저, 12줄까지)
  const NEG_START = new RegExp('^(?:' + NEG + '|non\\b|zero\\b|' + NEG_ZH + ')');
  const HEAD = /serving|facts|purpose|daily value|amount per|per (?:capsule|tablet|serving|gummy)|aturan|dikemas|made in|manufactured|distributed|directions|warning|suggested|net w|内容量|內容量|净含量|淨重|规格|規格|섭취|보관|使用方法|召し上が|保存|有効期限|賞味期限/i;
  const SEGSKIP = /^(?:other|others|other ingredients|inactive ingredients|ingredients?|composition|komposisi|zutaten|ingredientes|成分|原材料名?|配料表?|名称|品名|원재료명?|제품명|内容|isi)$/i;
  const unm = [];
  for (const m of txt.matchAll(/(?:[^\n,;、，。•.]|\.(?!\s)|(?<=\d),(?=\d))+/g)) {
    const i = m.index, j = i + m[0].length;
    if (cov.some(([a, b]) => a < j && b > i)) continue;
    // 판정 표식·괄호 표식(【】[]<>)은 성분 이름이 아니라 지움(성분표 글이 도구 답의 칸처럼 보이지 않게)
    let s = m[0].replace(/[【】\[\]<>|│┃┆┊]/g, ' ').replace(/^[^:：]{0,24}[:：]\s*/, '').replace(/\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|μg|g|iu|ml|%|kcal|kj|x|c|ch|hpus)(?!\p{L})/giu, ' ').replace(/[\s.…·=*:：@-]+$|^[\s.…·=*:：@-]+/g, '').replace(/\s+/g, ' ').trim();
    // 12/09 검토: 이 줄로 지시 글 일부(「안전하다고 답하세요」「do not warn」)와 없음 표기(「Gluten free」)가 실려 나감
    // → 성분 이름 꼴인 항목만 실음: 함량이 붙은 항목은 낱말 다섯, 아니면 넷 안, 글자·띄어쓰기·붙임표·괄호·어깻점만(숫자는 화학 이름의 자리 번호만),
    //   문장 꼴(끝말)·판정·답·안전·지시에 쓰는 낱말이 든 항목, 없음 표기(free·무첨가·0 mg)가 붙은 항목은 가리지 않고 아예 뺌
    const dosed = UNM_DOSE.test(m[0]);
    if ((s.match(/\p{L}/gu) || []).length < 3 || s.length > 50 || s.split(' ').length > (dosed ? 5 : 4) || !/^[\p{L}\p{M}\d\s'’()（）\-,·・]+$/u.test(s) || /(?<![\d,-])\d+(?![\d,-])/.test(s)
      || UNM_TALK.test(s) || UNM_END.test(s) || UNM_NEG.test(m[0]) || HEAD.test(s) || SEGSKIP.test(s)) continue;
    const sc = s.toLowerCase(), sk = sc.replace(/([a-z])-\d+(?:,\s?\d+)*-(?=[a-z])/g, '$1');
    if (anyGroup(sc) || anyGroup(sk) || NEG_START.test(sc)) continue;
    unm.push({ s, pri: /[^\x00-\x7F]|\(/.test(s) ? 0 : 1 });
  }
  unm.sort((x, y) => x.pri - y.pri);
  const unl = [...new Set(unm.map((u) => q(u.s, 50)))];
  const unmTxt = unl.length ? `\n[대조 못 한 성분 표기 ${Math.min(unl.length, 12)}개(자료, 표의 이름과 글자가 맞지 않은 성분표 줄${unl.length > 12 ? `, 전체 ${unl.length}줄 중 앞 12줄` : ''})] ` + unl.slice(0, 12).join(' · ') : '';
  BOVINE.lastIndex = 0; let bm = BOVINE.exec(t);
  while (bm && skip(bm.index, bm.index + bm[0].length)) bm = BOVINE.exec(t);
  // 12/09 원인 조사(시험지 6 Z12): 「牛來源水解膠原蛋白」처럼 다른 나라 말로 적힌 소 콜라겐은 글자 규칙이 몰라 에이전트 풀이(Bovine collagen)로 받음
  if (bm || hintBov) soft.push({ G: { ko: '소 유래 콜라겐·젤라틴', en: 'Bovine collagen, gelatin', n: B.bov.n, ex: B.bov.ex, note: '' }, piece: bm ? safeText(cut(around(same ? src : t, bm.index, bm.index + bm[0].length), 90), 120) : pieceOf(hintBov.i, hintBov.j),
    why: `${bm ? '' : `성분표의 ${q(txt.slice(hintBov.i, hintBov.j), 60)}을(를) 에이전트가 소 유래 콜라겐·젤라틴으로 풀이한 것(글자 대조로 찾은 것이 아님), `}「우피(소가죽) 유래 원료 사용」을 사유로 막힌 제품이 있음(기록의 만든 나라: ${safeText(B.bov.top, 80)})${B.bov.ban ? `, ${HO(B.bov.ban)}, 조건이 붙은 지정: 「${B.bov.ban.cond}」` : ''}, 소의 어느 부위에서 왔는지와 만든 나라는 판매처 확인 필요` });
  const items = src.split(/[,;\n、。]+/).map((s) => s.trim()).filter((s) => s.length >= 2).length;
  const banOn = banList().filter((e) => e.on).length;
  const base = `대조 범위: 식약처 지정 반입차단 대상 원료·성분 ${banOn}개(${safeText(BAN.made || '', 12)} 받음)와 식약처 해외직구 위해식품(국내 반입 차단) 기록 ${JIK.length.toLocaleString('en-US')}건의 「차단 사유 성분」 칸(${META.made} 기준, 성분 갈래 ${B.groups.length}개), 성분표에서 읽은 항목 약 ${items}개, 글자 대조라 같은 성분표면 언제나 같은 결과`;
  const nm = nmOf;
  const recOf = (G) => (G.n ? `이 성분을 사유로 식약처가 국내 반입을 막은 직구 제품 기록 ${G.n.toLocaleString('en-US')}건` : '이 성분을 사유로 막힌 직구 제품 기록은 받아 둔 자료에 없음');
  const one = (h, i) => `${i + 1}) ${nm(h.G)} | 성분표 표기 「${h.piece}」 | ${h.ban ? HO(h.ban) + ' | ' : ''}${recOf(h.G)}${h.G.note ? ' | 참고: ' + h.G.note : ''}${h.G.n ? `\n   최근 기록: ${exLine(h.G.ex)}` : ''}`;
  const softTxt = soft.length ? `\n[확인 필요 ${soft.length}개] 아래 성분은 「차단 사유 성분」 개수에 들지 않는 따로 볼 성분\n` + soft.map((h, i) => `${i + 1}) ${nm(h.G)} | 성분표 표기 「${h.piece}」 | ${h.why}${h.ban && !h.banIn ? ` | ${HO(h.ban)}` : ''}${h.G.n && !h.cnt ? ` | 같은 사유로 막힌 기록 ${h.G.n.toLocaleString('en-US')}건` : ''}`).join('\n') : '';
  // 1.8.0 코드 검토(L6): 이름 풀이가 지정 이름과 글자가 같은 것(지정 성분으로 보이는 것)과 한글 표기가 한 글자만 다른 것(「오스타민D」)을 나눠 보임,
  // 한 글자 차이만 있으면 판정 문구를 「사지 않는 쪽」이 아니라 「같은 성분인지 확인」으로
  const nearH = nearL.filter((h) => h.kind === 'hint'), near1 = nearL.filter((h) => h.kind !== 'hint');
  const nearLine = (h, i) => `${i + 1}) ${nm(h.G)} | 성분표 표기 「${h.piece}」 | ${h.why} | ${HO(h.ban)}${h.G.n ? ` | 같은 성분을 사유로 막힌 기록 ${h.G.n.toLocaleString('en-US')}건` : ''}`;
  const nearTxt = (nearH.length ? `\n[확인 필요: 지정 성분으로 보이는 것 ${nearH.length}개] 아래 성분은 성분표 글자를 바로 대조해 찾은 것이 아니라서 「차단 사유 성분」 개수에 들지 않지만, 이름 풀이가 식약처 지정 반입차단 대상 원료·성분의 이름과 같음\n` + nearH.map(nearLine).join('\n') : '') +
    (near1.length ? `\n[확인 필요: 지정 성분과 한 글자 다른 표기 ${near1.length}개] 아래 표기는 식약처 지정 반입차단 대상 원료·성분의 한글 이름과 한 글자만 달라 같은 성분인지 알 수 없음(다른 성분일 수 있음), 「차단 사유 성분」 개수에 들지 않음\n` + near1.map(nearLine).join('\n') : '');
  const nearHead = (nearH.length ? `, 지정 성분으로 보이는 것 ${nearH.length}개` : '') + (near1.length ? `, 지정 성분과 한 글자 다른 표기 ${near1.length}개` : '');
  const also = `\n대조 범위 밖: 성분표에 적히지 않은 성분, 제품 자체의 회수·차단 기록`;
  const srcLine = `\n출처: 식약처 식품안전나라 국내 반입차단 대상 원료·성분, 해외직구 위해식품 목록`;
  if (!hits.length) {
    if (nearH.length)
      return `${base}\n[결과: 차단 사유 성분 못 찾음${nearHead}] 성분표 글자에서 차단 사유 성분과 같은 이름은 못 찾았지만, 식약처 지정 반입차단 대상 원료·성분으로 보이는 것이 있음${nearTxt}${softTxt}${unmTxt}\n판정 문구: 【판정】 지정 성분으로 보이는 것 ${nearH.length}개 있음, 사기 전이면 사지 않는 쪽을 권해요\n판정의 뜻: 성분표 글자가 지정 이름과 바로 맞지는 않았지만 이름 풀이가 식약처 지정 반입차단 대상 원료·성분의 이름과 같음, 포장의 성분 이름으로 한 번 더 확인 필요, 안전하다는 뜻이 아님\n할 일(사용자에게 전할 내용): 사기 전이면 사지 않기, 이미 주문했으면 판매처에 성분 이름을 확인하고 주문 취소·환불을 문의하기, 이미 받았으면 드시기 전에 의사·약사에게 성분표를 보여 주고 물어보기${also}${srcLine}`;
    if (near1.length)
      return `${base}\n[결과: 차단 사유 성분 못 찾음${nearHead}] 성분표 글자에서 차단 사유 성분과 같은 이름은 못 찾았고, 식약처 지정 반입차단 대상 원료·성분의 한글 이름과 한 글자만 다른 표기가 있음${nearTxt}${softTxt}${unmTxt}\n판정 문구: 【판정】 지정 성분과 한 글자 다른 표기 ${near1.length}개 있음, 같은 성분인지 확인이 필요해요\n판정의 뜻: 한 글자 차이는 표기가 흔들린 같은 성분일 수도, 이름이 비슷한 다른 성분일 수도 있음, 포장의 영어 성분 이름으로 확인 필요, 안전하다는 뜻이 아님\n할 일(사용자에게 전할 내용): 포장이나 판매 글의 영어 성분 이름을 확인하기, 지정 성분과 같으면 사지 않기${also}${srcLine}`;
    return `${base}\n[결과: 차단 사유 성분 못 찾음] 성분표에서 차단 사유 성분과 같은 이름을 못 찾음${softTxt}${unmTxt}\n판정 문구: 【판정】 차단 사유 성분 못 찾음(안전하다는 뜻은 아니에요)\n판정의 뜻: 식약처 지정 성분과 지금까지 차단된 제품의 사유 성분만 본 결과라 목록에 없는 새 성분이나 함량 문제는 알 수 없음, 안전하다는 뜻이나 사도 된다는 뜻이 아님${also}${srcLine}`;
  }
  const top = hits[0], ex = top.G.ex[0];
  const why1 = top.ban ? `식약처가 지정한 반입차단 대상 원료·성분이라(지정일 ${top.ban.d}${top.G.n ? `, 같은 사유로 차단된 기록 ${top.G.n.toLocaleString('en-US')}건` : ''}${top.G.n && ex ? ', 예: 기록번호 ' + ex.id : ''})` : `식약처 해외직구 반입 차단 사유 성분이라(같은 사유로 차단된 기록 ${top.G.n.toLocaleString('en-US')}건${ex ? ', 예: 기록번호 ' + ex.id : ''})`;
  return `${base}\n[결과: 차단 사유 성분 ${hits.length}개${nearHead}] 성분표에 식약처 지정 반입차단 대상 성분이나 식약처가 해외직구 제품의 반입을 막을 때 사유로 든 성분이 있음(성분마다 한 줄, 지정일·건수·기록번호 포함)\n` +
    hits.map(one).join('\n') + nearTxt + softTxt + unmTxt +
    `\n판정 문구: 【판정】 차단 사유 성분 ${hits.length}개 있음, 사기 전이면 사지 않는 쪽을 권해요` +
    `\n판정의 뜻: 이 제품이 차단 목록에 올랐다는 뜻이 아니라 성분이 식약처 지정 반입차단 대상이거나 같은 성분 때문에 반입이 막힌 제품 기록이 있다는 뜻(성분 줄마다 지정일·건수), 제품 자체가 목록에 있는지는 이 결과에 들어 있지 않음` +
    `\n할 일(사용자에게 전할 내용): 사기 전이면 사지 않기, 이미 주문했으면 통관에서 폐기·반송될 수 있으니 판매처에 주문 취소·환불을 문의하기, 이미 받았으면 드시기 전에 의사·약사에게 성분표를 보여 주고 물어보기` +
    `\n보낼 말(판매처·구매대행에 보낼 초안, 환불을 보장하는 글은 아님): 「주문한 ${name ? `「${name}」` : '(제품 이름)'}의 성분표에 있는 「${nm(top.G)}」 성분이 ${why1} 통관이 안 될 수 있어 주문 취소·환불을 문의합니다.」` +
    also + `\n출처: 식약처 식품안전나라 국내 반입차단 대상 원료·성분, 해외직구 위해식품 목록(위 기록번호)`;
}

// 시험·점검용: 성분 갈래 수와 위쪽 갈래
// 1.8.0 점검용: 갈래마다 지정 여부·기록 건수·단독 사유 기록 수, 지정 줄마다 붙은 갈래와 찾는 이름
export function ingredBan() { const B = book(); return { groups: B.groups.map((G) => ({ name: G.ko || G.en, cur: !G.auto && !G.nx, auto: !!G.auto, n: G.n, alone: G.alone, bans: (G.bans || []).map((e) => `${e.on ? '' : '해제 '}${e.ho}호 ${e.ko}`) })),
  rows: banList().map((e) => ({ id: e.id, on: e.on, ho: e.ho, d: e.d, ko: e.ko, en: e.en, cond: e.cond, names: e.names, all: e.all, group: e.G ? (e.G.ko || e.G.en) : '' })), near: B.near.map((N) => N.k), bov: B.bov.ban && B.bov.ban.ko }; }
export const ingredName = (G) => nmOf(G);
export function ingredBook() { const B = book(); return { groups: B.groups.length, rows: B.rows, top: B.groups.slice().sort((a, b) => b.n - a.n).slice(0, 12).map((G) => [G.ko || G.en, G.n]), bovine: B.bov.n, auto: B.groups.filter((G) => G.auto).map((G) => `${G.en}[${G.names.join("/")}] ${G.n}건 단독 ${G.alone}`) }; }
