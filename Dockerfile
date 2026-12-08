# Be My Agent 「MCP Server 배포」(Git 소스 빌드)용, 바깥 꾸러미 없이 Node 기본 기능만 씀
# npm을 넣지 않음: 1.0 검수 반려 사유가 기본 이미지(node:22-alpine)에 딸린 npm 안의 cross-spawn 취약점이었음
# 알파인의 nodejs 꾸러미에는 node 실행 파일만 들어 있음(npm·yarn 없음)
FROM alpine:3.22
RUN apk add --no-cache nodejs && adduser -D -u 10001 app
WORKDIR /app
COPY package.json server.js ./
COPY src ./src
COPY data ./data
ENV NODE_ENV=production PORT=8000
EXPOSE 8000
USER app
CMD ["node", "server.js"]
