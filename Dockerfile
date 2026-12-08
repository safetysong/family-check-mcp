# Be My Agent 「MCP Server 배포」(Git 소스 빌드)용, 바깥 꾸러미 없이 Node 기본 기능만 씀
# 이 서버는 실행에 npm이 필요 없어서 기본 이미지에 딸린 npm·yarn·corepack을 지우고,
# 지운 결과만 한 겹으로 다시 담는다(옛 겹에 npm 파일이 남지 않게).
# 1.0 검수 반려 사유(npm 안의 cross-spawn 취약점)에 대한 조치, Trivy 검사 높음·치명 0건(2026-12-08)
FROM node:22-alpine AS base
RUN rm -rf /usr/local/lib/node_modules /opt/yarn-* /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg

FROM scratch
COPY --from=base / /
WORKDIR /app
COPY package.json server.js ./
COPY src ./src
COPY data ./data
ENV PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin NODE_ENV=production PORT=8000
EXPOSE 8000
USER node
CMD ["node", "server.js"]
