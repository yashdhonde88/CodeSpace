FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN npm ci --workspace=server --omit=dev

COPY server/src ./server/src
EXPOSE 5000

CMD ["node", "server/src/server.js"]
