FROM node:24-alpine AS deps

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build

ARG VITE_COGNITIVE_OS_API_BASE_URL=/
ARG VITE_COGNITIVE_OS_WORKSPACE_ID=default
# Phase 6 强制后端:=true 时前端拒绝静默降级到 mock,后端不可达即报错(需 API_BASE_URL 非空)。
# 是 VITE 编译期变量,必须在 build 阶段注入(见 compose bake args)。
ARG VITE_COGNITIVE_OS_REQUIRE_BACKEND=

ENV VITE_COGNITIVE_OS_API_BASE_URL=${VITE_COGNITIVE_OS_API_BASE_URL}
ENV VITE_COGNITIVE_OS_WORKSPACE_ID=${VITE_COGNITIVE_OS_WORKSPACE_ID}
ENV VITE_COGNITIVE_OS_REQUIRE_BACKEND=${VITE_COGNITIVE_OS_REQUIRE_BACKEND}

COPY . .
RUN npm run build

FROM node:24-alpine AS runtime

ENV HOST=0.0.0.0
ENV NODE_ENV=production
ENV PORT=4180
ENV COGNITIVE_OS_PREVIEW_HOST=0.0.0.0
ENV COGNITIVE_OS_PREVIEW_PORT=4173

WORKDIR /app

COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/server ./server
COPY --from=build --chown=node:node /app/src ./src
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/index.html /app/tsconfig.json /app/tsconfig.app.json /app/tsconfig.node.json /app/vite.config.ts ./

USER node

EXPOSE 4180 4173

CMD ["npm", "run", "backend"]
