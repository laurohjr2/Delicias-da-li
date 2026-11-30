FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json server.js catalog.js views.js ./
COPY --chown=node:node public ./public
RUN mkdir /app/data && chown node:node /app/data
USER node
EXPOSE 3000
CMD ["node", "server.js"]
