# Backend service container for the Ollama-powered books scraper.
FROM mcr.microsoft.com/playwright:v1.52.0-noble

ENV NODE_ENV=production

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY tsconfig.json jest.config.ts ./
COPY backend ./backend
COPY src ./src
COPY test ./test
RUN npm run build && npm prune --omit=dev

EXPOSE 4000

CMD ["npm", "run", "start"]
