FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY . .
RUN npx svelte-kit sync && npm run build

FROM node:24-alpine
RUN apk add --no-cache su-exec
WORKDIR /srv
COPY entrypoint.sh package.json ./
COPY --from=build /src/build ./build

ENV RECIPES=/recipes PORT=8080 PUID=1000 PGID=1000
VOLUME /recipes
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
ENTRYPOINT ["sh", "/srv/entrypoint.sh"]
CMD ["node", "build"]
