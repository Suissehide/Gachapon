ARG NODE_VERSION
ARG MIRROR_URL

# Base system image with specific version of node and npm
FROM ${MIRROR_URL}node:${NODE_VERSION} AS node-npm
ARG NPM_VERSION
RUN npm config set audit=false fund=false loglevel=error omit=dev update-notifier=false
RUN npm i -g npm@${NPM_VERSION}

# Built application image
FROM node-npm AS app-build
WORKDIR /usr/src/app

ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
ARG VITE_ENVIRONMENT
ENV VITE_ENVIRONMENT=$VITE_ENVIRONMENT
ARG VITE_DISCORD_INVITE_URL
ENV VITE_DISCORD_INVITE_URL=$VITE_DISCORD_INVITE_URL
# Origine publique du site, lue par scripts/prerender-seo.mjs (canonicals, og:*,
# JSON-LD, sitemap, robots). Non prefixee VITE_ : elle ne sert qu'au script de
# postbuild, jamais au bundle navigateur.
ARG SITE_ORIGIN
ENV SITE_ORIGIN=$SITE_ORIGIN

COPY package.json package-lock.json ./
RUN npm ci --prefer-offline --include=dev --ignore-scripts --loglevel verbose
COPY deploy/conf/nginx.conf ./
COPY vite.config.ts ./
COPY tsconfig.json tsconfig.app.json tsconfig.node.json ./
COPY public ./public
COPY scripts ./scripts
COPY src ./src
COPY index.html ./
RUN npm run build
# Versions compressees servies telles quelles par `gzip_static` (nginx.conf).
RUN find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.svg' -o -name '*.xml' \) -size +1k -exec gzip -9 -k {} +
RUN npm prune --omit=dev --ignore-scripts

# Application image with dist
FROM nginx:alpine AS app

WORKDIR /usr/share/nginx/html
RUN rm /etc/nginx/conf.d/default.conf
COPY --from=app-build /usr/src/app/nginx.conf /etc/nginx/conf.d/default.conf
# Fragment genere par scripts/prerender-seo.mjs pendant `npm run build` : les
# 301 des anciennes URLs publiques, derivees de SEO_ROUTES. Depose hors de la
# racine web (dist-nginx/ et non dist/), et inclus par joker depuis nginx.conf.
COPY --from=app-build /usr/src/app/dist-nginx/ /etc/nginx/snippets/
COPY --from=app-build /usr/src/app/dist/ /usr/share/nginx/html/

ENV NODE_ENV production
EXPOSE 80
