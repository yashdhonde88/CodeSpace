FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN npm ci --workspace=server

COPY server ./server
RUN npm run build --workspace=server

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY server/package.json ./server/
RUN npm ci --workspace=server --omit=dev

COPY --from=builder /app/server/dist ./server/dist
EXPOSE 5000

CMD ["node", "server/dist/server.js"]
