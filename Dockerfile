FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --fetch-timeout=300000
COPY . .
ARG NEXT_PUBLIC_SITE_URL
ARG RENDER_EXTERNAL_URL
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL:-${RENDER_EXTERNAL_URL}}
# The build needs to load Payload's config. The deployed secret is supplied only at runtime.
RUN test -n "$NEXT_PUBLIC_SITE_URL" && \
    PAYLOAD_SECRET="$(node -p 'require("node:crypto").randomBytes(48).toString("hex")')" npm run build

FROM node:24-bookworm-slim
WORKDIR /app
ARG NEXT_PUBLIC_SITE_URL
ARG RENDER_EXTERNAL_URL
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOST=0.0.0.0 PORT=3000 \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL:-${RENDER_EXTERNAL_URL}} POSTQUEST_DATA_DIR=/data
COPY --from=build /app/package.json /app/tsconfig.json /app/next.config.ts ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/src ./src
COPY --from=build /app/public ./public
COPY --from=build --chown=node:node /app/.next ./.next
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["npm", "start"]
