FROM node:22-bookworm-slim

ENV HOME=/home/node \
    EXPO_NO_TELEMETRY=1 \
    NODE_ENV=development

WORKDIR /app

# The official image ships a `node` user with UID/GID 1000, which matches the
# usual host user so bind-mounted source files stay writable.
RUN chown node:node /app \
    && mkdir -p /home/node/.expo \
    && chown -R node:node /home/node

# Install dependencies first so Docker can cache this layer.
COPY --chown=node:node package.json package-lock.json ./
USER node
RUN npm ci

COPY --chown=node:node . .

# Metro / Expo dev server (published for LAN debugging; the phone connects
# through the tunnel URL, so no inbound port is strictly required).
EXPOSE 8081

CMD ["npm", "run", "start:tunnel"]
