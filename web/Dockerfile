FROM node:26-slim AS build
WORKDIR /app
COPY package.json ./
COPY web web
RUN npm install -w web --include-workspace-root=false && npm run build -w web

FROM nginx:alpine
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/web/dist /usr/share/nginx/html
