// 플랫폼 안 배포판 입구(12/08 검수 반려 뒤): 클라우드플레어 워커 코드(src/)를 그대로 Node 서버로 돌린다
// Be My Agent 「MCP Server 배포」(Git 소스 빌드)가 Dockerfile로 이 파일을 띄운다, 포트는 PORT(없으면 8000)
// 클라우드플레어 KV(VERDICTS) 대신 메모리 저장소를 쓴다(컨테이너가 다시 뜨면 판정 기록은 비워짐)
import http from 'node:http';
import worker from './src/index.js';

class MemoryKV {
  constructor() { this.m = new Map(); }
  live(k) {
    const e = this.m.get(k);
    if (e && e.exp && e.exp < Date.now()) { this.m.delete(k); return null; }
    return e || null;
  }
  async get(k, type) {
    const e = this.live(k);
    if (!e) return null;
    if (type === 'json') { try { return JSON.parse(e.v); } catch { return null; } }
    return e.v;
  }
  async put(k, v, opts = {}) {
    const ttl = Number(opts.expirationTtl) || 0;
    this.m.set(k, { v: String(v), meta: opts.metadata ?? null, exp: ttl ? Date.now() + ttl * 1000 : 0 });
  }
  async delete(k) { this.m.delete(k); }
  async list({ prefix = '', limit = 1000 } = {}) {
    const keys = [];
    for (const k of [...this.m.keys()].sort()) {
      if (!k.startsWith(prefix) || !this.live(k)) continue;
      keys.push({ name: k, metadata: this.m.get(k).meta });
      if (keys.length >= limit) break;
    }
    return { keys, list_complete: true };
  }
}

const NAMES = ['FOOD_KEY', 'DATA_KEY', 'SAFETYDATA_KEY', 'CLAUDE_API_KEY', 'MCP_TOKEN', 'SOURCES_DAILY_CAP', 'DEBUG_SOURCES', 'DEV_ROUTES'];
const env = { VERDICTS: new MemoryKV() };
for (const n of NAMES) if (process.env[n]) env[n] = process.env[n];

const MAX_BODY = 1024 * 1024;
const server = http.createServer(async (req, res) => {
  try {
    const chunks = []; let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) { res.writeHead(413).end('too large'); return; }
      chunks.push(c);
    }
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) headers.set(k, Array.isArray(v) ? v.join(', ') : String(v ?? ''));
    const hasBody = !['GET', 'HEAD'].includes(req.method);
    const request = new Request(`http://${req.headers.host || 'localhost'}${req.url}`, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined });
    const r = await worker.fetch(request, env);
    const out = {};
    r.headers.forEach((v, k) => { out[k] = v; });
    res.writeHead(r.status, out);
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error('요청 처리 오류', e);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('서버 오류');
  }
});
const port = Number(process.env.PORT) || 8000;
// 플랫폼이 멈추라고 하면(SIGTERM) 받던 요청만 마치고 바로 끝냄
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); });
server.listen(port, '0.0.0.0', () => console.log(`family-check MCP 서버 준비, 포트 ${port}, 열쇠 ${NAMES.filter((n) => env[n]).join(',') || '없음'}`));
