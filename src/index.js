// 생활 소문·제품 확인 서비스: /mcp 는 카카오 빌더 AI 비서가 부르는 입구, 나머지는 개발용 조회
import { handleMcp } from './mcp.js';
const FOOD = 'http://openapi.foodsafetykorea.go.kr/api';

async function foodCount(env, svc) {
  const r = await fetch(`${FOOD}/${env.FOOD_KEY}/${svc}/json/1/1`);
  const t = await r.text();
  try { const j = JSON.parse(t)[svc]; return j?.total_count ?? j?.RESULT?.MSG ?? 'no-data'; }
  catch { return 'error:' + t.slice(0, 80); }
}

async function dataGo(env, path, maxLen = 160) {
  const sep = path.includes('?') ? '&' : '?';
  const r = await fetch(`https://apis.data.go.kr/${path}${sep}serviceKey=${encodeURIComponent(env.DATA_KEY)}`);
  const t = (await r.text()).split(env.DATA_KEY).join('***');
  return `${r.status} ${t.replace(/\s+/g, ' ').slice(0, maxLen)}`;
}
const DATA_TESTS = {
  customsRate: '1220000/retrieveTrifFxrtInfo/getRetrieveTrifFxrtInfo?aplyBgnDt=20261202&weekFxrtTpcd=2',
  easyDrug: '1471000/DrbEasyDrugInfoService/getDrbEasyDrugList?itemName=%ED%83%80%EC%9D%B4%EB%A0%88%EB%86%80&type=json&numOfRows=1',
  durItem: '1471000/DURPrdlstInfoService03/getUsjntTabooInfoList03?type=json&numOfRows=1',
  durIngr: '1471000/DURIrdntInfoService03/getUsjntTabooInfoList02?type=json&numOfRows=1',
  price: 'B551919/ProductPriceInfoService/getProductInfoSvc.do',
};
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/mcp') return handleMcp(req, env);
    // 개발용 조회(/q /dq /oq /sq /health)는 평소 닫아 둠, 쓸 때만 배포 때 --var DEV_ROUTES:on
    if (env.DEV_ROUTES !== 'on') return new Response('준비 중', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (url.pathname === '/q') {
      // 개발용 조회: 식품안전나라 자료를 열쇠 없이 그대로 보기(공개 자료만)
      const svc = url.searchParams.get('svc') || '';
      const a = url.searchParams.get('s') || '1', b = url.searchParams.get('e') || '5';
      const f = url.searchParams.get('f') || '';
      if (!/^[A-Z0-9-]+$/.test(svc) || !/^\d+$/.test(a + b)) return new Response('bad', { status: 400 });
      const r = await fetch(`${FOOD}/${env.FOOD_KEY}/${svc}/json/${a}/${b}${f ? '/' + f : ''}`);
      return new Response((await r.text()).split(env.FOOD_KEY).join('***'), { headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    if (url.pathname === '/dq') {
      // 개발용 조회: 공공데이터포털 의약품·관세·참가격 자료(정해진 기관만)
      const path = url.searchParams.get('p') || '';
      if (!/^(1471000|1220000|B551919|1371000|1360000|1160100|1053000)\/[A-Za-z0-9_./]+$/.test(path)) return new Response('bad', { status: 400 });
      const qs = new URLSearchParams(url.searchParams); qs.delete('p'); qs.delete('n');
      const n = Math.min(Math.max(parseInt(url.searchParams.get('n') || '2000', 10) || 2000, 100), 8000);
      return new Response(await dataGo(env, `${path}?${qs}`, n), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    if (url.pathname === '/oq') {
      const path = url.searchParams.get('p') || '';
      if (!/^gov24\/v3\/(serviceList|serviceDetail|supportConditions)$/.test(path)) return new Response('bad', { status: 400 });
      const qs = new URLSearchParams(url.searchParams); qs.delete('p'); qs.delete('n');
      const n = Math.min(Math.max(parseInt(url.searchParams.get('n') || '2000', 10) || 2000, 100), 8000);
      const r = await fetch(`https://api.odcloud.kr/api/${path}?${qs}&serviceKey=${encodeURIComponent(env.DATA_KEY)}`);
      const t = (await r.text()).split(env.DATA_KEY).join('***');
      return new Response(`${r.status} ${t.replace(/\s+/g, ' ').slice(0, n)}`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    if (url.pathname === '/sq') {
      // 개발용 조회: 행정안전부 재난안전데이터공유플랫폼(회수·판매중지 등), 정해진 주소 모양만
      const path = url.searchParams.get('p') || '';
      if (!env.SAFETYDATA_KEY) return new Response('no key', { status: 500 });
      if (!/^V2\/api\/DSSP-IF-\d{5}$/.test(path)) return new Response('bad', { status: 400 });
      const qs = new URLSearchParams(url.searchParams); qs.delete('p'); qs.delete('n');
      const n = Math.min(Math.max(parseInt(url.searchParams.get('n') || '2000', 10) || 2000, 100), 8000);
      const r = await fetch(`https://www.safetydata.go.kr/${path}?${qs}&serviceKey=${encodeURIComponent(env.SAFETYDATA_KEY)}`);
      const t = (await r.text()).split(env.SAFETYDATA_KEY).join('***');
      return new Response(`${r.status} ${t.replace(/\s+/g, ' ').slice(0, n)}`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    if (url.pathname === '/health') {
      const out = { FOOD_KEY: !!env.FOOD_KEY, DATA_KEY: !!env.DATA_KEY };
      if (env.FOOD_KEY) {
        for (const s of ['I2710', 'I-0040', 'I-0050', 'I0030', 'C003', 'I0760', 'I2715', 'I2810', 'I0490', 'I2620', 'C005', 'I2570', 'I1250'])
          out[s] = await foodCount(env, s);
      }
      if (env.DATA_KEY) for (const [k, v] of Object.entries(DATA_TESTS)) out[k] = await dataGo(env, v);
      return Response.json(out);
    }
    return new Response('준비 중', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};
