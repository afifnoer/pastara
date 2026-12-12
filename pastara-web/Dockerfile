# Stage 1: Build Vite React TypeScript SPA
FROM node:22-alpine AS builder
WORKDIR /app

# Install dependensi berdasarkan lockfile untuk optimasi Docker layer cache
COPY package.json package-lock.json ./
RUN npm ci

# Salin seluruh source code frontend
COPY . .

# Build-time environment variables untuk Vite (disuntikkan saat npm run build)
ARG VITE_API_MODE=mock
ARG VITE_API_BASE_URL=http://localhost:8000/api/v1
ARG VITE_SHOW_DEMO_ACCOUNTS=
ENV VITE_API_MODE=$VITE_API_MODE
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_SHOW_DEMO_ACCOUNTS=$VITE_SHOW_DEMO_ACCOUNTS

# TypeScript check + bundle produksi Vite
RUN npm run build

# Stage 2: Serve static bundle dengan Nginx
FROM nginx:1.27-alpine

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/40-env-config.sh /docker-entrypoint.d/40-env-config.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-env-config.sh \
    && chmod +x /docker-entrypoint.d/40-env-config.sh
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
