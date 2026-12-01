FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json server.js catalog.js views.js finance.js commerce-views.js ui.js operations.js operation-views.js backup.js sales-tools.js sales-views.js print-views.js purchase-tools.js purchase-views.js ./
COPY --chown=node:node public ./public
RUN mkdir /app/data && chown node:node /app/data
USER node
EXPOSE 3001
CMD ["node", "server.js"]
