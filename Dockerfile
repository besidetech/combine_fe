FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package*.json ./
RUN npm ci && chown -R node:node /app
FROM dependencies AS development
COPY --chown=node:node . .
USER node
EXPOSE 8081
CMD ["npm","run","dev","--","--host","0.0.0.0","--port","8081"]
FROM dependencies AS build
COPY . .
RUN npm run build
FROM nginxinc/nginx-unprivileged:1.28-alpine AS production
ENV KEYCLOAK_URL=https://auth.besidetech.it
USER root
RUN mkdir -p /etc/nginx/templates && chown -R 101:101 /etc/nginx/conf.d
COPY --chown=101:101 nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
