// 성분표 대조: 성분표 글을 식약처 해외직구 위해식품(국내 반입 차단) 기록의 「차단 사유 성분」 칸과 글자로 견줌
// 판정은 모델이 아니라 이 코드가 함(같은 성분표면 언제나 같은 답), 제품 수와 기록 예는 자료에서 셈
// 「이 성분을 사유로 막힌 제품이 있다」와 「이 제품이 차단 목록에 있다」는 다른 말이라 답에서 꼭 나눠 적음
import JIK from '../data/jik.json' with { type: 'json' };
import META from '../data/meta.json' with { type: 'json' };
import { safeText, q } from './safe.js';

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
  ['카스카라 사그라다', 'Cascara Sagrada', [/(?<![a-z])cascara(?![a-z])(?!\s*\(?\s*(?:coffee|cherry|tea))/, 'cascaroside', 'rhamnus purshiana', 'frangula purshiana', 'カスカラサグラダ', /카스카라(?!\s*(?:커피|티|차))/]],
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
  ['빈포세틴', 'Vinpocetine', ['vinpocetine', 'vinpocetin', 'lesser periwinkle', 'vinca minor', '빈포세틴', 'ビンポセチン']],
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
  ['glibenclamide', '글리벤클라미드', [W('glibenclamid[ea]?'), 'glyburide', W('glipi[sz]id[ea]?'), '글리피짓', '글리피지드', '格列本脲']],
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
const SKIP = /오염|검출|초과|가능성|용액|곤약|konjac|우피|유피|collagen|gelatin|bovine|^powder$|^pea$|^\d|^s4$|^rhubarb$|^testosterone$|^poppy$|buckthorn|^silver$/;
const BOVINE = /(?:bovine|beef|cow)[\s-]*(?:hide[\s-]*)?(?:collagen|gelatine?)|(?:collagen|gelatine?)[^,;\n]{0,40}?(?<![a-z])(?:bovine|beef|cow)(?![a-z])|(?:bovine|beef)[\s-]*hide|우피|(?<![가-힣])소\s*(?:가죽|유래)|(?:콜라겐|젤라틴)\s*\(\s*소(?![가-힣])|(?<![가-힣])소\s*(?:콜라겐|젤라틴)/g;
const BOVINE_G = /우피|유피|bovine|beef/i;
const COCOA = /cocoa|cacao|chocolate|코코아|카카오|초콜릿/;
// 「melatonin-free」「no yohimbe」「멜라토닌 무첨가」처럼 없다고 적은 것은 뺌
// 12/08 재검토: 「Non-Melatonin」「zero melatonin」「0% THC」「Free of: A, B」「멜라토닌 미포함」「メラトニン不使用」「Melatonin: 0 mg」도 없다는 말
// 12/09 시험지 4: 다른 나라 말의 없다는 말(인도네시아어 「Tidak mengandung」「Tanpa」, 스페인어 「Sin」「No contiene」, 독일어 「Ohne」, 프랑스어 「Sans」, 베트남어·태국어)
const NEG = '(?:\\bno|\\bnever any|free of|free from|without|excludes?|excluding|not contain(?:s|ing)?|does not contain|do not contain' +
  '|\\btidak mengandung|\\btanpa|\\bbebas(?: dari)?|\\bsin|\\blibre de|\\bno contiene|\\bohne|\\bfrei von|\\benth[aä]lt keine?n?|\\bsans|\\bne contient pas de?|\\bsenza|\\bnon contiene|\\bsem|\\bn[aã]o cont[eé]m|không chứa|không có|ไม่มี|ปราศจาก|ไม่ผสม)';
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
const NOT_TAIL = /^(?:[ \t]*(?:[・·\/&]|및|와|과|や|と)[ \t]*[^\s,、。.;:\d・·\/]{1,20}){1,8}[ \t]*(?:은|는|이|가|を|は|が)?[ \t]*(?:무첨가|미함유|미포함|불포함|무함유|미첨가|미사용|불검출|不使用|無添加|不含|フリー|含まれていません|含まない|free\b)/;
// 12/09 시험지 4: 「senna and cascara free」「melatonin, valerian or kava free」처럼 영어로 이름을 and·or로 이은 뒤 free(사이에 숫자 없음, 마지막은 and·or·&로 이어져야 함)
const NOT_TAIL_EN = /^(?:[ \t]*,[ \t]*[a-z][a-z' -]{1,24}?){0,4}[ \t]*,?[ \t]*(?:and|or|&)[ \t]+[a-z][a-z' -]{1,24}?[ \t-]*free\b(?![ \t-]*form)/;
// 사이의 숫자는 가짓수를 세는 말일 때만 넘어감(「유사물질 54종 불검출」)
const NOT_TAIL_TEST = /^(?:[^.。;\n\d]|\d+(?=[ \t]*(?:종|種|种|개|가지|항목|項目|项|items?|compounds?|substances?|analogu?es?|drugs?))){0,80}?(?:불검출|검출되지[ \t]*않|검출[ \t]*안[ \t]*됨|不検出|検出されず|検出せず|not detected|none detected)/;
// 일본어는 없다는 말이 문장 끝에 옴(「シルデナフィル等の医薬品成分は含まれていません」), 이름을 「、」로 늘어놓은 뒤에 와도 같음(사이에 함량 숫자가 없을 때만)
const NOT_TAIL_JA = /^(?:[、・][^。、,\n\d]{1,20}){0,6}[^。、,\n\d]{0,30}?(?:含まれていません|含まれておりません|含みません|含まない|使用していません|使用しておりません|配合していません|入っていません)/;
// 우리말·일본어는 없다는 말이 뒤에 옴(「멜라토닌을 넣지 않은」「メラトニンは含まれていません」)
// 이름과 없다는 말 사이에 「추출물」「분말」 같은 꼴 말이 끼어도 같음(「카바 추출물 무첨가」)
const FORM_KO = '(?:[ \\t]*(?:추출물|추출분말|추출액|추출|분말|가루|뿌리|잎|오일|성분|나무|열매|껍질|씨앗|줄기|젤라틴|콜라겐|エキス末|エキス|抽出物)){0,2}';
const NOT_AFTER_KO = new RegExp('^' + FORM_KO + /[ \t]*(?:\([^)]{0,20}\))?[ \t]*(?:(?:이|가|은|는|을|를|도)[ \t]*)?(?:미포함|불포함|무함유|미첨가|미사용|無[ \t]*첨가|없는|없음|없습니다|없어요|(?:들어[ \t]*있|넣|쓰|사용하|첨가하|함유하|포함하)지[ \t]*않|(?:は|を|が)?[ \t]*(?:含まれていません|含まない|含みません|使用していません|配合していません))/.source);
// 함량이 0으로 적힌 것(「Melatonin: 0 mg」「멜라토닌 0mg」), 0.5 mg은 아님
// 12/09 시험지 4: 표 모양 성분표는 이름과 함량 사이가 멀고(「Yohimbine HCl          0 mg」, 점선) 염 이름·괄호가 낌, 시험성적서는 「ND」「<LOQ」로 적음
// → 긴 띄어쓰기·점선은 skip에서 한 칸으로 줄인 뒤 봄
const ZERO_AFTER = /^(?:[ \t]*(?:hcl|hydrochloride|hbr|citrate|extract|powder|isolate|root|leaf|bark|\([^)\n]{0,40}\))){0,3}[ \t]*[:：]?[ \t]*\(?[ \t]*(?:0(?:\.0+)?[ \t]*(?:mg|mcg|µg|μg|g|iu|%|밀리그램|毫克|微克|克|ミリグラム)(?![a-z])|none\b|nd\b|n\.d\.?(?![a-z])|not[ \t]+detected|<[ \t]*lo[qd]\b)/;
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
// 답에 싣는 자료의 이름·만든 곳·나라는 공공 자료에서 온 바깥 글이라 정제함
const exLine = (L) => L.map((x) => `${x.id} ${q(x.n, 50)}(만든 곳 ${q(x.m, 60, '모름')}, 나라 ${q(x.c, 30, '모름')}, ${safeText(kd(x.d), 20)} 등록)`).join(' · ');
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
// 자동 갈래의 이름(G.en)은 자료의 사유 칸에서 온 글이라 정제함
const nmOf = (G) => (G.ko ? `${G.ko}(${G.en})` : safeText(G.en, 80));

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

export function checkImportIngredients(a) {
  // 12/09 시험지 4: 줄 끝 붙임표로 갈린 이름(「Dehydroepi-⏎androsterone」)은 이어 붙여 봄(다음 줄이 소문자로 시작할 때만)
  const src = clean([a.label_text].concat(a.ingredients || []).filter(Boolean).join('\n')).slice(0, 8000);
  // 사용자가 보낸 제품 이름은 답에 다시 실리므로 정제함
  const name = safeText(a.product_name, 80);
  if (src.replace(/\s/g, '').length < 3)
    return '[결과: 성분표 없음] 성분표 글이 비어 있음(label_text에 성분표 글 Supplement Facts, Ingredients, 원재료명이 있어야 대조함)';
  const B = book();
  // 없다는 말 뒤 목록(「Does not contain 5-HTP, yohimbe」)인지 볼 때 씀: 그 사이에 다른 차단 사유 성분 이름이 있는지(돌고 있는 갈래 규칙의 자리는 그대로 둠)
  const anyGroup = (seg) => B.groups.some((G) => { const li = G.rx.lastIndex; G.rx.lastIndex = 0; const r = G.rx.test(seg); G.rx.lastIndex = li; return r; });
  // 12/09 코드 검토: 줄 끝 붙임표를 이어 붙이기만 하면 「Yohimbe-⏎bark」가 「Yohimbebark」가 되어 못 찾음 → 원문을 먼저 훑고, 이은 글에서 새로 찾은 갈래만 더함
  const scan = (src) => {
  const t = src.toLowerCase();
  const same = t.length === src.length;
  const hits = [], soft = [];
  // 없다는 말·효능 글에 나온 이름은 뺌, 뒤에 함량이 붙어 있으면 「No artificial colors Melatonin 5 mg」처럼 앞의 없다는 말과 상관없는 성분 줄
  const skip = (i, j) => {
    // 표 모양의 긴 띄어쓰기와 점선(「CBD ......... 0 mg」)은 한 칸으로 줄여서 봄
    const far = t.slice(j, j + 260).replace(/-[ \t]*\r?\n[ \t]*/g, '-').replace(/[ \t]*[.…·]{3,}[ \t]*|[ \t]{2,}/g, ' ');
    const pre = t.slice(Math.max(0, i - 100), i), post = far.slice(0, 60);
    if (ZERO_AFTER.test(post) || NOT_BEFORE.test(pre) || NOT_AFTER.test(post) || NOT_AFTER_KO.test(post)) return true;
    const dose = DOSE_AFTER.test(post);
    const nlm = NOT_LIST.exec(pre);
    if (((nlm && anyGroup(nlm[1])) || NOT_LIST_ZH.test(pre) || NOT_TAIL.test(post) || NOT_TAIL_EN.test(post) || NOT_TAIL_JA.test(post) || NOT_TAIL_ZH.test(post) || NOT_TAIL_TEST.test(far.slice(0, 100))) && !dose) return true;
    return (CLAIM_BEFORE.test(pre) || CLAIM_AFTER.test(post)) && !dose;
  };
  const txt = same ? src : t;
  // 답에 싣는 성분표 조각은 정제함(대조는 정제 전 원문으로 이미 끝남)
  const pieceOf = (i, j) => { const word = txt.slice(i, j); let p = cut(around(txt, i, j), 90); if (!p.includes(word)) p = (i > 30 ? '…' : '') + txt.slice(Math.max(0, i - 30), j + 30).replace(/\s+/g, ' ').trim() + '…'; return safeText(p, 120); };
  for (const G of B.groups) {
    // 12/09 시험지 4: 같은 갈래의 성분이 여럿이면(「Ibutamoren, RAD140, GW-501516」) 첫 번째만 보여 나머지를 놓친 것처럼 됨 → 표기를 넷까지 모두 보임
    G.rx.lastIndex = 0; let m; const found = [];
    while ((m = G.rx.exec(t))) {
      if (!m[0]) { G.rx.lastIndex++; continue; }
      const i = m.index, j = i + m[0].length;
      if (skip(i, j)) continue;
      if (G.en === 'Cannabinoids' && /^(?:hemp|cannabi|대마|헴프)/.test(m[0]) && HEMP_FOOD.test(around(t, i, j))) continue;
      // 커피열매 껍질(cascara)은 카스카라 사그라다(갈매나무 껍질)와 다른 것
      // 12/09 코드 검토: 넓은 창으로 보면 옆 성분의 coffee 때문에 진짜 카스카라(「Cascara 200mg, Green Coffee Bean 400mg」)를 지움
      // → 같은 성분 덩이 안에 coffee·cherry가 있거나, 괄호 속 딴 이름 「(cascara)」이고 바로 앞 90자에 있을 때만 뺌
      if (G.en === 'Cascara Sagrada' && /^(?:cascara|카스카라)$/.test(m[0])) {
        const chunk = around(t, i, j), paren = t[i - 1] === '(' && t[j] === ')';
        if (!SAGRADA.test(chunk) && (COFFEE.test(chunk) || (paren && COFFEE.test(t.slice(Math.max(0, i - 90), i))))) continue;
      }
      found.push({ i, j }); if (found.length >= 16) break;
    }
    if (!found.length && G.cs && same) { const c = G.cs.exec(src); if (c && !skip(c.index, c.index + c[0].length)) found.push({ i: c.index, j: c.index + c[0].length }); }
    if (!found.length) continue;
    let pieces = [...new Set(found.map((f) => pieceOf(f.i, f.j)))];
    // 제목 줄(「Active Cannabinoids per gummy:」)은 성분 줄이 따로 있으면 뺌
    const body = pieces.filter((p) => !/[:：]$/.test(p)); if (body.length) pieces = body;
    const h = { G, piece: pieces.slice(0, 4).join(' · ') + (pieces.length > 4 ? ` 외 ${pieces.length - 4}곳` : '') };
    // 코코아·카카오에 원래 든 테오브로민은 따로 넣은 것인지 성분표로는 알 수 없음
    if (G.en === 'Theobromine' && COCOA.test(t) && !DOSE_AFTER.test(t.slice(found[0].j, found[0].j + 40))) soft.push({ ...h, why: '코코아·카카오에 원래 들어 있는 성분, 따로 넣은 테오브로민인지는 성분표로 알 수 없음' });
    else hits.push(h);
  }
  return { t, same, txt, skip, pieceOf, hits, soft };
  };
  const { t, same, txt, skip, pieceOf, hits, soft } = scan(src);
  const joined = src.replace(/([A-Za-z])-[ \t]*\r?\n[ \t]*(?=[a-z])/g, '$1');
  if (joined !== src) { const Q = scan(joined), has = (G) => hits.some((h) => h.G === G) || soft.some((h) => h.G === G); for (const h of Q.hits) if (!has(h.G)) hits.push(h); for (const h of Q.soft) if (!has(h.G)) soft.push(h); }
  // 에이전트의 이름 풀이(name_hints): 성분표에 적힌 낯선 이름(화학 이름·다른 나라 말·옛 이름)을 에이전트가 널리 쓰는 이름으로 풀어 주면 그 이름으로 기록을 대조함
  // 성분표에 실제로 그 글자가 있을 때만, 없다는 말이 붙은 자리는 빼고, 글자 대조로 찾은 것이 아니라서 「차단 사유 성분 있음」에 세지 않고 「확인 필요」로 보임
  for (const hint of (Array.isArray(a.name_hints) ? a.name_hints : []).slice(0, 12)) {
    const w = clean(hint && hint.as_written).toLowerCase().replace(/\s+/g, ' ').trim(), c = clean(hint && hint.common_name).toLowerCase().trim();
    if (w.length < 3 || w.length > 80 || c.length < 3 || c.length > 80) continue;
    const tt = t.replace(/\s/g, ' '), an = /[a-z0-9]/; let i = -1, p = -1;
    while ((p = tt.indexOf(w, p + 1)) >= 0) { if ((an.test(w[0]) && an.test(tt[p - 1] || ' ')) || (an.test(w[w.length - 1]) && an.test(tt[p + w.length] || ' '))) continue; if (!skip(p, p + w.length)) { i = p; break; } }
    if (i < 0) continue;
    const G = B.groups.find((g) => { g.rx.lastIndex = 0; const m = g.rx.exec(c); return m && m[0].length >= 3; });
    if (!G || hits.some((h) => h.G === G) || soft.some((h) => h.G === G)) continue;
    soft.push({ G, piece: pieceOf(i, i + w.length), why: `성분표의 ${q(txt.slice(i, i + w.length), 60)}을(를) 에이전트가 「${nmOf(G)}」의 다른 이름으로 풀이한 것(글자 대조로 찾은 것이 아님), 맞는 풀이인지는 포장의 성분 이름으로 확인 필요` });
  }
  hits.sort((p, q) => q.G.n - p.G.n);
  BOVINE.lastIndex = 0; let bm = BOVINE.exec(t);
  while (bm && skip(bm.index, bm.index + bm[0].length)) bm = BOVINE.exec(t);
  if (bm) soft.push({ G: { ko: '소 유래 콜라겐·젤라틴', en: 'Bovine collagen, gelatin', n: B.bov.n, ex: B.bov.ex, note: '' }, piece: safeText(cut(around(same ? src : t, bm.index, bm.index + bm[0].length), 90), 120),
    why: `「우피(소가죽) 유래 원료 사용」을 사유로 막힌 제품이 있음(기록의 만든 나라: ${safeText(B.bov.top, 80)}), 소의 어느 부위에서 왔는지와 만든 나라는 판매처 확인 필요` });
  const items = src.split(/[,;\n、。]+/).map((s) => s.trim()).filter((s) => s.length >= 2).length;
  const base = `대조 범위: 식약처 해외직구 위해식품(국내 반입 차단) 기록 ${JIK.length.toLocaleString('en-US')}건의 「차단 사유 성분」 칸(${META.made} 기준, 성분 갈래 ${B.groups.length}개), 성분표에서 읽은 항목 약 ${items}개, 글자 대조라 같은 성분표면 언제나 같은 결과`;
  const nm = nmOf;
  const one =(h, i) => `${i + 1}) ${nm(h.G)} | 성분표 표기 「${h.piece}」 | 이 성분을 사유로 식약처가 국내 반입을 막은 직구 제품 기록 ${h.G.n.toLocaleString('en-US')}건${h.G.note ? ' | 참고: ' + h.G.note : ''}\n   최근 기록: ${exLine(h.G.ex)}`;
  const softTxt = soft.length ? `\n[확인 필요 ${soft.length}개] 아래 성분은 「차단 사유 성분」 개수에 들지 않는 따로 볼 성분\n` + soft.map((h, i) => `${i + 1}) ${nm(h.G)} | 성분표 표기 「${h.piece}」 | ${h.why}${h.G.n ? ` | 같은 사유로 막힌 기록 ${h.G.n.toLocaleString('en-US')}건` : ''}`).join('\n') : '';
  const also = `\n이 대조로 알 수 없는 것: 성분표에 안 적고 몰래 넣은 약 성분, 제품 자체가 차단·회수 목록에 있는지(제품 확인 도구: check_product_recall${name ? `, 제품 이름 「${name}」` : ''})`;
  if (!hits.length)
    return `${base}\n[결과: 차단 사유 성분 못 찾음] 성분표에서 차단 사유 성분과 같은 이름을 못 찾음${softTxt}\n판정 문구: 【판정】 차단 사유 성분 못 찾음(안전하다는 뜻은 아니에요)\n판정의 뜻: 지금까지 차단된 제품의 사유 성분만 본 결과라 목록에 없는 새 성분이나 함량 문제는 알 수 없음, 안전하다는 뜻이나 사도 된다는 뜻이 아님${also}\n출처: 식약처 식품안전나라 해외직구 위해식품 목록`;
  const top = hits[0], ex = top.G.ex[0];
  return `${base}\n[결과: 차단 사유 성분 ${hits.length}개] 성분표에 식약처가 해외직구 제품의 반입을 막을 때 사유로 든 성분이 있음(성분마다 한 줄, 건수와 기록번호 포함)\n` +
    hits.map(one).join('\n') + softTxt +
    `\n판정 문구: 【판정】 차단 사유 성분 ${hits.length}개 있음, 사기 전이면 사지 않는 쪽을 권해요` +
    `\n판정의 뜻: 이 제품이 차단 목록에 올랐다는 뜻이 아니라 같은 성분 때문에 반입이 막힌 제품 기록이 성분 줄마다 적힌 건수만큼 있다는 뜻, 제품 자체가 목록에 있는지는 check_product_recall 결과로만 알 수 있음` +
    `\n할 일(사용자에게 전할 내용): 사기 전이면 사지 않기, 이미 주문했으면 통관에서 폐기·반송될 수 있으니 판매처에 주문 취소·환불을 문의하기, 이미 받았으면 드시기 전에 의사·약사에게 성분표를 보여 주고 물어보기` +
    `\n보낼 말(판매처·구매대행에 보낼 초안, 환불을 보장하는 글은 아님): 「주문한 ${name ? `「${name}」` : '(제품 이름)'}의 성분표에 있는 「${nm(top.G)}」 성분이 식약처 해외직구 반입 차단 사유 성분이라(같은 사유로 차단된 기록 ${top.G.n.toLocaleString('en-US')}건${ex ? ', 예: 기록번호 ' + ex.id : ''}) 통관이 안 될 수 있어 주문 취소·환불을 문의합니다.」` +
    also + `\n출처: 식약처 식품안전나라 해외직구 위해식품 목록(위 기록번호)`;
}

// 시험·점검용: 성분 갈래 수와 위쪽 갈래
export function ingredBook() { const B = book(); return { groups: B.groups.length, rows: B.rows, top: B.groups.slice().sort((a, b) => b.n - a.n).slice(0, 12).map((G) => [G.ko || G.en, G.n]), bovine: B.bov.n }; }
