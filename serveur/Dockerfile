# Node 24.22.1 ou plus récent : corrige une faille grave et fournit argon2 et SQLite. Aucune dépendance npm.
FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /cairn
COPY package.json ./
COPY app ./app
COPY serveur ./serveur
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn* && mkdir /donnees && chown node:node /donnees
USER node
VOLUME /donnees
ENV CAIRN_HOTE=0.0.0.0 PORT=8080 CAIRN_DONNEES=/donnees/cairn.db
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s --start-period=10s CMD ["node", "serveur/sante.mjs"]
CMD ["node", "serveur/serveur.mjs"]
