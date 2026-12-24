# Node 24.24.0 ou plus récent (le serveur refuse de démarrer sinon). Il fournit argon2 et SQLite.
# 1. Les 3 bibliothèques de la connexion partagée, aux versions exactes de package-lock.json, sans lancer aucun de leurs scripts.
FROM node:24-alpine AS bibliotheques
WORKDIR /cairn
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

# 2. L'image finale, sans npm.
FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /cairn
COPY package.json ./
COPY --from=bibliotheques /cairn/node_modules ./node_modules
COPY app ./app
COPY serveur ./serveur
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn* && mkdir /donnees && chown node:node /donnees
USER node
VOLUME /donnees
ENV CAIRN_HOTE=0.0.0.0 PORT=8080 CAIRN_DONNEES=/donnees/cairn.db
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s --start-period=10s CMD ["node", "serveur/sante.mjs"]
# --permission : même si quelqu'un trouvait une faille, le programme ne peut lire que l'appli, n'écrire que la base, et n'en lancer aucun autre.
CMD ["node", "--permission", "--allow-fs-read=/cairn", "--allow-fs-read=/donnees", "--allow-fs-write=/donnees", "--disable-proto=delete", "--disallow-code-generation-from-strings", "serveur/serveur.mjs"]
