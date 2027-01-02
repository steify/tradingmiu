# Versao web estatica do TradingMiu
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY tools ./tools
COPY v5 ./v5
COPY mobile ./mobile
COPY pwa ./pwa
COPY shared ./shared
COPY pine/std ./pine/std
COPY pine/lib ./pine/lib
COPY compiler/build.js ./compiler/build.js
COPY compiler/tsconfig.json ./compiler/tsconfig.json
COPY compiler/src ./compiler/src
COPY assets/sounds ./assets/sounds
COPY assets/fonts ./assets/fonts
COPY vendor/lightweight-charts.standalone.production.js ./vendor/lightweight-charts.standalone.production.js
COPY vendor/phosphor ./vendor/phosphor
# servidores de tempo real permitidos na política da página (tools/csp.js)
COPY vendor/ccxt-ws-hosts.json ./vendor/ccxt-ws-hosts.json
COPY downloads-page.html ./downloads-page.html
COPY legal ./legal
RUN npm ci --ignore-scripts --no-audit --no-fund \
    && node compiler/build.js \
    && node tools/build-web.js

FROM nginx:alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/sec-headers.conf /etc/nginx/snippets/sec-headers.conf
COPY --from=build /app/web/ /usr/share/nginx/html/
COPY vendor /usr/share/nginx/html/vendor
COPY build/icon.png /usr/share/nginx/html/icon.png
COPY build/icon.png /usr/share/nginx/html/build/icon.png
EXPOSE 80
