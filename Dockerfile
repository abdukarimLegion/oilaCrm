# Оилавий Бюджет CRM — bitta konteynerli build (PaaS uchun: deployly.app, Railway, Render...)
# Frontend (React/Vite) build qilinadi va Spring Boot jar ichiga static fayl sifatida joylanadi.
# Natija: bitta servis, bitta port ($PORT) — SPA + /api birga.

# -------- 1. Frontend build (Node) --------
FROM node:22-alpine AS frontend
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# -------- 2. Backend build (Gradle) --------
FROM gradle:8.14.2-jdk21 AS backend
WORKDIR /home/gradle/project
COPY backend/build.gradle.kts backend/settings.gradle.kts backend/gradle.properties ./
COPY backend/gradle gradle
COPY backend/src src
COPY --from=frontend /app/dist src/main/resources/static
RUN gradle bootJar --no-daemon

# -------- 3. Runtime (JRE 21) --------
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=backend /home/gradle/project/build/libs/app.jar app.jar

ENV PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -qO- http://localhost:${PORT}/api/health >/dev/null 2>&1 || exit 1

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
