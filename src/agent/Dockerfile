FROM node:24-alpine AS builder

# hadolint ignore=DL3018
RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY . ./

RUN npm ci && npm run agent:build

WORKDIR /app/agent-deps

COPY src/agent/package.json src/agent/package-lock.json ./

RUN npm ci --omit=dev

FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node --from=builder /app/agent-deps/node_modules ./node_modules

USER node

CMD ["node", "dist/agent/agent/index.js"]
