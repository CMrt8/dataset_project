# Image du site React D.A.T.A.S.E.T. : build Vite, puis fichiers statiques servis par nginx.
# Construite depuis le dossier frontend/ par Cloud Build (make deploy_web).

# 1. Build : Node + Vite. node_modules et dist ne sont pas envoyés (.gcloudignore).
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# URL de l'API, passée par make deploy_web. Vide : Vite lit .env.production.
ARG VITE_API_URL=""
RUN if [ -z "$VITE_API_URL" ]; then unset VITE_API_URL; fi && npm run build

# 2. Service : nginx, sur le port 8080 attendu par Cloud Run.
FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
