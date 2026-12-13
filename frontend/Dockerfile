# -------- Build (Node) --------
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .
RUN npm run build

# -------- Runtime (nginx 1.27) --------
FROM nginx:1.27-alpine
WORKDIR /usr/share/nginx/html

COPY --from=build /app/dist .
# nginx image'i /etc/nginx/templates/*.template fayllarini env bilan to'ldiradi
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

ENV PORT=80 \
    BACKEND_URL=http://backend:8080 \
    NGINX_ENVSUBST_FILTER="^(PORT|BACKEND_URL)\$"

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://localhost:${PORT}/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
