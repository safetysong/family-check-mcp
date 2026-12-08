# family-check-mcp

해외직구·회수 먹거리를 공공 자료 원문으로 검사하는 MCP 서버(Streamable HTTP, 주소 `/mcp`).
사기 전에는 성분표를, 산 뒤에는 주문 내역을 식약처 기록과 글자로 대조합니다(판정은 모델이 아니라 코드가 하므로 같은 입력이면 같은 답).

## 도구 11개
- check_import_ingredients: 성분표 글을 식약처 해외직구 위해식품(국내 반입 차단) 기록 5,339건의 「차단 사유 성분」과 대조, 걸린 성분마다 같은 사유로 막힌 기록 수와 기록번호
- check_product_list: 제품 여러 개(주문 내역·장바구니, 30개까지)를 한 번에 확인해 「회수·차단 대상 · 확인 필요 · 기록 없음」으로 나눔, 대상은 이름과 만든 곳(또는 바코드)이 함께 맞을 때만
- check_product_recall, get_recall_record: 제품 하나를 식약처 회수·판매중지, 행정안전부 지난 회수 기록, 해외직구 위해식품 목록에서 확인
- check_health_ingredient: 건강기능식품 원료의 인정 기능과 섭취 주의
- find_benefit, check_scam_message, check_weather_warning, find_sources: 먹거리와 함께 도는 소문(지원금·사기 문자·특보·출처) 확인
- find_saved_verdict, save_verdict: 판정 기록(개인 정보는 가려서 저장, 성분표와 주문 내역은 저장하지 않음)

## 띄우기
- `docker build -t family-check-mcp . && docker run -p 8000:8000 family-check-mcp`
- 바깥 꾸러미 없이 Node 22 기본 기능만 씀, 포트는 `PORT`(없으면 8000)
- 실행 이미지에는 npm·yarn이 없음(깨끗한 alpine 위에 node 실행 파일과 C++ 라이브러리만 올림, 취약점 검사 Trivy 치명·높음 0건)

## 환경 변수(열쇠는 시크릿으로)
- `FOOD_KEY` 식품안전나라, `DATA_KEY` 공공데이터포털, `SAFETYDATA_KEY` 재난안전데이터공유플랫폼, `CLAUDE_API_KEY` 출처 찾기
- 선택: `SOURCES_DAILY_CAP`(출처 찾기 하루 상한, 기본 100)
- 열쇠가 없으면 그 도구는 저장해 둔 자료(`data/`)로 답하거나 「확인 못 함」으로 답함(성분표 대조와 직구 차단 조회는 열쇠 없이도 됨)

## 자료
- `data/`는 공공 자료를 정리한 것(식약처 식품안전나라, 행정안전부, 공공데이터포털), 만든 날은 `data/meta.json`
- 회수·판매중지 목록은 열쇠가 있으면 30분마다 새로 조회, 해외직구 위해식품 목록은 받아 둔 날 기준
