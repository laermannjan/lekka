# The app is the same for every kind of processor, so it is only built once
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM node:24-alpine
RUN apk add --no-cache su-exec
WORKDIR /srv
COPY entrypoint.sh package.json ./
COPY --from=build /src/build ./build

ENV RECIPES=/recipes PORT=8080
# Lekka learns its own address from whatever puts https in front of it, such as Tailscale
ENV PROTOCOL_HEADER=x-forwarded-proto HOST_HEADER=x-forwarded-host
# A phone makes a picture smaller before it sends it, but it can still be more than the usual 512 kB
ENV BODY_SIZE_LIMIT=10M
VOLUME /recipes
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
ENTRYPOINT ["sh", "/srv/entrypoint.sh"]
CMD ["node", "build"]
