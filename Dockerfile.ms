# Be My Agent 「MCP Server 배포」(Git 소스 빌드)용, 바깥 꾸러미 없이 Node 기본 기능만 씀
# 이 서버는 실행에 npm이 필요 없어서, 기본 이미지에서 node 실행 파일과 그에 필요한 C++ 라이브러리만 가져와 깨끗한 alpine 위에 올린다
# (1.0 검수 반려 사유였던 npm 안의 cross-spawn 취약점이 어느 겹에도 남지 않음)
FROM node:22-alpine AS base

FROM alpine:3.22
RUN addgroup -g 1000 node && adduser -u 1000 -G node -s /bin/sh -D node
COPY --from=base /usr/local/bin/node /usr/local/bin/node
COPY --from=base /usr/lib/libstdc++.so.6* /usr/lib/libgcc_s.so.1 /usr/lib/
WORKDIR /app
COPY package.json server.js ./
COPY src ./src
COPY data ./data
ENV NODE_ENV=production PORT=8000
EXPOSE 8000
USER node
CMD ["node", "server.js"]
