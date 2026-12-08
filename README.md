# family-check-mcp

생활 소문·문자·제품을 공공 자료 원문으로 확인하는 MCP 서버(Streamable HTTP, 주소 `/mcp`).

## 도구 9개
- check_product_recall, get_recall_record: 식약처 회수·판매중지, 행정안전부 지난 회수 기록, 해외직구 위해식품 목록
- check_health_ingredient: 건강기능식품 원료의 인정 기능
- find_benefit: 정부 지원금·혜택
- check_scam_message: 문자·메시지 사기 수법
- check_weather_warning: 기상 특보
- find_sources: 정책·사회 소문의 공식 발표·기사 찾기
- find_saved_verdict, save_verdict: 판정 기록(개인 정보는 가려서 저장)

## 띄우기
- `docker build -t family-check-mcp . && docker run -p 8000:8000 family-check-mcp`
- 바깥 꾸러미 없이 Node 22 기본 기능만 씀, 포트는 `PORT`(없으면 8000)

## 환경 변수(열쇠는 시크릿으로)
- `FOOD_KEY` 식품안전나라, `DATA_KEY` 공공데이터포털, `SAFETYDATA_KEY` 재난안전데이터공유플랫폼, `CLAUDE_API_KEY` 출처 찾기
- 선택: `SOURCES_DAILY_CAP`(출처 찾기 하루 상한, 기본 100)
- 열쇠가 없으면 그 도구는 저장해 둔 자료(`data/`)로 답하거나 「확인 못 함」으로 답함

## 자료
- `data/`는 공공 자료를 정리한 것(식약처 식품안전나라, 행정안전부, 공공데이터포털), 만든 날은 `data/meta.json`
