# Be My Agent 「MCP Server 배포」(Git 소스 빌드)용, 바깥 꾸러미 없이 Node 기본 기능만 씀
FROM node:22-alpine
WORKDIR /app
COPY package.json server.js ./
COPY src ./src
COPY data ./data
ENV NODE_ENV=production PORT=8000
EXPOSE 8000
USER node
CMD ["node", "server.js"]
