# Frontend (Next.js) image. Built and run by docker-compose.yml as the "web" service.
# Multi-stage: install deps -> build -> copy only the standalone output into a
# slim runtime image (see `output: "standalone"` in next.config.ts).

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NOTE: NEXT_PUBLIC_* vars are inlined into the browser bundle at *build* time,
# so the api URL has to be a build arg, not a runtime env var. Changing it means
# rebuilding the image (the launcher scripts always pass --build, so that's automatic).
ARG NEXT_PUBLIC_API_URL=http://localhost:8000/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# standalone output doesn't include static assets / public/ — copy them alongside
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
