FROM node:24-alpine
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --chown=node:node server.mjs ledger.mjs index.html style.css app.js ./
USER node
ENV DB=/data/taschengeld.sqlite
CMD ["node","server.mjs"]
