FROM node:24-bookworm-slim AS build
WORKDIR /service
COPY services/inference/package.json services/inference/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY services/inference/tsconfig.json ./
COPY services/inference/src ./src
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim AS runtime
WORKDIR /service
ENV NODE_ENV=production \
    INFERENCE_SERVICE_HOST=0.0.0.0 \
    INFERENCE_SERVICE_PORT=3101
COPY --chown=node:node --from=build /service/dist ./dist
COPY --chown=node:node --from=build /service/node_modules ./node_modules
COPY LICENSE README.md ./
USER node
EXPOSE 3101
CMD ["node", "dist/main.js"]
