# The hosted learn MCP server. Build: docker build -t learn-mcp .   Run: docker run -p 3000:3000 learn-mcp
# Then add http://<your host>:3000/mcp (behind HTTPS) to Claude as a custom connector.
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY src ./src
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
# Mount a volume here to keep saved research across restarts and deploys.
ENV LEARN_DATA_DIR=/data
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "src/http.js"]
